-- =====================================================================
-- NIM-based signup metadata, manual eligibility verification queue,
-- cohort year on profiles, and student profile field guards.
-- =====================================================================

-- ---------- profiles: angkatan + verification timestamp ----------------
alter table profiles
  add column if not exists cohort_year integer,
  add column if not exists eligibility_verified_at timestamptz;

alter table profiles
  add constraint profiles_cohort_year_range
  check (cohort_year is null or (cohort_year >= 2000 and cohort_year <= 2100));

-- ---------- verification requests --------------------------------------
create type verification_request_status as enum ('pending', 'approved', 'rejected');

create table eligibility_verification_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles (id) on delete cascade,
  status verification_request_status not null default 'pending',
  student_note text,
  admin_note text,
  reviewed_by uuid references profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index one_pending_verification_per_student
  on eligibility_verification_requests (student_id)
  where status = 'pending';

create index eligibility_verification_requests_status_created
  on eligibility_verification_requests (status, created_at desc);

-- ---------- signup: persist NIM + phone from auth metadata -------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, nim, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(upper(trim(coalesce(new.raw_user_meta_data ->> 'nim', ''))), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), '')
  );
  return new;
end;
$$;

-- ---------- NIM availability (pre-signup check) ----------------------
create or replace function public.check_nim_available(p_nim text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.profiles
    where nim = upper(trim(p_nim))
  );
$$;

grant execute on function public.check_nim_available(text) to anon, authenticated;

-- ---------- student verification request RPC -------------------------
create or replace function public.request_eligibility_verification(p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  if public.my_role() <> 'student' then
    raise exception 'Hanya mahasiswa yang dapat meminta verifikasi';
  end if;

  if exists (
    select 1
    from public.eligibility_verification_requests
    where student_id = auth.uid() and status = 'pending'
  ) then
    raise exception 'Anda sudah memiliki permintaan verifikasi yang menunggu';
  end if;

  insert into public.eligibility_verification_requests (student_id, student_note)
  values (auth.uid(), nullif(trim(p_note), ''))
  returning id into v_id;

  return v_id;
end;
$$;

grant execute on function public.request_eligibility_verification(text) to authenticated;

-- ---------- guard: students cannot self-edit eligibility fields --------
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

  if new.role is distinct from old.role
    or new.nim is distinct from old.nim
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

drop trigger if exists trg_guard_student_profile_fields on public.profiles;
create trigger trg_guard_student_profile_fields
  before update on public.profiles
  for each row execute function public.guard_student_profile_fields();

-- ---------- RLS: verification requests -------------------------------
alter table eligibility_verification_requests enable row level security;

create policy "verif: student read own" on eligibility_verification_requests
  for select using (student_id = auth.uid());

create policy "verif: staff read all" on eligibility_verification_requests
  for select using (is_staff());

create policy "verif: student insert own pending" on eligibility_verification_requests
  for insert
  with check (
    student_id = auth.uid()
    and my_role() = 'student'
    and status = 'pending'
  );

create policy "verif: admin update" on eligibility_verification_requests
  for update using (is_admin()) with check (is_admin());
