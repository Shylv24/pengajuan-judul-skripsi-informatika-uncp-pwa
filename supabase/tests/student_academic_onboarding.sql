begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(29);

select set_config('request.jwt.claim.role', 'service_role', true);
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
select ('c1000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
       'cohort-test-' || i || '@example.invalid', '{}', '{}'
from generate_series(1, 5) i;

insert into auth.identities (id, user_id, provider_id, provider, identity_data)
select gen_random_uuid(), u.id, u.id::text, 'google', jsonb_build_object('sub', u.id::text, 'email', u.email)
from auth.users u
where u.id between 'c1000000-0000-4000-8000-000000000001' and 'c1000000-0000-4000-8000-000000000005';

update public.profiles set role = 'admin' where id = 'c1000000-0000-4000-8000-000000000004';
update public.profiles set cohort_year = 2024, concentration = 'sig'
where id = 'c1000000-0000-4000-8000-000000000005';
update public.eligibility_rules set rule_value = '7', is_active = true where rule_key = 'min_semester';
insert into public.academic_years (id, label)
values ('c2000000-0000-4000-8000-000000000001', '2026/2027')
on conflict (label) do update set label = excluded.label;
update public.academic_periods set is_current = false where is_current;
insert into public.academic_periods (academic_year_id, term, is_current)
select id, x.term::public.academic_term, x.is_current
from public.academic_years cross join (values ('ganjil', true), ('genap', false)) x(term, is_current)
where label = '2026/2027'
on conflict (academic_year_id, term) do update set is_current = excluded.is_current;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000001', true);

select is((select max(cohort_year) from public.get_student_onboarding_cohorts()), 2023,
  'The youngest eligible cohort in Ganjil is 2023 when the minimum is seven');
select is((select estimated_semester from public.get_student_onboarding_cohorts() where cohort_year = 2023), 7,
  'The youngest eligible cohort starts semester seven in Ganjil');
select is((select estimated_semester from public.get_student_onboarding_cohorts() where cohort_year = 2021), 11,
  'An older cohort is available even for a first-time applicant');
select is((select min(cohort_year) from public.get_student_onboarding_cohorts()), 2020,
  'The Ganjil list ends at the oldest cohort within the 14-semester limit');
select is((select distinct maximum_semester from public.get_student_onboarding_cohorts()), 14,
  'The picker receives the configured estimate limit');
select ok(not exists(select 1 from public.get_student_onboarding_cohorts() where cohort_year = 2024),
  'A younger cohort is omitted');
select throws_ok($$update public.profiles set cohort_year = 2021, concentration = 'rpl'
  where id = auth.uid()$$, 'P0001', 'Mahasiswa tidak dapat mengubah data kelayakan sendiri',
  'The direct profile update is forbidden before onboarding');
select throws_ok($$update public.profiles set current_semester = 11 where id = auth.uid()$$,
  'P0001', 'Mahasiswa tidak dapat mengubah data kelayakan sendiri', 'The official semester remains protected');
select throws_ok($$select public.complete_google_student_academic_profile('927003401', '081234567890', 'Cohort One',
  'rpl', 2024, (select academic_period_id from public.get_student_onboarding_cohorts() limit 1))$$,
  'P0001', 'Angkatan tidak memenuhi batas semester pada periode aktif.', 'The server rejects a younger cohort');
select throws_ok($$select public.complete_google_student_academic_profile('927003401', '081234567890', 'Cohort One',
  'rpl', 2019, (select academic_period_id from public.get_student_onboarding_cohorts() limit 1))$$,
  'P0001', 'Angkatan tidak memenuhi batas semester pada periode aktif.', 'The server rejects an estimate above semester 14');
select throws_ok($$select public.complete_google_student_academic_profile('927003401', '081234567890', 'Cohort One',
  'rpl', 2021, 'c3000000-0000-4000-8000-000000000099')$$,
  'P0001', 'Periode akademik aktif berubah. Pilih ulang angkatan.', 'The server rejects a stale period');
select lives_ok($$select public.complete_google_student_academic_profile('927003401', '081234567890', 'Cohort One',
  'rpl', 2021, (select academic_period_id from public.get_student_onboarding_cohorts() limit 1))$$,
  'A student in semester eleven can finish their first onboarding');
select is((select cohort_year from public.profiles where id = auth.uid()), 2021, 'The cohort is saved');
select is((select concentration::text from public.profiles where id = auth.uid()), 'rpl', 'The concentration is saved');
select is((select current_semester from public.profiles where id = auth.uid()), 1, 'The estimated semester is never written as official');
select lives_ok($$select public.complete_google_student_academic_profile('927003401', '081234567890', 'Cohort One',
  'rpl', 2021, (select academic_period_id from public.get_student_onboarding_cohorts() limit 1))$$,
  'A retry with the same values succeeds');
select throws_ok($$select public.complete_google_student_academic_profile('927003401', '081234567890', 'Cohort One',
  'jaringan', 2020, (select academic_period_id from public.get_student_onboarding_cohorts() limit 1))$$,
  'P0001', 'Data sudah tercatat. Hubungi Admin Prodi untuk mengubahnya.', 'The student cannot choose new values after onboarding');

select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', true);
select throws_ok($$select public.complete_google_student_academic_profile('927003401', '081234567891', 'Cohort Two',
  'jaringan', 2022, (select academic_period_id from public.get_student_onboarding_cohorts() limit 1))$$,
  'P0001', 'NIM sudah terdaftar. Masuk dengan NIM dan kata sandi, lalu hubungkan Google di Profil.',
  'The existing NIM conflict check is applied');
select ok((select cohort_year is null and concentration is null and nim is null from public.profiles where id = auth.uid()),
  'The identity failure rolls back the academic write');

select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000003', true);
select lives_ok($$select public.complete_google_student_profile('927003403', '081234567893', 'Original Client')$$,
  'Older Google clients can still call the original onboarding RPC');

select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000005', true);
select lives_ok($$select public.complete_google_student_academic_profile('927003405', '081234567895', 'Existing Cohort',
  'sig', 2024, null)$$, 'A cohort already entered by an admin is preserved even below the current threshold');

select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000004', true);
select lives_ok($$update public.profiles set current_semester = 15, total_sks = 150, pdk_completed = true,
  is_registered_current_semester = true where id = 'c1000000-0000-4000-8000-000000000001'$$,
  'Admin can record an official semester above the onboarding estimate limit');
select ok((select ok from public.check_student_eligibility('c1000000-0000-4000-8000-000000000001')),
  'An older student can pass the normal eligibility check after verification');

reset role;
update public.academic_periods set is_current = false where is_current;
update public.academic_periods set is_current = true where term = 'genap' and academic_year_id = (
  select id from public.academic_years where label = '2026/2027'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'c1000000-0000-4000-8000-000000000002', true);
select is((select estimated_semester from public.get_student_onboarding_cohorts() where cohort_year = 2023), 8,
  'The same cohort advances to semester eight when Genap becomes active');
select is((select estimated_semester from public.get_student_onboarding_cohorts() where cohort_year = 2020), 14,
  'Semester 14 is included in Genap');
select ok(not exists(select 1 from public.get_student_onboarding_cohorts() where cohort_year = 2019),
  'Cohorts older than semester 14 are omitted in Genap');

reset role;
update public.eligibility_rules set rule_value = '9' where rule_key = 'min_semester';
set local role authenticated;
select is((select max(cohort_year) from public.get_student_onboarding_cohorts()), 2022,
  'An admin-configured cutoff replaces the original seven-semester cutoff');

reset role;
update public.eligibility_rules set is_active = false where rule_key = 'min_semester';
set local role authenticated;
select is((select max(cohort_year) from public.get_student_onboarding_cohorts()), 2026,
  'An inactive semester rule does not exclude the newest cohort');

reset role;
select ok(not has_function_privilege('anon', 'public.get_student_onboarding_cohorts()', 'execute')
  and not has_function_privilege('anon', 'public.complete_google_student_academic_profile(text,text,text,public.concentration,integer,uuid)', 'execute'),
  'The new RPCs are authenticated only');

select * from finish();
rollback;
