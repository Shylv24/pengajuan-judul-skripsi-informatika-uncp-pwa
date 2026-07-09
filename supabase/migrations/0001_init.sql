-- =====================================================================
-- Skripsi Proposal PWA — initial schema + RLS
-- All business rules (eligibility, submission window, status transitions,
-- word counts, one-pipeline-per-year) are enforced HERE, not in the client.
-- Timezone reference: Asia/Makassar (WITA, UTC+8) — Palopo.
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
create type user_role as enum ('student', 'kaprodi', 'admin');
create type student_status as enum ('reguler', 'konversi');
create type concentration as enum ('rpl', 'jaringan', 'sig', 'multimedia', 'desain_web');
create type proposal_status as enum (
  'draft',
  'submitted',
  'under_review',
  'revision_required',
  'approved',
  'rejected',
  'completed'
);

-- ---------- academic_years ------------------------------------------
create table academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,          -- e.g. "2025/2026"
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);

-- Only one current academic year at a time.
create unique index one_current_academic_year
  on academic_years (is_current)
  where is_current;

-- ---------- profiles (extends auth.users) ---------------------------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role user_role not null default 'student',
  nim text unique,
  full_name text not null default '',
  phone text,
  email text,
  student_status student_status default 'reguler',
  concentration concentration,
  total_sks integer not null default 0,
  current_semester integer not null default 1,
  pdk_completed boolean not null default false,
  is_registered_current_semester boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- eligibility_rules (admin-configurable) ------------------
