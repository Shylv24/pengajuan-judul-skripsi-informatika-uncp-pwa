-- =====================================================================
-- Google OAuth for students: 1 NIM ↔ 1 Gmail, staff stays email/password.
-- =====================================================================

alter table profiles
  add column if not exists google_email text;

create unique index if not exists profiles_google_email_unique
  on profiles (google_email)
  where google_email is not null;

-- ---------- helpers ----------------------------------------------------
create or replace function public.is_synthetic_student_email(p_email text)
returns boolean
language sql
immutable
as $$
  select lower(trim(p_email)) like '%@student.uncp.ac.id';
$$;

create or replace function public.current_google_email()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select lower(i.email)
  from auth.identities i
  where i.user_id = auth.uid()
    and i.provider = 'google'
  order by i.created_at desc
  limit 1;
$$;

-- ---------- signup trigger: capture Gmail on OAuth ---------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_google text;
begin
  v_google := case
    when public.is_synthetic_student_email(new.email) then null
    else lower(trim(new.email))
  end;

  insert into public.profiles (id, email, full_name, nim, phone, google_email)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(upper(trim(coalesce(new.raw_user_meta_data ->> 'nim', ''))), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    v_google
  );
  return new;
end;
$$;

-- ---------- Google onboarding (first login via Google) ----------------
create or replace function public.complete_google_student_profile(
  p_nim text,
  p_phone text,
  p_full_name text
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_nim text := upper(trim(p_nim));
  v_phone text := nullif(trim(p_phone), '');
  v_name text := nullif(trim(p_full_name), '');
  v_google text := public.current_google_email();
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  if public.my_role() <> 'student' then
    raise exception 'Hanya mahasiswa yang dapat melengkapi profil Google';
  end if;

  if v_google is null then
    raise exception 'Akun Google tidak ditemukan. Masuk ulang dengan Google.';
  end if;

  if v_nim is null or length(v_nim) < 6 then
    raise exception 'NIM tidak valid';
  end if;

  if exists (
    select 1 from public.profiles
    where nim = v_nim and id <> auth.uid()
  ) then
    raise exception
      'NIM sudah terdaftar. Masuk dengan NIM dan kata sandi, lalu hubungkan Google di Profil.';
  end if;

  if exists (
    select 1 from public.profiles
    where google_email = v_google and id <> auth.uid()
  ) then
    raise exception 'Gmail ini sudah terhubung ke akun lain';
  end if;

  update public.profiles
  set
    nim = v_nim,
    phone = v_phone,
    full_name = coalesce(v_name, full_name),
    google_email = v_google,
    email = v_google
  where id = auth.uid();
end;
$$;

grant execute on function public.complete_google_student_profile(text, text, text) to authenticated;

-- ---------- Link Google to existing NIM account -----------------------
create or replace function public.sync_google_email_from_identity()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_google text := public.current_google_email();
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  if public.my_role() <> 'student' then
    raise exception 'Hanya mahasiswa yang dapat menghubungkan Google';
  end if;

  if v_google is null then
    raise exception 'Akun Google belum terhubung';
  end if;

  if exists (
    select 1 from public.profiles
    where google_email = v_google and id <> auth.uid()
  ) then
    raise exception 'Gmail ini sudah terhubung ke NIM lain';
  end if;

  update public.profiles
  set google_email = v_google
  where id = auth.uid();
end;
$$;

grant execute on function public.sync_google_email_from_identity() to authenticated;

create or replace function public.check_google_email_available(p_email text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.profiles
    where google_email = lower(trim(p_email))
  );
$$;

grant execute on function public.check_google_email_available(text) to authenticated;

-- ---------- block self-edit of google_email ----------------------------
create or replace function public.guard_student_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  if auth.uid() is distinct from old.id then
    return new;
  end if;

  if new.nim is distinct from old.nim and old.nim is not null then
    raise exception 'Mahasiswa tidak dapat mengubah NIM sendiri';
  end if;

  if new.google_email is distinct from old.google_email and old.google_email is not null then
    raise exception 'Mahasiswa tidak dapat mengubah Gmail yang sudah terhubung';
  end if;

  if new.role is distinct from old.role
    or new.total_sks is distinct from old.total_sks
    or new.current_semester is distinct from old.current_semester
    or new.pdk_completed is distinct from old.pdk_completed
    or new.is_registered_current_semester is distinct from old.is_registered_current_semester
    or new.concentration is distinct from old.concentration
    or new.cohort_year is distinct from old.cohort_year
    or new.student_status is distinct from old.student_status
    or new.eligibility_verified_at is distinct from old.eligibility_verified_at
  then
    raise exception 'Mahasiswa tidak dapat mengubah data kelayakan sendiri';
  end if;

  return new;
end;
$$;
