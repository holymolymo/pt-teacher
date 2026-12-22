-- Fragen-Chat, Karten aus Fragen und Stunden, Vorrang und persönliches Profil.
-- Wege: Der Fragen-Chat in Claude und der Nachtlauf rufen pt.chat_start() und pt.frage_merken(...)
-- über den Supabase-Connector. Die App liest nur Karten, Vorrang und Profil über „pt-app/karten“.
-- Die Fragen selbst gibt die App-Tür NIE heraus, sie können Privates enthalten.

create function pt.norm(t text) returns text language sql immutable set search_path to '' as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(
    translate(lower(coalesce(t,'')), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'),
    '[^a-z0-9 +-]', ' ', 'g'), '\s+', ' ', 'g'), '^\s*(o|a|os|as|um|uma) ', '')) $$;

create table pt.karten (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  geaendert_am timestamptz not null default now(),
  pt text not null check (length(pt) between 1 and 200),
  de text not null check (length(de) between 1 and 200),
  notiz text not null default '' check (length(notiz) <= 600),
  bsp_pt text check (length(bsp_pt) <= 240),
  bsp_de text check (length(bsp_de) <= 240),
  thema smallint not null default 16 check (thema between 1 and 17),
  art text not null default 'wendungen' check (art in ('vokabeln','wendungen','saetze','grammatik')),
  nutzen smallint not null default 2 check (nutzen between 0 and 2),
  quelle text not null check (quelle in ('frage','stunde','fehler','luecke')),
  klasse date,
  ersetzt text,                                  -- Kennung einer App-Karte, deren Text diese Zeile ersetzt
  status text not null default 'neu' check (status in ('neu','geprueft','still')),
  check (bsp_pt is null or bsp_pt ~ '^[^\[\]]*\[[^\[\]]+\][^\[\]]*$')
);
create unique index karten_einmal on pt.karten (pt.norm(pt)) where ersetzt is null;
create unique index karten_ersatz on pt.karten (ersetzt) where ersetzt is not null;

create table pt.fragen (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  frage text not null,
  antwort text not null default '',
  thema smallint check (thema between 1 and 17),
  fehler text[] not null default '{}',           -- Fehlerarten, z. B. artikel-possessiv
  karten text[] not null default '{}',           -- Kennungen neuer oder schon vorhandener Karten
  geprueft_am timestamptz
);
create table pt.vorrang (                        -- soll in der App bald wiederkommen
  aufgabe_id text primary key,
  grund text not null check (grund in ('gefragt','verwechselt','hartnaeckig')),
  seit timestamptz not null default now()
);
create table pt.bestand (                        -- Kopie der festen App-Karten, nur zum Abgleichen
  id text primary key, pt text not null, de text not null, schluessel text not null
);
create index bestand_schluessel on pt.bestand (schluessel);
create table pt.profil (                         -- z. B. fsrs = persönlich angepasste Gedächtniswerte
  name text primary key, wert jsonb not null, stand timestamptz not null default now()
);

alter table pt.vokabel_log add column stabil numeric(9,3), add column schwer numeric(6,3);
alter table pt.karten enable row level security;
alter table pt.fragen enable row level security;
alter table pt.vorrang enable row level security;
alter table pt.bestand enable row level security;
alter table pt.profil enable row level security;

create or replace view pt.vokabel_stand with (security_invoker = true) as
  select distinct on (aufgabe_id, richtung)
    aufgabe_id, richtung, note, wdh, intervall, faktor, faellig, client_ts, pt, de, paket, stabil, schwer
  from pt.vokabel_log
  order by aufgabe_id, richtung, wdh desc nulls last, client_ts desc;

