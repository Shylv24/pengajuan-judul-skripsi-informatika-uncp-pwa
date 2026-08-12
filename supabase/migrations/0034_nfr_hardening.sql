-- =====================================================================
-- 0034: NFR hardening from Supabase db advisors (178 WARN → fixed).
--  A) Security: revoke anon/PUBLIC EXECUTE from internal SECURITY DEFINER
--     functions (only check_nim_available + get_nim_registration_info stay
--     anon-callable); harden mask_email_address search_path.
--  B) Performance: merge overlapping permissive RLS policies (single OR'd
--     policy per action instead of N policies evaluated per row) and split
--     `for all` admin policies into explicit per-action policies where a
--     separate SELECT policy exists.
--  Semantics preserved: OR of the previous conditions; `to authenticated`
--     added (anon previously matched no row anyway because every guard
--     evaluates false with auth.uid() = NULL).
-- =====================================================================

-- ---------- A) Function EXECUTE hardening ------------------------------
-- Internal helper/trigger functions: no direct execution from clients.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.enforce_proposal_rules() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_role_change() from public, anon, authenticated;
revoke execute on function public.guard_student_profile_fields() from public, anon, authenticated;
revoke execute on function public.guard_proposal_staff_update() from public, anon, authenticated;
revoke execute on function public.sync_google_email_on_identity_change() from public, anon, authenticated;

-- Helpers used inside RLS policy expressions → authenticated only.
revoke execute on function public.my_role() from public, anon;
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_kaprodi() from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_kaprodi() to authenticated;

-- Business RPCs → authenticated only.
revoke execute on function public.check_student_eligibility(uuid) from public, anon;
revoke execute on function public.is_submission_day_open() from public, anon;
revoke execute on function public.request_eligibility_verification(text) from public, anon;
revoke execute on function public.current_google_email() from public, anon;
revoke execute on function public.complete_google_student_profile(text, text, text) from public, anon;
revoke execute on function public.sync_google_email_from_identity() from public, anon;
revoke execute on function public.check_google_email_available(text) from public, anon;
revoke execute on function public.reorder_form_fields(uuid[]) from public, anon;
revoke execute on function public.reorder_research_themes(uuid[]) from public, anon;
revoke execute on function public.supervisor_load_stats() from public, anon;
revoke execute on function public.current_academic_period_id() from public, anon;
revoke execute on function public.set_current_academic_period(uuid) from public, anon;
revoke execute on function public.admin_dashboard_stats(uuid) from public, anon;
revoke execute on function public.search_students(text, uuid, integer, integer) from public, anon;
revoke execute on function public.assign_proposal_supervisors(uuid, uuid, uuid) from public, anon;
revoke execute on function public.decide_proposal(uuid, text, text) from public, anon;
revoke execute on function public.import_payments(jsonb, uuid, text) from public, anon;
revoke execute on function public.list_google_identity_issues() from public, anon;
revoke execute on function public.resolve_google_identity(uuid, text) from public, anon;

grant execute on function public.check_student_eligibility(uuid) to authenticated;
grant execute on function public.is_submission_day_open() to authenticated;
grant execute on function public.request_eligibility_verification(text) to authenticated;
grant execute on function public.current_google_email() to authenticated;
grant execute on function public.complete_google_student_profile(text, text, text) to authenticated;
grant execute on function public.sync_google_email_from_identity() to authenticated;
grant execute on function public.check_google_email_available(text) to authenticated;
grant execute on function public.reorder_form_fields(uuid[]) to authenticated;
grant execute on function public.reorder_research_themes(uuid[]) to authenticated;
grant execute on function public.supervisor_load_stats() to authenticated;
grant execute on function public.current_academic_period_id() to authenticated;
grant execute on function public.set_current_academic_period(uuid) to authenticated;
grant execute on function public.admin_dashboard_stats(uuid) to authenticated;
grant execute on function public.search_students(text, uuid, integer, integer) to authenticated;
grant execute on function public.assign_proposal_supervisors(uuid, uuid, uuid) to authenticated;
grant execute on function public.decide_proposal(uuid, text, text) to authenticated;
grant execute on function public.import_payments(jsonb, uuid, text) to authenticated;
grant execute on function public.list_google_identity_issues() to authenticated;
grant execute on function public.resolve_google_identity(uuid, text) to authenticated;

-- Intentionally anon-callable (pre-auth NIM checks).
grant execute on function public.check_nim_available(text) to anon, authenticated;
grant execute on function public.get_nim_registration_info(text) to anon, authenticated;

