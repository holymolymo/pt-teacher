-- Migration pt_wuensche_auch_und_doppelte (22.12.2026), angewendet im Brain-Projekt.
-- 1. pt.karten.auch: weitere richtige Antworten je Karte, die App nimmt sie an.
-- 2. pt.karte_merken: meldet bei vorhandenen Wörtern, welches gemeint ist („vorhanden“), und legt mit
--    "trotzdem": true ein gleich geschriebenes, anderes Wort an (a pé und o pé).
-- 3. pt.frage_merken: bis zu 20 Karten je Aufruf (vorher 8), damit auch Wünsche darüber laufen.
-- 4. public.pt_app_karten: gibt „auch“ mit aus.

-- Wünsche: bis zu 20 Karten je Aufruf, weitere richtige Antworten je Karte, klare Rückmeldung bei vorhandenen Wörtern.
alter table pt.karten add column if not exists auch text[] not null default '{}';

create or replace function pt.karte_merken(k jsonb, p_quelle text) returns jsonb language plpgsql set search_path to '' as $f$
declare s text := pt.norm(k->>'pt'); da text; da_pt text; da_de text; b text := nullif(btrim(k->>'bsp_pt'),''); neu bigint;
begin
  if s = '' or coalesce(btrim(k->>'de'),'') = '' then return jsonb_build_object('fehler','pt oder de fehlt'); end if;
  -- „trotzdem“: gleich geschrieben, aber ein anderes Wort (a pé und o pé).
  if coalesce(k->>'trotzdem','') <> 'true' then
    select x.id, x.pt, x.de into da, da_pt, da_de from pt.bestand x where x.schluessel = s limit 1;
  end if;
  if da is null then
    select 'd'||x.id, x.pt, x.de into da, da_pt, da_de from pt.karten x where x.ersetzt is null and pt.norm(x.pt) = s;
    if da is not null then update pt.karten set status='neu', geaendert_am=now() where 'd'||id = da and status='still'; end if;
  end if;
  if da is not null then
    insert into pt.vorrang (aufgabe_id, grund) values (da,'gefragt') on conflict (aufgabe_id) do update set grund='gefragt', seit=now();
    return jsonb_build_object('id',da,'pt',k->>'pt','neu',false,'vorhanden',da_pt||' = '||da_de);
  end if;
  if b !~ '^[^\[\]]*\[[^\[\]]+\][^\[\]]*$' then b := null; end if;
  insert into pt.karten (pt,de,notiz,bsp_pt,bsp_de,thema,art,nutzen,quelle,klasse,auch)
  values (left(btrim(k->>'pt'),200), left(btrim(k->>'de'),200), left(coalesce(k->>'notiz',''),600), left(b,240),
          case when b is null then null else left(k->>'bsp_de',240) end,
          case when k->>'thema' ~ '^([1-9]|1[0-7])$' then (k->>'thema')::smallint else 16 end,
          case when k->>'art' in ('vokabeln','wendungen','saetze','grammatik') then k->>'art' else 'wendungen' end,
          case when k->>'nutzen' ~ '^[0-2]$' then (k->>'nutzen')::smallint else 2 end, p_quelle,
          case when k->>'klasse' ~ '^\d{4}-\d\d-\d\d$' then (k->>'klasse')::date end,
          case when jsonb_typeof(k->'auch')='array' then array(select left(x,80) from pg_catalog.jsonb_array_elements_text(k->'auch') x where btrim(x) <> '' limit 4) else '{}' end)
  returning id into neu;
  return jsonb_build_object('id','d'||neu,'pt',k->>'pt','neu',true) || case when b is null then jsonb_build_object('hinweis','ohne Beispielsatz') else '{}' end;
end $f$;

create or replace function pt.frage_merken(p jsonb) returns jsonb language plpgsql set search_path to '' as $f$
declare k jsonb; r jsonb; alle jsonb := '[]'; ids text[] := '{}'; f bigint;
begin
  for k in select value from pg_catalog.jsonb_array_elements(case when jsonb_typeof(p->'karten')='array' then p->'karten' else '[]' end) limit 20 loop
    r := pt.karte_merken(k,'frage'); alle := alle || r;
    if r ? 'id' then ids := ids || (r->>'id'); end if;
  end loop;
  insert into pt.fragen (frage,antwort,thema,fehler,karten) values (
    left(coalesce(nullif(btrim(p->>'frage'),''),'ohne Text'),4000), left(coalesce(p->>'antwort',''),8000),
    case when p->>'thema' ~ '^([1-9]|1[0-7])$' then (p->>'thema')::smallint end,
    case when jsonb_typeof(p->'fehler')='array' then array(select left(x,60) from pg_catalog.jsonb_array_elements_text(p->'fehler') x limit 5) else '{}' end, ids)
  returning id into f;
  return jsonb_build_object('gespeichert',true,'frage_nr',f,'karten',alle);
end $f$;

create or replace function public.pt_app_karten() returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object(
    'karten', (select coalesce(jsonb_agg(jsonb_build_object('id',coalesce(ersetzt,'d'||id),'ersatz',ersetzt is not null,'pt',pt,'de',de,'notiz',notiz,'auch',auch,
       'bsp',bsp_pt,'bsp_de',bsp_de,'thema',thema,'art',art,'nutzen',nutzen,'quelle',quelle,'klasse',klasse,'neu_am',created_at::date) order by id),'[]')
       from pt.karten where status <> 'still'),
    'vorrang', (select coalesce(jsonb_agg(jsonb_build_object('id',aufgabe_id,'grund',grund,'seit',seit)),'[]') from pt.vorrang where seit > now()-interval '30 days'),
    'profil', (select coalesce(jsonb_object_agg(name,wert),'{}') from pt.profil)) $f$;
