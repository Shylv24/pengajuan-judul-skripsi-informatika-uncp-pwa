-- Announcements (manual + automation) and configurable notification rules.

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  audience text not null default 'student'
    check (audience = 'student'),
  source text not null default 'manual'
    check (source in ('manual', 'automation')),
  rule_id uuid null,
  target_user_id uuid null references profiles (id) on delete cascade,
  scheduled_at timestamptz null,
  sent_at timestamptz null,
  created_by uuid null references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists announcements_sent_idx
  on announcements (audience, sent_at desc)
  where sent_at is not null;

create index if not exists announcements_scheduled_idx
  on announcements (scheduled_at)
  where sent_at is null and scheduled_at is not null;

create table if not exists announcement_reads (
  user_id uuid not null references profiles (id) on delete cascade,
  announcement_id uuid not null references announcements (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, announcement_id)
);

create table if not exists notification_rules (
  id uuid primary key default gen_random_uuid(),
  rule_key text not null unique
    check (rule_key in (
      'submission_open',
      'submission_closed',
      'verified_not_submitted',
      'custom'
    )),
  label text not null,
  description text not null default '',
  is_enabled boolean not null default false,
  title_template text not null,
  body_template text not null,
  send_time time not null default '08:00',
  timezone text not null default 'Asia/Makassar',
  interval_days integer null check (interval_days is null or interval_days >= 1),
  last_run_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Once-per-day runs for mass rules (open/closed).
create table if not exists notification_rule_runs (
  rule_id uuid not null references notification_rules (id) on delete cascade,
  run_date date not null,
  created_at timestamptz not null default now(),
  primary key (rule_id, run_date)
);

-- Per-student deliveries for interval-based rules.
create table if not exists notification_rule_deliveries (
  rule_id uuid not null references notification_rules (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  delivery_date date not null,
  created_at timestamptz not null default now(),
  primary key (rule_id, user_id, delivery_date)
);

alter table announcements
  drop constraint if exists announcements_rule_id_fkey;
alter table announcements
  add constraint announcements_rule_id_fkey
  foreign key (rule_id) references notification_rules (id) on delete set null;

alter table announcements enable row level security;
alter table announcement_reads enable row level security;
alter table notification_rules enable row level security;
alter table notification_rule_runs enable row level security;
alter table notification_rule_deliveries enable row level security;

-- Students see sent announcements aimed at all students, or targeted at them.
drop policy if exists "announcements: student read sent" on announcements;
create policy "announcements: student read sent" on announcements
  for select to authenticated
  using (
    sent_at is not null
    and audience = 'student'
    and (
      target_user_id is null
      or target_user_id = auth.uid()
    )
    and my_role() = 'student'
  );

drop policy if exists "announcements: admin all" on announcements;
create policy "announcements: admin all" on announcements
  for all to authenticated
  using (is_admin())
  with check (is_admin());

drop policy if exists "announcement_reads: own" on announcement_reads;
create policy "announcement_reads: own" on announcement_reads
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "announcement_reads: admin read" on announcement_reads;
create policy "announcement_reads: admin read" on announcement_reads
  for select to authenticated
  using (is_admin());

drop policy if exists "notification_rules: admin all" on notification_rules;
create policy "notification_rules: admin all" on notification_rules
  for all to authenticated
  using (is_admin())
  with check (is_admin());

drop policy if exists "notification_rule_runs: admin read" on notification_rule_runs;
create policy "notification_rule_runs: admin read" on notification_rule_runs
  for select to authenticated
  using (is_admin());

drop policy if exists "notification_rule_deliveries: admin read" on notification_rule_deliveries;
create policy "notification_rule_deliveries: admin read" on notification_rule_deliveries
  for select to authenticated
  using (is_admin());

insert into notification_rules (
  rule_key, label, description, is_enabled,
  title_template, body_template, send_time, timezone, interval_days
) values
  (
    'submission_open',
    'Hari pengajuan dibuka',
    'Dikirim pada hari yang diizinkan di Jadwal Pengajuan, sekitar jam yang diatur.',
    false,
    'Hari pengajuan judul dibuka',
    'Hari ini Anda dapat mengajukan judul skripsi melalui aplikasi. Pastikan data dan referensi sudah lengkap.',
    '08:00',
    'Asia/Makassar',
    null
  ),
  (
    'submission_closed',
    'Hari pengajuan ditutup',
    'Dikirim pada hari yang tidak diizinkan di Jadwal Pengajuan, sekitar jam yang diatur.',
    false,
    'Hari ini pengajuan judul ditutup',
    'Pengajuan judul skripsi tidak dibuka hari ini. Cek jadwal di aplikasi atau hubungi admin prodi.',
    '08:00',
    'Asia/Makassar',
    null
  ),
  (
    'verified_not_submitted',
    'Verifikasi OK, belum mengajukan',
    'Mengingatkan mahasiswa yang sudah diverifikasi kelayakan tetapi belum mengajukan judul. Interval antar pengingat dapat diatur.',
    false,
    'Pengingat: lanjutkan pengajuan judul',
    'Kelayakan Anda sudah diverifikasi, tetapi judul belum diajukan. Silakan lengkapi dan kirim proposal saat jadwal pengajuan dibuka.',
    '09:00',
    'Asia/Makassar',
    3
  )
on conflict (rule_key) do nothing;
