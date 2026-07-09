-- =====================================================================
-- FIX: Google Auth RPC (jalankan SELURUH file ini di Supabase SQL Editor)
-- Project: skripsi-proposal-ucp → pastikan branch "main" / Production
-- =====================================================================

-- 1) Kolom Gmail di profil
alter table public.profiles
  add column if not exists google_email text;

drop index if exists public.profiles_google_email_unique;
create unique index profiles_google_email_unique
  on public.profiles (google_email)
  where google_email is not null;

-- 2) Helper: email sintetis NIM vs Gmail
create or replace function public.is_synthetic_student_email(p_email text)
returns boolean
language sql
immutable
as $$
  select lower(trim(p_email)) like '%@student.uncp.ac.id';
$$;

-- 3) Ambil Gmail dari identity Google user yang sedang login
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

-- 4) RPC utama — lengkapi profil setelah login Google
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

-- 5) RPC hubungkan Gmail ke akun NIM yang sudah ada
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

-- 6) Refresh cache API Supabase (PostgREST)
notify pgrst, 'reload schema';

-- 7) VERIFIKASI — harus mengembalikan 1 baris "complete_google_student_profile"
select routine_name, routine_type
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'complete_google_student_profile',
    'sync_google_email_from_identity',
    'check_google_email_available'
  )
order by routine_name;
