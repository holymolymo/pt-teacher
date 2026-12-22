/* =============================================================================
   vokabel-sync.js — jede Antwort sofort sichern, auch ohne Netz
   =============================================================================

   Moritz' Anforderung war: alles muss direkt nach der Eingabe gespeichert und
   immer abrufbar sein, damit nichts verloren geht.

   Deshalb drei Schichten, von schnell nach dauerhaft:

     1. localStorage, sofort und ohne Netz. Hier steht der Lernstand.
     2. eine Warteschlange, ebenfalls lokal. Jede Antwort landet hier, bevor
        irgendetwas verschickt wird.
     3. Supabase, im Hintergrund und gebündelt. Nur Anhängen, nie Ändern.
        Jede Zeile trägt den errechneten Termin gleich mit, damit ein zweites
        Gerät den Stand übernehmen kann, ohne nachzurechnen, und damit ich den
        Stand lesen kann, ohne die Datendatei zu kennen.

   Seit 22.12.2026 liegt alles im Brain-Projekt, das täglich benutzt wird und
   deshalb nicht einschläft. Die App spricht nur mit der Edge Function „pt-app“
   (Quelltext: datenbank/pt-app/index.ts), die anhängen und lesen kann. Hier
   steht KEIN Schlüssel und es darf auch keiner hier hinein, das Repo ist
   öffentlich. Ist die Datenbank einmal weg, bleibt die Warteschlange liegen
   und wird später abgearbeitet. Die App funktioniert währenddessen vollständig.
   ========================================================================== */

