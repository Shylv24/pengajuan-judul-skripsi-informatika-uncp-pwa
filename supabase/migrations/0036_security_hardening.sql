-- =====================================================================
-- 0036: Security hardening after the Stage 2 runtime audit.
--
-- Closes:
--   NV-11 public signup role escalation
--   NV-01 student self-approval (insert/update)
--   NV-03 references mutable after submit
--   NV-05 Kaprodi reads student PII via search_students
--   NV-06 eligibility cross-user read
--   NV-07 Kaprodi reads another user's push subscriptions
--   NV-08 (already guarded; retained)
--   NV-10 Kaprodi reads admin dashboard aggregates
--   NV-12 Kaprodi changes submission_stage
--   NV-13 Admin calls decide_proposal (Kaprodi-only now)
--   NV-14 import_payments valid CSV failure + missing-nim partial write
--   NV-02 references bucket missing / public URL exposure
--
-- Append-only. No existing migration is edited.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Auth trigger: public signup must never choose its own role.
-- ---------------------------------------------------------------------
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
  -- Never trust raw_user_meta_data.role here: it is attacker-controlled on
  -- public signup. Staff promotion is an explicit service-role operation.
  v_google := case
    when public.is_synthetic_student_email(new.email) then null
    else lower(trim(new.email))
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
    google_email = coalesce(excluded.google_email, profiles.google_email);

  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2) Staff proposal guard: decision columns only through the RPCs.
-- ---------------------------------------------------------------------
create or replace function public.guard_proposal_staff_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role;
  v_rpc boolean;
begin
  v_rpc := coalesce(current_setting('app.proposal_status_rpc', true), '') = 'on';
  select role into v_role from public.profiles where id = auth.uid();

  -- Students (draft/revision flow) may edit their own content freely.
  if v_role is null or v_role = 'student' then
    return new;
  end if;

  -- Only decide_proposal() / assign_proposal_supervisors() set this flag.
  if v_rpc then
    return new;
  end if;

  if v_role = 'kaprodi'
     and (new.supervisor_1_id is distinct from old.supervisor_1_id
          or new.supervisor_2_id is distinct from old.supervisor_2_id) then
    raise exception 'Kaprodi tidak dapat menetapkan pembimbing';
  end if;

  -- Detect any other column change beyond the decision set.
  if new.problem_statement is distinct from old.problem_statement
     or new.proposed_solution is distinct from old.proposed_solution
     or new.proposed_title is distinct from old.proposed_title
     or new.concentration is distinct from old.concentration
     or new.research_theme is distinct from old.research_theme
     or new.research_location is distinct from old.research_location
     or new.extra_answers is distinct from old.extra_answers
     or new.student_id is distinct from old.student_id
     or new.client_id is distinct from old.client_id
     or new.academic_period_id is distinct from old.academic_period_id
     or new.academic_year_id is distinct from old.academic_year_id
     or new.submitted_at is distinct from old.submitted_at
     or new.created_at is distinct from old.created_at then
    raise exception 'Staf hanya dapat mengubah kolom keputusan pada proposal';
  end if;

  -- Decision/assignment columns may only change through the atomic RPCs.
  if new.status is distinct from old.status
     or new.revision_notes is distinct from old.revision_notes
     or new.approved_by is distinct from old.approved_by
     or new.approved_at is distinct from old.approved_at
     or new.submission_stage is distinct from old.submission_stage
     or new.supervisor_1_id is distinct from old.supervisor_1_id
     or new.supervisor_2_id is distinct from old.supervisor_2_id then
    raise exception 'Gunakan RPC keputusan/penugasan untuk mengubah kolom ini';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 3) Student state-machine guard: no self-approval, no direct completion.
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
  -- Service-role fixtures/admin scripts may insert/update arbitrary statuses.
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;

  select role into v_role from public.profiles where id = auth.uid();
  if v_role is null or v_role <> 'student' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'Mahasiswa hanya dapat membuat proposal berstatus draft';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if not (
      (old.status = 'draft' and new.status = 'submitted')
      or (old.status = 'revision_required' and new.status in ('draft', 'submitted'))
    ) then
      raise exception 'Transisi status proposal tidak diizinkan untuk mahasiswa';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_proposal_status_transition on public.proposals;
