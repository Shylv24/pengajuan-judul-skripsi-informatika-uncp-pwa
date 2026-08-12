-- =====================================================================
-- 0033: revert the Google-only signup guard (0032).
-- Product decision (2026-08-12): Google stays the PRIMARY registration
-- path, but the NIM + password signup option is kept for flexibility.
-- handle_new_user returns to the 0020 behavior: synthetic emails are
-- allowed and simply have google_email = null.
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role := 'student';
  v_meta_role text;
  v_google text;
  v_nim text;
  v_phone text;
begin
  v_meta_role := new.raw_user_meta_data ->> 'role';
  if v_meta_role in ('student', 'kaprodi', 'admin') then
    v_role := v_meta_role::user_role;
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

notify pgrst, 'reload schema';
