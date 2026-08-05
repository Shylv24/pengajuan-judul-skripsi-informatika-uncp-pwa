-- =====================================================================
-- Migration 0023: Atomic supervisor assignment (update + audit log).
-- Closes the same atomicity gap as 0022 for the admin-only assignment
-- path: previously update + approval_logs insert were two roundtrips.
-- =====================================================================

create or replace function public.assign_proposal_supervisors(
  p_proposal_id uuid,
  p_supervisor_1_id uuid,
  p_supervisor_2_id uuid default null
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
  v_status proposal_status;
begin
  select role into v_role from public.profiles where id = auth.uid();
  if v_role <> 'admin' then
    raise exception 'forbidden';
  end if;

  select * into v_old from public.proposals where id = p_proposal_id;
  if not found then
    raise exception 'proposal tidak ditemukan';
  end if;

  if v_old.status not in ('approved', 'completed') then
    raise exception 'Penugasan pembimbing hanya untuk judul yang sudah disetujui';
  end if;

  -- Supervisor columns are validated by the guard trigger (0022) for admin.
  v_status := case
    when p_supervisor_1_id is not null and p_supervisor_2_id is not null then 'completed'
    else 'approved'
  end;

  update public.proposals
  set supervisor_1_id = p_supervisor_1_id,
      supervisor_2_id = p_supervisor_2_id,
      status = v_status,
      updated_at = now()
  where id = p_proposal_id
  returning * into v_new;

  insert into public.approval_logs (proposal_id, actor_id, action, notes)
  values (
    p_proposal_id,
    auth.uid(),
    'assigned_supervisors',
    case when v_status = 'completed'
      then 'Pembimbing I & II ditetapkan; status selesai.'
      else 'Pembimbing I ditetapkan (Pembimbing II belum).'
    end
  );

  return row_to_json(v_new)::jsonb;
end;
$$;

revoke all on function public.assign_proposal_supervisors(uuid, uuid, uuid) from public;
grant execute on function public.assign_proposal_supervisors(uuid, uuid, uuid) to authenticated;
