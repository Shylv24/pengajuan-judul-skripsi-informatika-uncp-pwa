-- Align onboarding cohort cutoff with the stored min_semester rule even when
-- the proposal eligibility toggle is inactive, allow NIM-registered students
-- to complete their initial academic profile once, and close direct client
-- profile writes to nim / google_email / email.

create or replace function public.get_student_onboarding_cohorts()
returns table (
  academic_period_id uuid,
  period_label text,
  minimum_semester integer,
  maximum_semester integer,
  cohort_year integer,
  estimated_semester integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with calendar as (
    select
      p.id,
      y.label || case p.term when 'ganjil' then ' Ganjil' else ' Genap' end as period_label,
      substring(btrim(y.label) from '^([0-9]{4})([[:space:]]*[/–-][[:space:]]*[0-9]{4})?$')::integer as start_year,
      case p.term when 'ganjil' then 1 else 2 end as term_number,
      greatest(
        1,
        coalesce(
          case when btrim(r.rule_value) ~ '^[0-9]+$' then btrim(r.rule_value)::integer end,
          1
        )
      ) as minimum_semester,
      14 as maximum_semester
    from public.academic_periods p
    join public.academic_years y on y.id = p.academic_year_id
    left join public.eligibility_rules r on r.rule_key = 'min_semester'
    where p.is_current and auth.uid() is not null
  ), cohorts as (
    select
      c.id, c.period_label, c.minimum_semester, c.maximum_semester, y.cohort_year,
      (c.start_year - y.cohort_year) * 2 + c.term_number as estimated_semester
    from calendar c
    cross join lateral generate_series(2000, least(c.start_year, 2100)) y(cohort_year)
    where c.start_year is not null
  )
  select id, period_label, minimum_semester, maximum_semester, cohort_year, estimated_semester
  from cohorts
  where estimated_semester between minimum_semester and maximum_semester
  order by cohort_year desc;
$$;

revoke all on function public.get_student_onboarding_cohorts() from public, anon;
grant execute on function public.get_student_onboarding_cohorts() to authenticated;

-- Update Google onboarding RPC to set the transaction-local marker and
-- updated_at consistently with NIM academic onboarding.
create or replace function public.complete_google_student_academic_profile(
  p_nim text,
  p_phone text,
  p_full_name text,
  p_concentration public.concentration,
  p_cohort_year integer,
  p_period_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  select * into v_profile from public.profiles where id = auth.uid() for update;
  if not found or v_profile.role is distinct from 'student' then
    raise exception 'Hanya mahasiswa yang dapat melengkapi profil Google';
  end if;

  if p_concentration is null or p_cohort_year is null then
    raise exception 'Pilih konsentrasi dan angkatan.';
  end if;

  if (v_profile.concentration is not null and v_profile.concentration <> p_concentration)
    or (v_profile.cohort_year is not null and v_profile.cohort_year <> p_cohort_year)
    or (v_profile.nim is not null and (
      v_profile.nim is distinct from upper(btrim(p_nim))
      or v_profile.concentration is distinct from p_concentration
      or v_profile.cohort_year is distinct from p_cohort_year
    ))
  then
    raise exception 'Data sudah tercatat. Hubungi Admin Prodi untuk mengubahnya.';
  end if;

  if v_profile.cohort_year is null then
    if p_period_id is null or p_period_id is distinct from (
      select id from public.academic_periods where is_current
    ) then
      raise exception 'Periode akademik aktif berubah. Pilih ulang angkatan.';
    end if;

    if not exists (
      select 1 from public.get_student_onboarding_cohorts() cohort
      where cohort.academic_period_id = p_period_id and cohort.cohort_year = p_cohort_year
    ) then
      raise exception 'Angkatan tidak memenuhi batas semester pada periode aktif.';
    end if;
  end if;

  perform set_config('app.student_academic_onboarding_rpc', 'on', true);

  if v_profile.concentration is null or v_profile.cohort_year is null then
    update public.profiles
      set
        concentration = coalesce(v_profile.concentration, p_concentration),
        cohort_year = coalesce(v_profile.cohort_year, p_cohort_year),
        updated_at = now()
      where id = v_profile.id;
  end if;

  perform public.complete_google_student_profile(p_nim, p_phone, p_full_name);
end;
$$;

revoke all on function public.complete_google_student_academic_profile(text, text, text, public.concentration, integer, uuid) from public, anon;
grant execute on function public.complete_google_student_academic_profile(text, text, text, public.concentration, integer, uuid) to authenticated;

-- Revoke direct client execution of the legacy 3-argument Google onboarding RPC
-- so Google users cannot bypass required concentration and cohort validation.
revoke all on function public.complete_google_student_profile(text, text, text) from public, anon, authenticated;

-- Complete initial academic profile (concentration & cohort) for students who
-- already have a NIM (e.g. registered via NIM + password).
create or replace function public.complete_student_academic_profile(
  p_concentration public.concentration,
  p_cohort_year integer,
  p_period_id uuid,
  p_full_name text default null,
  p_phone text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_name text := nullif(btrim(coalesce(p_full_name, '')), '');
  v_phone text := nullif(btrim(coalesce(p_phone, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  select * into v_profile from public.profiles where id = auth.uid() for update;
  if not found or v_profile.role is distinct from 'student' then
    raise exception 'Hanya mahasiswa yang dapat melengkapi profil akademik';
  end if;

  if v_profile.nim is null then
    raise exception 'NIM belum tercatat. Lengkapi pendaftaran Google terlebih dahulu.';
  end if;

  if p_concentration is null or p_cohort_year is null then
    raise exception 'Pilih konsentrasi dan angkatan.';
  end if;

  if (v_profile.concentration is not null and v_profile.concentration <> p_concentration)
    or (v_profile.cohort_year is not null and v_profile.cohort_year <> p_cohort_year)
  then
    raise exception 'Data sudah tercatat. Hubungi Admin Prodi untuk mengubahnya.';
  end if;

  if v_profile.cohort_year is null then
    if p_period_id is null or p_period_id is distinct from (
      select id from public.academic_periods where is_current
    ) then
      raise exception 'Periode akademik aktif berubah. Pilih ulang angkatan.';
    end if;

    if not exists (
      select 1 from public.get_student_onboarding_cohorts() cohort
      where cohort.academic_period_id = p_period_id and cohort.cohort_year = p_cohort_year
    ) then
      raise exception 'Angkatan tidak memenuhi batas semester pada periode aktif.';
    end if;
  end if;

  perform set_config('app.student_academic_onboarding_rpc', 'on', true);

  update public.profiles
    set
      concentration = coalesce(v_profile.concentration, p_concentration),
      cohort_year = coalesce(v_profile.cohort_year, p_cohort_year),
      full_name = coalesce(v_name, full_name),
      phone = coalesce(v_phone, phone),
      updated_at = now()
    where id = v_profile.id;
end;
$$;

revoke all on function public.complete_student_academic_profile(public.concentration, integer, uuid, text, text) from public, anon;
grant execute on function public.complete_student_academic_profile(public.concentration, integer, uuid, text, text) to authenticated;

-- Block direct client updates to nim, google_email, email, and academic/
-- eligibility fields; permit initial NULL -> non-null academic fills only from
-- the two trusted onboarding RPCs with the transaction-local marker set.
create or replace function public.guard_student_profile_fields()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is distinct from old.id then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if new.nim is distinct from old.nim then
    if old.nim is not null or current_user <> (
      select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
      where oid = 'public.complete_google_student_profile(text,text,text)'::regprocedure
    ) then
      raise exception 'Mahasiswa tidak dapat mengubah NIM sendiri';
    end if;
  end if;

  if new.google_email is distinct from old.google_email then
    if old.google_email is not null or current_user not in (
      select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
      where oid in (
        'public.complete_google_student_profile(text,text,text)'::regprocedure,
        'public.sync_google_email_from_identity()'::regprocedure,
        'public.sync_google_email_on_identity_change()'::regprocedure
      )
    ) then
      raise exception 'Mahasiswa tidak dapat mengubah Gmail yang sudah terhubung';
    end if;
  end if;

  if new.email is distinct from old.email and current_user <> (
    select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
    where oid = 'public.complete_google_student_profile(text,text,text)'::regprocedure
  ) then
    raise exception 'Mahasiswa tidak dapat mengubah email sendiri';
  end if;

  if new.role is distinct from old.role
    or new.total_sks is distinct from old.total_sks
    or new.current_semester is distinct from old.current_semester
    or new.pdk_completed is distinct from old.pdk_completed
    or new.is_registered_current_semester is distinct from old.is_registered_current_semester
    or new.student_status is distinct from old.student_status
    or new.eligibility_verified_at is distinct from old.eligibility_verified_at
  then
    raise exception 'Mahasiswa tidak dapat mengubah data kelayakan sendiri';
  end if;

  if (new.concentration is distinct from old.concentration or new.cohort_year is distinct from old.cohort_year)
    and not (
      old.role = 'student'
      and (old.concentration is null or new.concentration is not distinct from old.concentration)
      and (old.cohort_year is null or new.cohort_year is not distinct from old.cohort_year)
      and coalesce(current_setting('app.student_academic_onboarding_rpc', true), '') = 'on'
      and (
        (
          old.nim is null
          and current_user = (
            select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
            where oid = 'public.complete_google_student_academic_profile(text,text,text,public.concentration,integer,uuid)'::regprocedure
          )
        )
        or (
          old.nim is not null
          and current_user = (
            select pg_catalog.pg_get_userbyid(proowner) from pg_catalog.pg_proc
            where oid = 'public.complete_student_academic_profile(public.concentration,integer,uuid,text,text)'::regprocedure
          )
        )
      )
    )
  then
    raise exception 'Mahasiswa tidak dapat mengubah data kelayakan sendiri';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_student_profile_fields() from public, anon, authenticated;
notify pgrst, 'reload schema';