create trigger trg_guard_proposal_status_transition
  before insert or update on public.proposals
  for each row execute function public.guard_proposal_status_transition();

-- ---------------------------------------------------------------------
-- 4) Atomic decision RPC: Kaprodi-only, with RPC marker for guards.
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
  select role into v_role from public.profiles where id = auth.uid();
  if v_role <> 'kaprodi' then
    raise exception 'forbidden';
  end if;

  if p_status not in ('approved', 'revision_required', 'rejected') then
    raise exception 'status tidak valid';
  end if;

  perform set_config('app.proposal_status_rpc', 'on', true);

  select * into v_old from public.proposals where id = p_proposal_id;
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
      updated_at = now()
  where id = p_proposal_id
  returning * into v_new;

  insert into public.approval_logs (proposal_id, actor_id, action, notes)
  values (p_proposal_id, auth.uid(), p_status, p_notes);

  return row_to_json(v_new)::jsonb;
end;
$$;

revoke all on function public.decide_proposal(uuid, text, text) from public;
grant execute on function public.decide_proposal(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5) Supervisor assignment RPC: marker lets the guard accept the update.
-- ---------------------------------------------------------------------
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
  select role into v_role from public.profiles where id = auth.uid();
  if v_role <> 'admin' then
    raise exception 'forbidden';
  end if;

  perform set_config('app.proposal_status_rpc', 'on', true);

  select * into v_old from public.proposals where id = p_proposal_id;
  if not found then
    raise exception 'proposal tidak ditemukan';
  end if;

  if v_old.status not in ('approved', 'completed') then
    raise exception 'Penugasan pembimbing hanya untuk judul yang sudah disetujui';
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

revoke all on function public.assign_proposal_supervisors(uuid, uuid, uuid) from public;
grant execute on function public.assign_proposal_supervisors(uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6) Eligibility RPC: caller-scoped.
-- ---------------------------------------------------------------------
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
  if auth.uid() is not null and p_student <> auth.uid() and not public.is_staff() then
    raise exception 'forbidden';
  end if;

  select * into p from public.profiles where id = p_student;
  if not found then
    return query select false, 'Profil mahasiswa tidak ditemukan'; return;
  end if;

  select coalesce(nullif(rule_value, ''), '0')::int into v_min_sks
    from public.eligibility_rules where rule_key = 'min_sks' and is_active;
  select coalesce(nullif(rule_value, ''), '0')::int into v_min_sem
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

-- ---------------------------------------------------------------------
-- 7) Student search: admin-only (Kaprodi no longer receives PII).
--    Wrap the existing implementation so its large body is untouched.
-- ---------------------------------------------------------------------
alter function public.search_students(text, uuid, integer, integer)
  rename to search_students_internal;

create or replace function public.search_students(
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
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'Hanya admin yang dapat mencari data mahasiswa';
  end if;
  return public.search_students_internal(p_q, p_period_id, p_limit, p_offset);
end;
$$;

revoke all on function public.search_students_internal(text, uuid, integer, integer)
  from public, anon, authenticated;
revoke all on function public.search_students(text, uuid, integer, integer) from public;
grant execute on function public.search_students(text, uuid, integer, integer) to authenticated;

-- ---------------------------------------------------------------------
-- 8) Admin dashboard stats: admin-only.
-- ---------------------------------------------------------------------
alter function public.admin_dashboard_stats(uuid)
  rename to admin_dashboard_stats_internal;

create or replace function public.admin_dashboard_stats(p_period_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'Hanya admin yang dapat membaca statistik admin';
  end if;
  return public.admin_dashboard_stats_internal(p_period_id);
end;
$$;

revoke all on function public.admin_dashboard_stats_internal(uuid)
  from public, anon, authenticated;
revoke all on function public.admin_dashboard_stats(uuid) from public;
grant execute on function public.admin_dashboard_stats(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 9) Push subscriptions: own rows only (staff diagnostics use service role).
-- ---------------------------------------------------------------------
drop policy if exists "push: read own or staff" on public.push_subscriptions;
drop policy if exists "push: read own" on public.push_subscriptions;
create policy "push: read own" on public.push_subscriptions
  for select to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 10) References: mutable only while draft/revision_required.
