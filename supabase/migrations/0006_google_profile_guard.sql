-- Allow first-time NIM + Gmail assignment (Google onboarding / link identity).
-- Blocks later self-service changes to eligibility fields.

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

  -- NIM: only allow filling in when previously empty (Google / onboarding RPC).
  if new.nim is distinct from old.nim and old.nim is not null then
    raise exception 'Mahasiswa tidak dapat mengubah NIM sendiri';
  end if;

  -- Gmail: only allow first link, not swapping to another address.
  if new.google_email is distinct from old.google_email and old.google_email is not null then
    raise exception 'Mahasiswa tidak dapat mengubah Gmail yang sudah terhubung';
  end if;

  if new.role is distinct from old.role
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

notify pgrst, 'reload schema';
