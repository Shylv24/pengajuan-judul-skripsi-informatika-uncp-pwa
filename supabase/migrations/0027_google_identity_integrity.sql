-- =====================================================================
-- 0027: Google identity integrity — 1 NIM + max 1 Gmail, self-heal &
--       ghost-account cleanup support.
-- =====================================================================

-- ---------- invariant: NIM is unique per student ----------------------
-- check_nim_available is app-level and racy; a unique index closes the
-- race. Created conditionally so existing production duplicates (if any)
-- are reported by the CLI instead of blocking the whole migration.
do $$
begin
  if not exists (
    select 1 from public.profiles group by nim having count(*) > 1
  ) then
    create unique index if not exists profiles_nim_unique
      on public.profiles (nim)
      where nim is not null;
  else
    raise warning 'Ditemukan NIM duplikat di profiles — index unik dilewati. Perbaiki via CLI (menu Integritas Akun).';
  end if;
end
$$;

-- ---------- audit log for identity/profile mismatches ------------------
create table if not exists public.identity_mismatch_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  identity_email text not null,
  profile_email text,
  created_at timestamptz not null default now()
);

create unique index if not exists identity_mismatch_log_one_per_pair
  on public.identity_mismatch_log (user_id, identity_email);

alter table public.identity_mismatch_log enable row level security;
-- No policies: service-role/CLI only (admin RPC list_google_identity_issues reads it).

-- ---------- self-heal: sync google_email from auth.identities ---------
create or replace function public.sync_google_email_on_identity_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(new.identity_data ->> 'email', '')));
  v_cur   text;
