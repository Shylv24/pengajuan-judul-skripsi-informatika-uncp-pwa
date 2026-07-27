-- Fix set_current_academic_period: Supabase requires WHERE on every UPDATE.
-- The previous version updated all academic_years rows in one statement (no WHERE).

create or replace function public.set_current_academic_period(p_period_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year_id uuid;
begin
  if not is_admin() then
    raise exception 'Hanya admin yang dapat mengatur semester berjalan';
  end if;

  if not exists (select 1 from public.academic_periods where id = p_period_id) then
    raise exception 'Periode akademik tidak ditemukan';
  end if;

  select academic_year_id into v_year_id
  from public.academic_periods
  where id = p_period_id;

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
end;
$$;

revoke all on function public.set_current_academic_period(uuid) from public;
grant execute on function public.set_current_academic_period(uuid) to authenticated;
