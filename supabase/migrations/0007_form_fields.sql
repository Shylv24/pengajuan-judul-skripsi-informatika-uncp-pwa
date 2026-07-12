-- Dynamic Lampiran form fields + proposal extra answers + tighter refs RLS.
-- Also updates submit trigger to validate against active form_fields.

-- ---------- schema -------------------------------------------------------
create table if not exists form_fields (
  id uuid primary key default gen_random_uuid(),
  field_key text not null unique,
  label text not null,
  help_text text not null default '',
  field_type text not null
    check (field_type in ('short_text', 'long_text', 'select', 'references')),
  storage_kind text not null
    check (storage_kind in ('proposal_column', 'extra')),
  proposal_column text,
  min_words integer,
  min_count integer,
  required boolean not null default true,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  is_system boolean not null default false,
  print_on_cover boolean not null default false,
  print_on_attachment boolean not null default true,
  options jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint form_fields_storage_check check (
    (storage_kind = 'proposal_column' and proposal_column is not null)
    or (storage_kind = 'extra' and proposal_column is null)
    or (field_type = 'references' and storage_kind = 'extra' and proposal_column is null)
  )
);

create index if not exists form_fields_active_sort_idx
  on form_fields (is_active, sort_order);

alter table proposals
  add column if not exists extra_answers jsonb not null default '{}'::jsonb;

-- ---------- seed (Lampiran 1 structure) ---------------------------------
insert into form_fields (
  field_key, label, help_text, field_type, storage_kind, proposal_column,
  min_words, min_count, required, sort_order, is_system,
  print_on_cover, print_on_attachment
) values
  (
    'problem_statement',
    'Temuan Masalah',
    'Masalah harus didukung dengan data awal atau observasi nyata.',
    'long_text', 'proposal_column', 'problem_statement',
    300, null, true, 10, true, false, true
  ),
  (
    'proposed_solution',
    'Usulan Solusi & Tahapan Penelitian',
    'Sertakan metode dan langkah penyelesaian secara ringkas.',
    'long_text', 'proposal_column', 'proposed_solution',
    200, null, true, 20, true, false, true
  ),
  (
    'software_plan',
    'Rencana Software/Aplikasi yang digunakan',
    'Sebutkan IDE, framework, bahasa, dan infrastruktur yang direncanakan.',
    'long_text', 'extra', null,
    null, null, true, 30, true, false, true
  ),
  (
    'research_theme',
    'Tema Pokok Penelitian',
    'Berdasarkan edaran tema skripsi prodi.',
    'short_text', 'proposal_column', 'research_theme',
    null, null, true, 40, true, true, true
  ),
  (
    'proposed_title',
    'Rencana Judul Penelitian',
    '',
    'short_text', 'proposal_column', 'proposed_title',
    null, null, true, 50, true, true, true
  ),
  (
    'research_location',
    'Tempat Penelitian',
    '',
    'short_text', 'proposal_column', 'research_location',
    null, null, true, 60, true, true, true
  ),
  (
    'references',
    'Referensi (Daftar Pustaka)',
    'Minimal 5 referensi buku/jurnal/prosiding/artikel. File referensi disiapkan saat mengajukan.',
    'references', 'extra', null,
    null, 5, true, 70, true, false, true
  )
on conflict (field_key) do nothing;

-- ---------- RLS ----------------------------------------------------------
alter table form_fields enable row level security;

drop policy if exists "form_fields: authenticated read" on form_fields;
create policy "form_fields: authenticated read" on form_fields
  for select to authenticated using (true);

drop policy if exists "form_fields: admin write" on form_fields;
create policy "form_fields: admin write" on form_fields
  for all to authenticated
  using (is_admin())
  with check (is_admin());

-- Tighten proposal_references: students may mutate only while draft/revision.
drop policy if exists "refs: student manage own" on proposal_references;
create policy "refs: student manage own" on proposal_references
  for all
  using (
    exists (
      select 1 from proposals p
      where p.id = proposal_id
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  )
  with check (
    exists (
      select 1 from proposals p
      where p.id = proposal_id
        and p.student_id = auth.uid()
        and p.status in ('draft', 'revision_required')
    )
  );

-- Students may still read their references after submit.
drop policy if exists "refs: student read own" on proposal_references;
create policy "refs: student read own" on proposal_references
  for select
  using (
    exists (
      select 1 from proposals p
      where p.id = proposal_id and p.student_id = auth.uid()
    )
  );

-- ---------- dynamic submit validation ------------------------------------
create or replace function enforce_proposal_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ok boolean;
  v_reason text;
  v_field record;
  v_text text;
  v_words integer;
  v_ref_count integer;
begin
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

    for v_field in
      select * from form_fields
      where is_active = true
      order by sort_order
    loop
      if v_field.field_type = 'references' then
        select count(*) into v_ref_count
          from proposal_references
         where proposal_id = new.id;
        if v_field.required and coalesce(v_field.min_count, 0) > 0
           and v_ref_count < v_field.min_count then
          raise exception '% minimal % item (saat ini %)',
            v_field.label, v_field.min_count, v_ref_count;
        end if;
        continue;
      end if;

      if v_field.storage_kind = 'proposal_column' then
        v_text := case v_field.proposal_column
          when 'problem_statement' then new.problem_statement
          when 'proposed_solution' then new.proposed_solution
          when 'proposed_title' then new.proposed_title
          when 'research_theme' then new.research_theme
          when 'research_location' then new.research_location
          else ''
        end;
      else
        v_text := coalesce(new.extra_answers ->> v_field.field_key, '');
      end if;

      if v_field.required and length(trim(coalesce(v_text, ''))) = 0 then
        raise exception '% wajib diisi', v_field.label;
      end if;

      if v_field.min_words is not null and v_field.min_words > 0 then
        v_words := word_count(coalesce(v_text, ''));
        if v_words < v_field.min_words then
          raise exception '% minimal % kata (saat ini %)',
            v_field.label, v_field.min_words, v_words;
        end if;
      end if;
    end loop;

    new.submitted_at := now();
  end if;

  new.updated_at := now();
  return new;
end;
$$;
