-- Zählstelle für offene App-Wünsche: nur Nummern, keine Texte. Aufgerufen über GET /pt-app/wuensche.
create or replace function public.pt_app_wuensche()
returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('offen', coalesce(jsonb_agg(id order by id), '[]'::jsonb))
  from pt.fragen
  where frage ilike 'APP-WUNSCH%' and geprueft_am is null
    and coalesce(antwort, '') not like '%[offen für Chat PT Teacher%'
$f$;
revoke all on function public.pt_app_wuensche() from public, anon, authenticated;
grant execute on function public.pt_app_wuensche() to service_role;
