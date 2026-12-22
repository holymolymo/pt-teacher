// Supabase Edge Function „pt-app“ (PT Teacher, seit 22.12.2026 im Brain-Projekt).
// Die einzige Tür zwischen der öffentlichen PT-App und der Schublade „pt“.
// Läuft ohne Login (verify_jwt = false), damit kein Schlüssel des Brain-Projekts in der App steht.
// Kann nur: Ergebnisse anhängen, Ergebnisse lesen, Karten lesen. Nie etwas außerhalb von „pt“.
// Die gestellten FRAGEN gibt sie nicht heraus, die können Privates enthalten.
//
//   POST /pt-app/results        eine Zeile oder eine Liste
//   POST /pt-app/vokabel_log    eine Zeile oder eine Liste
//   GET  /pt-app/results?seit=ISO&limit=n
//   GET  /pt-app/vokabel_log?seit=ISO&limit=n
//   GET  /pt-app/vokabel_stand
//   GET  /pt-app/karten          Karten aus Fragen und Stunden, Vorrang, persönliches Profil
//   GET  /pt-app/wuensche       nur die Nummern offener App-Wünsche, nie ihr Text
//   POST /pt-app/bestand         holt die festen Karten von der App-Seite in die Abgleich-Tabelle (Quelle fest verdrahtet)
import { createClient } from 'jsr:@supabase/supabase-js@2';

const LESEN = new Set(['results', 'vokabel_log', 'vokabel_stand']);
const SCHREIBEN = new Set(['results', 'vokabel_log']);
const ORIGINS = [/^https:\/\/holymolymo\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/];
const MAX_BODY = 300_000, MAX_ZEILEN = 200, LIMIT = 600, FENSTER = 10 * 60 * 1000;
const APP_DATEN = 'https://holymolymo.github.io/pt-teacher/daten/trainer.json';
let bestandZuletzt = 0;
const zaehler = new Map<string, { n: number; start: number }>();

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

function cors(origin: string | null): Record<string, string> {
  const h: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (origin && ORIGINS.some((r) => r.test(origin))) h['Access-Control-Allow-Origin'] = origin;
  return h;
}
function zuViele(ip: string): boolean {
  const jetzt = Date.now();
  if (zaehler.size > 5000) for (const [k, v] of zaehler) if (jetzt - v.start > FENSTER) zaehler.delete(k);
  const e = zaehler.get(ip);
  if (!e || jetzt - e.start > FENSTER) { zaehler.set(ip, { n: 1, start: jetzt }); return false; }
  return ++e.n > LIMIT;
}
// Alles wird zurechtgeschnitten statt abgelehnt: eine einzige kaputte Zeile
// würde sonst die Warteschlange auf dem Handy für immer blockieren.
const txt = (w: unknown, max: number) => (typeof w === 'string' && w.length ? w.slice(0, max) : null);
const zahl = (w: unknown, min: number, max: number) => {
  const n = typeof w === 'number' ? w : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};
const ganz = (w: unknown, min: number, max: number) => { const n = zahl(w, min, max); return n === null ? null : Math.round(n); };
const zeit = (w: unknown) => {
  const t = typeof w === 'string' ? Date.parse(w) : NaN;
  return new Date(Number.isNaN(t) ? Date.now() : Math.min(t, Date.now() + 86400000)).toISOString();
};
const tag = (w: unknown) => (typeof w === 'string' && /^\d{4}-\d\d-\d\d$/.test(w) && !Number.isNaN(Date.parse(w)) ? w : null);

type Z = Record<string, unknown>;
function results(z: Z) {
  const client_id = txt(z.client_id, 80), exercise_id = txt(z.exercise_id, 120);
  if (!client_id || !exercise_id) return null;
  const s = Array.isArray(z.sections) ? z.sections : [];
  return {
    client_id, exercise_id, client_ts: zeit(z.client_ts), device: txt(z.device, 60),
    exercise_name: txt(z.exercise_name, 200), topic: txt(z.topic, 80),
    total_score: ganz(z.total_score, 0, 10000) ?? 0, total_count: ganz(z.total_count, 0, 10000) ?? 0,
    pct: ganz(z.pct, 0, 100), sections: JSON.stringify(s).length <= 60_000 ? s : [],
  };
}
function vokabel(z: Z) {
  const client_id = txt(z.client_id, 80), aufgabe_id = txt(z.aufgabe_id, 40);
  if (!client_id || !aufgabe_id) return null;
  return {
    client_id, aufgabe_id, client_ts: zeit(z.client_ts), device: txt(z.device, 60),
    pt: txt(z.pt, 400), de: txt(z.de, 400), paket: txt(z.paket, 40),
    richtung: typeof z.richtung === 'string' && /^[a-z_]{2,20}$/.test(z.richtung) ? z.richtung : 'pt_de',
    note: ganz(z.note, 0, 2), antwort: txt(z.antwort, 400), richtig: typeof z.richtig === 'boolean' ? z.richtig : null,
    ms: ganz(z.ms, 0, 3_600_000), wdh: ganz(z.wdh, 0, 100000), intervall: ganz(z.intervall, 0, 3650),
    stabil: zahl(z.stabil, 0, 36500), schwer: zahl(z.schwer, 0, 10),
    faktor: zahl(z.faktor, 0, 10), faellig: tag(z.faellig), quelle: z.quelle === 'uebernahme' ? 'uebernahme' : 'uebung',
  };
}