create table eligibility_rules (
  rule_key text primary key,
  rule_value text not null,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ---------- submission_schedules (allowed submission days) ----------
create table submission_schedules (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references academic_years (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6), -- 0=Sunday
  is_active boolean not null default true,
  unique (academic_year_id, day_of_week)
);

-- ---------- supervisors (lookup only — no auth, no quota) -----------
create table supervisors (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  nidn text unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- proposals ------------------------------------------------
create table proposals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique,      -- offline idempotency key from client
  student_id uuid not null references profiles (id) on delete cascade,
  academic_year_id uuid not null references academic_years (id),
  concentration concentration not null,
  research_theme text not null default '',
  research_location text not null default '',
  proposed_title text not null default '',
  problem_statement text not null default '',   -- Temuan Masalah (>= 300 words on submit)
  proposed_solution text not null default '',   -- Usulan Solusi  (>= 200 words on submit)
  status proposal_status not null default 'draft',
  submission_stage text,               -- filled by Kaprodi on approval
  revision_notes text,
  supervisor_1_id uuid references supervisors (id),
  supervisor_2_id uuid references supervisors (id),
  approved_by uuid references profiles (id),
  approved_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One active pipeline per student per academic year (ADR-006).
create unique index one_active_proposal_per_year
  on proposals (student_id, academic_year_id)
  where status in ('draft', 'submitted', 'under_review', 'revision_required');

create index proposals_status_idx on proposals (status);
create index proposals_student_idx on proposals (student_id);

-- ---------- proposal_references -------------------------------------
create table proposal_references (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references proposals (id) on delete cascade,
  citation_text text not null,
  sort_order integer not null default 0,
  file_path text,                      -- Supabase Storage path (journal PDF)
  created_at timestamptz not null default now()
);

create index refs_proposal_idx on proposal_references (proposal_id);

-- ---------- approval_logs (audit) -----------------------------------
create table approval_logs (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references proposals (id) on delete cascade,
  actor_id uuid references profiles (id),
  action text not null,                -- submitted | approved | revision_required | rejected | assigned_supervisors
  notes text,
  created_at timestamptz not null default now()
);

create index logs_proposal_idx on approval_logs (proposal_id);

-- ---------- push_subscriptions --------------------------------------
create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Helper functions (SECURITY DEFINER to avoid RLS recursion)
-- =====================================================================
create or replace function public.my_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role in ('kaprodi', 'admin')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_kaprodi()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'kaprodi'
  );
$$;

-- Word counter used for validation.
create or replace function public.word_count(txt text)
returns integer
language sql
immutable
as $$
  select case
    when txt is null or length(trim(txt)) = 0 then 0
    else array_length(regexp_split_to_array(trim(txt), '\s+'), 1)
  end;
$$;

-- Eligibility check against admin-configurable rules.
create or replace function public.check_student_eligibility(p_student uuid)
returns table (ok boolean, reason text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  p profiles%rowtype;
  v_min_sks integer;
  v_min_sem integer;
  v_req_pdk boolean;
  v_req_reg boolean;
begin
  select * into p from profiles where id = p_student;
  if not found then
    return query select false, 'Profil mahasiswa tidak ditemukan'; return;
  end if;

  select coalesce(nullif(rule_value, ''), '0')::int into v_min_sks
    from eligibility_rules where rule_key = 'min_sks' and is_active;
  select coalesce(nullif(rule_value, ''), '0')::int into v_min_sem
    from eligibility_rules where rule_key = 'min_semester' and is_active;
  select coalesce(lower(rule_value) = 'true', false) into v_req_pdk
    from eligibility_rules where rule_key = 'require_pdk' and is_active;
  select coalesce(lower(rule_value) = 'true', false) into v_req_reg
    from eligibility_rules where rule_key = 'require_registration' and is_active;

  if v_min_sks is not null and p.total_sks < v_min_sks then
    return query select false, format('SKS %s/%s belum memenuhi syarat', p.total_sks, v_min_sks); return;
  end if;
  if v_min_sem is not null and p.current_semester < v_min_sem then
    return query select false, format('Semester %s — minimal semester %s', p.current_semester, v_min_sem); return;
  end if;
  if v_req_pdk and not p.pdk_completed then
    return query select false, 'Praktek Dunia Kerja (PDK) belum selesai'; return;
  end if;
  if v_req_reg and not p.is_registered_current_semester then
    return query select false, 'Belum registrasi semester aktif'; return;
  end if;

  return query select true, 'Memenuhi syarat';
end;
$$;

-- Is today an allowed submission day for the current academic year?
create or replace function public.is_submission_day_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from submission_schedules s
    join academic_years y on y.id = s.academic_year_id
    where y.is_current
      and s.is_active
      and s.day_of_week = extract(dow from (now() at time zone 'Asia/Makassar'))::int
  );
$$;

-- =====================================================================
-- Trigger: enforce proposal rules on insert/update
-- =====================================================================
create or replace function public.enforce_proposal_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ok boolean;
  v_reason text;
begin
  if tg_op = 'INSERT' then
    -- Block a brand-new proposal if the student already has an
    -- approved/completed proposal in the same academic year (ADR-006).
    if exists (
      select 1 from proposals
      where student_id = new.student_id
        and academic_year_id = new.academic_year_id
        and status in ('approved', 'completed')
    ) then
      raise exception 'Anda sudah memiliki judul yang disetujui pada tahun akademik ini';
    end if;
    new.updated_at := now();
    return new;
  end if;

  new.updated_at := now();

  -- Student transitions draft/revision -> submitted.
  if new.status = 'submitted' and old.status in ('draft', 'revision_required') then
    select ok, reason into v_ok, v_reason
      from check_student_eligibility(new.student_id);
    if not v_ok then
      raise exception 'Tidak dapat mengirim: %', v_reason;
    end if;

    if not is_submission_day_open() then
      raise exception 'Pengajuan hanya dibuka pada hari yang ditentukan prodi';
    end if;

    if word_count(new.problem_statement) < 300 then
      raise exception 'Temuan Masalah minimal 300 kata (saat ini %)', word_count(new.problem_statement);
    end if;
    if word_count(new.proposed_solution) < 200 then
      raise exception 'Usulan Solusi minimal 200 kata (saat ini %)', word_count(new.proposed_solution);
    end if;

    new.submitted_at := now();
  end if;

  return new;
end;
$$;

create trigger trg_enforce_proposal_rules
  before insert or update on proposals
  for each row execute function public.enforce_proposal_rules();

-- Auto-create profile on new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
