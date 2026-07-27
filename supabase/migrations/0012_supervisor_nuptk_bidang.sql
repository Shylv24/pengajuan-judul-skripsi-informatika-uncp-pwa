-- =====================================================================
-- Supervisors: NUPTK + bidang; at least one of NIDN/NUPTK required
-- =====================================================================

alter table supervisors
  add column nuptk text,
  add column bidang text;

update supervisors
set bidang = '—'
where bidang is null or trim(bidang) = '';

alter table supervisors
  alter column bidang set not null;

alter table supervisors
  add constraint supervisors_nidn_or_nuptk_chk
  check (
    nullif(trim(coalesce(nidn, '')), '') is not null
    or nullif(trim(coalesce(nuptk, '')), '') is not null
  );

create unique index supervisors_nuptk_unique
  on supervisors (nuptk)
  where nuptk is not null;

create or replace function public.supervisor_load_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_year_id uuid;
  v_rows jsonb;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  select id into v_year_id
  from academic_years
  where is_current = true
  limit 1;

  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.is_active desc, t.total asc, t.full_name), '[]'::jsonb)
  into v_rows
  from (
    select
      s.id,
      s.full_name,
      s.nidn,
      s.nuptk,
      s.bidang,
      s.is_active,
      s.created_at,
      coalesce(c.as_pembimbing_1, 0)::integer as as_pembimbing_1,
      coalesce(c.as_pembimbing_2, 0)::integer as as_pembimbing_2,
      (coalesce(c.as_pembimbing_1, 0) + coalesce(c.as_pembimbing_2, 0))::integer as total
    from supervisors s
    left join lateral (
      select
        count(*) filter (where p.supervisor_1_id = s.id)::integer as as_pembimbing_1,
        count(*) filter (where p.supervisor_2_id = s.id)::integer as as_pembimbing_2
      from proposals p
      where p.status in ('approved', 'completed')
        and (v_year_id is null or p.academic_year_id = v_year_id)
        and (p.supervisor_1_id = s.id or p.supervisor_2_id = s.id)
    ) c on true
  ) t;

  return jsonb_build_object('supervisors', v_rows);
end;
$$;

revoke all on function public.supervisor_load_stats() from public;
grant execute on function public.supervisor_load_stats() to authenticated;
