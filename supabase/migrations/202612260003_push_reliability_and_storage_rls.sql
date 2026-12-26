-- Apple Book v36: reliable push claims, private E2EE files, and least-privilege storage.
-- Apply after 202612260002_private_profile_rls.sql.
begin;

-- The application has no anonymous database read path; static pages are public, user data is not.
revoke all on all tables in schema public from public, anon;
revoke all on all sequences in schema public from public, anon;
alter default privileges in schema public revoke all on tables from public, anon;
alter default privileges in schema public revoke all on sequences from public, anon;

-- Tighten the RPC throttle to stop at 20 without violating the table CHECK constraint
-- on the 21st concurrent request. A conditional UPDATE serializes access per user.
create or replace function public.ab_claim_push_rate_limit(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id is null then return false; end if;

  insert into public.ab_push_rate_limits(user_id, window_started, send_count)
  values (p_user_id, pg_catalog.now(), 0)
  on conflict (user_id) do nothing;

  update public.ab_push_rate_limits
     set window_started = case
           when window_started < pg_catalog.now() - interval '1 minute' then pg_catalog.now()
           else window_started end,
         send_count = case
           when window_started < pg_catalog.now() - interval '1 minute' then 1
           else send_count + 1 end
   where user_id = p_user_id
     and (window_started < pg_catalog.now() - interval '1 minute' or send_count < 20)
  returning send_count into v_count;

  return found;
end;
$$;
revoke all on function public.ab_claim_push_rate_limit(uuid) from public, anon, authenticated;
grant execute on function public.ab_claim_push_rate_limit(uuid) to service_role;

-- Per-message/per-device delivery de-duplication. The function is callable only with
-- the service-role JWT held by the serverless function, never from the browser.
create table if not exists public.ab_push_delivery_log (
  message_id uuid not null,
  subscription_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, subscription_id)
);
create index if not exists ab_push_delivery_log_created_idx
  on public.ab_push_delivery_log(created_at);
alter table public.ab_push_delivery_log enable row level security;
alter table public.ab_push_delivery_log force row level security;
revoke all on public.ab_push_delivery_log from public, anon, authenticated;
grant all on public.ab_push_delivery_log to service_role;

create or replace function public.ab_claim_push_delivery(
  p_message_id uuid, p_subscription_id uuid, p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_message_id is null or p_subscription_id is null or p_user_id is null then return false; end if;
  insert into public.ab_push_delivery_log(message_id, subscription_id, user_id)
  values (p_message_id, p_subscription_id, p_user_id)
  on conflict (message_id, subscription_id) do nothing;
  return found;
end;
$$;
revoke all on function public.ab_claim_push_delivery(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.ab_claim_push_delivery(uuid, uuid, uuid) to service_role;

create or replace function public.ab_release_push_delivery(p_message_id uuid, p_subscription_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.ab_push_delivery_log
   where message_id = p_message_id and subscription_id = p_subscription_id;
end;
$$;
revoke all on function public.ab_release_push_delivery(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ab_release_push_delivery(uuid, uuid) to service_role;

-- E2EE attachments are ciphertext-only objects in a private, tightly-scoped bucket.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('ab-e2ee-files', 'ab-e2ee-files', false, 20971536, array['application/octet-stream'])
on conflict (id) do update set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "E2EE objects readable by participants" on storage.objects;
drop policy if exists "E2EE objects uploaded by sender" on storage.objects;
drop policy if exists "E2EE objects removed by sender" on storage.objects;
create policy "E2EE objects readable by participants" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'ab-e2ee-files'
    and exists (
      select 1 from public.ab_e2ee_messages m
      where m.envelope #>> '{attachment,path}' = name
        and (m.sender_id = auth.uid() or m.receiver_id = auth.uid())
    )
  );
create policy "E2EE objects uploaded by sender" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'ab-e2ee-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.recipient_id::text = (storage.foldername(name))[2])
          or (f.recipient_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[2]))
    )
  );
create policy "E2EE objects removed by sender" on storage.objects
  for delete to authenticated
  using (bucket_id = 'ab-e2ee-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- Private message uploads must address an accepted friend before an object can be stored.
-- Existing read policy already limits downloads to participants via public.messages.
drop policy if exists "Message files uploaded by owner" on storage.objects;
create policy "Message files uploaded by owner" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'message-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and (storage.foldername(name))[2] ~* '^[0-9a-f-]{36}$'
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.recipient_id::text = (storage.foldername(name))[2])
          or (f.recipient_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[2]))
    )
  );

-- Community upload support is intentionally not granted here: this client currently
-- has no community-attachment upload path. Default-deny remains the safer behaviour.

-- Make message deletion RPC-only; direct DELETE bypassed the app's soft-delete semantics.
drop policy if exists "Participants delete their messages" on public.messages;
revoke delete on public.messages from anon, authenticated;

commit;
