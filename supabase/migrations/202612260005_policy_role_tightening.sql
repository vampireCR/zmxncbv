-- Apple Book v39: remove anonymous/PUBLIC policy reach from existing public and Storage objects.
-- Apply after 202612260004_public_schema_privilege_sweep.sql.
-- Policies explicitly granted to PUBLIC are narrowed to authenticated. Policies that target
-- anon are stripped of anon while preserving any authenticated/service roles. Expressions,
-- permissive/restrictive mode, command, USING and WITH CHECK are preserved verbatim.
begin;

do $policy_tightening$
declare
  r record;
  v_roles text[];
  v_to text;
  v_sql text;
begin
  for r in
    select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
      from pg_catalog.pg_policies
     where schemaname in ('public', 'storage')
       and exists (select 1 from unnest(roles) as role_item(role_name) where role_name::text in ('public', 'anon'))
  loop
    select array_agg(distinct case when role_name::text = 'public' then 'authenticated' else role_name::text end)
      into v_roles
      from unnest(r.roles) as role_item(role_name)
     where role_name::text <> 'anon';

    execute pg_catalog.format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);

    if coalesce(array_length(v_roles, 1), 0) = 0 then
      -- Anonymous-only policies are intentionally removed completely.
      continue;
    end if;

    select string_agg(pg_catalog.quote_ident(role_name), ', ' order by role_name)
      into v_to
      from (select distinct unnest(v_roles) as role_name) roles;

    v_sql := pg_catalog.format(
      'create policy %I on %I.%I as %s for %s to %s',
      r.policyname, r.schemaname, r.tablename,
      case when r.permissive = 'PERMISSIVE' then 'permissive' else 'restrictive' end,
      r.cmd, v_to
    );
    if r.qual is not null then v_sql := v_sql || ' using (' || r.qual || ')'; end if;
    if r.with_check is not null then v_sql := v_sql || ' with check (' || r.with_check || ')'; end if;
    execute v_sql;
  end loop;
end
$policy_tightening$;

-- Storage is a separate schema and is not covered by the public-schema privilege sweep.
-- Preserve grants explicitly assigned to authenticated/service_role, remove implicit access.
revoke all on all tables in schema storage from public, anon;
alter default privileges in schema storage revoke all on tables from public, anon;

-- Revoke anonymous execution of privileged SECURITY DEFINER routines. Explicit authenticated
-- grants are preserved; service_role-only RPCs remain service_role-only where previously set.
do $function_tightening$
declare r record;
begin
  for r in
    select p.oid::pg_catalog.regprocedure as signature
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
  loop
    execute pg_catalog.format('revoke all on function %s from public, anon', r.signature);
  end loop;
end
$function_tightening$;

-- Prevent newly created public-schema functions from acquiring implicit PUBLIC execution.
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema storage revoke execute on functions from public, anon;

commit;
