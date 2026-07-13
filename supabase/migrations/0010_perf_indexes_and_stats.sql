-- =====================================================================
-- Performance: covering indexes + server-side admin stats + batch reorder
-- Target: staff dashboards and push fan-out under hundreds/thousands of rows
-- =====================================================================

-- ---------- Indexes --------------------------------------------------
create index if not exists profiles_role_idx on profiles (role);

create index if not exists proposals_status_submitted_idx
  on proposals (status, submitted_at nulls last);

create index if not exists proposals_academic_year_idx
  on proposals (academic_year_id);

create index if not exists proposals_updated_at_idx
  on proposals (updated_at desc);

create index if not exists push_subscriptions_user_idx
  on push_subscriptions (user_id);

-- ---------- Admin dashboard stats (avoid shipping full tables) -------
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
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

  select count(*)::integer into v_total_proposals from proposals;

  select count(*)::integer into v_submitted
  from proposals
  where status in ('submitted', 'under_review', 'revision_required', 'approved', 'rejected', 'completed');

  select count(*)::integer into v_approved
  from proposals
  where status in ('approved', 'completed');

  select count(*)::integer into v_rejected
  from proposals
  where status = 'rejected';

  select count(*)::integer into v_pending_review
  from proposals
  where status in ('submitted', 'under_review', 'revision_required');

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
      from proposals
      where concentration is not null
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
    from proposals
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

revoke all on function public.admin_dashboard_stats() from public;
grant execute on function public.admin_dashboard_stats() to authenticated;

-- ---------- Batch reorder (avoid N parallel UPDATEs) -----------------
create or replace function public.reorder_form_fields(p_ordered_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Hanya admin yang dapat mengurutkan formulir';
  end if;
  update form_fields f
  set sort_order = ((ord.idx) * 10),
      updated_at = now()
  from unnest(p_ordered_ids) with ordinality as ord(id, idx)
  where f.id = ord.id;
end;
$$;

create or replace function public.reorder_research_themes(p_ordered_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin() then
    raise exception 'Hanya admin yang dapat mengurutkan tema penelitian';
  end if;
  update research_themes t
  set sort_order = ((ord.idx) * 10),
      updated_at = now()
  from unnest(p_ordered_ids) with ordinality as ord(id, idx)
  where t.id = ord.id;
end;
$$;

revoke all on function public.reorder_form_fields(uuid[]) from public;
revoke all on function public.reorder_research_themes(uuid[]) from public;
grant execute on function public.reorder_form_fields(uuid[]) to authenticated;
grant execute on function public.reorder_research_themes(uuid[]) to authenticated;
