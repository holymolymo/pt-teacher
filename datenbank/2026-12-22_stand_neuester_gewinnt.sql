-- Bei zwei Geräten gewinnt der neuere Übungstag, am selben Tag der Stand mit mehr Antworten.
-- Vorher gewann immer der öfter geübte Stand. Dieselbe Regel steht in js/srs.js (uebernehme).
create or replace view pt.vokabel_stand with (security_invoker = true) as
  select distinct on (aufgabe_id, richtung)
    aufgabe_id, richtung, note, wdh, intervall, faktor, faellig, client_ts, pt, de, paket, stabil, schwer
  from pt.vokabel_log
  order by aufgabe_id, richtung, (faellig - intervall) desc nulls last, wdh desc nulls last, client_ts desc;
