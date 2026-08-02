-- Migration 0019: Set ON DELETE SET NULL for proposals supervisor references

alter table proposals drop constraint if exists proposals_supervisor_1_id_fkey;
alter table proposals
  add constraint proposals_supervisor_1_id_fkey
  foreign key (supervisor_1_id)
  references supervisors(id)
  on delete set null;

alter table proposals drop constraint if exists proposals_supervisor_2_id_fkey;
alter table proposals
  add constraint proposals_supervisor_2_id_fkey
  foreign key (supervisor_2_id)
  references supervisors(id)
  on delete set null;
