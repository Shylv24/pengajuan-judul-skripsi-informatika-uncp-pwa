-- Research themes catalog (edaran prodi) + theme_select form field type.

alter table form_fields
  drop constraint if exists form_fields_field_type_check;

alter table form_fields
  add constraint form_fields_field_type_check
  check (field_type in ('short_text', 'long_text', 'select', 'references', 'theme_select'));

update form_fields
set
  field_type = 'theme_select',
  help_text = 'Pilih sesuai edaran tema skripsi prodi untuk konsentrasi dan tahun akademik Anda.',
  updated_at = now()
where field_key = 'research_theme';

create table if not exists research_themes (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references academic_years (id) on delete cascade,
  concentration concentration not null,
  title text not null,
  description text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (academic_year_id, concentration, title)
);

create index if not exists research_themes_lookup_idx
  on research_themes (academic_year_id, concentration, is_active, sort_order);

alter table research_themes enable row level security;

drop policy if exists "research_themes: authenticated read" on research_themes;
create policy "research_themes: authenticated read" on research_themes
  for select to authenticated using (true);

drop policy if exists "research_themes: admin write" on research_themes;
create policy "research_themes: admin write" on research_themes
  for all to authenticated
  using (is_admin())
  with check (is_admin());

-- Seed tema utama from Surat Edaran TA 2025/2026 (current academic year).
insert into research_themes (academic_year_id, concentration, title, sort_order)
select ay.id, v.concentration::concentration, v.title, v.sort_order
from academic_years ay
cross join (
  values
    -- SIG
    ('sig', 'Integrasi WebGis dengan AI', 10),
    ('sig', 'GIS untuk Pertanian presisi/modern', 20),
    ('sig', 'GIS untuk kebencanaan', 30),
    ('sig', 'GIS untuk pengelolaan sumberdaya alam dan lingkungan', 40),
    ('sig', 'Integrasi GIS dengan Sistem Pengambilan Keputusan dan Sistem Pakar', 50),
    ('sig', 'Integrasi GIS dengan Desa Digital', 60),
    ('sig', 'GIS untuk Kesehatan, Pendidikan, Wisata dan Kajian Sosial', 70),
    ('sig', 'Penginderaan Jauh dan Analisis Citra Satelit', 80),
    -- Desain Web
    ('desain_web', 'Sistem Informasi dalam bidang Budaya, Pariwisata', 10),
    ('desain_web', 'Pertanian Berbasis Website', 20),
    ('desain_web', 'Desain Template Website berbasis CMS', 30),
    ('desain_web', 'Transportasi Berbasis Website', 40),
    ('desain_web', 'Pemerintahan/E-Government', 50),
    ('desain_web', 'Analisis Pengembangan Smart City', 60),
    ('desain_web', 'Pengembangan Website berbasis Lingkungan Hidup', 70),
    ('desain_web', 'Desain UI/UX', 80),
    ('desain_web', 'Mobile App/Web App berbasis PWA', 90),
    ('desain_web', 'Implementasi Webserver', 100),
    -- Multimedia
    ('multimedia', 'Teknologi Multimedia dan AI', 10),
    ('multimedia', 'Integrasi GIS dengan Virtual Reality (VR)', 20),
    ('multimedia', 'Visualisasi 3D Menggunakan Augmented Reality pada Bidang Kesehatan dan Pertanian', 30),
    ('multimedia', 'Media Informasi berbasis AR/VR', 40),
    ('multimedia', 'Game Edukasi untuk Anak Berkebutuhan Khusus berbasis AR/VR', 50),
    ('multimedia', 'Animasi 3D', 60),
    ('multimedia', 'Multimedia Interaktif berbasis Kearifan Lokal', 70),
    ('multimedia', 'Peningkatan Kualitas/Segmentasi/Klasifikasi Citra Digital', 80),
    ('multimedia', 'Pemodelan Objek berbasis VR/AR', 90),
    ('multimedia', 'Virtual Tour Budaya', 100),
    -- RPL
    ('rpl', 'Aplikasi Sistem Pakar berbasis kearifan lokal, Hukum dan Keuangan', 10),
    ('rpl', 'Penerapan Machine Learning', 20),
    ('rpl', 'Penerapan Mobile App dalam Green Economy', 30),
    ('rpl', 'Sistem Pendukung Keputusan', 40),
    ('rpl', 'Sistem Cerdas berbasis Internet of Things', 50),
    ('rpl', 'Sistem Otomasi berbasis ERP', 60),
    ('rpl', 'Implementasi Data Mining', 70),
    ('rpl', 'Audit Sistem Informasi', 80),
    ('rpl', 'Smart City', 90),
    ('rpl', 'Market Place berbasis Mobile', 100),
    ('rpl', 'Komputer Vision', 110),
    -- Jaringan
    ('jaringan', 'Evaluasi/Audit Sistem Jaringan', 10),
    ('jaringan', 'Sistem Administrasi Jaringan (SysAdmin)', 20),
    ('jaringan', 'Analisis Performa Router Pada jaringan', 30),
    ('jaringan', 'Network Penetration & Security', 40),
    ('jaringan', 'Cloud & Virtualisasi', 50),
    ('jaringan', 'Monitoring & Manajemen', 60),
    ('jaringan', 'Network Security', 70),
    ('jaringan', 'IoT & Edge Computing (Smart Campus/Smart City)', 80),
    ('jaringan', 'Cybersecurity & Network Defense', 90),
    ('jaringan', 'Cloud Networking & Virtualization', 100)
) as v(concentration, title, sort_order)
where ay.is_current = true
on conflict (academic_year_id, concentration, title) do nothing;
