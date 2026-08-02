-- Robust service_role detection for role changes and new user creation

create or replace function public.guard_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_jwt_role text;
  v_is_service_role boolean;
begin
  v_jwt_role := coalesce(
    current_setting('request.jwt.claim.role', true),
    nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'role', ''),
    auth.role()
  );

  v_is_service_role := (
    current_user = 'service_role' or
    session_user = 'service_role' or
    coalesce(current_setting('role', true), '') = 'service_role' or
    coalesce(v_jwt_role, '') = 'service_role'
  );

  if new.role <> old.role and not is_admin() and not v_is_service_role then
    raise exception 'Hanya admin yang dapat mengubah role';
  end if;
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role user_role := 'student';
  v_meta_role text;
begin
  v_meta_role := new.raw_user_meta_data ->> 'role';
  if v_meta_role in ('student', 'kaprodi', 'admin') then
    v_role := v_meta_role::user_role;
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    v_role
  )
  on conflict (id) do update set
    role = excluded.role,
    full_name = coalesce(nullif(excluded.full_name, ''), profiles.full_name),
    email = coalesce(excluded.email, profiles.email);

  return new;
end;
$$;