Deno.serve(async (req: Request) => {
  const kopf = cors(req.headers.get('origin'));
  const antwort = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...kopf, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: kopf });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unbekannt';
  if (zuViele(ip)) return antwort(429, { fehler: 'zu viele Anfragen' });

  const url = new URL(req.url);
  const was = url.pathname.split('/').filter(Boolean).pop() || '';

  if (req.method === 'GET' && was === 'karten') {
    const { data, error } = await db.rpc('pt_app_karten');
    if (error) { console.error('karten', error.message); return antwort(500, { fehler: 'Lesen ging nicht' }); }
    return antwort(200, data);
  }
  if (req.method === 'GET' && was === 'wuensche') {
    const { data, error } = await db.rpc('pt_app_wuensche');
    if (error) { console.error('wuensche', error.message); return antwort(500, { fehler: 'Lesen ging nicht' }); }
    return antwort(200, data);
  }
  if (req.method === 'GET') {
    if (!LESEN.has(was)) return antwort(404, { fehler: 'unbekannt' });
    const s = url.searchParams.get('seit'), t = s ? Date.parse(s) : NaN;
    const { data, error } = await db.rpc('pt_app_lies', {
      p_was: was, p_seit: Number.isNaN(t) ? null : new Date(t).toISOString(), p_limit: Number(url.searchParams.get('limit')) || 5000,
    });
    if (error) { console.error('lies', error.message); return antwort(500, { fehler: 'Lesen ging nicht' }); }
    return antwort(200, data);
  }
  if (req.method !== 'POST') return antwort(405, { fehler: 'nur GET und POST' });
  if (was === 'bestand') {
    if (Date.now() - bestandZuletzt < 5 * 60 * 1000) return antwort(200, { stand: 'gerade erst aufgefrischt' });
    bestandZuletzt = Date.now();
    const q = await fetch(APP_DATEN + '?t=' + Date.now());
    if (!q.ok) return antwort(502, { fehler: 'App-Daten nicht erreichbar' });
    const d = await q.json();
    const karten = (d.aufgaben || []).filter((a: Z) => typeof a.schluessel === 'string' && (a.schluessel as string).startsWith('karte|'))
      .map((a: Z) => ({ id: a.id, pt: a.pt, de: a.de }));
    const { data, error } = await db.rpc('pt_app_bestand', { p: karten });
    if (error) { console.error('bestand', error.message); return antwort(500, { fehler: 'Auffrischen ging nicht' }); }
    return antwort(200, { karten: data });
  }
  if (!SCHREIBEN.has(was)) return antwort(404, { fehler: 'unbekannt' });

  const roh = await req.text();
  if (roh.length > MAX_BODY) return antwort(413, { fehler: 'zu groß' });
  let p: unknown;
  try { p = JSON.parse(roh); } catch { return antwort(400, { fehler: 'kein JSON' }); }
  const liste = (Array.isArray(p) ? p : [p]).slice(0, MAX_ZEILEN + 1);
  if (liste.length > MAX_ZEILEN) return antwort(413, { fehler: 'zu viele Zeilen' });
  const zeilen = liste.filter((z): z is Z => !!z && typeof z === 'object' && !Array.isArray(z))
    .map(was === 'results' ? results : vokabel).filter(Boolean);
  if (!zeilen.length) return antwort(200, { neu: 0 });
  const { data, error } = await db.rpc('pt_app_schreibe', { p_was: was, p_zeilen: zeilen });
  if (error) { console.error('schreibe', error.message); return antwort(500, { fehler: 'Schreiben ging nicht' }); }
  return antwort(201, { neu: data });
});
