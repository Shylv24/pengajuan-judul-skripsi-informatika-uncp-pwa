-- Allow service_role key to change roles and allow handle_new_user to pick role from raw_user_meta_data.

create or replace function public.guard_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role <> old.role
     and not is_admin()
     and coalesce(auth.role(), '') <> 'service_role' then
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
  );
  return new;
end;
$$;
