-- =====================================================================
-- 0041: Comprehensive full-stack audit DB hardening.
--
-- Closes:
--   DB-P0-1  Student writes to staff-owned proposal columns + audit erasure
--   DB-P0-3  SQL 3VL (NULL <> ...) authorization checks in SECURITY DEFINER RPCs
--   DB-P1-1  5 leaked anon/PUBLIC function EXECUTE privileges
--   DB-P1-2  handle_new_user() non-Google google_email squatting + staff ghosts
--   DB-P1-3  ADR-006 update bypass & missing approved/completed unique index
--   DB-P1-4  Semester rollover registration flag + historical payment import
--   DB-P1-5  Missing FOR UPDATE locks & supervisor assignment validation
--   DB-P1-6  revision_required -> draft downgrade + approval_logs cascade delete
--   BE-P1-2  Shared-device push subscription reassignment RPC
--   BE-P1-4  Atomic review_eligibility_verification RPC
--   DB-P2-2  service_role wrapper failures (search_students / admin_dashboard_stats)
--   DB-P2-3  10 TO PUBLIC RLS policies, audit log forgery, Kaprodi over-read
--   DB-P2-4  Blocking staff FKs + missing hot-query indexes
--   DB-P2-5  guides bucket limits, eligibility_rules internal-key guard,
--            guard_role_change empty-string JSON cast, safe integer casts
--   DB-P2-6  list_google_identity_issues / resolve_google_identity fixes
--   DB-P3-1  Drop 6 redundant duplicate indexes
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Proposals: block student forgery of staff/metadata columns and
--    prevent revision_required -> draft deletion of approval_logs.
-- ---------------------------------------------------------------------
create or replace function public.guard_proposal_status_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role;
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  select role into v_role from public.profiles where id = auth.uid();
  if v_role is distinct from 'student' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'draft' then
      raise exception 'Mahasiswa hanya dapat membuat proposal berstatus draft';
    end if;
    if new.supervisor_1_id is not null
      or new.supervisor_2_id is not null
      or new.approved_by is not null
      or new.approved_at is not null
      or new.submission_stage is not null
      or new.revision_notes is not null
      or new.submitted_at is not null
    then
      raise exception 'Mahasiswa tidak dapat mengisi kolom keputusan atau pembimbing';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if not (old.status in ('draft', 'revision_required') and new.status = 'submitted') then
      raise exception 'Transisi status proposal tidak diizinkan untuk mahasiswa';
    end if;
  end if;

  if new.student_id is distinct from old.student_id
    or new.client_id is distinct from old.client_id
    or new.academic_period_id is distinct from old.academic_period_id
    or new.academic_year_id is distinct from old.academic_year_id
    or new.supervisor_1_id is distinct from old.supervisor_1_id
    or new.supervisor_2_id is distinct from old.supervisor_2_id
    or new.approved_by is distinct from old.approved_by
    or new.approved_at is distinct from old.approved_at
    or new.submission_stage is distinct from old.submission_stage
    or new.revision_notes is distinct from old.revision_notes
    or new.created_at is distinct from old.created_at
    or (new.status is not distinct from old.status and new.submitted_at is distinct from old.submitted_at)
  then
    raise exception 'Mahasiswa tidak dapat mengubah metadata, keputusan, atau pembimbing proposal';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_proposal_status_transition() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2) ADR-006: enforce one non-rejected proposal per student per period,
--    current-period insert, completed onboarding, and optional min_words.
-- ---------------------------------------------------------------------
drop index if exists public.one_active_proposal_per_period;
drop index if exists public.one_non_rejected_proposal_per_period;
create unique index one_non_rejected_proposal_per_period
  on public.proposals (student_id, academic_period_id)
  where status <> 'rejected';

create or replace function public.enforce_proposal_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ok boolean;
  v_reason text;
  v_field record;
  v_text text;
  v_words integer;
  v_ref_count integer;
  v_current_period uuid;
  v_year_id uuid;
  v_student profiles%rowtype;