-- mask_email_address: fix mutable search_path (advisor finding).
create or replace function public.mask_email_address(p_email text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_local text;
  v_domain text;
begin
  if p_email is null or position('@' in p_email) = 0 then
    return null;
  end if;
  v_local := split_part(p_email, '@', 1);
  v_domain := split_part(p_email, '@', 2);
  if length(v_local) <= 1 then
    return '***@' || v_domain;
  end if;
  if length(v_local) <= 4 then
    return left(v_local, 1) || '***' || right(v_local, 1) || '@' || v_domain;
  end if;
  return left(v_local, 2) || '***' || right(v_local, 2) || '@' || v_domain;
end;
$$;

-- ---------- B) RLS policy merges ---------------------------------------
-- proposals: SELECT (staff OR own)
drop policy if exists "prop: staff read all" on public.proposals;
drop policy if exists "prop: student read own" on public.proposals;
create policy "prop: read staff or own" on public.proposals
  for select to authenticated
  using (is_staff() or student_id = auth.uid());

-- proposals: UPDATE (kaprodi/admin OR own draft)
drop policy if exists "prop: kaprodi update" on public.proposals;
drop policy if exists "prop: student update own draft" on public.proposals;
create policy "prop: update staff or own" on public.proposals
  for update to authenticated
  using (
    (is_kaprodi() or is_admin())
    or (student_id = auth.uid() and status in ('draft', 'revision_required'))
  )
  with check ((is_kaprodi() or is_admin()) or student_id = auth.uid());

-- profiles: SELECT (own OR staff)
drop policy if exists "profiles: read own" on public.profiles;
drop policy if exists "profiles: staff read all" on public.profiles;
create policy "profiles: read own or staff" on public.profiles
  for select to authenticated
  using (id = auth.uid() or is_staff());

-- profiles: UPDATE (admin OR own — own changes still guarded by trigger)
drop policy if exists "profiles: admin update all" on public.profiles;
drop policy if exists "profiles: update own (limited)" on public.profiles;
create policy "profiles: update staff or own" on public.profiles
  for update to authenticated
  using (is_admin() or id = auth.uid())
  with check (is_admin() or id = auth.uid());

-- proposal_references: manage own → per-action + merged read
drop policy if exists "refs: student manage own" on public.proposal_references;
drop policy if exists "refs: staff read" on public.proposal_references;
drop policy if exists "refs: student read own" on public.proposal_references;
create policy "refs: student insert own" on public.proposal_references
  for insert to authenticated
  with check (
    exists (select 1 from public.proposals p where p.id = proposal_references.proposal_id and p.student_id = auth.uid())
  );
create policy "refs: student update own" on public.proposal_references
  for update to authenticated
  using (
    exists (select 1 from public.proposals p where p.id = proposal_references.proposal_id and p.student_id = auth.uid())
  )
  with check (
    exists (select 1 from public.proposals p where p.id = proposal_references.proposal_id and p.student_id = auth.uid())
  );
create policy "refs: student delete own" on public.proposal_references
  for delete to authenticated
  using (
    exists (select 1 from public.proposals p where p.id = proposal_references.proposal_id and p.student_id = auth.uid())
  );
create policy "refs: read staff or own" on public.proposal_references
  for select to authenticated
  using (
    is_staff()
    or exists (select 1 from public.proposals p where p.id = proposal_references.proposal_id and p.student_id = auth.uid())
  );

-- push_subscriptions: manage own → per-action + merged read
drop policy if exists "push: manage own" on public.push_subscriptions;
drop policy if exists "push: staff read" on public.push_subscriptions;
create policy "push: insert own" on public.push_subscriptions
  for insert to authenticated
  with check (user_id = auth.uid());
create policy "push: update own" on public.push_subscriptions
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy "push: delete own" on public.push_subscriptions
  for delete to authenticated
  using (user_id = auth.uid());
create policy "push: read own or staff" on public.push_subscriptions
  for select to authenticated
  using (user_id = auth.uid() or is_staff());

-- eligibility_verification_requests: merged read
drop policy if exists "verif: staff read all" on public.eligibility_verification_requests;
drop policy if exists "verif: student read own" on public.eligibility_verification_requests;
create policy "verif: read staff or own" on public.eligibility_verification_requests
  for select to authenticated
  using (is_staff() or student_id = auth.uid());

-- approval_logs: merged read
drop policy if exists "logs: staff read" on public.approval_logs;
drop policy if exists "logs: student read own" on public.approval_logs;
create policy "logs: read staff or own" on public.approval_logs
  for select to authenticated
  using (
    is_staff()
    or exists (select 1 from public.proposals p where p.id = approval_logs.proposal_id and p.student_id = auth.uid())
  );

