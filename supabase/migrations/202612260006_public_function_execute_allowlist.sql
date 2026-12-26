-- Apple Book v40: restrict direct PostgREST execution of public-schema functions.
-- Apply after 202612260005_policy_role_tightening.sql.
-- The browser uses only the authenticated RPCs listed below. Push-delivery RPCs are
-- server-only and require the service_role JWT held by the Netlify function.
begin;

revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

-- Grant only the current application RPC surface. Resolve signatures from pg_proc so
-- this remains safe if a function has a non-default argument type or an overload.
do $function_allowlist$
declare
  r record;
  v_authenticated text[] := array[
    'applebook_visible_blog_extras',
    'applebook_edit_message',
    'applebook_set_profile_role',
    'applebook_staff_set_account_state',
    'applebook_staff_set_verified',
    'applebook_moderate_content',
    'applebook_broadcast',
    'applebook_delete_message',
    'applebook_are_friends',
    'applebook_can_view_profile',
    'applebook_is_staff',
    'applebook_can_read_content'
  ];
  v_service text[] := array[
    'ab_claim_push_rate_limit',
    'ab_claim_push_delivery',
    'ab_finish_push_delivery',
    'ab_release_push_delivery'
  ];
begin
  for r in
    select p.oid::pg_catalog.regprocedure as signature, p.proname
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
  loop
    if r.proname = any(v_authenticated) then
      execute pg_catalog.format('grant execute on function %s to authenticated', r.signature);
    elsif r.proname = any(v_service) then
      execute pg_catalog.format('grant execute on function %s to service_role', r.signature);
    end if;
  end loop;
end
$function_allowlist$;

commit;
