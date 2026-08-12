-- =====================================================================
-- 0035: finish RLS policy merges (remaining 7 advisor WARNs).
-- Merges remaining duplicate SELECT policies into single OR'd policies and
-- splits leftover `for all` admin policies into per-action policies.
-- Semantics preserved exactly (verified against pg_policy expressions).
-- =====================================================================

-- eligibility_rules: single read policy covering anon portal keys + auth users
drop policy if exists "rules: public read staff portal settings" on public.eligibility_rules;
drop policy if exists "rules: read all authenticated" on public.eligibility_rules;
create policy "rules: read" on public.eligibility_rules
  for select to authenticated, anon
  using (
    auth.uid() is not null
    or rule_key = any (array['staff_login_path'::text, 'staff_portal_enabled'::text])
  );

-- announcement_reads: own ALL → per-action + merged read
drop policy if exists "announcement_reads: own" on public.announcement_reads;
drop policy if exists "announcement_reads: admin read" on public.announcement_reads;
create policy "announcement_reads: insert own" on public.announcement_reads
  for insert to authenticated
  with check (user_id = auth.uid());
create policy "announcement_reads: update own" on public.announcement_reads
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy "announcement_reads: delete own" on public.announcement_reads
  for delete to authenticated
  using (user_id = auth.uid());
create policy "announcement_reads: read own or admin" on public.announcement_reads
  for select to authenticated
  using (user_id = auth.uid() or is_admin());

-- announcements: merged read (admin OR student-visible)
drop policy if exists "announcements: admin read" on public.announcements;
drop policy if exists "announcements: student read sent" on public.announcements;
create policy "announcements: read" on public.announcements
  for select to authenticated
  using (
    is_admin()
    or (
      sent_at is not null
      and audience = 'student'::text
      and (target_user_id is null or target_user_id = auth.uid())
      and my_role() = 'student'::user_role
    )
  );

-- form_fields: admin write ALL → per-action (read policy already exists)
drop policy if exists "form_fields: admin write" on public.form_fields;
create policy "form_fields: admin insert" on public.form_fields for insert to authenticated with check (is_admin());
create policy "form_fields: admin update" on public.form_fields for update to authenticated using (is_admin()) with check (is_admin());
create policy "form_fields: admin delete" on public.form_fields for delete to authenticated using (is_admin());

-- research_themes: admin write ALL → per-action (read policy already exists)
drop policy if exists "research_themes: admin write" on public.research_themes;
create policy "research_themes: admin insert" on public.research_themes for insert to authenticated with check (is_admin());
create policy "research_themes: admin update" on public.research_themes for update to authenticated using (is_admin()) with check (is_admin());
create policy "research_themes: admin delete" on public.research_themes for delete to authenticated using (is_admin());

-- writing_guides: admin all → per-action + merged read
drop policy if exists "guides: admin all" on public.writing_guides;
drop policy if exists "guides: authenticated read active" on public.writing_guides;
create policy "guides: admin insert" on public.writing_guides for insert to authenticated with check (is_admin());
create policy "guides: admin update" on public.writing_guides for update to authenticated using (is_admin()) with check (is_admin());
create policy "guides: admin delete" on public.writing_guides for delete to authenticated using (is_admin());
create policy "guides: read" on public.writing_guides
  for select to authenticated
  using (is_admin() or is_active = true);

notify pgrst, 'reload schema';
