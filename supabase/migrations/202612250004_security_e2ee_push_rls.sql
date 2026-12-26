-- Apple Book security extension. Apply after the existing migrations.
-- Assumptions verified against the client: profiles(id), friendships(requester_id,recipient_id,status),
-- messages(id,sender_id,receiver_id,content,image_path,created_at,read_at) and Storage bucket message-files.
begin;

create table if not exists public.ab_e2ee_key_bundles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  public_jwk jsonb not null check (jsonb_typeof(public_jwk) = 'object'),
  key_version integer not null default 1 check (key_version between 1 and 1000),
  updated_at timestamptz not null default now()
);
alter table public.ab_e2ee_key_bundles enable row level security;
drop policy if exists "Authenticated members can read E2EE public keys" on public.ab_e2ee_key_bundles;
create policy "Authenticated members can read E2EE public keys" on public.ab_e2ee_key_bundles
  for select to authenticated using (true);
drop policy if exists "Members manage their own E2EE public key" on public.ab_e2ee_key_bundles;
create policy "Members manage their own E2EE public key" on public.ab_e2ee_key_bundles
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.ab_e2ee_key_bundles to authenticated;

create table if not exists public.ab_e2ee_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  envelope jsonb not null check (jsonb_typeof(envelope) = 'object' and envelope->>'__ab_e2ee' = '1' and octet_length(envelope::text) <= 20000),
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists ab_e2ee_messages_pair_idx on public.ab_e2ee_messages(sender_id, receiver_id, created_at desc);
create index if not exists ab_e2ee_messages_receiver_idx on public.ab_e2ee_messages(receiver_id, created_at desc);
alter table public.ab_e2ee_messages enable row level security;
drop policy if exists "E2EE participants read ciphertext" on public.ab_e2ee_messages;
create policy "E2EE participants read ciphertext" on public.ab_e2ee_messages for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());
drop policy if exists "Sender writes E2EE ciphertext to accepted friend" on public.ab_e2ee_messages;
create policy "Sender writes E2EE ciphertext to accepted friend" on public.ab_e2ee_messages for insert to authenticated
  with check (sender_id = auth.uid() and exists (select 1 from public.friendships f where f.status='accepted' and ((f.requester_id=auth.uid() and f.recipient_id=receiver_id) or (f.recipient_id=auth.uid() and f.requester_id=receiver_id))));
grant select, insert on public.ab_e2ee_messages to authenticated;

create table if not exists public.ab_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) between 20 and 2048),
  subscription jsonb not null check (jsonb_typeof(subscription) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ab_push_subscriptions_user_idx on public.ab_push_subscriptions(user_id);
alter table public.ab_push_subscriptions enable row level security;
drop policy if exists "Members manage their own push subscriptions" on public.ab_push_subscriptions;
create policy "Members manage their own push subscriptions" on public.ab_push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.ab_push_subscriptions to authenticated;

-- Atomic server-side push throttle: max 20 notification sends per user per rolling minute.
create table if not exists public.ab_push_rate_limits (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_started timestamptz not null default now(),
  send_count integer not null default 0 check (send_count between 0 and 20)
);
alter table public.ab_push_rate_limits enable row level security;
revoke all on public.ab_push_rate_limits from anon, authenticated;
create or replace function public.ab_claim_push_rate_limit(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare allowed boolean := false;
begin
  if auth.role() <> 'service_role' then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.ab_push_rate_limits(user_id, window_started, send_count)
  values (p_user_id, now(), 1)
  on conflict (user_id) do update set
    window_started = case when public.ab_push_rate_limits.window_started < now() - interval '1 minute' then now() else public.ab_push_rate_limits.window_started end,
    send_count = case when public.ab_push_rate_limits.window_started < now() - interval '1 minute' then 1 else public.ab_push_rate_limits.send_count + 1 end;
  select send_count <= 20 into allowed from public.ab_push_rate_limits where user_id = p_user_id;
  return allowed;
end $$;
revoke all on function public.ab_claim_push_rate_limit(uuid) from public, anon, authenticated;
grant execute on function public.ab_claim_push_rate_limit(uuid) to service_role;

-- Replace every existing messages policy so permissive legacy policies cannot bypass participant checks.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='messages' loop
    execute format('drop policy if exists %I on public.messages', p.policyname);
  end loop;
end $$;
alter table public.messages enable row level security;
create policy "Participants read their messages" on public.messages for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());
create policy "Sender inserts messages to accepted friends" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid() and (
      receiver_id = auth.uid() or exists (
        select 1 from public.friendships f
        where f.status = 'accepted'
          and ((f.requester_id = auth.uid() and f.recipient_id = receiver_id)
            or (f.recipient_id = auth.uid() and f.requester_id = receiver_id))
      )
    )
  );
create policy "Recipient updates read receipt" on public.messages for update to authenticated
  using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());
drop policy if exists "Participants delete their messages" on public.messages;
revoke all on public.messages from anon;
grant select, insert on public.messages to authenticated;
revoke delete on public.messages from authenticated;
-- Restrict direct updates to the read receipt only. Message edits must use the existing SECURITY DEFINER RPC.
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- Make message attachments private and expose only objects referenced by a message to its participants.
update storage.buckets set public = false, file_size_limit = 20971520,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','audio/webm','audio/ogg','audio/mp4','audio/aac','audio/mpeg','audio/wav','application/pdf']
where id = 'message-files';
drop policy if exists "Message files readable by participants" on storage.objects;
drop policy if exists "Message files uploaded by owner" on storage.objects;
drop policy if exists "Message files updated by owner" on storage.objects;
drop policy if exists "Message files deleted by owner" on storage.objects;
create policy "Message files readable by participants" on storage.objects for select to authenticated
  using (bucket_id = 'message-files' and exists (
    select 1 from public.messages m where m.image_path = name and (m.sender_id = auth.uid() or m.receiver_id = auth.uid())
  ));
create policy "Message files uploaded by owner" on storage.objects for insert to authenticated
  with check (bucket_id = 'message-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Message files updated by owner" on storage.objects for update to authenticated
  using (bucket_id = 'message-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'message-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Message files deleted by owner" on storage.objects for delete to authenticated
  using (bucket_id = 'message-files' and (storage.foldername(name))[1] = auth.uid()::text);

commit;
