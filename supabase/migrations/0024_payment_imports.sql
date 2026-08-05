-- =====================================================================
-- Migration 0024: Payment imports + registration eligibility via CSV
--
-- Replaces the manual `is_registered_current_semester` admin toggle as
-- the primary registration check with an import-driven audit trail.
--
-- Flow:
--   Admin uploads CSV of paid NIMs → import_payments() RPC:
--     1) inserts a payment_imports batch row
--     2) upserts payment_records per matched NIM
--     3) flips profiles.is_registered_current_semester=true for matched
--     4) for students with a pending verification request, re-runs
--        check_student_eligibility; if it now passes (either because
--        other rules were disabled by admin or the student already met
--        them) the request is auto-approved. Otherwise it stays pending
--        for manual admin review.
--
-- check_student_eligibility is modified to prefer payment_records
-- (when `use_payment_import` rule is active) as the registration source
-- of truth, falling back to the legacy profile flag.
-- =====================================================================

-- ---------- New tables -----------------------------------------------

create table if not exists public.payment_imports (
  id uuid primary key default gen_random_uuid(),
  imported_by uuid references public.profiles (id) on delete set null,
  academic_period_id uuid not null references public.academic_periods (id) on delete cascade,
  file_name text not null default '',
  row_count integer not null default 0,
  matched_count integer not null default 0,
  unmatched_count integer not null default 0,
  auto_approved_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists payment_imports_period_idx
  on public.payment_imports (academic_period_id);

create index if not exists payment_imports_created_idx
  on public.payment_imports (created_at desc);

create table if not exists public.payment_records (
  id uuid primary key default gen_random_uuid(),
  nim text not null,
  academic_period_id uuid not null references public.academic_periods (id) on delete cascade,
  import_id uuid references public.payment_imports (id) on delete cascade,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (nim, academic_period_id)
);

create index if not exists payment_records_nim_idx
  on public.payment_records (nim);

create index if not exists payment_records_period_idx
  on public.payment_records (academic_period_id);

create index if not exists payment_records_import_idx
  on public.payment_records (import_id);

-- ---------- New eligibility rule -----------------------------------

insert into public.eligibility_rules (rule_key, rule_value, is_active)
values ('use_payment_import', 'true', true)
on conflict (rule_key) do update
  set rule_value = excluded.rule_value, is_active = excluded.is_active;

-- ---------- check_student_eligibility: payment_records preferred -----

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
  select * into p from public.profiles where id = p_student;
  if not found then
    return query select false, 'Profil mahasiswa tidak ditemukan'; return;
  end if;

  select coalesce(nullif(rule_value, ''), '0')::int into v_min_sks
    from public.eligibility_rules where rule_key = 'min_sks' and is_active;
  select coalesce(nullif(rule_value, ''), '0')::int into v_min_sem
    from public.eligibility_rules where rule_key = 'min_semester' and is_active;
  select coalesce(lower(rule_value) = 'true', false) into v_req_pdk
    from public.eligibility_rules where rule_key = 'require_pdk' and is_active;
  select coalesce(lower(rule_value) = 'true', false) into v_req_reg
    from public.eligibility_rules where rule_key = 'require_registration' and is_active;
  select coalesce(lower(rule_value) = 'true', false) into v_use_payment
    from public.eligibility_rules where rule_key = 'use_payment_import' and is_active;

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
    -- Prefer payment_records (current academic period) when the import
    -- rule is active and the student has a NIM. Fall back to the legacy
    -- profile flag so manual admin verification still works.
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

-- ---------- import_payments RPC ------------------------------------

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

  -- Create the batch row first so payment_records can reference it.
  insert into public.payment_imports (id, imported_by, academic_period_id, file_name, row_count)
  values (v_import_id, auth.uid(), p_period_id, coalesce(p_file_name, ''), jsonb_array_length(p_records));

  for v_rec in select * from jsonb_array_elements(p_records) loop
    v_raw_nim := coalesce(v_rec->>'nim', '');
    v_nim := upper(trim(v_raw_nim));

    if v_nim = '' then
      v_unmatched := array_append(v_unmatched, nullif(v_raw_nim, ''));
      continue;
    end if;

    -- Match by NIM against profiles.
    select id into v_student_id from public.profiles where nim = v_nim;
    if not found then
      v_unmatched := array_append(v_unmatched, v_nim);
      continue;
    end if;

    v_match_count := v_match_count + 1;

    -- paid_at: optional, ISO string or null → fallback now()
    begin
      v_paid_at := coalesce((v_rec->>'paid_at')::timestamptz, now());
    exception when others then
      v_paid_at := now();
    end;

    -- Detect insert vs update (per (nim, academic_period_id) unique).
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

    -- Flip the legacy registration flag for backwards-compat display/admin UIs.
    update public.profiles
      set is_registered_current_semester = true, updated_at = now()
      where id = v_student_id
        and is_registered_current_semester is distinct from true;

    -- Auto-approve a pending verification request IF the student is now fully eligible.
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

  -- Finalize counts on the batch row.
  update public.payment_imports
    set matched_count = v_match_count,
        unmatched_count = array_length(v_unmatched, 1),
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

-- ---------- RLS -----------------------------------------------------

alter table public.payment_imports enable row level security;

drop policy if exists "pay_imports: admin all" on public.payment_imports;
create policy "pay_imports: admin all" on public.payment_imports
  for all using (public.is_admin()) with check (public.is_admin());

alter table public.payment_records enable row level security;

drop policy if exists "pay_records: admin all" on public.payment_records;
create policy "pay_records: admin all" on public.payment_records
  for all using (public.is_admin()) with check (public.is_admin());

-- Students may read their own payment record (matched via nim).
drop policy if exists "pay_records: student read own" on public.payment_records;
create policy "pay_records: student read own" on public.payment_records
  for select using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.nim = public.payment_records.nim
    )
  );