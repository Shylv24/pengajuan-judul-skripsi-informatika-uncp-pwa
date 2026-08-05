-- =====================================================================
-- Migration 0022: Restrict staff proposal writes to decision columns and
-- make Kaprodi decisions atomic (single RPC: update + audit log).
-- =====================================================================

-- ---------- 1) Column-level guard for staff updates ------------------
-- Residual risk from REVIEW.md: `prop: kaprodi update` let any staff
-- member rewrite ANY proposal column (e.g. problem_statement). This
-- trigger keeps RLS row-level access but restricts what staff may change:
--   - kaprodi: decision columns only (status, revision_notes,
--     approved_by, approved_at, submission_stage)
--   - admin:   + supervisor assignment (supervisor_1_id, supervisor_2_id)
--   - students: unaffected (their own policy already gates row access)
create or replace function public.guard_proposal_staff_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role;
begin
  select role into v_role from public.profiles where id = auth.uid();

  -- Students (draft/revision flow) may edit their own content freely.
  if v_role is null or v_role = 'student' then
    return new;
  end if;

  -- Admin may also assign supervisors; kaprodi may only decide titles.
  -- updated_at is trigger-managed; ignore it in the diff.

  if v_role = 'kaprodi'
     and (new.supervisor_1_id is distinct from old.supervisor_1_id
          or new.supervisor_2_id is distinct from old.supervisor_2_id) then
    raise exception 'Kaprodi tidak dapat menetapkan pembimbing';
  end if;

  -- Detect any other column change beyond the decision set.
  if new.problem_statement is distinct from old.problem_statement
     or new.proposed_solution is distinct from old.proposed_solution
     or new.proposed_title is distinct from old.proposed_title
     or new.concentration is distinct from old.concentration
     or new.research_theme is distinct from old.research_theme
     or new.research_location is distinct from old.research_location
     or new.extra_answers is distinct from old.extra_answers
     or new.student_id is distinct from old.student_id
     or new.client_id is distinct from old.client_id
     or new.academic_period_id is distinct from old.academic_period_id
     or new.academic_year_id is distinct from old.academic_year_id
     or new.submitted_at is distinct from old.submitted_at
     or new.created_at is distinct from old.created_at then
    raise exception 'Staf hanya dapat mengubah kolom keputusan pada proposal';
  end if;

  return new;
end;
$$;

create trigger trg_guard_proposal_staff_update
  before update on proposals
  for each row execute function public.guard_proposal_staff_update();

-- ---------- 2) Atomic Kaprodi decision (update + audit log) ----------
create or replace function public.decide_proposal(
  p_proposal_id uuid,
  p_status text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role;
  v_old proposals%rowtype;
  v_new proposals%rowtype;
begin
  select role into v_role from public.profiles where id = auth.uid();
  if v_role not in ('kaprodi', 'admin') then
    raise exception 'forbidden';
  end if;

  if p_status not in ('approved', 'revision_required', 'rejected') then
    raise exception 'status tidak valid';
  end if;

  select * into v_old from public.proposals where id = p_proposal_id;
  if not found then
    raise exception 'proposal tidak ditemukan';
  end if;

  if v_old.status not in ('submitted', 'under_review') then
    raise exception 'Transisi dari status % tidak diizinkan', v_old.status;
  end if;

  update public.proposals
  set status = p_status::proposal_status,
      revision_notes = case
        when p_status in ('revision_required', 'rejected') then p_notes
        else revision_notes
      end,
      approved_by = case when p_status = 'approved' then auth.uid() else approved_by end,
      approved_at = case when p_status = 'approved' then now() else approved_at end,
      updated_at = now()
  where id = p_proposal_id
  returning * into v_new;

  insert into public.approval_logs (proposal_id, actor_id, action, notes)
  values (p_proposal_id, auth.uid(), p_status, p_notes);

  return row_to_json(v_new)::jsonb;
end;
$$;

revoke all on function public.decide_proposal(uuid, text, text) from public;
grant execute on function public.decide_proposal(uuid, text, text) to authenticated;
