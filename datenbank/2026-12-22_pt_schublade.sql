-- Schublade „pt“ im Brain-Projekt: Übungsergebnisse und Vokabel-Antworten der PT-App.
-- Die Tabellen sind von außen nicht erreichbar. Nur die Edge Function „pt-app“ kommt
-- über die zwei Funktionen unten heran, und die darf nur service_role ausführen.
create schema if not exists pt;
revoke all on schema pt from public, anon, authenticated;

create table pt.results (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  client_id text not null unique,
  client_ts timestamptz,
  device text,
  exercise_id text not null,
  exercise_name text,
  topic text,
  total_score integer not null default 0,
  total_count integer not null default 0,
  pct integer,
  sections jsonb not null default '[]'::jsonb
);

create table pt.vokabel_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  client_id text not null unique,
  client_ts timestamptz not null default now(),
  device text,
  aufgabe_id text not null,
  pt text,
  de text,
  paket text,
  richtung text not null default 'pt_de',
  note smallint,
  antwort text,
  richtig boolean,
  ms integer,
  wdh integer,
  intervall integer,
  faktor numeric(5,3),
  faellig date,
  quelle text not null default 'uebung'  -- 'uebung' = echte Antwort, 'uebernahme' = Lernstand vom Gerät beim Umzug
);
create index vokabel_log_stand on pt.vokabel_log (aufgabe_id, richtung, wdh desc, client_ts desc);
create index vokabel_log_zeit on pt.vokabel_log (client_ts desc);

alter table pt.results enable row level security;
alter table pt.vokabel_log enable row level security;
revoke all on all tables in schema pt from public, anon, authenticated;

create view pt.vokabel_stand with (security_invoker = true) as
  select distinct on (aufgabe_id, richtung)
    aufgabe_id, richtung, note, wdh, intervall, faktor, faellig, client_ts, pt, de, paket
  from pt.vokabel_log
  order by aufgabe_id, richtung, wdh desc nulls last, client_ts desc;
revoke all on pt.vokabel_stand from public, anon, authenticated;

create function public.pt_app_schreibe(p_was text, p_zeilen jsonb) returns integer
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
    insert into pt.vokabel_log (client_id, client_ts, device, aufgabe_id, pt, de, paket, richtung, note, antwort, richtig, ms, wdh, intervall, faktor, faellig, quelle)
    select z.client_id, coalesce(z.client_ts, now()), z.device, z.aufgabe_id, z.pt, z.de, z.paket, coalesce(z.richtung,'pt_de'),
           z.note, z.antwort, z.richtig, z.ms, z.wdh, z.intervall, z.faktor, z.faellig, coalesce(z.quelle,'uebung')
    from pg_catalog.jsonb_to_recordset(p_zeilen) as z(client_id text, client_ts timestamptz, device text, aufgabe_id text, pt text, de text,
         paket text, richtung text, note smallint, antwort text, richtig boolean, ms integer, wdh integer, intervall integer,
         faktor numeric, faellig date, quelle text)
    on conflict (client_id) do nothing;
  else raise exception 'unbekannt';
  end if;
  get diagnostics n = row_count;
  return n;
end $$;

create function public.pt_app_lies(p_was text, p_seit timestamptz default null, p_limit integer default 5000) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare r jsonb; l integer := least(greatest(coalesce(p_limit,5000),1),10000);
begin
  if p_was = 'results' then
    select jsonb_agg(to_jsonb(t) order by t.created_at) into r from
      (select * from pt.results where p_seit is null or created_at >= p_seit order by created_at desc limit l) t;
  elsif p_was = 'vokabel_log' then
    select jsonb_agg(to_jsonb(t) order by t.client_ts desc) into r from
      (select * from pt.vokabel_log where p_seit is null or client_ts >= p_seit order by client_ts desc limit l) t;
  elsif p_was = 'vokabel_stand' then
    select jsonb_agg(to_jsonb(t)) into r from (select * from pt.vokabel_stand limit l) t;
  else raise exception 'unbekannt';
  end if;
  return coalesce(r, '[]'::jsonb);
end $$;

revoke all on function public.pt_app_schreibe(text, jsonb) from public, anon, authenticated;
revoke all on function public.pt_app_lies(text, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.pt_app_schreibe(text, jsonb) to service_role;
grant execute on function public.pt_app_lies(text, timestamptz, integer) to service_role;
