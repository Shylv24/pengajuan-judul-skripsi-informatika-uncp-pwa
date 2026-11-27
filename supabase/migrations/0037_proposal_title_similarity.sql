create schema if not exists proposal_internal;
revoke all on schema proposal_internal from public, anon;
grant usage on schema proposal_internal to authenticated, service_role;

create function proposal_internal.normalize_title(value text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select trim(regexp_replace(lower(normalize(value)), '[^[:alnum:]]+', ' ', 'g'));
$$;

create function proposal_internal.title_keywords(title text, location text)
returns text
language sql
immutable
set search_path = ''
as $$
  with normalized as (
    select proposal_internal.normalize_title(title) as title,
           proposal_internal.normalize_title(coalesce(location, '')) as location
  ), without_location as (
    select case when location = '' then title
      else regexp_replace(title, '\m' || location || '\M', ' ', 'g')
    end as title
    from normalized
  ), with_aliases as (
    select regexp_replace(
             regexp_replace(
               regexp_replace(
                 regexp_replace(
                   regexp_replace(title, '\m(sig|gis)\M', 'sistem informasi geografis', 'g'),
                   '\m(spk|dss)\M', 'sistem pendukung keputusan', 'g'),
                 '\miot\M', 'internet of things', 'g'),
               '\mmachine learning\M', 'pembelajaran mesin', 'g'),
             '\mdata mining\M', 'penambangan data', 'g') as title
    from without_location
  )
  select coalesce(string_agg(word, ' ' order by position), '')
  from with_aliases, regexp_split_to_table(title, ' +') with ordinality as token(word, position)
  where word not in (
    '', 'dan', 'di', 'ke', 'dari', 'dengan', 'untuk', 'pada', 'sebagai', 'yang',
    'suatu', 'skripsi', 'penelitian', 'studi', 'kasus', 'sistem', 'informasi',
    'aplikasi', 'penerapan', 'implementasi', 'pengembangan', 'perancangan', 'analisis',
    'rancang', 'bangun', 'berbasis', 'menggunakan', 'metode', 'web',
    'of', 'the', 'in', 'a', 'an', 'on', 'and', 'with', 'to', 'for'
  );
$$;

revoke all on function proposal_internal.normalize_title(text) from public, anon;
revoke all on function proposal_internal.title_keywords(text, text) from public, anon;
grant execute on function proposal_internal.normalize_title(text) to authenticated, service_role;
grant execute on function proposal_internal.title_keywords(text, text) to authenticated, service_role;

create index proposals_archive_normalized_title_idx
  on public.proposals (proposal_internal.normalize_title(proposed_title))
  where status in ('approved', 'completed');

create index proposals_archive_title_trgm_idx
  on public.proposals using gin (
    proposal_internal.title_keywords(proposed_title, research_location) gin_trgm_ops
  )
  where status in ('approved', 'completed');

create function public.get_proposal_title_similarity(p_proposal_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public, extensions
set pg_trgm.similarity_threshold = '0.30'
as $$
declare
  v_role public.user_role := public.my_role();
  v_target record;
  v_title text;
  v_keywords text;
  v_terms text[];
  v_location text;
  v_archive_count bigint;
  v_matches jsonb;
begin
  if v_role is null or v_role not in ('kaprodi', 'admin') then
    raise exception 'Akses pemeriksaan kemiripan ditolak.' using errcode = '42501';
  end if;

  select p.proposed_title, p.research_location, p.status into v_target
  from public.proposals p
  where p.id = p_proposal_id;

  if not found or v_target.status = 'draft'
     or (v_role = 'admin' and v_target.status not in ('approved', 'completed')) then
    raise exception 'Pengajuan tidak tersedia untuk pemeriksaan kemiripan.' using errcode = '42501';
  end if;

  v_title := proposal_internal.normalize_title(v_target.proposed_title);
  v_keywords := proposal_internal.title_keywords(v_target.proposed_title, v_target.research_location);
  v_terms := tsvector_to_array(to_tsvector('pg_catalog.indonesian', v_keywords));
  v_location := proposal_internal.normalize_title(v_target.research_location);

  select count(*) into v_archive_count
  from public.proposals p
  where p.status in ('approved', 'completed')
    and p.id <> p_proposal_id
    and proposal_internal.normalize_title(p.proposed_title) <> '';

  if v_title = '' then
    return jsonb_build_object(
      'checked_at', statement_timestamp(), 'archive_count', v_archive_count,
      'title_missing', true, 'matches', '[]'::jsonb
    );
  end if;

  -- A 55% blended score requires trigram similarity above 0.30 even with full term overlap.
  with candidates as materialized (
    select p.id, p.proposed_title, p.research_location, p.academic_period_id, p.academic_year_id,
           p.approved_at, proposal_internal.normalize_title(p.proposed_title) = v_title as exact,
           proposal_internal.title_keywords(p.proposed_title, p.research_location) as keywords
    from public.proposals p
    where p.status in ('approved', 'completed')
      and p.id <> p_proposal_id
      and (proposal_internal.normalize_title(p.proposed_title) = v_title
           or (v_keywords <> '' and proposal_internal.title_keywords(p.proposed_title, p.research_location) % v_keywords))
  ), terms as (
    select c.*, tsvector_to_array(to_tsvector('pg_catalog.indonesian', c.keywords)) as words
    from candidates c
  ), scores as (
    select t.*, overlap.words as shared_words,
           case when t.exact then 100::numeric
             else 65 * similarity(v_keywords, t.keywords)::numeric
               + coalesce(70 * cardinality(overlap.words)::numeric
                 / nullif(cardinality(v_terms) + cardinality(t.words), 0), 0)
           end as raw_score
    from terms t
    cross join lateral (
      select array(select unnest(v_terms) intersect select unnest(t.words)) as words
    ) overlap
  ), ranked as (
    select s.*, case when s.exact then 100 else least(round(s.raw_score)::integer, 99) end as score
    from scores s
    where s.raw_score >= 55
    order by s.raw_score desc, s.approved_at desc nulls last, s.id
    limit 5
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'proposal_id', r.id,
    'title', r.proposed_title,
    'period_label', case when ap.term is not null then concat_ws(' ', ay.label, initcap(ap.term::text))
      else ay.label end,
    'score', r.score,
    'reason', case when r.exact then 'exact'
      when cardinality(r.shared_words) > 0 then 'shared_terms' else 'spelling' end,
    'matched_terms', evidence.words,
    'location', nullif(trim(r.research_location), ''),
    'location_relation', case
      when v_location = '' or proposal_internal.normalize_title(r.research_location) = '' then 'unknown'
      when v_location = proposal_internal.normalize_title(r.research_location) then 'same'
      else 'different' end
  ) order by r.raw_score desc, r.approved_at desc nulls last, r.id), '[]'::jsonb) into v_matches
  from ranked r
  left join public.academic_periods ap on ap.id = r.academic_period_id
  left join public.academic_years ay on ay.id = coalesce(ap.academic_year_id, r.academic_year_id)
  cross join lateral (
    select array(
      select token.word
      from regexp_split_to_table(r.keywords, ' +') with ordinality as token(word, position)
      where tsvector_to_array(to_tsvector('pg_catalog.indonesian', token.word)) && r.shared_words
      group by token.word
      order by min(token.position)
      limit 5
    ) as words
  ) evidence;

  return jsonb_build_object(
    'checked_at', statement_timestamp(), 'archive_count', v_archive_count,
    'title_missing', false, 'matches', v_matches
  );
end;
$$;

revoke all on function public.get_proposal_title_similarity(uuid) from public, anon, service_role;
grant execute on function public.get_proposal_title_similarity(uuid) to authenticated;