-- ---------------------------------------------------------------------
drop policy if exists "refs: student insert own" on public.proposal_references;
create policy "refs: student insert own" on public.proposal_references
  for insert to authenticated
  with check (
    exists (
      select 1 from public.proposals p
      where p.id = proposal_references.proposal_id
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  );

drop policy if exists "refs: student update own" on public.proposal_references;
create policy "refs: student update own" on public.proposal_references
  for update to authenticated
  using (
    exists (
      select 1 from public.proposals p
      where p.id = proposal_references.proposal_id
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  )
  with check (
    exists (
      select 1 from public.proposals p
      where p.id = proposal_references.proposal_id
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  );

drop policy if exists "refs: student delete own" on public.proposal_references;
create policy "refs: student delete own" on public.proposal_references
  for delete to authenticated
  using (
    exists (
      select 1 from public.proposals p
      where p.id = proposal_references.proposal_id
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  );

-- ---------------------------------------------------------------------
-- 11) Payment import: reject missing-nim files before writing a batch and
--     fix the NOT NULL unmatched_count on a clean import.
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
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat melakukan import pembayaran';
  end if;

  if p_period_id is null or not exists (
    select 1 from public.academic_periods where id = p_period_id
  ) then
    raise exception 'Periode akademik tidak valid';
  end if;

  if jsonb_typeof(p_records) <> 'array' then
    raise exception 'p_records harus array JSON';
  end if;

  if jsonb_array_length(p_records) = 0 then
    raise exception 'File import kosong';
  end if;

  -- A file with no usable NIM column must not create a partial batch.
  if not exists (
    select 1
    from jsonb_array_elements(p_records) e
    where nullif(upper(trim(coalesce(e->>'nim', ''))), '') is not null
  ) then
    raise exception 'File tidak memiliki kolom nim yang valid';
  end if;

  insert into public.payment_imports (id, imported_by, academic_period_id, file_name, row_count)
  values (v_import_id, auth.uid(), p_period_id, coalesce(p_file_name, ''), jsonb_array_length(p_records));

  for v_rec in select * from jsonb_array_elements(p_records) loop
    v_raw_nim := coalesce(v_rec->>'nim', '');
    v_nim := upper(trim(v_raw_nim));

    if v_nim = '' then
      v_unmatched := array_append(v_unmatched, nullif(v_raw_nim, ''));
      continue;
    end if;

    select id into v_student_id from public.profiles where nim = v_nim;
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

    update public.profiles
      set is_registered_current_semester = true, updated_at = now()
      where id = v_student_id
        and is_registered_current_semester is distinct from true;

    select id into v_req_id
      from public.eligibility_verification_requests
      where student_id = v_student_id and status = 'pending'
      limit 1;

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
          where id = v_req_id;
        update public.profiles
          set eligibility_verified_at = now(), updated_at = now()
          where id = v_student_id;
        v_auto_approved := v_auto_approved + 1;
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

revoke all on function public.import_payments(jsonb, uuid, text) from public;
grant execute on function public.import_payments(jsonb, uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 12) References Storage bucket: private, owner/reviewer only.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('references', 'references', false, 10485760, array['application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "references: read owner or staff" on storage.objects;
create policy "references: read owner or staff" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'references'
    and exists (
      select 1 from public.proposals p
      where p.id::text = (storage.foldername(name))[1]
        and (p.student_id = auth.uid() or public.is_staff())
    )
  );

drop policy if exists "references: owner insert" on storage.objects;
create policy "references: owner insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'references'
    and exists (
      select 1 from public.proposals p
      where p.id::text = (storage.foldername(name))[1]
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  );

drop policy if exists "references: owner update" on storage.objects;
create policy "references: owner update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'references'
    and exists (
      select 1 from public.proposals p
      where p.id::text = (storage.foldername(name))[1]
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  )
  with check (
    bucket_id = 'references'
    and exists (
      select 1 from public.proposals p
      where p.id::text = (storage.foldername(name))[1]
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  );

drop policy if exists "references: owner delete" on storage.objects;
create policy "references: owner delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'references'
    and exists (
      select 1 from public.proposals p
      where p.id::text = (storage.foldername(name))[1]
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  );

notify pgrst, 'reload schema';