-- Was der Chat zu Beginn wissen soll: womit Moritz gerade kämpft und was er zuletzt gefragt hat.
create function pt.chat_start() returns jsonb language sql stable set search_path to '' as $$
  select jsonb_build_object(
    'hakt_gerade', (select coalesce(jsonb_agg(jsonb_build_object('pt',x.pt,'de',x.de,'falsch',x.n)),'[]') from (
        select l.aufgabe_id, max(l.pt) pt, max(l.de) de, count(*) n from pt.vokabel_log l
        where l.quelle='uebung' and l.note=0 and l.client_ts > now()-interval '30 days'
        group by l.aufgabe_id having count(*)>=2 order by count(*) desc limit 12) x),
    'zuletzt_gefragt', (select coalesce(jsonb_agg(jsonb_build_object('am',f.created_at::date,'frage',left(f.frage,160)) order by f.created_at desc),'[]')
        from (select * from pt.fragen order by created_at desc limit 10) f),
    'fehler_30_tage', (select coalesce(jsonb_object_agg(e.f,e.n),'{}') from (
        select f, count(*) n from pt.fragen, unnest(fehler) f where created_at > now()-interval '30 days' group by f) e),
    'antworten_7_tage', (select count(*) from pt.vokabel_log where quelle='uebung' and client_ts > now()-interval '7 days'),
    'themen', '1 Kennenlernen und Smalltalk, 2 Essen und Restaurant, 3 Einkaufen und Geld, 4 Reisen und Wege, 5 Wohnen und Haushalt, 6 Körper und Gesundheit, 7 Sport, 8 Arbeit und Geschäft, 9 Familie und Menschen, 10 Gefühle und Meinung, 11 Zeit und Termine, 12 Telefon und Technik, 13 Wetter und Natur, 14 Ämter und Dienste, 15 Freizeit und Kultur, 16 Gesprächswörter, 17 Grundbausteine') $$;

-- Eine Karte anlegen. Gibt es das Wort schon, wird es nicht doppelt angelegt, sondern bekommt Vorrang.
create function pt.karte_merken(k jsonb, p_quelle text) returns jsonb language plpgsql set search_path to '' as $$
declare s text := pt.norm(k->>'pt'); da text; b text := nullif(btrim(k->>'bsp_pt'),''); neu bigint;
begin
  if s = '' or coalesce(btrim(k->>'de'),'') = '' then return jsonb_build_object('fehler','pt oder de fehlt'); end if;
  select id into da from pt.bestand where schluessel = s limit 1;
  if da is null then
    select 'd'||id into da from pt.karten where ersetzt is null and pt.norm(karten.pt) = s;
    if da is not null then update pt.karten set status='neu', geaendert_am=now() where 'd'||id = da and status='still'; end if;
  end if;
  if da is not null then
    insert into pt.vorrang (aufgabe_id, grund) values (da,'gefragt') on conflict (aufgabe_id) do update set grund='gefragt', seit=now();
    return jsonb_build_object('id',da,'pt',k->>'pt','neu',false);
  end if;
  if b !~ '^[^\[\]]*\[[^\[\]]+\][^\[\]]*$' then b := null; end if;
  insert into pt.karten (pt,de,notiz,bsp_pt,bsp_de,thema,art,nutzen,quelle,klasse)
  values (left(btrim(k->>'pt'),200), left(btrim(k->>'de'),200), left(coalesce(k->>'notiz',''),600), left(b,240),
          case when b is null then null else left(k->>'bsp_de',240) end,
          case when k->>'thema' ~ '^([1-9]|1[0-7])$' then (k->>'thema')::smallint else 16 end,
          case when k->>'art' in ('vokabeln','wendungen','saetze','grammatik') then k->>'art' else 'wendungen' end,
          case when k->>'nutzen' ~ '^[0-2]$' then (k->>'nutzen')::smallint else 2 end, p_quelle,
          case when k->>'klasse' ~ '^\d{4}-\d\d-\d\d$' then (k->>'klasse')::date end)
  returning id into neu;
  return jsonb_build_object('id','d'||neu,'pt',k->>'pt','neu',true);
end $$;

-- Der eine Aufruf des Chats: Frage, Antwort und Karten in einem Schritt sichern.
create function pt.frage_merken(p jsonb) returns jsonb language plpgsql set search_path to '' as $$
declare k jsonb; r jsonb; alle jsonb := '[]'; ids text[] := '{}'; f bigint;
begin
  for k in select value from pg_catalog.jsonb_array_elements(case when jsonb_typeof(p->'karten')='array' then p->'karten' else '[]' end) limit 8 loop
    r := pt.karte_merken(k,'frage'); alle := alle || r;
    if r ? 'id' then ids := ids || (r->>'id'); end if;
  end loop;
  insert into pt.fragen (frage,antwort,thema,fehler,karten) values (
    left(coalesce(nullif(btrim(p->>'frage'),''),'ohne Text'),4000), left(coalesce(p->>'antwort',''),8000),
    case when p->>'thema' ~ '^([1-9]|1[0-7])$' then (p->>'thema')::smallint end,
    case when jsonb_typeof(p->'fehler')='array' then array(select left(x,60) from pg_catalog.jsonb_array_elements_text(p->'fehler') x limit 5) else '{}' end, ids)
  returning id into f;
  return jsonb_build_object('gespeichert',true,'frage_nr',f,'karten',alle);
