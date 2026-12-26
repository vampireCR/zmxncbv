-- Read-only Apple Book Supabase security inventory.
-- Run using the SQL editor on the target project; export and review all result sets.

-- 1) Tables, row-level security and role-level SQL grants.
select n.nspname as schema_name, c.relname as table_name,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced,
       coalesce(p.policy_count,0) as policy_count,
       has_table_privilege('anon', c.oid, 'SELECT') as anon_select,
       has_table_privilege('anon', c.oid, 'INSERT') as anon_insert,
       has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_select,
       has_table_privilege('authenticated', c.oid, 'INSERT') as authenticated_insert,
       has_table_privilege('authenticated', c.oid, 'UPDATE') as authenticated_update,
       has_table_privilege('authenticated', c.oid, 'DELETE') as authenticated_delete
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid=c.relnamespace
left join (
  select schemaname, tablename, count(*) policy_count
  from pg_catalog.pg_policies group by 1,2
) p on p.schemaname=n.nspname and p.tablename=c.relname
where c.relkind in ('r','p') and n.nspname in ('public','storage')
order by n.nspname,c.relname;

-- 2) Exact policy expressions. PUBLIC or anon policies remaining after v37 need explicit review.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies where schemaname in ('public','storage')
order by schemaname,tablename,cmd,policyname;

-- 3) Function execution privileges. Any public-schema function outside the app allowlist should be non-executable by browser roles.
select n.nspname as schema_name, p.oid::pg_catalog.regprocedure as function_signature,
       p.prosecdef as security_definer,
       exists (select 1 from pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_execute,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_execute
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','storage')
order by n.nspname,p.proname;

-- 4) Views can bypass RLS unless they use security_invoker on supported PostgreSQL versions.
select schemaname, viewname, viewowner, definition
from pg_catalog.pg_views
where schemaname in ('public','storage')
order by schemaname,viewname;

-- 5) Storage bucket exposure and upload constraints.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets order by id;

-- 6) Sequence grants; unexpected anon usage/select should be removed.
select n.nspname as schema_name, c.relname as sequence_name,
       has_sequence_privilege('anon', c.oid, 'USAGE') as anon_usage,
       has_sequence_privilege('anon', c.oid, 'SELECT') as anon_select,
       has_sequence_privilege('authenticated', c.oid, 'USAGE') as authenticated_usage
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid=c.relnamespace
where c.relkind='S' and n.nspname in ('public','storage')
order by n.nspname,c.relname;
