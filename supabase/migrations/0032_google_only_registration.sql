-- =====================================================================
-- 0032: Google-only student registration.
-- The campus has no email accounts, so the app is fully Google-based.
-- Block ANY new auth user whose email follows the synthetic
-- {nim}@student.uncp.ac.id pattern (the former NIM+password path).
-- Existing synthetic accounts are untouched (legacy data; students
-- re-register via Google or are cleaned via CLI Superadmin).
-- Staff accounts (real email, service-role CLI) are unaffected.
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
  if public.is_synthetic_student_email(new.email) then
    raise exception 'Pendaftaran mahasiswa hanya melalui Google. Gunakan tombol "Daftar dengan Google".';
  end if;

  v_meta_role := new.raw_user_meta_data ->> 'role';
  if v_meta_role in ('student', 'kaprodi', 'admin') then
    v_role := v_meta_role::user_role;
  end if;

  v_google := lower(trim(new.email));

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