begin
  v_current_period := public.current_academic_period_id();

  if tg_op = 'INSERT' then
    if coalesce(auth.role(), '') <> 'service_role' then
      if v_current_period is null then
        raise exception 'Semester berjalan belum diatur. Hubungi admin prodi.';
      end if;
      if new.academic_period_id is not null and new.academic_period_id is distinct from v_current_period then
        raise exception 'Pengajuan hanya dapat dibuat pada semester berjalan';
      end if;
      new.academic_period_id := v_current_period;
    elsif new.academic_period_id is null then
      if v_current_period is null then
        raise exception 'Semester berjalan belum diatur. Hubungi admin prodi.';
      end if;
      new.academic_period_id := v_current_period;
    end if;

    select academic_year_id into v_year_id
    from public.academic_periods
    where id = new.academic_period_id;

    if v_year_id is null then
      raise exception 'Periode akademik tidak valid';
    end if;

    new.academic_year_id := v_year_id;

    if exists (
      select 1 from public.proposals
      where student_id = new.student_id
        and academic_period_id = new.academic_period_id
        and status in ('approved', 'completed')
    ) then
      raise exception 'Anda sudah memiliki judul yang disetujui pada semester ini';
    end if;

    new.updated_at := now();
    return new;
  end if;

  if new.academic_period_id is null and old.academic_period_id is not null then
    new.academic_period_id := old.academic_period_id;
  end if;

  if new.academic_period_id is not null and (
    new.academic_year_id is null or new.academic_period_id is distinct from old.academic_period_id
  ) then
    select academic_year_id into v_year_id
    from public.academic_periods
    where id = new.academic_period_id;
    if v_year_id is not null then
      new.academic_year_id := v_year_id;
    end if;
  end if;

  new.updated_at := now();

  if new.status = 'submitted' and old.status in ('draft', 'revision_required') then
    if new.academic_period_id is distinct from v_current_period then
      raise exception 'Pengajuan hanya dapat dikirim pada semester berjalan';
    end if;

    select * into v_student from public.profiles where id = new.student_id;
    if not found or v_student.nim is null or v_student.concentration is null or v_student.cohort_year is null then
      raise exception 'Lengkapi profil akademik (NIM, konsentrasi, dan angkatan) terlebih dahulu';
    end if;

    select ok, reason into v_ok, v_reason
      from public.check_student_eligibility(new.student_id);
    if not v_ok then
      raise exception 'Tidak dapat mengirim: %', v_reason;
    end if;

    if not public.is_submission_day_open() then
      raise exception 'Pengajuan hanya dibuka pada hari yang ditentukan prodi';
    end if;

    for v_field in
      select * from public.form_fields
      where is_active = true
      order by sort_order
    loop
      if v_field.field_type = 'references' then
        select count(*) into v_ref_count
          from public.proposal_references
         where proposal_id = new.id;
        if v_field.required and coalesce(v_field.min_count, 0) > 0
           and v_ref_count < v_field.min_count then
          raise exception '% minimal % item (saat ini %)',
            v_field.label, v_field.min_count, v_ref_count;
        end if;
        continue;
      end if;

      if v_field.storage_kind = 'proposal_column' then
        v_text := case v_field.proposal_column
          when 'problem_statement' then new.problem_statement
          when 'proposed_solution' then new.proposed_solution
          when 'proposed_title' then new.proposed_title
          when 'research_theme' then new.research_theme
          when 'research_location' then new.research_location
          else ''
        end;
      else
        v_text := coalesce(new.extra_answers ->> v_field.field_key, '');
      end if;

      if v_field.required and length(trim(coalesce(v_text, ''))) = 0 then
        raise exception '% wajib diisi', v_field.label;
      end if;

      if v_field.min_words is not null and v_field.min_words > 0
         and (v_field.required or length(trim(coalesce(v_text, ''))) > 0) then
        v_words := public.word_count(coalesce(v_text, ''));
        if v_words < v_field.min_words then
          raise exception '% minimal % kata (saat ini %)',
            v_field.label, v_field.min_words, v_words;
        end if;
      end if;
    end loop;

    new.submitted_at := now();
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_proposal_rules() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3) 3VL NULL-safe authz + FOR UPDATE row locks in proposal RPCs.
-- ---------------------------------------------------------------------
create or replace function public.decide_proposal(
  p_proposal_id uuid,
  p_status text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role;
  v_old proposals%rowtype;
  v_new proposals%rowtype;
begin
  if auth.uid() is null then
    raise exception 'forbidden';
  end if;

  select role into v_role from public.profiles where id = auth.uid();
  if v_role is distinct from 'kaprodi' then
    raise exception 'forbidden';
  end if;

  if p_status is null or p_status not in ('approved', 'revision_required', 'rejected') then
    raise exception 'status tidak valid';
  end if;

  perform set_config('app.proposal_status_rpc', 'on', true);

  select * into v_old from public.proposals where id = p_proposal_id for update;
  if not found then
    raise exception 'proposal tidak ditemukan';
  end if;

  if v_old.status not in ('submitted', 'under_review') then
    raise exception 'Transisi dari status % tidak diizinkan', v_old.status;
  end if;

  update public.proposals
  set status = p_status::proposal_status,
      revision_notes = case
        when p_status in ('revision_required', 'rejected') then p_notes
        else revision_notes
      end,
      approved_by = case when p_status = 'approved' then auth.uid() else approved_by end,
      approved_at = case when p_status = 'approved' then now() else approved_at end,
      supervisor_1_id = case when p_status = 'approved' then null else supervisor_1_id end,
      supervisor_2_id = case when p_status = 'approved' then null else supervisor_2_id end,
      updated_at = now()
  where id = p_proposal_id
    and status in ('submitted', 'under_review')
  returning * into v_new;

  if not found then
    raise exception 'Status proposal berubah secara bersamaan. Muat ulang halaman.';
  end if;

  insert into public.approval_logs (proposal_id, actor_id, action, notes)
  values (p_proposal_id, auth.uid(), p_status, p_notes);

  return row_to_json(v_new)::jsonb;
end;
$$;

revoke all on function public.decide_proposal(uuid, text, text) from public, anon;
grant execute on function public.decide_proposal(uuid, text, text) to authenticated;

create or replace function public.assign_proposal_supervisors(
  p_proposal_id uuid,
  p_supervisor_1_id uuid,
  p_supervisor_2_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role;
  v_old proposals%rowtype;
  v_new proposals%rowtype;
  v_status proposal_status;
begin
  if auth.uid() is null then
    raise exception 'forbidden';
  end if;

  select role into v_role from public.profiles where id = auth.uid();
  if v_role is distinct from 'admin' then
    raise exception 'forbidden';
  end if;

  if p_supervisor_1_id is null then
    raise exception 'Pembimbing I wajib dipilih';
  end if;

  if p_supervisor_2_id is not null and p_supervisor_1_id = p_supervisor_2_id then
    raise exception 'Pembimbing I dan Pembimbing II tidak boleh dosen yang sama';
  end if;

  perform set_config('app.proposal_status_rpc', 'on', true);

  select * into v_old from public.proposals where id = p_proposal_id for update;
  if not found then
    raise exception 'proposal tidak ditemukan';
  end if;

  if v_old.status not in ('approved', 'completed') then
    raise exception 'Penugasan pembimbing hanya untuk judul yang sudah disetujui';
  end if;

  if p_supervisor_1_id is distinct from v_old.supervisor_1_id and not exists (
    select 1 from public.supervisors where id = p_supervisor_1_id and is_active = true
  ) then
    raise exception 'Dosen Pembimbing I tidak ditemukan atau nonaktif';
  end if;

  if p_supervisor_2_id is not null
     and p_supervisor_2_id is distinct from v_old.supervisor_2_id
     and not exists (
       select 1 from public.supervisors where id = p_supervisor_2_id and is_active = true
     )
  then
    raise exception 'Dosen Pembimbing II tidak ditemukan atau nonaktif';
  end if;

  v_status := case
    when p_supervisor_1_id is not null and p_supervisor_2_id is not null then 'completed'
    else 'approved'
  end;

  update public.proposals
  set supervisor_1_id = p_supervisor_1_id,
      supervisor_2_id = p_supervisor_2_id,
      status = v_status,
      updated_at = now()
  where id = p_proposal_id
    and status in ('approved', 'completed')
  returning * into v_new;

  insert into public.approval_logs (proposal_id, actor_id, action, notes)
  values (
    p_proposal_id,
    auth.uid(),
    'assigned_supervisors',
    case when v_status = 'completed'
      then 'Pembimbing I & II ditetapkan; status selesai.'
      else 'Pembimbing I ditetapkan (Pembimbing II belum).'
    end
  );

  return row_to_json(v_new)::jsonb;
end;
$$;

revoke all on function public.assign_proposal_supervisors(uuid, uuid, uuid) from public, anon;
grant execute on function public.assign_proposal_supervisors(uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 4) Atomic Admin verification review RPC & Push subscription upsert RPC.
-- ---------------------------------------------------------------------
create or replace function public.review_eligibility_verification(
  p_request_id uuid,
  p_status text,
  p_admin_note text default null,
  p_nim text default null,
  p_phone text default null,
  p_cohort_year integer default null,
  p_concentration public.concentration default null,
  p_total_sks integer default null,
  p_current_semester integer default null,
  p_pdk_completed boolean default null,
  p_is_registered_current_semester boolean default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.eligibility_verification_requests%rowtype;
  v_now timestamptz := now();
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Hanya admin yang dapat meninjau permintaan verifikasi';
  end if;

  if p_status is null or p_status not in ('approved', 'rejected') then
    raise exception 'Status verifikasi tidak valid';
  end if;

  select * into v_req
  from public.eligibility_verification_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Permintaan verifikasi tidak ditemukan';
  end if;

  if v_req.status is distinct from 'pending' then
    raise exception 'Permintaan verifikasi sudah diproses sebelumnya';
  end if;

  if p_status = 'approved' then
    update public.profiles
    set
      nim = nullif(upper(btrim(coalesce(p_nim, ''))), ''),
      phone = nullif(btrim(coalesce(p_phone, '')), ''),
      cohort_year = p_cohort_year,
      concentration = p_concentration,
      total_sks = coalesce(p_total_sks, total_sks),
      current_semester = coalesce(p_current_semester, current_semester),
      pdk_completed = coalesce(p_pdk_completed, pdk_completed),
      is_registered_current_semester = coalesce(p_is_registered_current_semester, is_registered_current_semester),
      eligibility_verified_at = v_now,
      updated_at = v_now
    where id = v_req.student_id
      and role = 'student';
  end if;

  update public.eligibility_verification_requests
  set
    status = p_status::public.verification_request_status,
    admin_note = nullif(btrim(coalesce(p_admin_note, '')), ''),
    reviewed_by = auth.uid(),
    reviewed_at = v_now,
    updated_at = v_now
  where id = v_req.id;
end;
$$;

revoke all on function public.review_eligibility_verification(uuid, text, text, text, text, integer, public.concentration, integer, integer, boolean, boolean) from public, anon;
grant execute on function public.review_eligibility_verification(uuid, text, text, text, text, integer, public.concentration, integer, integer, boolean, boolean) to authenticated;

create or replace function public.upsert_my_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth_key text,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  if nullif(btrim(coalesce(p_endpoint, '')), '') is null
     or nullif(btrim(coalesce(p_p256dh, '')), '') is null
     or nullif(btrim(coalesce(p_auth_key, '')), '') is null
  then
    raise exception 'Data langganan push tidak valid';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key, user_agent)
  values (auth.uid(), btrim(p_endpoint), btrim(p_p256dh), btrim(p_auth_key), left(coalesce(p_user_agent, ''), 200))
  on conflict (endpoint) do update
  set
    user_id = excluded.user_id,
    p256dh = excluded.p256dh,
    auth_key = excluded.auth_key,
    user_agent = excluded.user_agent;
end;
$$;

revoke all on function public.upsert_my_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.upsert_my_push_subscription(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5) Semester rollover & historical payment import fixes.
-- ---------------------------------------------------------------------
create or replace function public.import_payments(
  p_records jsonb,
  p_period_id uuid,
  p_file_name text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_import_id uuid := gen_random_uuid();
  v_rec jsonb;
  v_raw_nim text;
  v_nim text;
  v_paid_at timestamptz;
  v_student_id uuid;
  v_match_count integer := 0;
  v_insert_count integer := 0;
  v_update_count integer := 0;
  v_unmatched text[] := '{}';
  v_auto_approved integer := 0;
  v_req_id uuid;
  v_existing integer;
  v_elig_ok boolean;
  v_elig_reason text;
  v_is_current_period boolean;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat melakukan import pembayaran';
  end if;

  if p_period_id is null or not exists (
    select 1 from public.academic_periods where id = p_period_id
  ) then
    raise exception 'Periode akademik tidak valid';
  end if;

  if p_records is null or jsonb_typeof(p_records) <> 'array' then
    raise exception 'p_records harus array JSON';
  end if;

  if jsonb_array_length(p_records) = 0 then
    raise exception 'File import kosong';
  end if;

  if jsonb_array_length(p_records) > 5000 then
    raise exception 'Maksimal 5000 baris per import pembayaran';
  end if;

  if not exists (
    select 1
    from jsonb_array_elements(p_records) e
    where nullif(upper(trim(coalesce(e->>'nim', ''))), '') is not null
  ) then
    raise exception 'File tidak memiliki kolom nim yang valid';
  end if;

  v_is_current_period := (p_period_id = public.current_academic_period_id());

  insert into public.payment_imports (id, imported_by, academic_period_id, file_name, row_count)
  values (v_import_id, auth.uid(), p_period_id, coalesce(p_file_name, ''), jsonb_array_length(p_records));

  for v_rec in select * from jsonb_array_elements(p_records) loop
    v_raw_nim := coalesce(v_rec->>'nim', '');
    v_nim := upper(trim(v_raw_nim));

    if v_nim = '' then
      v_unmatched := array_append(v_unmatched, nullif(v_raw_nim, ''));
      continue;
    end if;

    select id into v_student_id
    from public.profiles
    where nim = v_nim and role = 'student';
    if not found then
      v_unmatched := array_append(v_unmatched, v_nim);
      continue;
    end if;

    v_match_count := v_match_count + 1;

    begin
      v_paid_at := coalesce((v_rec->>'paid_at')::timestamptz, now());
    exception when others then
      v_paid_at := now();
    end;

    select count(*) into v_existing
      from public.payment_records
      where nim = v_nim and academic_period_id = p_period_id;
    if v_existing > 0 then
      v_update_count := v_update_count + 1;
    else
      v_insert_count := v_insert_count + 1;
    end if;

    insert into public.payment_records (nim, academic_period_id, import_id, paid_at)
    values (v_nim, p_period_id, v_import_id, v_paid_at)
    on conflict (nim, academic_period_id)
    do update set paid_at = excluded.paid_at,
                   import_id = excluded.import_id;

    -- Only mutate current-semester registration and auto-approve pending
    -- verification requests when importing for the active academic period.
    if v_is_current_period then
      update public.profiles
        set is_registered_current_semester = true, updated_at = now()
        where id = v_student_id
          and is_registered_current_semester is distinct from true;

      select id into v_req_id
        from public.eligibility_verification_requests
        where student_id = v_student_id and status = 'pending'
        order by created_at asc
        limit 1
        for update skip locked;

      if v_req_id is not null then
        select ok, reason into v_elig_ok, v_elig_reason
          from public.check_student_eligibility(v_student_id);
        if v_elig_ok then
          update public.eligibility_verification_requests
            set status = 'approved',
                admin_note = 'Auto-approve dari import pembayaran',
                reviewed_by = auth.uid(),
                reviewed_at = now(),
                updated_at = now()
            where id = v_req_id
              and status = 'pending';
          if found then
            update public.profiles
              set eligibility_verified_at = now(), updated_at = now()
              where id = v_student_id;
            v_auto_approved := v_auto_approved + 1;
          end if;
        end if;
      end if;
    end if;
  end loop;

  update public.payment_imports
    set matched_count = v_match_count,
        unmatched_count = coalesce(array_length(v_unmatched, 1), 0),
        auto_approved_count = v_auto_approved
    where id = v_import_id;

  return jsonb_build_object(
    'importId', v_import_id,
    'rowCount', jsonb_array_length(p_records),
    'inserted', v_insert_count,
    'updated', v_update_count,
    'matched', v_match_count,
    'unmatchedCount', coalesce(array_length(v_unmatched, 1), 0),
    'unmatchedNims', to_jsonb(v_unmatched),
    'autoApproved', v_auto_approved
  );
end;
$$;

revoke all on function public.import_payments(jsonb, uuid, text) from public, anon;
grant execute on function public.import_payments(jsonb, uuid, text) to authenticated;

create or replace function public.set_current_academic_period(p_period_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year_id uuid;
  v_prev_period_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengatur semester berjalan';
  end if;

  select academic_year_id into v_year_id
  from public.academic_periods
  where id = p_period_id
  for update;

  if not found then
    raise exception 'Periode akademik tidak ditemukan';
  end if;

  select id into v_prev_period_id
  from public.academic_periods
  where is_current = true
  for update;

  update public.academic_periods
  set is_current = false
  where is_current = true;

  update public.academic_periods
  set is_current = true
  where id = p_period_id;

  update public.academic_years
  set is_current = false
  where is_current = true;

  update public.academic_years
  set is_current = true
  where id = v_year_id;

  -- When rolling over to a different period, sync student current-semester
  -- registration against payment_records of the newly active period so prior
  -- semester flags never leak into the new semester.
  if v_prev_period_id is distinct from p_period_id then
    update public.profiles p
    set
      is_registered_current_semester = (
        p.nim is not null and exists (
          select 1 from public.payment_records pr
          where pr.academic_period_id = p_period_id
            and pr.nim = p.nim
        )
      ),
      updated_at = now()
    where p.role = 'student';
  end if;
end;
$$;

revoke all on function public.set_current_academic_period(uuid) from public, anon;
grant execute on function public.set_current_academic_period(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6) Harden handle_new_user, is_synthetic_student_email, guard_role_change,
--    check_student_eligibility, check_nim_available, and identity RPCs.
-- ---------------------------------------------------------------------
create or replace function public.is_synthetic_student_email(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(trim(coalesce(p_email, ''))) like '%@student.uncp.ac.id';
$$;

revoke all on function public.is_synthetic_student_email(text) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role := 'student';
  v_google text;
  v_nim text;
  v_phone text;
begin
  -- Only bind google_email when the signup actually came from Google OAuth;
  -- regular email/password signups must not squat arbitrary Gmail addresses.
  v_google := case
    when coalesce(new.raw_app_meta_data ->> 'provider', '') = 'google'
      and not public.is_synthetic_student_email(new.email)
      then lower(trim(new.email))
    else null
  end;

  v_nim := nullif(upper(trim(coalesce(new.raw_user_meta_data ->> 'nim', ''))), '');
  v_phone := nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), '');

  insert into public.profiles (id, email, full_name, nim, phone, role, google_email)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    v_nim,
    v_phone,
    v_role,
    v_google
  )
  on conflict (id) do update set
    full_name = coalesce(nullif(excluded.full_name, ''), profiles.full_name),
    email = coalesce(excluded.email, profiles.email),
    nim = coalesce(excluded.nim, profiles.nim),
    phone = coalesce(excluded.phone, profiles.phone),
    google_email = coalesce(excluded.google_email, profiles.google_email),
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Remove stale google_email values previously populated on staff profiles.
update public.profiles
set google_email = null, updated_at = now()
where role <> 'student' and google_email is not null;

create or replace function public.guard_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text;
  v_claims_raw text;
  v_is_service_role boolean;
begin
  v_claims_raw := nullif(btrim(coalesce(current_setting('request.jwt.claims', true), '')), '');
  v_jwt_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    case when v_claims_raw is not null then nullif(v_claims_raw::jsonb ->> 'role', '') else null end,
    auth.role()
  );

  v_is_service_role := (
    current_user = 'service_role' or
    session_user = 'service_role' or
    coalesce(current_setting('role', true), '') = 'service_role' or
    coalesce(v_jwt_role, '') = 'service_role'
  );

  if new.role is distinct from old.role and not public.is_admin() and not v_is_service_role then
    raise exception 'Hanya admin yang dapat mengubah role';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_role_change() from public, anon, authenticated;

create or replace function public.check_student_eligibility(p_student uuid)
returns table (ok boolean, reason text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  p profiles%rowtype;
  v_min_sks integer;
  v_min_sem integer;
  v_req_pdk boolean;
  v_req_reg boolean;
  v_use_payment boolean;
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if auth.uid() is not null and p_student is distinct from auth.uid() and not public.is_staff() then
    raise exception 'forbidden';
  end if;

  select * into p from public.profiles where id = p_student;
  if not found then
    return query select false, 'Profil mahasiswa tidak ditemukan'; return;
  end if;

  select case when btrim(rule_value) ~ '^[0-9]+$' then btrim(rule_value)::int else 0 end
    into v_min_sks
    from public.eligibility_rules where rule_key = 'min_sks' and is_active;
  select case when btrim(rule_value) ~ '^[0-9]+$' then btrim(rule_value)::int else 0 end
    into v_min_sem
    from public.eligibility_rules where rule_key = 'min_semester' and is_active;
  select exists(
    select 1 from public.eligibility_rules where rule_key = 'require_pdk' and is_active
  ) into v_req_pdk;
  select exists(
    select 1 from public.eligibility_rules where rule_key = 'require_registration' and is_active
  ) into v_req_reg;
  select exists(
    select 1 from public.eligibility_rules where rule_key = 'use_payment_import' and is_active
  ) into v_use_payment;

  if v_min_sks is not null and p.total_sks < v_min_sks then
    return query select false, format('SKS %s/%s belum memenuhi syarat', p.total_sks, v_min_sks); return;
  end if;
  if v_min_sem is not null and p.current_semester < v_min_sem then
    return query select false, format('Semester %s — minimal semester %s', p.current_semester, v_min_sem); return;
  end if;
  if v_req_pdk and not p.pdk_completed then
    return query select false, 'Praktek Dunia Kerja (PDK) belum selesai'; return;
  end if;

  if v_req_reg then
    if v_use_payment and p.nim is not null then
      if not exists (
        select 1
        from public.payment_records pr
        join public.academic_periods ap on ap.id = pr.academic_period_id
        where ap.is_current
          and pr.nim = p.nim
      ) and not p.is_registered_current_semester then
        return query select false, 'Belum ada data pembayaran registrasi semester aktif'; return;
      end if;
    elsif not p.is_registered_current_semester then
      return query select false, 'Belum registrasi semester aktif'; return;
    end if;
  end if;

  return query select true, 'Memenuhi syarat';
end;
$$;

revoke all on function public.check_student_eligibility(uuid) from public, anon;
grant execute on function public.check_student_eligibility(uuid) to authenticated, service_role;

create or replace function public.check_nim_available(p_nim text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    nullif(upper(trim(coalesce(p_nim, ''))), '') is not null
    and not exists (
      select 1 from public.profiles
      where nim = upper(trim(p_nim))
    );
$$;

create or replace function public.request_eligibility_verification(p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing uuid;
  v_id uuid;
begin
  if auth.uid() is null or public.my_role() is distinct from 'student' then
    raise exception 'Hanya mahasiswa yang dapat mengajukan verifikasi';
  end if;

  select id into v_existing
  from public.eligibility_verification_requests
  where student_id = auth.uid() and status = 'pending'
  limit 1;

  if v_existing is not null then
    return v_existing;
  end if;

  insert into public.eligibility_verification_requests (student_id, student_note)
  values (auth.uid(), nullif(trim(coalesce(p_note, '')), ''))
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.request_eligibility_verification(text) from public, anon;
grant execute on function public.request_eligibility_verification(text) to authenticated;

create or replace function public.sync_google_email_from_identity()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_google text;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  if public.my_role() is distinct from 'student' then
    raise exception 'Hanya mahasiswa yang dapat menautkan Gmail';
  end if;

  select count(*) into v_count
  from auth.identities
  where user_id = auth.uid() and provider = 'google';

  if v_count = 0 then
    raise exception 'Akun Google tidak ditemukan pada sesi ini';
  end if;

  if v_count > 1 then
    raise exception 'Akun ini memiliki lebih dari satu Gmail terhubung. Hubungi admin untuk perbaikan.';
  end if;

  v_google := public.current_google_email();
  if v_google is null then
    raise exception 'Email Google tidak tersedia';
  end if;

  if exists (
    select 1 from public.profiles
    where google_email = v_google and id <> auth.uid()
  ) then
    raise exception 'Gmail ini sudah terhubung ke akun lain';
  end if;

  update public.profiles
  set google_email = v_google, updated_at = now()
  where id = auth.uid();
end;
$$;

revoke all on function public.sync_google_email_from_identity() from public, anon;
grant execute on function public.sync_google_email_from_identity() to authenticated;

create or replace function public.list_google_identity_issues()
returns table (
  user_id uuid,
  full_name text,
  nim text,
  profile_email text,
  google_email text,
  identity_email text,
  issue text
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Hanya admin';
  end if;

  return query
    select
      p.id,
      p.full_name,
      p.nim,
      p.email,
      p.google_email,
      i.email as identity_email,
      case
        when coalesce(i.google_count, 0) > 1 then 'multi-identity'
        when p.nim is null then 'ghost-no-nim'
        when p.google_email is null and i.email is not null then 'unsynced'
        when lower(coalesce(p.google_email, '')) <> lower(coalesce(i.email, '')) then 'mismatch'
        else 'ok'
      end as issue
    from public.profiles p
    left join (
      select
        user_id,
        count(*)::integer as google_count,
        (array_agg(email order by created_at asc))[1] as email
      from auth.identities
      where provider = 'google'
      group by user_id
    ) i on i.user_id = p.id
    where p.role = 'student'
      and (i.user_id is not null or p.google_email is not null)
    order by issue, p.full_name;
end;
$$;

revoke all on function public.list_google_identity_issues() from public, anon;
grant execute on function public.list_google_identity_issues() to authenticated, service_role;

create or replace function public.resolve_google_identity(p_user_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_identity_email text;
begin
  if not public.is_admin() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Hanya admin';
  end if;

  select i.email into v_identity_email
  from auth.identities i
  where i.user_id = p_user_id and i.provider = 'google'
  order by i.created_at asc
  limit 1;

  if p_action = 'sync_from_identity' then
    if v_identity_email is null then
      raise exception 'Tidak ada identitas Google untuk user ini';
    end if;
    update public.profiles
    set google_email = lower(v_identity_email), updated_at = now()
    where id = p_user_id;
  elsif p_action = 'clear_google' then
    update public.profiles
    set google_email = null, updated_at = now()
    where id = p_user_id;
  else
    raise exception 'Aksi tidak dikenal: % (sync_from_identity | clear_google)', p_action;
  end if;
end;
$$;

revoke all on function public.resolve_google_identity(uuid, text) from public, anon;
grant execute on function public.resolve_google_identity(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 7) Fix service_role wrappers & escape LIKE wildcards in search_students.
-- ---------------------------------------------------------------------
create or replace function public.search_students_internal(
  p_q text default '',
  p_period_id uuid default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
  v_q text;
  v_like text;
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'forbidden';
  end if;

  v_q := coalesce(nullif(trim(p_q), ''), '');
  v_like := replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_');

  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.full_name), '[]'::jsonb)
  into v_rows
  from (
    select p.*
    from public.profiles p
    where p.role = 'student'
      and (
        v_q = ''
        or p.full_name ilike '%' || v_like || '%' escape '\'
        or p.nim ilike '%' || v_like || '%' escape '\'
        or p.phone ilike '%' || v_like || '%' escape '\'
        or p.email ilike '%' || v_like || '%' escape '\'
        or p.google_email ilike '%' || v_like || '%' escape '\'
        or (v_q ~ '^[0-9]{4}$' and p.cohort_year = v_q::integer)
      )
      and (
        p_period_id is null
        or exists (
          select 1 from public.proposals pr
          where pr.student_id = p.id and pr.academic_period_id = p_period_id
        )
      )
    order by p.full_name
    limit greatest(1, least(p_limit, 500)) offset greatest(0, p_offset)
  ) t;

  return v_rows;
end;
$$;

create or replace function public.admin_dashboard_stats_internal(p_period_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
  v_total_proposals integer;
  v_submitted integer;
  v_approved integer;
  v_rejected integer;
  v_pending_review integer;
  v_total_students integer;
  v_verified_students integer;
  v_pending_verification integer;
  v_reviewed_percent integer;
  v_pending_percent integer;
  v_concentrations jsonb;
  v_monthly jsonb;
  v_recent jsonb;
  v_month_keys text[];
  v_i integer;
  v_d date;
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'Hanya admin yang dapat membaca statistik admin';
  end if;

  v_period_id := coalesce(p_period_id, public.current_academic_period_id());

  select count(*)::integer into v_total_proposals
  from public.proposals p
  where v_period_id is null or p.academic_period_id = v_period_id;

  select count(*)::integer into v_submitted
  from public.proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status in ('submitted', 'under_review', 'revision_required', 'approved', 'rejected', 'completed');

  select count(*)::integer into v_approved
  from public.proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status in ('approved', 'completed');

  select count(*)::integer into v_rejected
  from public.proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status = 'rejected';

  select count(*)::integer into v_pending_review
  from public.proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status in ('submitted', 'under_review', 'revision_required');

  select count(*)::integer into v_total_students
  from public.profiles
  where role = 'student';

  select count(*)::integer into v_verified_students
  from public.profiles
  where role = 'student' and eligibility_verified_at is not null;

  select count(*)::integer into v_pending_verification
  from public.eligibility_verification_requests
  where status = 'pending';

  if v_submitted > 0 then
    v_reviewed_percent := round(((v_submitted - v_pending_review)::numeric / v_submitted) * 100)::integer;
    v_pending_percent := 100 - v_reviewed_percent;
  else
    v_reviewed_percent := 0;
    v_pending_percent := 0;
  end if;

  select coalesce(jsonb_agg(row_obj order by (row_obj->>'count')::integer desc), '[]'::jsonb)
  into v_concentrations
  from (
    select jsonb_build_object(
      'key', concentration::text,
      'count', cnt,
      'percent', case when sum_cnt = 0 then 0 else round((cnt::numeric / sum_cnt) * 100)::integer end
    ) as row_obj
    from (
      select
        concentration,
        count(*)::integer as cnt,
        sum(count(*)) over ()::integer as sum_cnt
      from public.proposals p
      where concentration is not null
        and (v_period_id is null or p.academic_period_id = v_period_id)
      group by concentration
    ) t
  ) x;

  v_month_keys := array[]::text[];
  for v_i in reverse 5..0 loop
    v_d := (date_trunc('month', now() at time zone 'Asia/Makassar') - (v_i || ' months')::interval)::date;
    v_month_keys := v_month_keys || to_char(v_d, 'YYYY-MM');
  end loop;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'key', mk,
      'count', coalesce(c.cnt, 0)
    )
    order by mk
  ), '[]'::jsonb)
  into v_monthly
  from unnest(v_month_keys) as mk
  left join (
    select to_char(coalesce(submitted_at, created_at) at time zone 'Asia/Makassar', 'YYYY-MM') as mk,
           count(*)::integer as cnt
    from public.proposals p
    where v_period_id is null or p.academic_period_id = v_period_id
    group by 1
  ) c using (mk);

  select coalesce(jsonb_agg(row_to_json(r)::jsonb), '[]'::jsonb)
  into v_recent
  from (
    select
      p.id,
      coalesce(pr.full_name, 'Mahasiswa') as "studentName",
      coalesce(nullif(p.proposed_title, ''), 'Tanpa judul') as title,
      p.status::text as status,
      p.updated_at as "updatedAt"
    from public.proposals p
    left join public.profiles pr on pr.id = p.student_id
    where p.status <> 'draft'
      and (v_period_id is null or p.academic_period_id = v_period_id)
    order by p.updated_at desc
    limit 8
  ) r;

  return jsonb_build_object(
    'totalProposals', v_total_proposals,
    'submitted', v_submitted,
    'approved', v_approved,
    'rejected', v_rejected,
    'pendingReview', v_pending_review,
    'totalStudents', v_total_students,
    'verifiedStudents', v_verified_students,
    'pendingVerification', v_pending_verification,
    'reviewedPercent', v_reviewed_percent,
    'pendingPercent', v_pending_percent,
    'concentrations', coalesce(v_concentrations, '[]'::jsonb),
    'monthlyTrend', coalesce(v_monthly, '[]'::jsonb),
    'recentActivity', coalesce(v_recent, '[]'::jsonb)
  );
end;
$$;

revoke all on function public.search_students_internal(text, uuid, integer, integer) from public, anon, authenticated;
revoke all on function public.admin_dashboard_stats_internal(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 8) Revoke all leaked anon/PUBLIC function EXECUTE grants.
-- ---------------------------------------------------------------------
revoke all on function public.word_count(text) from public, anon, authenticated;
revoke all on function public.search_students(text, uuid, integer, integer) from public, anon;
grant execute on function public.search_students(text, uuid, integer, integer) to authenticated, service_role;
revoke all on function public.admin_dashboard_stats(uuid) from public, anon;
grant execute on function public.admin_dashboard_stats(uuid) to authenticated, service_role;
revoke all on function public.check_nim_available(text) from public;
grant execute on function public.check_nim_available(text) to anon, authenticated;
revoke all on function public.get_nim_registration_info(text) from public;
grant execute on function public.get_nim_registration_info(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 9) RLS cleanup: explicit TO authenticated, narrow Kaprodi scope,
--    drop direct audit-log insert, protect internal eligibility_rules keys.
-- ---------------------------------------------------------------------
drop policy if exists "profiles: admin insert" on public.profiles;
create policy "profiles: admin insert" on public.profiles
  for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists "profiles: read own or staff" on public.profiles;
create policy "profiles: read own or staff" on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_admin())
    or (
      (select public.is_kaprodi())
      and role = 'student'
      and exists (
        select 1 from public.proposals p
        where p.student_id = profiles.id and p.status <> 'draft'
      )
    )
  );

drop policy if exists "years: read all authenticated" on public.academic_years;
create policy "years: read all authenticated" on public.academic_years
  for select to authenticated
  using ((select auth.uid()) is not null);

drop policy if exists "periods: read all authenticated" on public.academic_periods;
create policy "periods: read all authenticated" on public.academic_periods
  for select to authenticated
  using ((select auth.uid()) is not null);

drop policy if exists "sched: read all authenticated" on public.submission_schedules;
create policy "sched: read all authenticated" on public.submission_schedules
  for select to authenticated
  using ((select auth.uid()) is not null);

drop policy if exists "sup: read all authenticated" on public.supervisors;
create policy "sup: read all authenticated" on public.supervisors
  for select to authenticated
  using ((select auth.uid()) is not null);

drop policy if exists "prop: student insert own" on public.proposals;
create policy "prop: student insert own" on public.proposals
  for insert to authenticated
  with check (student_id = (select auth.uid()) and (select public.my_role()) = 'student');

drop policy if exists "prop: student delete draft" on public.proposals;
create policy "prop: student delete draft" on public.proposals
  for delete to authenticated
  using (student_id = (select auth.uid()) and status = 'draft' and submitted_at is null);

-- Audit logs must only be inserted via SECURITY DEFINER proposal RPCs.
drop policy if exists "logs: staff insert" on public.approval_logs;

drop policy if exists "verif: read staff or own" on public.eligibility_verification_requests;
create policy "verif: read staff or own" on public.eligibility_verification_requests
  for select to authenticated
  using ((select public.is_admin()) or student_id = (select auth.uid()));

drop policy if exists "verif: student insert own pending" on public.eligibility_verification_requests;
create policy "verif: student insert own pending" on public.eligibility_verification_requests
  for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and (select public.my_role()) = 'student'
    and status = 'pending'
    and admin_note is null
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists "verif: admin update" on public.eligibility_verification_requests;
create policy "verif: admin update" on public.eligibility_verification_requests
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- Do not leak staff_login_path to unauthenticated anon callers.
drop policy if exists "rules: read" on public.eligibility_rules;
create policy "rules: read" on public.eligibility_rules
  for select to authenticated, anon
  using (
    (select auth.uid()) is not null
    or rule_key = 'staff_portal_enabled'
  );

-- Protect internal system keys and numeric integrity on eligibility_rules.
create or replace function public.guard_eligibility_rules_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := coalesce(new.rule_key, old.rule_key);
begin
  if v_key in ('staff_login_path', 'staff_portal_enabled')
     and coalesce(auth.role(), '') <> 'service_role'
  then
    raise exception 'Pengaturan sistem internal hanya dapat diubah melalui Superadmin CLI';
  end if;

  if tg_op = 'DELETE' then
    if old.rule_key in ('min_sks', 'min_semester', 'require_pdk', 'require_registration', 'use_payment_import')
       and coalesce(auth.role(), '') <> 'service_role'
    then
      raise exception 'Aturan kelayakan inti tidak dapat dihapus';
    end if;
    return old;
  end if;

  if new.rule_key = 'min_semester' then
    if btrim(coalesce(new.rule_value, '')) !~ '^[0-9]+$'
       or btrim(new.rule_value)::integer < 1
       or btrim(new.rule_value)::integer > 14
    then
      raise exception 'Minimal semester harus berupa angka 1–14';
    end if;
  elsif new.rule_key = 'min_sks' then
    if btrim(coalesce(new.rule_value, '')) !~ '^[0-9]+$'
       or btrim(new.rule_value)::integer < 0
    then
      raise exception 'Minimal SKS harus berupa angka 0 atau lebih';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_eligibility_rules_write() from public, anon, authenticated;

drop trigger if exists trg_guard_eligibility_rules_write on public.eligibility_rules;
create trigger trg_guard_eligibility_rules_write
  before insert or update or delete on public.eligibility_rules
  for each row execute function public.guard_eligibility_rules_write();

-- ---------------------------------------------------------------------
-- 10) Guides bucket MIME/size limits, non-blocking FKs, and indexes.
-- ---------------------------------------------------------------------
update storage.buckets
set
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf']
where id = 'guides';

