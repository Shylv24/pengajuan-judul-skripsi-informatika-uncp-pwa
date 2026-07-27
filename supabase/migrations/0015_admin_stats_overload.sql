-- Drop unscoped admin_dashboard_stats() from 0010; keep period-scoped overload from 0013.
drop function if exists public.admin_dashboard_stats();
