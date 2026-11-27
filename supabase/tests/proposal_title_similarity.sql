begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

select set_config('request.jwt.claim.role', 'service_role', true);
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
select ('a1000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
       'similarity-' || i || '@example.invalid', '{}', '{}'
from generate_series(1, 14) i;

update public.profiles set role = 'kaprodi' where id = 'a1000000-0000-4000-8000-000000000001';
update public.profiles set role = 'admin' where id = 'a1000000-0000-4000-8000-000000000002';

insert into public.academic_years (id, label)
values ('a2000000-0000-4000-8000-000000000001', '2097/2098');
insert into public.academic_periods (id, academic_year_id, term) values
  ('a3000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'ganjil'),
  ('a3000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001', 'genap');

insert into public.proposals (
  id, client_id, student_id, academic_period_id, concentration, proposed_title, research_location, status
)
select ('a4000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       gen_random_uuid(), ('a1000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       (case when n = 3 then 'a3000000-0000-4000-8000-000000000001'
             else 'a3000000-0000-4000-8000-000000000002' end)::uuid,
       'sig', title, location, status::public.proposal_status
from (values
  (3, 'Pemetaan Wilayah Rawan Banjir berbasis SIG di Palopo', 'Palopo', 'submitted'),
  (4, '  pemetaan wilayah rawan banjir berbasis SIG di PALOPO!', 'Palopo', 'approved'),
  (5, 'Sistem Informasi Geografis untuk Pemetaan Wilayah Rawan Banjir di Luwu', 'Luwu', 'completed'),
  (6, 'Pemetaan Wilayah Rawan Banjr berbasis SIG di Palopo', 'Palopo', 'approved'),
  (7, 'Sistem Pakar Prediksi Kerusakan Mesin di Palopo', 'Palopo', 'approved'),
  (8, 'Pemetaan Wilayah Rawan Banjir berbasis SIG di Palopo', 'Palopo', 'rejected'),
  (9, 'Pemetaan Wilayah Rawan Banjir berbasis SIG di Palopo', 'Palopo', 'draft')
) samples(n, title, location, status);

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);

create temporary table similarity_result as
select public.get_proposal_title_similarity('a4000000-0000-4000-8000-000000000003') as result;

select is((select result->>'archive_count' from similarity_result), '4', 'Archive includes approved and completed titles across terms');
select is((select result->'matches'->0->>'score' from similarity_result), '100', 'Normalized exact title ranks first with 100%');
select is((select result->'matches'->0->>'period_label' from similarity_result), '2097/2098 Genap', 'Results include the actual archive period');
select ok(exists (
  select 1 from similarity_result, jsonb_array_elements(result->'matches') match
  where match->>'proposal_id' = 'a4000000-0000-4000-8000-000000000005'
    and (match->>'score')::integer between 55 and 99
    and match->>'location_relation' = 'different' and jsonb_array_length(match->'matched_terms') > 0
), 'SIG and the full term match across research locations with shared keyword evidence');
select ok(exists (
  select 1 from similarity_result, jsonb_array_elements(result->'matches') match
  where match->>'proposal_id' = 'a4000000-0000-4000-8000-000000000006'
    and (match->>'score')::integer between 55 and 99
), 'A typographical error still returns a usable match');
select is((select jsonb_array_length(result->'matches') from similarity_result), 3,
  'Same location alone, rejected and draft titles are excluded from results');

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
select is(public.get_proposal_title_similarity('a4000000-0000-4000-8000-000000000004')->>'archive_count', '3',
  'Admin can read an approved title and the target itself is excluded');
select throws_ok($$select public.get_proposal_title_similarity('a4000000-0000-4000-8000-000000000003')$$,
  '42501', 'Pengajuan tidak tersedia untuk pemeriksaan kemiripan.', 'Admin cannot inspect unapproved titles');

select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
select throws_ok($$select public.get_proposal_title_similarity('a4000000-0000-4000-8000-000000000003')$$,
  '42501', 'Akses pemeriksaan kemiripan ditolak.', 'Students cannot read similarity even for their own proposal');
reset role;
select ok(not has_function_privilege('anon', 'public.get_proposal_title_similarity(uuid)', 'execute'),
  'Anonymous callers have no execute grant');

select set_config('request.jwt.claim.role', 'service_role', true);
select set_config('request.jwt.claim.sub', '', true);
insert into public.proposals (client_id, student_id, academic_period_id, concentration, proposed_title, research_location, status)
select gen_random_uuid(), ('a1000000-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid,
       'a3000000-0000-4000-8000-000000000002', 'sig',
       'Pemetaan Wilayah Rawan Banjir berbasis SIG di Palopo', 'Palopo', 'approved'
from generate_series(10, 14) i;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
select is(jsonb_array_length(public.get_proposal_title_similarity('a4000000-0000-4000-8000-000000000003')->'matches'),
  5, 'Results are capped at five candidates');
select is(public.get_proposal_title_similarity('a4000000-0000-4000-8000-000000000003')->>'archive_count', '9',
  'The next check sees the newly approved titles');

select * from finish();
rollback;
