alter table public.proposal_references
  add column document_url text,
  add column document_verified_at timestamptz,
  add constraint proposal_references_document_check check (
    (document_url is null and document_verified_at is null)
    or (document_url is not null and document_verified_at is not null and file_path is null
        and citation_text = document_url and char_length(document_url) <= 2048
        and document_url like 'https://%')
  );

update public.form_fields
set help_text = 'Tulis sitasi lengkap atau tambahkan tautan HTTPS ke PDF yang bisa dibuka publik.'
where field_key = 'references'
  and help_text = 'Minimal 5 referensi buku/jurnal/prosiding/artikel. File referensi disiapkan saat mengajukan.';

create function proposal_internal.valid_citation(value text)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select char_length(citation) between 1 and 2000
    and citation !~* '^([a-z][a-z0-9+.-]*://[^[:space:]]+|([a-z0-9-]+\.)+[a-z]{2,}([/?#][^[:space:]]*)?)$'
  from (select regexp_replace(value, '^[[:space:]]+|[[:space:]]+$', '', 'g') as citation) trimmed;
$$;

revoke all on function proposal_internal.valid_citation(text) from public, anon;
grant execute on function proposal_internal.valid_citation(text) to authenticated;

drop policy "refs: student insert own" on public.proposal_references;
create policy "refs: student insert own" on public.proposal_references
  for insert to authenticated
  with check (
    document_url is null and document_verified_at is null and file_path is null
    and proposal_internal.valid_citation(citation_text)
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_references.proposal_id
        and p.student_id = (select auth.uid())
        and p.status in ('draft', 'revision_required')
    )
  );

drop policy "refs: student update own" on public.proposal_references;
create policy "refs: student update own" on public.proposal_references
  for update to authenticated
  using (
    document_url is null and file_path is null
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_references.proposal_id
        and p.student_id = (select auth.uid())
        and p.status in ('draft', 'revision_required')
    )
  )
  with check (
    document_url is null and document_verified_at is null and file_path is null
    and proposal_internal.valid_citation(citation_text)
    and exists (
      select 1 from public.proposals p
      where p.id = proposal_references.proposal_id
        and p.student_id = (select auth.uid())
        and p.status in ('draft', 'revision_required')
    )
  );

create function proposal_internal.lock_reference_proposal()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_proposal_id uuid;
begin
  if current_user = 'authenticated' then
    if tg_op = 'UPDATE' and old.proposal_id is distinct from new.proposal_id then
      raise exception 'Referensi tidak dapat dipindahkan ke pengajuan lain.' using errcode = '42501';
    end if;

    v_proposal_id := case when tg_op = 'DELETE' then old.proposal_id else new.proposal_id end;

    -- Serialize reference edits with submission, which takes the same parent row lock.
    perform 1 from public.proposals p
    where p.id = v_proposal_id and p.student_id = auth.uid()
      and p.status in ('draft', 'revision_required')
    for no key update;

    if not found and (tg_op <> 'DELETE'
      or exists (select 1 from public.proposals p where p.id = v_proposal_id)) then
      raise exception 'Referensi hanya dapat diubah pada draf yang masih dapat diedit.' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function proposal_internal.lock_reference_proposal() from public, anon;

create trigger trg_lock_reference_proposal
  before insert or update or delete on public.proposal_references
  for each row execute function proposal_internal.lock_reference_proposal();

create function proposal_internal.require_recent_reference_checks()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = 'submitted' and old.status in ('draft', 'revision_required')
     and exists (select 1 from public.form_fields f where f.is_active and f.field_type = 'references')
     and exists (
       select 1 from public.proposal_references r
       where r.proposal_id = new.id and r.document_url is not null
         and r.document_verified_at < clock_timestamp() - interval '15 minutes'
     ) then
    raise exception 'Periksa ulang tautan PDF di daftar referensi sebelum mengirim pengajuan.';
  end if;
  return new;
end;
$$;

revoke all on function proposal_internal.require_recent_reference_checks() from public, anon;

create trigger trg_require_recent_reference_checks
  before update of status on public.proposals
  for each row execute function proposal_internal.require_recent_reference_checks();

create function public.persist_verified_reference(
  p_proposal_id uuid,
  p_student_id uuid,
  p_reference_id uuid,
  p_document_url text,
  p_add boolean
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ref public.proposal_references;
begin
  -- Rechecks and student deletes lock the child first, then the proposal.
  if not p_add then
    perform 1 from public.proposal_references r
    where r.id = p_reference_id and r.proposal_id = p_proposal_id and r.document_url = p_document_url
    for update;
    if not found then
      raise exception 'Referensi sudah berubah.' using errcode = 'P0002';
    end if;
  end if;

  perform 1 from public.proposals p
  where p.id = p_proposal_id and p.student_id = p_student_id
    and p.status in ('draft', 'revision_required')
    and exists (select 1 from public.profiles s where s.id = p_student_id and s.role = 'student')
  for no key update;

  if not found then
    raise exception 'Draf tidak tersedia untuk pemeriksaan referensi.' using errcode = '42501';
  end if;

  if p_add then
    insert into public.proposal_references (
      id, proposal_id, citation_text, document_url, document_verified_at, sort_order
    ) values (
      p_reference_id, p_proposal_id, p_document_url, p_document_url, clock_timestamp(),
      (select coalesce(max(r.sort_order), -1) + 1 from public.proposal_references r where r.proposal_id = p_proposal_id)
    ) on conflict (id) do nothing returning * into v_ref;

    if v_ref.id is null then
      select * into v_ref from public.proposal_references r
      where r.id = p_reference_id and r.proposal_id = p_proposal_id and r.document_url = p_document_url;
    end if;
  else
    update public.proposal_references r set document_verified_at = clock_timestamp()
    where r.id = p_reference_id returning * into v_ref;
  end if;

  if v_ref.id is null then
    raise exception 'Referensi sudah berubah.' using errcode = 'P0002';
  end if;
  return to_jsonb(v_ref);
end;
$$;

revoke all on function public.persist_verified_reference(uuid, uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.persist_verified_reference(uuid, uuid, uuid, text, boolean) to service_role;

create table proposal_internal.reference_pdf_checks (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  window_start timestamptz not null,
  checks integer not null check (checks between 1 and 24)
);

alter table proposal_internal.reference_pdf_checks enable row level security;
grant select, insert, update on proposal_internal.reference_pdf_checks to service_role;

create function public.reserve_reference_pdf_checks(p_student_id uuid, p_count integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_window timestamptz := date_trunc('minute', clock_timestamp());
begin
  if p_count is null or p_count not between 1 and 24 then return false; end if;

  insert into proposal_internal.reference_pdf_checks as counter (student_id, window_start, checks)
  values (p_student_id, v_window, p_count)
  on conflict (student_id) do update
  set window_start = excluded.window_start,
      checks = case when counter.window_start = excluded.window_start then counter.checks + excluded.checks
                    else excluded.checks end
  where counter.window_start < excluded.window_start
    or (counter.window_start = excluded.window_start and counter.checks + excluded.checks <= 24);

  return found;
end;
$$;

revoke all on function public.reserve_reference_pdf_checks(uuid, integer) from public, anon, authenticated;
grant execute on function public.reserve_reference_pdf_checks(uuid, integer) to service_role;

drop policy "references: owner insert" on storage.objects;
drop policy "references: owner update" on storage.objects;
drop policy "references: owner delete" on storage.objects;

notify pgrst, 'reload schema';
