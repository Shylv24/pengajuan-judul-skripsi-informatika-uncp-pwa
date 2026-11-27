begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

select set_config('request.jwt.claim.role', 'service_role', true);
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
  ('b1000000-0000-4000-8000-000000000001', 'references-owner@example.invalid', '{}', '{}'),
  ('b1000000-0000-4000-8000-000000000002', 'references-other@example.invalid', '{}', '{}');

update public.academic_years set is_current = false where is_current;
update public.academic_periods set is_current = false where is_current;
insert into public.academic_years (id, label, is_current)
values ('b2000000-0000-4000-8000-000000000001', '2098/2099', true);
insert into public.academic_periods (id, academic_year_id, term, is_current)
values ('b3000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', 'ganjil', true);
insert into public.submission_schedules (academic_period_id, day_of_week, is_active)
select 'b3000000-0000-4000-8000-000000000001', day, true from generate_series(0, 6) day;
update public.eligibility_rules set is_active = false where is_active;
update public.form_fields set is_active = (field_key = 'references');
update public.form_fields set required = true, min_count = 2, label = 'Daftar Pustaka'
where field_key = 'references';

insert into public.proposals (id, client_id, student_id, academic_period_id, concentration, proposed_title)
values ('b4000000-0000-4000-8000-000000000001', gen_random_uuid(), 'b1000000-0000-4000-8000-000000000001',
  'b3000000-0000-4000-8000-000000000001', 'rpl', 'Pengajuan untuk uji referensi');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);

select lives_ok($$
  insert into public.proposal_references (id, proposal_id, citation_text)
  values ('b5000000-0000-4000-8000-000000000001', 'b4000000-0000-4000-8000-000000000001',
    'Penulis. (2025). Artikel. Jurnal Contoh. https://doi.org/10.1000/xyz')
$$, 'Owner can save a written citation with an inline DOI');
select throws_like($$
  insert into public.proposal_references (proposal_id, citation_text)
  values ('b4000000-0000-4000-8000-000000000001', E' \t\n')
$$, '%row-level security%', 'A whitespace-only citation is denied');
select throws_like($$
  insert into public.proposal_references (proposal_id, citation_text)
  values ('b4000000-0000-4000-8000-000000000001', 'https://journals.example.edu/article.pdf')
$$, '%row-level security%', 'A standalone URL must use the verification path');
select throws_like($$
  insert into public.proposal_references (proposal_id, citation_text, file_path)
  values ('b4000000-0000-4000-8000-000000000001', 'Legacy path attempt', 'draft/new.pdf')
$$, '%row-level security%', 'Clients cannot create a new uploaded-file reference');
select throws_like($$
  insert into public.proposal_references (proposal_id, citation_text, document_url, document_verified_at)
  values ('b4000000-0000-4000-8000-000000000001', 'https://journals.example.edu/article.pdf',
    'https://journals.example.edu/article.pdf', now())
$$, '%row-level security%', 'Clients cannot supply PDF verification timestamps');
select throws_like($$
  insert into storage.objects (bucket_id, name)
  values ('references', 'b4000000-0000-4000-8000-000000000001/new.pdf')
$$, '%row-level security%', 'New reference files cannot be uploaded by students');
select ok(not has_function_privilege('authenticated', 'public.persist_verified_reference(uuid,uuid,uuid,text,boolean)', 'execute'),
  'The server persistence RPC is inaccessible to clients');
select throws_ok($$
  update public.proposals set status = 'submitted' where id = 'b4000000-0000-4000-8000-000000000001'
$$, 'P0001', 'Daftar Pustaka minimal 2 item (saat ini 1)', 'The configured reference minimum still applies');

reset role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claim.sub', '', true);
set local role service_role;
select is(public.persist_verified_reference(
  'b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000002', 'https://journals.example.edu/article.pdf', true
)->>'document_url', 'https://journals.example.edu/article.pdf', 'The server can persist the checked PDF');
select is(public.persist_verified_reference(
  'b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000002', 'https://journals.example.edu/article.pdf', true
)->>'id', 'b5000000-0000-4000-8000-000000000002', 'Retrying the same reference returns the existing row');
select throws_ok($$
  select public.persist_verified_reference(
    'b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000002',
    'b5000000-0000-4000-8000-000000000004', 'https://journals.example.edu/article.pdf', true)
$$, '42501', 'Draf tidak tersedia untuk pemeriksaan referensi.', 'Persistence checks proposal ownership again');

reset role;
update public.proposal_references set document_verified_at = clock_timestamp() - interval '16 minutes'
where id = 'b5000000-0000-4000-8000-000000000002';
insert into public.proposal_references (id, proposal_id, citation_text, file_path)
values ('b5000000-0000-4000-8000-000000000003', 'b4000000-0000-4000-8000-000000000001',
  'Sitasi lama', 'b4000000-0000-4000-8000-000000000001/legacy.pdf');
insert into storage.objects (bucket_id, name)
values ('references', 'b4000000-0000-4000-8000-000000000001/legacy.pdf');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
select throws_ok($$
  update public.proposals set status = 'submitted' where id = 'b4000000-0000-4000-8000-000000000001'
$$, 'P0001', 'Periksa ulang tautan PDF di daftar referensi sebelum mengirim pengajuan.',
  'An expired proof blocks submission even when the reference count passes');
select is((select count(*)::integer from storage.objects
  where name = 'b4000000-0000-4000-8000-000000000001/legacy.pdf'), 1, 'An owner can still read a legacy PDF object');

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claim.sub', '', true);
select ok((public.persist_verified_reference(
  'b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001',
  'b5000000-0000-4000-8000-000000000002', 'https://journals.example.edu/article.pdf', false
)->>'document_verified_at')::timestamptz > clock_timestamp() - interval '1 minute', 'Rechecking refreshes the timestamp');

reset role;
set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
select results_eq($$
  update public.proposals set status = 'submitted' where id = 'b4000000-0000-4000-8000-000000000001'
  returning status::text
$$, array['submitted'], 'Mixed citations, a verified URL and an old PDF can be submitted');
select is_empty($$
  delete from public.proposal_references where id = 'b5000000-0000-4000-8000-000000000002' returning id
$$, 'References become read-only after submission');

reset role;
set local role service_role;
select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$
  select public.persist_verified_reference(
    'b4000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001',
    'b5000000-0000-4000-8000-000000000002', 'https://journals.example.edu/article.pdf', false)
$$, '42501', 'Draf tidak tersedia untuk pemeriksaan referensi.', 'A verification completed after submission cannot change the row');

select * from finish();
rollback;
