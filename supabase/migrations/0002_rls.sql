-- =====================================================================
-- Row Level Security policies
-- =====================================================================

alter table profiles enable row level security;
alter table academic_years enable row level security;
alter table eligibility_rules enable row level security;
alter table submission_schedules enable row level security;
alter table supervisors enable row level security;
alter table proposals enable row level security;
alter table proposal_references enable row level security;
alter table approval_logs enable row level security;
alter table push_subscriptions enable row level security;

-- ---------- profiles -------------------------------------------------
create policy "profiles: read own" on profiles
  for select using (id = auth.uid());
create policy "profiles: staff read all" on profiles
  for select using (is_staff());
create policy "profiles: update own (limited)" on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin update all" on profiles
  for update using (is_admin()) with check (is_admin());
create policy "profiles: admin insert" on profiles
  for insert with check (is_admin());

-- NOTE: role escalation guard — a normal user updating their own row must
-- not change their role. Enforced by a trigger below.
create or replace function public.guard_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role <> old.role and not is_admin() then
    raise exception 'Hanya admin yang dapat mengubah role';
  end if;
  return new;
end;
$$;
create trigger trg_guard_role_change
  before update on profiles
  for each row execute function public.guard_role_change();

-- ---------- academic_years ------------------------------------------
create policy "years: read all authenticated" on academic_years
  for select using (auth.uid() is not null);
create policy "years: admin write" on academic_years
  for all using (is_admin()) with check (is_admin());

-- ---------- eligibility_rules ---------------------------------------
create policy "rules: read all authenticated" on eligibility_rules
  for select using (auth.uid() is not null);
create policy "rules: admin write" on eligibility_rules
  for all using (is_admin()) with check (is_admin());

-- ---------- submission_schedules ------------------------------------
create policy "sched: read all authenticated" on submission_schedules
  for select using (auth.uid() is not null);
create policy "sched: admin write" on submission_schedules
  for all using (is_admin()) with check (is_admin());

-- ---------- supervisors ---------------------------------------------
create policy "sup: read all authenticated" on supervisors
  for select using (auth.uid() is not null);
create policy "sup: admin write" on supervisors
  for all using (is_admin()) with check (is_admin());

-- ---------- proposals ------------------------------------------------
create policy "prop: student read own" on proposals
  for select using (student_id = auth.uid());
create policy "prop: staff read all" on proposals
  for select using (is_staff());

-- Student can create their own proposal (must reference self).
create policy "prop: student insert own" on proposals
  for insert with check (student_id = auth.uid() and my_role() = 'student');

-- Student can edit own proposal only while draft or revision_required.
create policy "prop: student update own draft" on proposals
  for update using (student_id = auth.uid() and status in ('draft', 'revision_required'))
  with check (student_id = auth.uid());

-- Kaprodi can update any proposal (review decisions, assign supervisors).
create policy "prop: kaprodi update" on proposals
  for update using (is_kaprodi() or is_admin()) with check (is_kaprodi() or is_admin());

-- Student can delete own draft only.
create policy "prop: student delete draft" on proposals
  for delete using (student_id = auth.uid() and status = 'draft');

-- ---------- proposal_references -------------------------------------
create policy "refs: student manage own" on proposal_references
  for all
  using (exists (select 1 from proposals p where p.id = proposal_id and p.student_id = auth.uid()))
  with check (exists (select 1 from proposals p where p.id = proposal_id and p.student_id = auth.uid()));
create policy "refs: staff read" on proposal_references
  for select using (is_staff());

-- ---------- approval_logs -------------------------------------------
create policy "logs: staff read" on approval_logs
  for select using (is_staff());
create policy "logs: student read own" on approval_logs
  for select using (exists (select 1 from proposals p where p.id = proposal_id and p.student_id = auth.uid()));
create policy "logs: staff insert" on approval_logs
  for insert with check (is_staff());

-- ---------- push_subscriptions --------------------------------------
create policy "push: manage own" on push_subscriptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "push: staff read" on push_subscriptions
  for select using (is_staff());