end $$;

-- App-Tür: Karten, Vorrang und Profil lesen, Bestand auffrischen, Stabilität mitschreiben.
create function public.pt_app_karten() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'karten', (select coalesce(jsonb_agg(jsonb_build_object('id',coalesce(ersetzt,'d'||id),'ersatz',ersetzt is not null,'pt',pt,'de',de,'notiz',notiz,
       'bsp',bsp_pt,'bsp_de',bsp_de,'thema',thema,'art',art,'nutzen',nutzen,'quelle',quelle,'klasse',klasse,'neu_am',created_at::date) order by id),'[]')
       from pt.karten where status <> 'still'),
    'vorrang', (select coalesce(jsonb_agg(jsonb_build_object('id',aufgabe_id,'grund',grund,'seit',seit)),'[]') from pt.vorrang where seit > now()-interval '30 days'),
    'profil', (select coalesce(jsonb_object_agg(name,wert),'{}') from pt.profil)) $$;

create function public.pt_app_bestand(p jsonb) returns integer language plpgsql security definer set search_path to '' as $$
declare n integer;
begin
  if jsonb_array_length(p) < 1000 then raise exception 'zu wenig Karten'; end if;
  delete from pt.bestand where true;
  insert into pt.bestand (id,pt,de,schluessel)
    select z.id, z.pt, z.de, pt.norm(z.pt) from pg_catalog.jsonb_to_recordset(p) as z(id text, pt text, de text)
    where z.id is not null and z.pt is not null on conflict do nothing;
  get diagnostics n = row_count; return n;
end $$;

create or replace function public.pt_app_schreibe(p_was text, p_zeilen jsonb) returns integer
language plpgsql security definer set search_path to '' as $$
declare n integer;
begin
  if p_was = 'results' then
    if (select count(*) from pt.results) > 20000 then raise exception 'voll'; end if;
    insert into pt.results (client_id, client_ts, device, exercise_id, exercise_name, topic, total_score, total_count, pct, sections)
    select z.client_id, z.client_ts, z.device, z.exercise_id, z.exercise_name, z.topic,
           coalesce(z.total_score,0), coalesce(z.total_count,0), z.pct, coalesce(z.sections,'[]'::jsonb)
    from pg_catalog.jsonb_to_recordset(p_zeilen) as z(client_id text, client_ts timestamptz, device text, exercise_id text,
         exercise_name text, topic text, total_score integer, total_count integer, pct integer, sections jsonb)
    on conflict (client_id) do nothing;
  elsif p_was = 'vokabel_log' then
    if (select count(*) from pt.vokabel_log) > 150000 then raise exception 'voll'; end if;
    insert into pt.vokabel_log (client_id, client_ts, device, aufgabe_id, pt, de, paket, richtung, note, antwort, richtig, ms, wdh, intervall, faktor, faellig, quelle, stabil, schwer)
    select z.client_id, coalesce(z.client_ts, now()), z.device, z.aufgabe_id, z.pt, z.de, z.paket, coalesce(z.richtung,'pt_de'),
           z.note, z.antwort, z.richtig, z.ms, z.wdh, z.intervall, z.faktor, z.faellig, coalesce(z.quelle,'uebung'), z.stabil, z.schwer
    from pg_catalog.jsonb_to_recordset(p_zeilen) as z(client_id text, client_ts timestamptz, device text, aufgabe_id text, pt text, de text,
         paket text, richtung text, note smallint, antwort text, richtig boolean, ms integer, wdh integer, intervall integer,
         faktor numeric, faellig date, quelle text, stabil numeric, schwer numeric)
    on conflict (client_id) do nothing;
  else raise exception 'unbekannt';
  end if;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on all tables in schema pt from public, anon, authenticated;
revoke all on all functions in schema pt from public, anon, authenticated;
revoke all on function public.pt_app_karten() from public, anon, authenticated;
revoke all on function public.pt_app_bestand(jsonb) from public, anon, authenticated;
grant execute on function public.pt_app_karten() to service_role;
grant execute on function public.pt_app_bestand(jsonb) to service_role;
