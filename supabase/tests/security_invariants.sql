begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

select is(
  array(
    select p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'proposal_internal')
      and has_function_privilege('anon', p.oid, 'execute')
    order by p.proname
  ),
  array['check_nim_available', 'get_nim_registration_info'],
  'Only check_nim_available and get_nim_registration_info are anon-executable'
);

select is(
  (
    select count(*)::integer
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'proposal_internal')
      and c.relkind = 'r'
      and not c.relrowsecurity
  ),
  0,
  'Every table in public and proposal_internal has RLS enabled'
);

select is(
  (
    select count(*)::integer
    from (
      select schemaname, tablename, cmd, roles
      from pg_policies
      where schemaname in ('public', 'proposal_internal')
        and permissive = 'PERMISSIVE'
      group by schemaname, tablename, cmd, roles
      having count(*) > 1
    ) dup
  ),
  0,
  'Zero overlapping permissive RLS policies per action and role group'
);

select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'approval_logs' and cmd = 'INSERT'
  ),
  'Direct approval_logs INSERT policy is removed'
);

select is(
  (select file_size_limit from storage.buckets where id = 'guides'),
  10485760::bigint,
  'Guides storage bucket enforces a 10 MiB size limit'
);

select is(
  (select allowed_mime_types from storage.buckets where id = 'guides'),
  array['application/pdf']::text[],
  'Guides storage bucket restricts uploads to PDF'
);

select * from finish();
rollback;
