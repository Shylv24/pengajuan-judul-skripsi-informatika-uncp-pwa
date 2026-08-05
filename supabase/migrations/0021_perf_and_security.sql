-- =====================================================================
-- Migration 0021: Performance (pg_trgm search + composite index) &
-- security hardening (role-escalation fix, search_path, anon revokes)
-- =====================================================================

-- ---------- 1) Full-text-ish search support (ILIKE %q%) --------------
create extension if not exists pg_trgm;

create index if not exists profiles_full_name_trgm_idx
  on profiles using gin (full_name gin_trgm_ops);
create index if not exists profiles_nim_trgm_idx
  on profiles using gin (nim gin_trgm_ops);
create index if not exists profiles_phone_trgm_idx
  on profiles using gin (phone gin_trgm_ops);
create index if not exists profiles_email_trgm_idx
  on profiles using gin (email gin_trgm_ops);
create index if not exists profiles_google_email_trgm_idx
  on profiles using gin (google_email gin_trgm_ops);

-- Review queue / assignment lists filter by period + status, ordered by date.
create index if not exists proposals_period_status_submitted_idx
  on proposals (academic_period_id, status, submitted_at);
create index if not exists proposals_period_status_approved_idx
  on proposals (academic_period_id, status, approved_at desc);

-- ---------- 2) Server-side student search (one roundtrip) ------------
create or replace function public.search_students(
  p_q text default '',
  p_period_id uuid default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
  v_q text;
begin
  if not public.is_staff() then
    raise exception 'forbidden';
  end if;

  v_q := coalesce(nullif(trim(p_q), ''), '');

  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.full_name), '[]'::jsonb)
  into v_rows
  from (
    select p.*
    from profiles p
    where p.role = 'student'
      and (
        v_q = ''
        or p.full_name ilike '%' || v_q || '%'
        or p.nim ilike '%' || v_q || '%'
        or p.phone ilike '%' || v_q || '%'
        or p.email ilike '%' || v_q || '%'
        or p.google_email ilike '%' || v_q || '%'
      )
      and (
        p_period_id is null
        or exists (
          select 1 from proposals pr
          where pr.student_id = p.id and pr.academic_period_id = p_period_id
        )
      )
    order by p.full_name
    limit greatest(1, least(p_limit, 500)) offset greatest(0, p_offset)
  ) t;

  return v_rows;
end;
$$;

revoke all on function public.search_students(text, uuid, integer, integer) from public;
grant execute on function public.search_students(text, uuid, integer, integer) to authenticated;

-- ---------- 3) CRITICAL: stop public role escalation -----------------
-- handle_new_user previously trusted raw_user_meta_data->>'role' from ANY
-- signup; a crafted public /signup request could mint kaprodi/admin
-- accounts. Staff roles now require the service_role (superadmin CLI /
-- server-side creation). Regular signups always become 'student'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role := 'student';
  v_meta_role text;
  v_is_service_role boolean;
  v_google text;
  v_nim text;
  v_phone text;
begin
  v_is_service_role := (
    current_user = 'service_role' or
    session_user = 'service_role' or
    coalesce(current_setting('role', true), '') = 'service_role' or
    coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
  );

  if v_is_service_role then
    v_meta_role := new.raw_user_meta_data ->> 'role';
    if v_meta_role in ('student', 'kaprodi', 'admin') then
      v_role := v_meta_role::user_role;
    end if;
  end if;

  v_google := case
    when public.is_synthetic_student_email(new.email) then null
    else lower(trim(new.email))
  end;

  v_nim := nullif(upper(trim(coalesce(new.raw_user_meta_data ->> 'nim', ''))), '');
  v_phone := nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), '');

  insert into public.profiles (id, email, full_name, nim, phone, role, google_email)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    v_nim,
    v_phone,
    v_role,
    v_google
  )
  on conflict (id) do update set
    role = excluded.role,
    full_name = coalesce(nullif(excluded.full_name, ''), profiles.full_name),
    email = coalesce(excluded.email, profiles.email),
    nim = coalesce(excluded.nim, profiles.nim),
    phone = coalesce(excluded.phone, profiles.phone),
    google_email = coalesce(excluded.google_email, profiles.google_email);

  return new;
end;
$$;

-- ---------- 4) search_path hardening (advisors) ----------------------
create or replace function public.word_count(txt text)
returns integer
language sql
immutable
set search_path = public
as $$
  select case
    when txt is null or length(trim(txt)) = 0 then 0
    else array_length(regexp_split_to_array(trim(txt), '\s+'), 1)
  end;
$$;

create or replace function public.is_synthetic_student_email(p_email text)
returns boolean
language sql
stable
set search_path = public
as $$
  select p_email is not null
     and p_email like '%@student.uncp.ac.id'
     and left(p_email, position('@' in p_email) - 1) ~ '^[0-9]+$';
$$;

-- ---------- 5) Revoke anon RPC surface on internal functions ---------
-- Kept for anon (needed pre-login): check_nim_available,
-- check_google_email_available. Everything else is auth-gated; triggers
-- and RLS policy calls are unaffected by these revokes.

revoke execute on function public.admin_dashboard_stats(uuid) from anon;
revoke execute on function public.supervisor_load_stats() from anon;
revoke execute on function public.set_current_academic_period(uuid) from anon;
revoke execute on function public.reorder_form_fields(uuid[]) from anon;
revoke execute on function public.reorder_research_themes(uuid[]) from anon;
revoke execute on function public.check_student_eligibility(uuid) from anon;
revoke execute on function public.request_eligibility_verification(text) from anon;
revoke execute on function public.complete_google_student_profile(text, text, text) from anon;
revoke execute on function public.sync_google_email_from_identity() from anon;
revoke execute on function public.current_google_email() from anon;
revoke execute on function public.enforce_proposal_rules() from anon;
revoke execute on function public.handle_new_user() from anon;
revoke execute on function public.guard_role_change() from anon;
revoke execute on function public.guard_student_profile_fields() from anon;
revoke execute on function public.rls_auto_enable() from anon;
revoke execute on function public.is_admin() from anon;
revoke execute on function public.is_kaprodi() from anon;
revoke execute on function public.is_staff() from anon;
revoke execute on function public.my_role() from anon;
revoke execute on function public.current_academic_period_id() from anon;
revoke execute on function public.is_submission_day_open() from anon;
revoke execute on function public.word_count(text) from anon, authenticated;
revoke execute on function public.is_synthetic_student_email(text) from anon, authenticated;
