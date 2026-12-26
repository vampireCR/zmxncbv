-- Apple Book v37 final privilege sweep.
-- Apply after 202612260003_push_reliability_and_storage_rls.sql.
-- Removes implicit PUBLIC/anon access from all public-schema tables, then preserves
-- only the authenticated app surface explicitly used by this client.
begin;

-- RLS is the row filter; SQL grants are the table/column gate. Both are required.
-- Enabling RLS on any unrecognized table is deliberately fail-closed: it will deny
-- browser roles until an explicit policy/grant is added for a real application need.
do $sweep$
declare r record;
begin
  for r in
    select c.relname
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
       and c.relkind in ('r','p')
  loop
    execute pg_catalog.format('revoke all on table public.%I from public, anon', r.relname);
    execute pg_catalog.format('alter table public.%I enable row level security', r.relname);
  end loop;
end
$sweep$;

-- Retry-safe push delivery uses a short lease. A failed function invocation can be retried
-- after lease expiry instead of leaving a permanent 'claimed but never sent' record.
alter table public.ab_push_delivery_log
  add column if not exists lease_until timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists attempts integer not null default 0;
alter table public.ab_push_delivery_log
  drop constraint if exists ab_push_delivery_log_attempts_check;
alter table public.ab_push_delivery_log
  add constraint ab_push_delivery_log_attempts_check check (attempts between 0 and 20);

create or replace function public.ab_claim_push_delivery(
  p_message_id uuid, p_subscription_id uuid, p_user_id uuid
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_message_id is null or p_subscription_id is null or p_user_id is null then return false; end if;
  insert into public.ab_push_delivery_log(message_id, subscription_id, user_id, lease_until, attempts)
  values (p_message_id, p_subscription_id, p_user_id, pg_catalog.now() + interval '2 minutes', 1)
  on conflict (message_id, subscription_id) do update
    set lease_until = pg_catalog.now() + interval '2 minutes', attempts = public.ab_push_delivery_log.attempts + 1
    where public.ab_push_delivery_log.delivered_at is null
      and (public.ab_push_delivery_log.lease_until is null or public.ab_push_delivery_log.lease_until < pg_catalog.now())
      and public.ab_push_delivery_log.attempts < 20;
  return found;
end;
$$;
revoke all on function public.ab_claim_push_delivery(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.ab_claim_push_delivery(uuid, uuid, uuid) to service_role;

create or replace function public.ab_finish_push_delivery(p_message_id uuid, p_subscription_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.ab_push_delivery_log
     set delivered_at = pg_catalog.now(), lease_until = null
   where message_id = p_message_id and subscription_id = p_subscription_id;
end;
$$;
revoke all on function public.ab_finish_push_delivery(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ab_finish_push_delivery(uuid, uuid) to service_role;

-- Preserve minimal sequence rights for authenticated inserts into legacy serial-key tables.
revoke all on all sequences in schema public from public, anon;
grant usage on all sequences in schema public to authenticated;
alter default privileges in schema public revoke all on sequences from public, anon;
alter default privileges in schema public grant usage on sequences to authenticated;

-- The feature feed is read-only content used by the feature browser. Support either
-- a regular table or a view; views must run with caller privileges so underlying RLS applies.
do $feed$
declare v_kind "char";
begin
  select c.relkind into v_kind
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'applebook_feature_feed';
  if v_kind in ('r','p') then
    execute 'drop policy if exists "Authenticated members read feature feed" on public.applebook_feature_feed';
    execute 'grant select on public.applebook_feature_feed to authenticated';
    execute 'create policy "Authenticated members read feature feed" on public.applebook_feature_feed for select to authenticated using (true)';
  elsif v_kind = 'v' then
    execute 'alter view public.applebook_feature_feed set (security_invoker = true)';
    execute 'grant select on public.applebook_feature_feed to authenticated';
  end if;
end
$feed$;

-- Revoke default PUBLIC execution on the UI RPCs and re-grant only to signed-in members.
-- These RPCs still need their own in-function staff/participant checks for authorization.
do $rpc$
declare r record;
  v_allowed text[] := array[
    'applebook_edit_message',
    'applebook_set_profile_role',
    'applebook_staff_set_account_state',
    'applebook_staff_set_verified',
    'applebook_moderate_content',
    'applebook_broadcast',
    'applebook_delete_message'
  ];
begin
  for r in
    select p.oid::pg_catalog.regprocedure as signature, p.proname
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = any(v_allowed)
  loop
    execute pg_catalog.format('revoke all on function %s from public, anon', r.signature);
    execute pg_catalog.format('grant execute on function %s to authenticated', r.signature);
  end loop;
end
$rpc$;

-- Keep the security-helper functions usable by RLS expressions but not anonymous callers.
revoke all on function public.applebook_are_friends(uuid) from public, anon;
revoke all on function public.applebook_can_view_profile(uuid) from public, anon;
revoke all on function public.applebook_is_staff() from public, anon;
revoke all on function public.applebook_can_read_content(uuid,text,jsonb) from public, anon;
revoke all on function public.applebook_visible_blog_extras() from public, anon;
grant execute on function public.applebook_are_friends(uuid) to authenticated;
grant execute on function public.applebook_can_view_profile(uuid) to authenticated;
grant execute on function public.applebook_is_staff() to authenticated;
grant execute on function public.applebook_can_read_content(uuid,text,jsonb) to authenticated;
grant execute on function public.applebook_visible_blog_extras() to authenticated;

commit;
