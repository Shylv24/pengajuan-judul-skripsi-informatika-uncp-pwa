-- =====================================================================
-- Migration 0026: Boolean eligibility rules driven by `is_active` only
--
-- The three boolean rules (`require_pdk`, `require_registration`,
-- `use_payment_import`) previously had a redundant `rule_value` (Ya/Tidak)
-- sub-toggle in the admin UI. Enforcement is now determined solely by
-- `is_active`: a rule that is active is enforced as `true`, an inactive
-- rule is skipped entirely. The stored value is normalized to match and
-- is no longer consulted by the eligibility check.
--
-- Numeric rules (`min_sks`, `min_semester`) keep using `rule_value` as
-- their configured threshold.
-- =====================================================================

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
  -- Boolean rules: enforcement == is_active (value is normalized, not consulted).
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

-- Normalize existing boolean rows so rule_value always mirrors is_active.
update public.eligibility_rules
  set rule_value = case when is_active then 'true' else 'false' end
  where rule_key in ('require_pdk', 'require_registration', 'use_payment_import')
    and lower(rule_value) is distinct from case when is_active then 'true' else 'false' end;
