-- =====================================================================
-- Migration 0025: Writing guides (Panduan Penulisan Proposal / Skripsi)
--
-- Admin-managed downloadable PDF documents shown to students only after
-- their proposal is approved/completed. Each guide is a single file in the
-- `guides` Supabase Storage bucket. Mirror the `references` bucket pattern
-- (public read URLs, admin-only writes).
-- =====================================================================

-- ---------- Table ----------------------------------------------------

create table if not exists public.writing_guides (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'proposal',
  file_path text not null,
  file_size_kb integer not null default 0,
  visible_after_approval boolean not null default true,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists writing_guides_active_sort_idx
  on public.writing_guides (is_active, sort_order);

create index if not exists writing_guides_category_idx
  on public.writing_guides (category);

-- ---------- RLS ------------------------------------------------------

alter table public.writing_guides enable row level security;

drop policy if exists "guides: authenticated read active" on public.writing_guides;
create policy "guides: authenticated read active" on public.writing_guides
  for select to authenticated
  using (is_active = true);

drop policy if exists "guides: admin all" on public.writing_guides;
create policy "guides: admin all" on public.writing_guides
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Storage bucket ------------------------------------------
-- The `guides` bucket is PUBLIC (anyone with the URL may read). Admins
-- upload via the AuthRLS/storage.objects policies below. If your role
-- cannot insert into storage.buckets, run this block manually via the
-- Supabase Dashboard → SQL editor.

insert into storage.buckets (id, name, public)
values ('guides', 'guides', true)
on conflict (id) do nothing;

-- ---------- RLS on storage.objects for the guides bucket -------------

drop policy if exists "guides: public read" on storage.objects;
create policy "guides: public read" on storage.objects
  for select
  using (bucket_id = 'guides');

drop policy if exists "guides: admin insert" on storage.objects;
create policy "guides: admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'guides' and public.is_admin());

drop policy if exists "guides: admin update" on storage.objects;
create policy "guides: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'guides' and public.is_admin())
  with check (bucket_id = 'guides' and public.is_admin());

drop policy if exists "guides: admin delete" on storage.objects;
create policy "guides: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'guides' and public.is_admin());