begin
  if new.provider <> 'google' or v_email = '' then
    return new;
  end if;

  select google_email into v_cur
  from public.profiles
  where id = new.user_id;

  if not found then
    return new; -- profile not created yet (shouldn't happen; handle_new_user runs first)
  end if;

  if v_cur is null then
    -- First Google identity: bind it (self-heal path, incl. NIM-first link).
    update public.profiles
    set google_email = v_email
    where id = new.user_id;
  elsif lower(v_cur) <> v_email then
    -- A DIFFERENT gmail tried to attach: never overwrite the original
    -- binding (identity-takeover protection). Log it for the admin/CLI.
    insert into public.identity_mismatch_log (user_id, identity_email, profile_email)
    values (new.user_id, v_email, v_cur)
    on conflict (user_id, identity_email) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sync_google_email_on_identity_change on auth.identities;
create trigger trg_sync_google_email_on_identity_change
  after insert or update of identity_data, provider on auth.identities
  for each row execute function public.sync_google_email_on_identity_change();

-- ---------- stable identity resolver -----------------------------------
-- Prefer the identity that matches profiles.google_email; fall back to the
-- earliest linked identity so a stray second identity never hijacks the value.
create or replace function public.current_google_email()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(
    (select lower(i.email)
       from auth.identities i
       join public.profiles p on p.id = i.user_id
      where i.user_id = auth.uid()
        and i.provider = 'google'
        and lower(i.email) = lower(p.google_email)
      order by i.created_at asc
      limit 1),
    (select lower(i.email)
       from auth.identities i
      where i.user_id = auth.uid()
        and i.provider = 'google'
      order by i.created_at asc
      limit 1)
  );
$$;

-- ---------- hardened link RPC (NIM account + Google) -------------------
create or replace function public.sync_google_email_from_identity()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_google text := public.current_google_email();
  v_cur    text;
  v_count  integer;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  if public.my_role() <> 'student' then
    raise exception 'Hanya mahasiswa yang dapat menghubungkan Google';
  end if;

  if v_google is null then
    raise exception 'Akun Google belum terhubung';
  end if;

  select count(*) into v_count
  from auth.identities
  where user_id = auth.uid() and provider = 'google';

  if v_count > 1 then
    raise exception 'Akun ini memiliki lebih dari satu Gmail terhubung. Hubungi admin untuk perbaikan.';
  end if;

  select google_email into v_cur from public.profiles where id = auth.uid();

  if v_cur is not null and lower(v_cur) <> v_google then
    raise exception 'Gmail tidak cocok dengan akun ini. Akun sudah terhubung ke Gmail lain; hubungi admin bila ini keliru.';
  end if;

  if exists (
    select 1 from public.profiles
    where google_email = v_google and id <> auth.uid()
  ) then
    raise exception 'Gmail ini sudah terhubung ke NIM lain';
  end if;

  update public.profiles
  set google_email = coalesce(v_cur, v_google)
  where id = auth.uid();
end;
$$;

grant execute on function public.sync_google_email_from_identity() to authenticated;

-- ---------- hardened Google onboarding (first NIM assignment) ----------
create or replace function public.complete_google_student_profile(
  p_nim text,
  p_phone text,
  p_full_name text
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_nim text := upper(trim(p_nim));
  v_phone text := nullif(trim(p_phone), '');
  v_name text := nullif(trim(p_full_name), '');
  v_google text := public.current_google_email();
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Harus masuk terlebih dahulu';
  end if;

  if public.my_role() <> 'student' then
    raise exception 'Hanya mahasiswa yang dapat melengkapi profil Google';
  end if;

  if v_google is null then
    raise exception 'Akun Google tidak ditemukan. Masuk ulang dengan Google.';
  end if;

  select count(*) into v_count
  from auth.identities
  where user_id = auth.uid() and provider = 'google';

  if v_count > 1 then
    raise exception 'Akun ini memiliki lebih dari satu Gmail terhubung. Hubungi admin untuk perbaikan.';
  end if;

  if v_nim is null or length(v_nim) < 6 then
    raise exception 'NIM tidak valid';
  end if;

  if exists (
    select 1 from public.profiles
    where nim = v_nim and id <> auth.uid()
  ) then
    raise exception
      'NIM sudah terdaftar. Masuk dengan NIM dan kata sandi, lalu hubungkan Google di Profil.';
  end if;

  if exists (
    select 1 from public.profiles
    where google_email = v_google and id <> auth.uid()
  ) then
    raise exception 'Gmail ini sudah terhubung ke akun lain';
  end if;

  update public.profiles
  set
    nim = v_nim,
    phone = v_phone,
    full_name = coalesce(v_name, full_name),
    google_email = v_google,
    email = v_google
  where id = auth.uid();
end;
$$;

grant execute on function public.complete_google_student_profile(text, text, text) to authenticated;

-- ---------- masked gmail for pre-auth "NIM sudah terdaftar" ------------
-- Raw emails are PII; anon callers only ever receive a masked string.
-- Rule: keep first 2 + last 2 chars of the local part (1+1 when <= 4).
create or replace function public.mask_email_address(p_email text)
returns text
language plpgsql
immutable
as $$
declare
  v_local text;
  v_domain text;
begin
  if p_email is null or position('@' in p_email) = 0 then
    return null;
  end if;
  v_local := split_part(p_email, '@', 1);
  v_domain := split_part(p_email, '@', 2);
  if length(v_local) <= 1 then
    return '***@' || v_domain;
  end if;
  if length(v_local) <= 4 then
    return left(v_local, 1) || '***' || right(v_local, 1) || '@' || v_domain;
  end if;
  return left(v_local, 2) || '***' || right(v_local, 2) || '@' || v_domain;
end;
$$;

create or replace function public.get_nim_registration_info(p_nim text)
returns table (registered boolean, masked_email text)
language sql
stable
security definer
set search_path = public
as $$
  select true, public.mask_email_address(coalesce(p.google_email, p.email))
  from public.profiles p
  where p.nim = upper(trim(p_nim))
  union all
  select false, null
  where not exists (
    select 1 from public.profiles p where p.nim = upper(trim(p_nim))
  )
  limit 1;
$$;

grant execute on function public.get_nim_registration_info(text) to anon, authenticated;

-- ---------- admin diagnostics & repair ---------------------------------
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
  if not public.is_admin() then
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
  if not public.is_admin() then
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