(function () {
  'use strict';

  // Im Testbetrieb am Mac (localhost) geht nichts in die echte Datenbank und nichts
  // kommt aus ihr, außer window.PT_TEST_CLOUD ist gesetzt.
  function sendbar() {
    var test = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    return navigator.onLine && (!test || !!window.PT_TEST_CLOUD);
  }

  var SB = {
    url: 'https://hbidncsgqxucqmubjdjq.supabase.co/functions/v1/pt-app',
    tabelle: 'vokabel_log',
    sicht: 'vokabel_stand'
  };
  var KOPF = { 'Content-Type': 'application/json' };

  var Q_KEY    = 'pt_vokabel_queue';
  var META_KEY = 'pt_vokabel_sync_meta';
  var Q_MAX    = 3000;          // reicht für Monate ohne Netz
  var BUENDEL  = 50;

  function lies(k, e) { try { var r = localStorage.getItem(k); return r ? JSON.parse(r) : e; } catch (x) { return e; } }
  function schreib(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (x) { return false; } }
  // Warteschlange. Nimmt das Handy nichts mehr an, liegt sie im Arbeitsspeicher und wird von dort gesendet.
  var ramQ = null;
  function liesQ() { var q = ramQ || lies(Q_KEY, []); return Array.isArray(q) ? q : []; }
  function schreibQ(q) { ramQ = schreib(Q_KEY, q) ? null : q; }
  function meta(patch) {
    var m = lies(META_KEY, {});
    if (patch) { for (var k in patch) m[k] = patch[k]; schreib(META_KEY, m); }
    return m;
  }

  function geraet() {
    var ua = navigator.userAgent;
    var g = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
          : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Gerät';
    var app = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    return g + (app ? ' (App)' : '');
  }

  function kennung() {
    // Eindeutig genug, ohne Zufallsquelle zu brauchen, die es überall gibt.
    return 'v' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  /** Eine Antwort in die Warteschlange legen. Wird von srs.js bei JEDER Antwort gerufen. */
  function merke(zeile) {
    var q = liesQ();
    zeile.client_id = kennung();
    zeile.client_ts = new Date().toISOString();
    zeile.device = geraet();
    q.push(zeile);
    // Läuft die Warteschlange über, fallen die ÄLTESTEN Einträge heraus. Der
    // Lernstand selbst steht in localStorage und bleibt davon unberührt.
    if (q.length > Q_MAX) q = q.slice(q.length - Q_MAX);
    schreibQ(q);
    planeSenden();
    return zeile.client_id;
  }

  var timer = null, laeuft = false;
  function planeSenden() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; sende(); }, 4000);
  }

  /** Warteschlange abarbeiten. Fehler sind harmlos, es wird später erneut versucht. */
  async function sende() {
    if (laeuft || !sendbar()) return { gesendet: 0, offen: offen() };
    var q = liesQ();
    if (!q.length) return { gesendet: 0, offen: 0 };
    laeuft = true;
    var gesendet = 0;
    try {
      while (q.length) {
        var teil = q.slice(0, BUENDEL);
        var res = await fetch(SB.url + '/' + SB.tabelle, {
          method: 'POST',
          headers: KOPF,
          body: JSON.stringify(teil)
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        // Frisch lesen: Während des Sendens kann er schon weitergeantwortet haben.
        var weg = {}; teil.forEach(function (z) { weg[z.client_id] = 1; });
        q = liesQ().filter(function (z) { return !weg[z.client_id]; });
        schreibQ(q);
        gesendet += teil.length;
      }
      meta({ letzterVersand: new Date().toISOString(), fehler: null });
    } catch (e) {
      meta({ letzterVersand: meta().letzterVersand || null, fehler: String(e.message || e) });
    } finally {
      laeuft = false;
    }
    melde();
    return { gesendet: gesendet, offen: offen() };
  }

  function offen() { return liesQ().length; }

  function melde() {
    try { window.dispatchEvent(new CustomEvent('ptvokabel:sync', { detail: status() })); } catch (e) {}
  }

  function status() {
    var m = meta();
    return {
      offen: offen(), letzterVersand: m.letzterVersand || null, fehler: m.fehler || null,
      letzterAbruf: m.letzterAbruf || null, online: navigator.onLine
    };
  }

  /**
   * Stand aus der Cloud holen. Nur nötig auf einem zweiten Gerät oder nachdem
   * lokal etwas verloren ging. Höchstens alle zehn Minuten.
   */
  async function hole(erzwingen) {
    var m = meta();
    // Alle zehn Minuten reicht. Ohne eigenen Stand immer, und eine verstellte Uhr sperrt nichts aus.
    var leer = window.PTSrs && !Object.keys(PTSrs.staende()).length;
    if (!erzwingen && !leer && m.letzterAbruf && Math.abs(Date.now() - new Date(m.letzterAbruf)) < 10 * 60 * 1000) return null;
    if (!sendbar()) return null;
    try {
      var res = await fetch(SB.url + '/' + SB.sicht + '?limit=10000');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var zeilen = await res.json();
      // Leeres Gerät: Was jetzt kommt, stammt aus der Datenbank und muss nicht zurück.
      if (window.PTSrs && !Object.keys(PTSrs.staende()).length && !liesQ().length) meta({ standNachgereicht: 'nicht nötig' });
      var uebernommen = window.PTSrs ? window.PTSrs.uebernehme(zeilen) : 0;
      meta({ letzterAbruf: new Date().toISOString(), fehler: null });
      melde();
      return { geholt: zeilen.length, uebernommen: uebernommen };
    } catch (e) {
      meta({ fehler: String(e.message || e) });
      return null;
    }
  }

  /**
   * Einmaliger Umzug (22.12.2026): Die neue Datenbank war leer, der Lernstand
   * steht aber auf dem Gerät. Jedes Gerät reicht seinen Stand einmal nach.
   * Die Kennung hängt nur am Inhalt, ein zweiter Versuch legt nichts doppelt an.
   */
  async function reicheStandNach(aufgaben) {
    if (meta().standNachgereicht || !sendbar() || !window.PTSrs) return 0;
    var staende = PTSrs.staende(), je = {}, zeilen = [], jetzt = new Date().toISOString();
    (aufgaben || []).forEach(function (a) { je[a.id] = a; });
    for (var k in staende) {
      var s = staende[k], teil = k.split('|'), a = je[teil[0]] || {};
      if (!s.wdh) continue;
      zeilen.push({ client_id: 'umzug-' + teil[0] + '-' + teil[1] + '-' + s.wdh + '-' + s.faellig, client_ts: jetzt,
                    device: geraet(), aufgabe_id: teil[0], richtung: teil[1], pt: a.pt, de: a.de, paket: a.paket,
                    note: s.note, wdh: s.wdh, intervall: s.iv, faellig: s.faellig, stabil: s.S, schwer: s.D, quelle: 'uebernahme' });
    }
    try {
      for (var i = 0; i < zeilen.length; i += BUENDEL) {
        var res = await fetch(SB.url + '/' + SB.tabelle, { method: 'POST', headers: KOPF, body: JSON.stringify(zeilen.slice(i, i + BUENDEL)) });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      }
      meta({ standNachgereicht: jetzt });
      return zeilen.length;
    } catch (e) { return 0; }      // beim nächsten Öffnen noch einmal
  }

  /**
   * Karten aus dem Fragen-Chat und aus neuen Stunden, dazu Vorrang und die
   * persönlichen Gedächtniswerte. Die letzte Fassung bleibt auf dem Gerät, damit
   * auch ohne Netz alles da ist.
   */
  var KARTEN_KEY = 'pt_karten_cloud';
  function kartenGemerkt() { return lies(KARTEN_KEY, null); }
  async function holeKarten() {
    if (!sendbar()) return null;
    try {
      var res = await fetch(SB.url + '/karten');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var k = await res.json();
      if (!k || !Array.isArray(k.karten)) return null;
      var neu = JSON.stringify(k) !== localStorage.getItem(KARTEN_KEY);
      schreib(KARTEN_KEY, k);
      return { daten: k, neu: neu };
    } catch (e) { return null; }
  }

  /** Notausgang ohne Cloud: alles als Datei speichern. */
  function alsDatei() {
    var daten = {
      erzeugt: new Date().toISOString(),
      geraet: geraet(),
      stand: window.PTSrs ? window.PTSrs.staende() : {},
      warteschlange: liesQ()
    };
    var blob = new Blob([JSON.stringify(daten, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pt-vokabelstand-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  window.PTVokabelSync = {
    merke: merke, sende: sende, hole: hole, reicheStandNach: reicheStandNach, holeKarten: holeKarten, kartenGemerkt: kartenGemerkt, status: status, alsDatei: alsDatei,
    SUPABASE: { url: SB.url, tabelle: SB.tabelle }
  };

  window.addEventListener('online', function () { sende(); });
  // Beim Verlassen der Seite noch einmal versuchen, damit nichts liegen bleibt.
  window.addEventListener('pagehide', function () {
    var q = liesQ();
    if (!q.length || !navigator.sendBeacon || !sendbar()) return;
    try {
      var url = SB.url + '/' + SB.tabelle;
      // Obergrenze für sendBeacon sind 64 kB, deshalb höchstens sechzig Zeilen und zuerst
      // die neuesten. Die Zeilen gehen VOLLSTÄNDIG mit: Die Datenbank behält immer die
      // erste Fassung, eine gekürzte bliebe für immer ohne Wort.
      var schlank = q.slice(-60);
      while (schlank.length > 1 && JSON.stringify(schlank).length > 55000) schlank = schlank.slice(-Math.floor(schlank.length / 2));
      // text/plain, weil der Browser sonst erst nachfragt und die Seite dann schon zu ist
      var blob = new Blob([JSON.stringify(schlank)], { type: 'text/plain' });
      navigator.sendBeacon(url, blob);   // best effort, die Warteschlange bleibt trotzdem stehen
    } catch (e) {}
  });
  // Der erste Versand hat Zeit. Beim Start zählt, dass die erste Karte steht.
  function spaeter(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 5000 });
    else setTimeout(fn, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { spaeter(sende); });
  else spaeter(sende);
})();