-- payment_records: admin ALL → per-action write + merged read
drop policy if exists "pay_records: admin all" on public.payment_records;
drop policy if exists "pay_records: student read own" on public.payment_records;
create policy "pay_records: admin insert" on public.payment_records
  for insert to authenticated
  with check (is_admin());
create policy "pay_records: admin update" on public.payment_records
  for update to authenticated
  using (is_admin())
  with check (is_admin());
create policy "pay_records: admin delete" on public.payment_records
  for delete to authenticated
  using (is_admin());
create policy "pay_records: read admin or own" on public.payment_records
  for select to authenticated
  using (
    is_admin()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.nim = payment_records.nim)
  );

-- Split remaining `for all` admin policies into per-action policies where a
-- separate SELECT policy already exists (or add one).
drop policy if exists "periods: admin write" on public.academic_periods;
create policy "periods: admin insert" on public.academic_periods for insert to authenticated with check (is_admin());
create policy "periods: admin update" on public.academic_periods for update to authenticated using (is_admin()) with check (is_admin());
create policy "periods: admin delete" on public.academic_periods for delete to authenticated using (is_admin());

drop policy if exists "years: admin write" on public.academic_years;
create policy "years: admin insert" on public.academic_years for insert to authenticated with check (is_admin());
create policy "years: admin update" on public.academic_years for update to authenticated using (is_admin()) with check (is_admin());
create policy "years: admin delete" on public.academic_years for delete to authenticated using (is_admin());

drop policy if exists "app_settings: admin write" on public.app_settings;
create policy "app_settings: admin insert" on public.app_settings for insert to authenticated with check (is_admin());
create policy "app_settings: admin update" on public.app_settings for update to authenticated using (is_admin()) with check (is_admin());
create policy "app_settings: admin delete" on public.app_settings for delete to authenticated using (is_admin());

drop policy if exists "rules: admin write" on public.eligibility_rules;
create policy "rules: admin insert" on public.eligibility_rules for insert to authenticated with check (is_admin());
create policy "rules: admin update" on public.eligibility_rules for update to authenticated using (is_admin()) with check (is_admin());
create policy "rules: admin delete" on public.eligibility_rules for delete to authenticated using (is_admin());

drop policy if exists "sched: admin write" on public.submission_schedules;
create policy "sched: admin insert" on public.submission_schedules for insert to authenticated with check (is_admin());
create policy "sched: admin update" on public.submission_schedules for update to authenticated using (is_admin()) with check (is_admin());
create policy "sched: admin delete" on public.submission_schedules for delete to authenticated using (is_admin());

drop policy if exists "sup: admin write" on public.supervisors;
create policy "sup: admin insert" on public.supervisors for insert to authenticated with check (is_admin());
create policy "sup: admin update" on public.supervisors for update to authenticated using (is_admin()) with check (is_admin());
create policy "sup: admin delete" on public.supervisors for delete to authenticated using (is_admin());

drop policy if exists "announcements: admin all" on public.announcements;
create policy "announcements: admin insert" on public.announcements for insert to authenticated with check (is_admin());
create policy "announcements: admin update" on public.announcements for update to authenticated using (is_admin()) with check (is_admin());
create policy "announcements: admin delete" on public.announcements for delete to authenticated using (is_admin());
create policy "announcements: admin read" on public.announcements for select to authenticated using (is_admin());

drop policy if exists "notification_rules: admin all" on public.notification_rules;
create policy "notification_rules: admin insert" on public.notification_rules for insert to authenticated with check (is_admin());
create policy "notification_rules: admin update" on public.notification_rules for update to authenticated using (is_admin()) with check (is_admin());
create policy "notification_rules: admin delete" on public.notification_rules for delete to authenticated using (is_admin());
create policy "notification_rules: admin read" on public.notification_rules for select to authenticated using (is_admin());

drop policy if exists "pay_imports: admin all" on public.payment_imports;
create policy "pay_imports: admin insert" on public.payment_imports for insert to authenticated with check (is_admin());
create policy "pay_imports: admin update" on public.payment_imports for update to authenticated using (is_admin()) with check (is_admin());
create policy "pay_imports: admin delete" on public.payment_imports for delete to authenticated using (is_admin());
create policy "pay_imports: admin read" on public.payment_imports for select to authenticated using (is_admin());

notify pgrst, 'reload schema';
