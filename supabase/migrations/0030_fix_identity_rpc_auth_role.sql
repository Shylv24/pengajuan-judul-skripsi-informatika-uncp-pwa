-- =====================================================================
-- 0030: definitive service-role guard for identity-integrity RPCs.
-- In Supabase, PostgREST connects as the `authenticator` role and then
-- SET ROLE to the JWT role. Inside a SECURITY DEFINER function:
--   current_user = function owner (postgres)
--   session_user = authenticator
-- so neither equals 'service_role'. The correct signal is the JWT role
-- claim via auth.role() ('service_role' | 'authenticated' | 'anon').
-- =====================================================================

create or replace function public.list_google_identity_issues()
returns table (
  user_id uuid,
  full_name text,
  nim text,
  profile_email text,
  google_email text,
  identity_email text,
  issue text
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() and auth.role() <> 'service_role' then
    raise exception 'Hanya admin';
  end if;

  return query
    select
      p.id,
      p.full_name,
      p.nim,
      p.email,
      p.google_email,
      i.email as identity_email,
      case
        when p.nim is null then 'ghost-no-nim'
        when p.google_email is null and i.email is not null then 'unsynced'
        when lower(coalesce(p.google_email, '')) <> lower(coalesce(i.email, '')) then 'mismatch'
        else 'ok'
      end as issue
    from public.profiles p
    left join (
      select distinct on (user_id) user_id, email
      from auth.identities
      where provider = 'google'
      order by user_id, created_at desc
    ) i on i.user_id = p.id
    where i.user_id is not null or p.google_email is not null
    order by issue, p.full_name;
end;
$$;

grant execute on function public.list_google_identity_issues() to authenticated;

create or replace function public.resolve_google_identity(p_user_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_identity_email text;
begin
  if not public.is_admin() and auth.role() <> 'service_role' then
    raise exception 'Hanya admin';
  end if;

  select i.email into v_identity_email
  from auth.identities i
  where i.user_id = p_user_id and i.provider = 'google'
  order by i.created_at desc
  limit 1;

  if p_action = 'sync_from_identity' then
    if v_identity_email is null then
      raise exception 'Tidak ada identitas Google untuk user ini';
    end if;
    update public.profiles
    set google_email = lower(v_identity_email)
    where id = p_user_id;
  elsif p_action = 'clear_google' then
    update public.profiles
    set google_email = null
    where id = p_user_id;
  else
    raise exception 'Aksi tidak dikenal: % (sync_from_identity | clear_google)', p_action;
  end if;
end;
$$;

grant execute on function public.resolve_google_identity(uuid, text) to authenticated;

notify pgrst, 'reload schema';
