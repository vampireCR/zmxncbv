-- Apple Book security follow-up. Apply after 202612250004_security_e2ee_push_rls.sql.
-- Adds realtime publication membership and server-enforced message insert throttling.
begin;

-- Read receipts for encrypted rows; only the recipient may set read_at.
alter table public.ab_e2ee_messages add column if not exists read_at timestamptz;
alter table public.ab_e2ee_messages replica identity full;
drop policy if exists "Recipient marks E2EE messages read" on public.ab_e2ee_messages;
create policy "Recipient marks E2EE messages read" on public.ab_e2ee_messages
  for update to authenticated using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());
revoke update on public.ab_e2ee_messages from anon, authenticated;
grant update (read_at) on public.ab_e2ee_messages to authenticated;

-- Realtime is required for encrypted-message delivery. Safe to re-run.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ab_e2ee_messages'
     ) then
    alter publication supabase_realtime add table public.ab_e2ee_messages;
  end if;
end $$;

create table if not exists public.ab_message_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started timestamptz not null default now(),
  send_count integer not null default 0 check (send_count between 0 and 100000)
);
alter table public.ab_message_rate_limits enable row level security;
revoke all on public.ab_message_rate_limits from public, anon, authenticated;

create or replace function public.ab_enforce_message_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.ab_message_rate_limits(user_id, window_started, send_count)
  values (new.sender_id, pg_catalog.now(), 1)
  on conflict (user_id) do update set
    window_started = case
      when public.ab_message_rate_limits.window_started < pg_catalog.now() - interval '1 minute' then pg_catalog.now()
      else public.ab_message_rate_limits.window_started end,
    send_count = case
      when public.ab_message_rate_limits.window_started < pg_catalog.now() - interval '1 minute' then 1
      else public.ab_message_rate_limits.send_count + 1 end;
  select send_count into v_count from public.ab_message_rate_limits where user_id = new.sender_id;
  if v_count > 40 then
    raise exception 'Message rate limit exceeded. Please wait before sending again.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.ab_enforce_message_rate_limit() from public, anon, authenticated;

drop trigger if exists ab_messages_rate_limit on public.messages;
create trigger ab_messages_rate_limit before insert on public.messages
for each row execute function public.ab_enforce_message_rate_limit();

drop trigger if exists ab_e2ee_messages_rate_limit on public.ab_e2ee_messages;
create trigger ab_e2ee_messages_rate_limit before insert on public.ab_e2ee_messages
for each row execute function public.ab_enforce_message_rate_limit();

commit;