alter table public.proposals
  drop constraint if exists proposals_approved_by_fkey,
  add constraint proposals_approved_by_fkey
    foreign key (approved_by) references public.profiles(id) on delete set null;

alter table public.approval_logs
  drop constraint if exists approval_logs_actor_id_fkey,
  add constraint approval_logs_actor_id_fkey
    foreign key (actor_id) references public.profiles(id) on delete set null;

alter table public.eligibility_verification_requests
  drop constraint if exists eligibility_verification_requests_reviewed_by_fkey,
  add constraint eligibility_verification_requests_reviewed_by_fkey
    foreign key (reviewed_by) references public.profiles(id) on delete set null;

create index if not exists proposals_approved_by_idx
  on public.proposals (approved_by) where approved_by is not null;
create index if not exists approval_logs_actor_id_idx
  on public.approval_logs (actor_id) where actor_id is not null;
create index if not exists verif_reviewed_by_idx
  on public.eligibility_verification_requests (reviewed_by) where reviewed_by is not null;
create index if not exists verif_student_created_idx
  on public.eligibility_verification_requests (student_id, created_at desc);
create index if not exists announcements_target_user_idx
  on public.announcements (target_user_id) where target_user_id is not null;
create index if not exists announcement_reads_announcement_idx
  on public.announcement_reads (announcement_id);
create index if not exists notification_rule_deliveries_user_idx
  on public.notification_rule_deliveries (user_id);
create index if not exists payment_imports_imported_by_idx
  on public.payment_imports (imported_by) where imported_by is not null;
create index if not exists writing_guides_created_by_idx
  on public.writing_guides (created_by) where created_by is not null;

-- Drop redundant left-prefix / duplicate indexes.
drop index if exists public.profiles_nim_unique;
drop index if exists public.academic_periods_year_idx;
drop index if exists public.submission_schedules_period_idx;
drop index if exists public.payment_records_nim_idx;
drop index if exists public.proposals_status_idx;
drop index if exists public.proposals_academic_period_idx;

notify pgrst, 'reload schema';
