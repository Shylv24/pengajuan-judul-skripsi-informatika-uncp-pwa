-- =====================================================================
-- Seed data — eligibility rules (v1) + current academic year + schedule
-- Values confirmed with prodi (2026-07-08):
--   SKS >= 130, semester >= 7, PDK passed, registration required.
-- =====================================================================

insert into eligibility_rules (rule_key, rule_value, is_active) values
  ('min_sks', '130', true),
  ('min_semester', '7', true),
  ('require_pdk', 'true', true),
  ('require_registration', 'true', true)
on conflict (rule_key) do update
  set rule_value = excluded.rule_value, is_active = excluded.is_active;

-- Current academic year.
insert into academic_years (label, is_current)
values ('2025/2026', true)
on conflict (label) do nothing;

-- Example submission days: Monday (1) and Thursday (4).
insert into submission_schedules (academic_year_id, day_of_week, is_active)
select y.id, d.dow, true
from academic_years y
cross join (values (1), (4)) as d(dow)
where y.is_current
on conflict (academic_year_id, day_of_week) do nothing;

-- Example supervisors (lookup only).
insert into supervisors (full_name, nidn, is_active) values
  ('Vicky Bin Djusmin, S.Kom., M.Kom.', '0927119004', true)
on conflict (nidn) do nothing;
