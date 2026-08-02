-- Seed default staff portal settings and allow public reading for login page check

insert into eligibility_rules (rule_key, rule_value, is_active)
values
  ('staff_login_path', 'portal-staf', true),
  ('staff_portal_enabled', 'true', true)
on conflict (rule_key) do nothing;

drop policy if exists "rules: public read staff portal settings" on eligibility_rules;
create policy "rules: public read staff portal settings" on eligibility_rules
  for select to anon, authenticated
  using (rule_key in ('staff_login_path', 'staff_portal_enabled'));
