-- =====================================================================
-- Academic periods (ganjil/genap) + schedule/proposal scoping
-- =====================================================================

create type public.academic_term as enum ('ganjil', 'genap');

create table public.academic_periods (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years (id) on delete cascade,
  term public.academic_term not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (academic_year_id, term)
);

create unique index one_current_academic_period
  on public.academic_periods (is_current)
  where is_current;

create index academic_periods_year_idx
  on public.academic_periods (academic_year_id);

alter table public.academic_periods enable row level security;

create policy "periods: read all authenticated" on public.academic_periods
  for select using (auth.uid() is not null);

create policy "periods: admin write" on public.academic_periods
  for all using (is_admin()) with check (is_admin());

-- ---------- seed periods from existing years -------------------------
insert into public.academic_periods (academic_year_id, term, is_current)
select ay.id, t.term, (ay.is_current and t.term = 'ganjil')
from public.academic_years ay
cross join (values ('ganjil'::public.academic_term), ('genap'::public.academic_term)) as t(term);

-- ---------- submission_schedules → per period ------------------------
alter table public.submission_schedules
  add column academic_period_id uuid references public.academic_periods (id) on delete cascade;

update public.submission_schedules ss
set academic_period_id = ap.id
from public.academic_periods ap
where ap.academic_year_id = ss.academic_year_id
  and ap.term = 'ganjil';

alter table public.submission_schedules
  alter column academic_period_id set not null;

alter table public.submission_schedules
  drop constraint if exists submission_schedules_academic_year_id_day_of_week_key;

alter table public.submission_schedules
  drop column academic_year_id;

alter table public.submission_schedules
  add constraint submission_schedules_period_day_key
  unique (academic_period_id, day_of_week);

create index submission_schedules_period_idx
  on public.submission_schedules (academic_period_id);

-- ---------- proposals → per period -----------------------------------
alter table public.proposals
  add column academic_period_id uuid references public.academic_periods (id);

update public.proposals p
set academic_period_id = ap.id
from public.academic_periods ap
where ap.academic_year_id = p.academic_year_id
  and ap.term = 'ganjil';

alter table public.proposals
  alter column academic_period_id set not null;

drop index if exists one_active_proposal_per_year;

create unique index one_active_proposal_per_period
  on public.proposals (student_id, academic_period_id)
  where status in ('draft', 'submitted', 'under_review', 'revision_required');

create index proposals_academic_period_idx
  on public.proposals (academic_period_id);

-- ---------- RPC helpers ----------------------------------------------
create or replace function public.current_academic_period_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.academic_periods
  where is_current
  limit 1;
$$;

create or replace function public.set_current_academic_period(p_period_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Hanya admin yang dapat mengatur semester berjalan';
  end if;

  if not exists (select 1 from public.academic_periods where id = p_period_id) then
    raise exception 'Periode akademik tidak ditemukan';
  end if;

  update public.academic_periods set is_current = false where is_current;
  update public.academic_periods set is_current = true where id = p_period_id;

  -- Keep academic_years.is_current aligned for research themes / legacy reads.
  update public.academic_years y
  set is_current = (y.id = (
    select academic_year_id from public.academic_periods where id = p_period_id
  ));
end;
$$;

revoke all on function public.set_current_academic_period(uuid) from public;
grant execute on function public.set_current_academic_period(uuid) to authenticated;

create or replace function public.is_submission_day_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.submission_schedules s
    join public.academic_periods p on p.id = s.academic_period_id
    where p.is_current
      and s.is_active
      and s.day_of_week = extract(dow from (now() at time zone 'Asia/Makassar'))::int
  );
$$;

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
begin
  v_current_period := public.current_academic_period_id();

  if tg_op = 'INSERT' then
    if new.academic_period_id is null then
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

  if new.academic_year_id is null and new.academic_period_id is not null then
    select academic_year_id into v_year_id
    from public.academic_periods
    where id = new.academic_period_id;
    new.academic_year_id := v_year_id;
  end if;

  new.updated_at := now();

  if new.status = 'submitted' and old.status in ('draft', 'revision_required') then
    if new.academic_period_id is distinct from v_current_period then
      raise exception 'Pengajuan hanya dapat dikirim pada semester berjalan';
    end if;

    select ok, reason into v_ok, v_reason
      from check_student_eligibility(new.student_id);
    if not v_ok then
      raise exception 'Tidak dapat mengirim: %', v_reason;
    end if;

    if not is_submission_day_open() then
      raise exception 'Pengajuan hanya dibuka pada hari yang ditentukan prodi';
    end if;

    for v_field in
      select * from form_fields
      where is_active = true
      order by sort_order
    loop
      if v_field.field_type = 'references' then
        select count(*) into v_ref_count
          from proposal_references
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

      if v_field.min_words is not null and v_field.min_words > 0 then
        v_words := word_count(coalesce(v_text, ''));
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

create or replace function public.supervisor_load_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_period_id uuid;
  v_rows jsonb;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  v_period_id := public.current_academic_period_id();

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
        and (v_period_id is null or p.academic_period_id = v_period_id)
        and (p.supervisor_1_id = s.id or p.supervisor_2_id = s.id)
    ) c on true
  ) t;

  return jsonb_build_object('supervisors', v_rows);
end;
$$;

create or replace function public.admin_dashboard_stats(p_period_id uuid default null)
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
  if not is_staff() then
    raise exception 'Hanya staf yang dapat membaca statistik admin';
  end if;

  v_period_id := coalesce(p_period_id, public.current_academic_period_id());

  select count(*)::integer into v_total_proposals
  from proposals p
  where v_period_id is null or p.academic_period_id = v_period_id;

  select count(*)::integer into v_submitted
  from proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status in ('submitted', 'under_review', 'revision_required', 'approved', 'rejected', 'completed');

  select count(*)::integer into v_approved
  from proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status in ('approved', 'completed');

  select count(*)::integer into v_rejected
  from proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status = 'rejected';

  select count(*)::integer into v_pending_review
  from proposals p
  where (v_period_id is null or p.academic_period_id = v_period_id)
    and p.status in ('submitted', 'under_review', 'revision_required');

  select count(*)::integer into v_total_students
  from profiles
  where role = 'student';

  select count(*)::integer into v_verified_students
  from profiles
  where role = 'student' and eligibility_verified_at is not null;

  select count(*)::integer into v_pending_verification
  from eligibility_verification_requests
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
      from proposals p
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
    from proposals p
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
    from proposals p
    left join profiles pr on pr.id = p.student_id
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

revoke all on function public.admin_dashboard_stats(uuid) from public;
grant execute on function public.admin_dashboard_stats(uuid) to authenticated;
