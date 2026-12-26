/* =============================================================================
   vokabeltrainer.js — Vokabeln und Grammatik: Übersichten und Übungsrunde
   =============================================================================
   Welche Aufgabe wann und in welcher Form kommt, entscheidet js/srs.js. Hier
   steht nur, wie sie gezeigt, geprüft und bewertet wird.

   EINE Seite, mehrere Ansichten. Die Adresse hinter dem # sagt, welche:
     #vokabeln            Reiter Vokabeln            #grammatik       Reiter Grammatik
     #thema/2             ein Thema                  #block/kontra    ein Grammatikblock
     #thema/2/3           Päckchen 3 daraus          #heute           startet sofort die Tagesrunde
     #fragen, #stunden, #stunde/2026-10-16           Karten aus Chat und Stunden
   Damit funktioniert auch das Zurückwischen auf dem Handy.

   Karten kommen aus zwei Quellen und werden hier zusammengelegt:
     daten/trainer.json          der feste Bestand, gebaut aus vokabeln/
     pt-app/karten (Datenbank)   was aus dem Fragen-Chat und neuen Stunden kommt
   Texte aus der Datenbank werden nur als Text eingesetzt, nie als HTML.
   ========================================================================== */

(function () {
  'use strict';

  var DATEN = 'daten/trainer.json?v=20261226a';
  /** Neuer Chat in Claude mit fertigem Text. Dort greift die Fähigkeit „portugiesisch“ und legt Karten direkt an. */
  function wuensche(t) { window.open('https://claude.ai/new?q=' + encodeURIComponent('Portugiesisch: ' + t), '_blank', 'noopener'); }
  var PAKET = 12;

  var THEMEN = { 1: 'Kennenlernen und Smalltalk', 2: 'Essen und Restaurant', 3: 'Einkaufen und Geld', 4: 'Reisen und Wege',
    5: 'Wohnen und Haushalt', 6: 'Körper und Gesundheit', 7: 'Sport', 8: 'Arbeit und Geschäft', 9: 'Familie und Menschen',
    10: 'Gefühle und Meinung', 11: 'Zeit und Termine', 12: 'Telefon und Technik', 13: 'Wetter und Natur',
    14: 'Ämter und Dienste', 15: 'Freizeit und Kultur', 16: 'Gesprächswörter', 17: 'Grundbausteine', 18: 'Zahlen, Farben und mehr' };
  var THEMEN_FOLGE = [16, 1, 18, 2, 3, 10, 11, 9, 4, 5, 6, 7, 8, 12, 14, 15, 13, 17];
  var BILD = {
    1: 'M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2 20c0-3.5 2.500-6 6-6s6 2.500 6 6M16 5a3 3 0 0 1 0 6M17 14c3 .5 5 2.800 5 6',
    2: 'M7 3v7M4 3v4a3 3 0 0 0 6 0V3M7 10v11M17 3c-2 1-3 4-3 7h4M18 3v18',
    3: 'M6 8h12l1 13H5zM9 8V6a3 3 0 0 1 6 0v2', 4: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21M12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5',
    5: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6', 6: 'M12 20S4 15 4 9.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15 12 20 12 20',
    7: 'M3 12h2M19 12h2M7 7v10M17 7v10M5 9v6M19 9v6M7 12h10', 8: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
    9: 'M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6M5 22v-3a7 7 0 0 1 14 0v3', 10: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M8.500 14c1 1.500 2 2 3.500 2s2.500-.5 3.500-2M9 9.500v.1M15 9.500v.1',
    11: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3.500 2', 12: 'M8 2.500h8v19H8zM11 18.500h2', 13: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19',
    14: 'M4 20h16M5 9l7-5 7 5zM7 9v8M12 9v8M17 9v8', 15: 'M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M20 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M9 18V6l11-2v12',
    16: 'M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5', 17: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    18: 'M9 4L7 20M17 4l-2 16M4 9h16M3 15h16',
    frage: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.500v.1', stunde: 'M4 5h16v14H4zM8 3v4M16 3v4M4 10h16', ton: 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6'
  };

  function spaeter(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 4000 });
    else setTimeout(fn, 1200);
  }

  var el = {}, daten = null, basis = null, liste = [], pos = 0, aktuell = null, gezeigt = false;
  var begonnen = 0, bilanz = { 0: 0, 1: 0, 2: 0 }, wiederholt = {}, beantwortet = 0, falsche = [];
  var aufgedeckt = 0, verlauf = [], paketeOffen = '';
  var tonKnopf = null, runde = { art: 'heute' }, nachDeutsch = null, nachPt = null, tippt = false, hoert = false, auswahl = [];
  var ANSICHTEN = ['start', 'themaSeite', 'gram', 'gramSeite', 'check', 'uebung', 'schluss'];

  function $(id) { return document.getElementById(id); }
  function zeig(e, ja) { if (e) e.classList.toggle('versteckt', !ja); }
  function text(e, t) { if (e) e.textContent = t == null ? '' : t; }
  function neuEl(tag, klasse, inhalt) {
    var e = document.createElement(tag); if (klasse) e.className = klasse; if (inhalt != null) e.textContent = inhalt; return e;
  }
  /** Nur feste Pfade aus dieser Datei, nie Text von außen. */
  function bild(name) {
    var s = neuEl('span', 'ic');
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + BILD[name] + '"/></svg>';
    return s;
  }
  function ring(anteil, inhalt) {
    var s = neuEl('span', 'ring' + (anteil >= 1 ? ' voll' : '')), u = 2 * Math.PI * 17;
    s.innerHTML = '<svg viewBox="0 0 40 40" fill="none" stroke-width="3.5" stroke-linecap="round"><circle cx="20" cy="20" r="17" stroke="#26382b"/>' +
      (anteil > 0 ? '<circle cx="20" cy="20" r="17" stroke="#5fa86b" stroke-dasharray="' + (u * Math.min(1, Math.max(0.03, anteil))).toFixed(1) + ' ' + u.toFixed(1) + '"/>' : '') + '</svg>';
    s.appendChild(neuEl('span', '', inhalt));
    return s;
  }
  function zeile(vorne, titel, unter, klick, klasse, eng) {
    var b = neuEl('button', 'zeile' + (klasse ? ' ' + klasse : '')), m = neuEl('span', 'mitte'); b.type = 'button';
    if (vorne) b.appendChild(vorne);
    m.appendChild(neuEl('b', '', titel)); if (unter) m.appendChild(neuEl('small', eng ? 'eng' : '', unter));
    b.appendChild(m); b.addEventListener('click', klick); return b;
  }

  document.addEventListener('DOMContentLoaded', start);

  function start() {
    Array.prototype.forEach.call(document.querySelectorAll('[id]'), function (e) { el[e.id] = e; });

    el.losKnopf.addEventListener('click', function () {
      freischalten();
      if (el.losKnopf.dataset.check) starteCheck(null); else beginne({ art: 'woerter' });
    });
    el.checkKnopf.addEventListener('click', function () { starteCheck(null); });
    el.checkNochmal.addEventListener('click', function () { starteCheck(null); });
    el.checkWeiter.addEventListener('click', checkWeiter);
    el.checkEnde.addEventListener('click', checkEnde);
    el.zeigenKnopf.addEventListener('click', aufdecken);
    el.weiterGeht.addEventListener('click', function () { bewerte(aktuell.vorschlag); });
    el.andersKnopf.addEventListener('click', function () { zeig(el.andersKnopf, false); zeig(el.tippfehlerKnopf, false); zeig(el.weiterGeht, false); zeig(el.noten, true); });
    el.weissNicht.addEventListener('click', function () { waehle(-1); });
    el.bekanntKnopf.addEventListener('click', kenneIch);
    el.quatschKnopf.addEventListener('click', quatsch);
    el.tippfehlerKnopf.addEventListener('click', tippfehler);
    el.regelKnopf.addEventListener('click', regelBlatt);
    function blattZu() { zeig(el.blatt, false); if (history.state && history.state.blatt) history.back(); }
    el.blattZu.addEventListener('click', blattZu);
    el.blatt.addEventListener('click', function (e) { if (e.target === el.blatt) blattZu(); });
    window.addEventListener('popstate', function () { zeig(el.blatt, false); });
    el.weiterKnopf.addEventListener('click', function () { if (el.weiterKnopf.dataset.regel) return gehe('block/' + runde.g); starteRunde(runde); });
    el.fertigKnopf.addEventListener('click', weg);
    el.karte.addEventListener('click', function () { if (hoert && !gezeigt) textZeigen(); });
    [el.frage, el.antwort, el.beispiel].forEach(function (e) { e.addEventListener('click', wortTipp); });
    el.beispiel.addEventListener('click', function () { if (aktuell && aktuell.aufgabe.bsp) sprich(ohneKlammern(aktuell.aufgabe.bsp)); });
    el.zurueck.addEventListener('click', zurueck);
    el.merkKnopf.addEventListener('click', merkAuf);
    el.merkZeile.addEventListener('click', merkAuf);
    el.merkFertig.addEventListener('click', merkZu);
    el.merkText.addEventListener('blur', merkSichern);

    var o = PTSrs.optionen();
    el.zielWahl.value = String(o.ziel || 20); el.optTippen.checked = o.tippen; el.optHoeren.checked = o.hoeren;
    el.zielWahl.addEventListener('change', function () { PTSrs.optionen({ ziel: parseInt(el.zielWahl.value, 10) }); });
    el.optTippen.addEventListener('change', function () { PTSrs.optionen({ tippen: el.optTippen.checked }); });
    el.optHoeren.addEventListener('change', function () { PTSrs.optionen({ hoeren: el.optHoeren.checked }); });
    Array.prototype.forEach.call(el.noten.querySelectorAll('.note'), function (b) {
      b.addEventListener('click', function () { bewerte(parseInt(b.dataset.note, 10)); });
    });
    el.eingabe.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!gezeigt) { el.eingabe.blur(); aufdecken(); } }
    });
    document.addEventListener('keydown', function (e) {
      if (el.uebung.classList.contains('versteckt') || document.activeElement === el.eingabe || document.activeElement === el.merkText || !el.blatt.classList.contains('versteckt')) return;
      if (!gezeigt && aktuell && aktuell.richtung === 'wahl') { if (auswahl[+e.key - 1]) waehle(+e.key - 1); return; }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!gezeigt) aufdecken(); else if (!el.weiterGeht.classList.contains('versteckt')) bewerte(aktuell.vorschlag);
      }
      if (gezeigt && e.key >= '1' && e.key <= '3') bewerte(parseInt(e.key, 10) - 1);
    });

    if (window.PTVorlesen) {
      tonKnopf = PTVorlesen.knopf(function () { return tonText(); }, 'Hören');
      tonKnopf.id = 'tonKnopf'; tonKnopf.setAttribute('aria-label', 'Hören');
      tonKnopf.addEventListener('click', function (e) { e.stopPropagation(); });
      el.karte.appendChild(tonKnopf);
      zeig(tonKnopf, false);
    }
    window.PTTrainerWarnung = function (art) {
      if (art === 'speicher') hinweis('Dieses Gerät lässt gerade nichts speichern, etwa weil du im ' +
        'privaten Fenster bist. Mach Platz auf dem Handy oder öffne die App normal. Deine Antworten gehen solange direkt in die Datenbank.');
    };
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') { verlassen(); if (uebt()) merkeKurz(); return; }
      // Zurück aus Claude: neue Karten gleich holen, ohne eine laufende Runde zu stören.
      if (daten && window.PTVokabelSync) PTVokabelSync.holeKarten().then(function (k) { if (k && k.neu) { vereine(k.daten); if (!uebt()) route(); } });
    });
    window.addEventListener('pagehide', verlassen);
    window.addEventListener('scroll', checkKnopf, { passive: true });
    window.addEventListener('hashchange', route);
    lade();
  }
  function freischalten() { if (window.PTVorlesen) PTVorlesen.freischalten(); }
  function sprich(t) { if (window.PTVorlesen) { PTVorlesen.freischalten(); PTVorlesen.sprich(t); } }
  function hinweis(t) { text(el.startHinweis, t); zeig(el.startHinweis, true); }
  function lokal(k, v) { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } }

  // ------------------------------------------------------------------ Laden

  function lade() {
    // Der Abruf wurde schon im Kopf der Seite angestoßen, hier wird nur gewartet.
    (window.__ptDaten || fetch(DATEN).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })).then(function (d) {
      basis = d;
      vereine(window.PTVokabelSync ? PTVokabelSync.kartenGemerkt() : null);
      PTGrammatikLage();
      if (!window.PTVokabelSync) return route();
      warteKurz().then(function () {
      route();
      // Neue Karten aus dem Fragen-Chat sollen sofort da sein, deshalb gleich.
      PTVokabelSync.holeKarten().then(function (k) {
        if (k && k.neu) { vereine(k.daten); if (!uebt()) route(); }
      });
      // Der Abgleich des Lernstands hat Zeit, bis die Seite steht.
      spaeter(ladeWoerter);
      spaeter(function () {
        PTVokabelSync.reicheStandNach(daten.aufgaben);
        PTVokabelSync.hole().then(function (r) { if (r && r.uebernommen && !uebt()) route(); });
      });
      });
    }).catch(function (e) {
      if (daten) { if (window.console) console.error(e); return; }
      ansicht('start', 'Vokabeln');
      text(el.startTitel, 'Die Aufgaben fehlen');
      text(el.startText, 'Die Datei mit den Aufgaben ließ sich nicht laden. Bist du online? ' +
        'Wenn du die Seite schon einmal offen hattest, versuch es gleich noch einmal.');
      zeig(el.losKnopf, false);
    });
  }
  function uebt() { return !(el.uebung.classList.contains('versteckt') && el.check.classList.contains('versteckt') && el.schluss.classList.contains('versteckt')); }

  /**
   * Startet er von der Startseite direkt in die Runde, sollen frisch gefragte Wörter schon dabei
   * sein, und auf einem neuen Handy sein ganzer Stand. Ohne Netz geht es nach zwei Sekunden los.
   */
  function warteKurz() {
    if (teile()[0] !== 'heute' || !navigator.onLine) return Promise.resolve();
    ansicht('start', 'Heute'); text(el.startTitel, 'Deine Runde wird zusammengestellt'); text(el.startText, ''); zeig(el.losKnopf, false);
    var arbeit = [PTVokabelSync.holeKarten().then(function (k) { if (k) vereine(k.daten); })];
    if (!Object.keys(PTSrs.staende()).length) arbeit.push(PTVokabelSync.hole(true));
    return Promise.race([Promise.all(arbeit).catch(function () {}), new Promise(function (ok) { setTimeout(ok, 2000); })]);
  }

  /** Fester Bestand plus Karten aus der Datenbank. */
  function vereine(k) {
    var auf = basis.aufgaben.slice(), je = {};
    auf.forEach(function (a, i) { je[a.id] = i; });
    (k && k.karten || []).forEach(function (c) {
      if (!c || !c.id || !c.pt || !c.de) return;
      if (c.ersatz) {
        if (je[c.id] == null) return;
        var alt = auf[je[c.id]], n = {}; for (var x in alt) n[x] = alt[x];
        n.pt = c.pt; n.de = c.de; n.notiz = c.notiz || ''; n.bsp = c.bsp; n.bsp_de = c.bsp_de; n.auch = null; n.kj = null; n.neuerText = true;
        auf[je[c.id]] = mitTreppe(n); return;
      }
      if (je[c.id] != null) return;
      je[c.id] = auf.length;
      auf.push(mitTreppe({ id: c.id, typ: 'karte', pt: c.pt, de: c.de, notiz: c.notiz || '', bsp: c.bsp, bsp_de: c.bsp_de,
        thema: c.thema, art: c.art === 'grammatik' ? 'wendungen' : c.art, auch: c.auch, nutzen: c.nutzen, quelle: c.quelle, klasse: c.klasse || '', neu_am: c.neu_am, paket: 'chat', F: 0.6, fehler: [] }));
    });
    daten = { aufgaben: auf, formtabellen: basis.formtabellen };
    nachDeutsch = {}; nachPt = {};
    auf.forEach(function (a) {
      if (!istKarte(a)) return;
      var d = frei(a.de); (nachDeutsch[d] = nachDeutsch[d] || []).push(a);
      loesungen(a.pt).forEach(function (l) { if (!nachPt[l]) nachPt[l] = a; });
    });
    if (k) { PTSrs.vorrang(k.vorrang); PTSrs.profil(k.profil && k.profil.fsrs); }
  }
  function mitTreppe(a) { a.richtungen = a.bsp ? ['pt_de', 'de_pt', 'satz'] : ['pt_de', 'de_pt']; return a; }
  function istKarte(a) { return (a.richtungen || [])[0] === 'pt_de'; }

  // ------------------------------------------------------------------ Ansichten

  function ansicht(id, titel, mitZurueck) {
    ANSICHTEN.forEach(function (a) { zeig(el[a], a === id); });
    zeig(el.blatt, false);
    text(el.titel, titel); el.titel.style.fontSize = ''; zeig(el.zurueck, !!mitZurueck);
    // In der Runde verschwindet die Leiste unten: mehr Platz, und kein Tipp daneben wirft ihn raus.
    document.body.classList.toggle('pt-runde', id === 'uebung' || id === 'check');
    zeig(el.zaehler, id === 'uebung'); zeig(el.balken, id === 'uebung');
    if (id !== 'uebung' && window.PTVorlesen) PTVorlesen.stopp();
    window.scrollTo(0, 0);
  }
  function teile() { return decodeURIComponent(location.hash.replace(/^#/, '')).split('/'); }
  function gehe(h) { if (location.hash === '#' + h) route(); else location.hash = h; }

  /** Runde und Einstufung bekommen eine eigene Adresse, damit Zurückwischen genau eine Ebene zurückgeht. */
  function adresse(h) {
    try {
      if (/^#(heute|einstufung|runde)/.test(location.hash)) history.replaceState(null, '', h); else history.pushState(null, '', h);
      window.dispatchEvent(new Event('ptnav'));
    } catch (e) {}
    merkeWeg();
  }
  function merkeWeg() { if (verlauf[verlauf.length - 1] !== location.hash) verlauf.push(location.hash); }
  /** Eine Ebene hoch. Kam er von dort, ist es ein echtes Zurück, sonst ein Sprung. */
  function hoch(ziel) {
    if (verlauf[verlauf.length - 2] === '#' + ziel) { verlauf.length -= 2; history.back(); } else gehe(ziel);
  }

  function route() {
    if (!daten) return;
    if (!el.blatt.classList.contains('versteckt')) zeig(el.blatt, false);
    verlassen(); aktuell = null;
    if (verlauf[verlauf.length - 2] === location.hash) verlauf.pop(); else merkeWeg();
    var t = teile();
    if (t[0] === 'heute') return beginne({ art: 'heute' });
    if (t[0] === 'einstufung') return starteCheck(null, true);
    if (t[0] === 'runde') {
      var r = offeneRunde();                         // neu geladen mitten in der Runde
      if (r && rundeFortsetzen(r)) return;
      try { history.replaceState(null, '', '#vokabeln'); } catch (e) {} verlauf = ['#vokabeln'];
    }
    if (t[0] === 'grammatik') return zeigeGrammatik();
    if (t[0] === 'block' && regelVon(t[1])) return zeigeBlock(t[1]);
    var s = sammlung(t);
    if (s) return s.nr ? zeigePaket(s) : zeigeSammlung(s);
    if (t[0] === 'stunden') return zeigeStunden();
    zeigeVokabeln();
  }
  function zurueck() {
    if (uebt()) { weg(); return; }
    var t = teile();
    hoch(t[0] === 'block' ? 'grammatik' : t.length > (t[0] === 'fragen' ? 1 : 2) ? t.slice(0, -1).join('/') : t[0] === 'stunde' ? 'stunden' : 'vokabeln');
  }
  /** Aus Runde oder Einstufung zurück dorthin, wo er herkam. Eine Tagesrunde führt zur Startseite. */
  function weg() {
    verlassen(); if (beantwortet) merkeKurz();
    if (!el.uebung.classList.contains('versteckt') && beantwortet && window.PTVokabelSync) PTVokabelSync.sende();
    if (verlauf.length > 1) { verlauf.pop(); history.back(); }
    else if (runde.art === 'heute' || check && check.dannLos) location.replace('index.html');
    else { try { history.replaceState(null, '', runde.her || '#vokabeln'); } catch (e) {} verlauf = []; route(); }
  }

  // ------------------------------------------------------------------ Reiter Vokabeln

  var CHECK_RUNDEN = 5;

  function zeigeVokabeln() {
    var u = PTSrs.uebersicht(daten.aufgaben), w = u.woerter, gesehen = w.sitzt + w['geht so'] + w['nicht gut'], geprueft = !!PTSrs.geprueft();
    ansicht('start', 'Vokabeln');
    merkeKurz(u);

    // Die Zahl der fälligen Aufgaben wird bewusst NICHT angezeigt.
    zeig(el.kacheln, gesehen > 0);
    el.kacheln.textContent = '';
    el.kacheln.appendChild(leiste({ sitzt: w.sitzt, gesehen: gesehen, hakt: w['nicht gut'], gesamt: gesehen }));
    var leg = neuEl('div', 'legende');
    [['g', w.sitzt + ' kannst du'], ['m', w['geht so'] + ' auf dem Weg'], ['r', w['nicht gut'] + (w['nicht gut'] === 1 ? ' hakt noch' : ' haken noch')]].forEach(function (x) {
      var s = neuEl('span'); s.appendChild(neuEl('i', x[0])); s.appendChild(document.createTextNode(x[1])); leg.appendChild(s);
    });
    el.kacheln.appendChild(leg);

    zeig(el.losKnopf, true);
    if (!gesehen && !geprueft) {
      text(el.startTitel, 'Was kannst du schon?');
      text(el.startText, 'Du fängst nicht bei null an. Tippe eine Minute lang an, welche Wörter du nicht kennst. Danach übst du nur, was dir fehlt.');
      text(el.losKnopf, 'Einstufen und loslegen'); el.losKnopf.dataset.check = '1';
    } else {
      text(el.startTitel, 'Deine Wörter'); text(el.losKnopf, 'Wörter üben'); delete el.losKnopf.dataset.check;
      text(el.startText, 'Zuerst kommt, was du sonst bald vergisst. Dazu ein paar neue Wörter aus deinen Stunden und Fragen.');
    }
    zeig(el.checkKnopf, gesehen > 0 && !geprueft);

    el.eigene.textContent = '';
    if (u.gruppen.fragen) el.eigene.appendChild(zeile(bild('frage'), 'Aus deinen Fragen', stand(u.gruppen.fragen), function () { gehe('fragen'); }));
    var k = Object.keys(u.stunden).sort().reverse();
    if (k.length) el.eigene.appendChild(zeile(bild('stunde'), 'Aus den Stunden mit Paulo', k.length + ' Stunden, zuletzt ' + tagKurz(k[0]), function () { gehe('stunden'); }));

    el.themen.textContent = '';
    THEMEN_FOLGE.forEach(function (t) {
      var g = u.themen[t]; if (!g) return;
      var b = neuEl('button', 'thema'); b.type = 'button';
      b.appendChild(bild(t)); b.appendChild(neuEl('b', '', THEMEN[t])); b.appendChild(neuEl('small', '', stand(g))); b.appendChild(leiste(g));
      b.addEventListener('click', function () { gehe('thema/' + t); });
      el.themen.appendChild(b);
    });

    var st = window.PTVokabelSync ? PTVokabelSync.status() : null;
    if (st && st.offen > 20 && st.fehler) {
      hinweis('Auf diesem Gerät warten ' + st.offen + ' Antworten darauf, in die Cloud zu kommen. ' +
        'Das liegt an der Verbindung, nicht an dir. Nichts geht verloren, es wird später nachgeholt.');
    } else zeig(el.startHinweis, false);
  }
  function stand(g) {
    return !g.gesehen ? g.gesamt + ' Wörter und Sätze' : g.sitzt + ' von ' + g.gesamt + ' kannst du';
  }
  function leiste(g) {
    var l = neuEl('div', 'leiste');
    [['g', g.sitzt], ['m', g.gesehen - g.sitzt - g.hakt], ['r', g.hakt]].forEach(function (x) {
      if (!x[1]) return; var i = neuEl('i', x[0]); i.style.width = Math.max(2, x[1] / g.gesamt * 100) + '%'; l.appendChild(i);
    });
    return l;
  }
  /** Datum einer Stunde in Worten: 16.10. */
  function tagKurz(k) { var t = k.split('-'); return +t[2] + '.' + +t[1] + '.' + (t[0] === PTSrs.heute().slice(0, 4) ? '' : t[0]); }

  /** Kurzfassung für die Startseite, damit sie die große Datei nicht laden muss. */
  function merkeKurz(u) {
    u = u || PTSrs.uebersicht(daten.aufgaben);
    var b = PTSrs.bloecke(daten.aufgaben), f = PTSrs.fokus(daten.aufgaben, b), r = regelVon(f), w = u.woerter;
    lokal('pt_kurz', JSON.stringify({ sitzt: w.sitzt, gesehen: w.sitzt + w['geht so'] + w['nicht gut'], geprueft: !!PTSrs.geprueft(), hakt: w['nicht gut'],
      block: r ? r.titel : '', blockId: f, anteil: f ? b[f].anteil : 0, bloecke: PTGrammatik.map(function (x) { return [x.titel, b[x.id] ? Math.round(b[x.id].anteil * 100) : 0, x.id]; }), imTest: r && r.imTest || '' }));
  }

  // ------------------------------------------------------------------ Themen und Päckchen

  /** Ein Thema, alle Fragen oder eine Stunde, zerlegt in Päckchen zu zwölf. Die Einteilung bleibt stehen, Neues hängt hinten an. */
  function sammlung(t) {
    var l, titel, basisHash, neuesteZuerst = false;
    var karten = daten.aufgaben.filter(istKarte), chat = function (a) { return a.id.charAt(0) === 'd'; };
    if (t[0] === 'thema' && THEMEN[t[1]]) { l = karten.filter(function (a) { return a.thema === +t[1]; }); titel = THEMEN[t[1]]; basisHash = 'thema/' + t[1]; }
    else if (t[0] === 'fragen') { l = karten.filter(function (a) { return a.quelle === 'frage'; }); titel = 'Aus deinen Fragen'; basisHash = 'fragen'; neuesteZuerst = true; }
    else if (t[0] === 'stunde') { l = karten.filter(function (a) { return a.klasse === t[1]; }); titel = 'Stunde vom ' + tagKurz(t[1] || ''); basisHash = 'stunde/' + t[1]; }
    if (!l || !l.length) return null;
    l.sort(function (x, y) {
      if (chat(x) !== chat(y)) return chat(x) ? 1 : -1;
      if (chat(x)) return +x.id.slice(1) - +y.id.slice(1);
      if (neuesteZuerst) return x.id < y.id ? -1 : 1;      // ältere zuerst, damit die Einteilung stehen bleibt
      return (y.nutzen || 0) - (x.nutzen || 0) || (y.F || 0) - (x.F || 0) || (x.id < y.id ? -1 : 1);
    });
    var pakete = [], namen = null;
    if (t[0] === 'thema' && l.some(function (a) { return a.gr; })) {
      // Zahlen, Farben und Monate stehen in ihrer natürlichen Reihenfolge, je Gruppe ein Päckchen.
      l = l.filter(function (a) { return a.gr; }).sort(function (x, y) { return x.gn - y.gn; }).concat(l.filter(function (a) { return !a.gr; }));
      namen = [];
      l.forEach(function (a) { var n = a.gr || 'Neu dazu', i = namen.indexOf(n); if (i < 0) { i = namen.push(n) - 1; pakete.push([]); } pakete[i].push(a); });
    } else for (var i = 0; i < l.length; i += PAKET) pakete.push(l.slice(i, i + PAKET));
    // Ein Rest von ein oder zwei Karten lohnt kein eigenes Päckchen.
    if (!namen && pakete.length > 1 && pakete[pakete.length - 1].length < 3) { var rest = pakete.pop(); pakete[pakete.length - 1] = pakete[pakete.length - 1].concat(rest); }
    var nr = +(t[0] === 'fragen' ? t[1] : t[2]) || 0;
    return { titel: titel, hash: basisHash, liste: l, pakete: pakete, nr: pakete[nr - 1] ? nr : 0, namen: namen, neuesteZuerst: neuesteZuerst };
  }
  /** Lange Listen zuerst kurz, der Rest hinter „Alle zeigen“. */
  function kuerze(l, n, zeichneEine) {
    (l.length > n + 2 ? l.slice(0, n) : l).forEach(zeichneEine);
    if (l.length <= n + 2) return;
    var b = neuEl('button', 'knopf neben', 'Alle ' + l.length + ' zeigen'); b.type = 'button';
    b.addEventListener('click', function () { b.remove(); l.slice(n).forEach(zeichneEine); }); el.pakete.appendChild(b);
  }
  function paketStand(p, staende) {
    var s = { gesamt: p.length, gesehen: 0, sitzt: 0, hakt: 0 };
    p.forEach(function (a) { var f = PTSrs.kartenfach(a, staende); if (f !== 'neu') s.gesehen++; if (f === 'sitzt') s.sitzt++; if (f === 'nicht gut') s.hakt++; });
    s.anteil = (s.gesehen - s.hakt) / s.gesamt;
    return s;
  }
  function ids(l) { return l.map(function (a) { return a.id; }); }
  function kurzWort(a) { return a.pt.split(' / ')[0].replace(/[.!?]$/, ''); }

  function zeigeSammlung(s) {
    if (s.pakete.length === 1) { s.nr = 1; s.allein = true; return zeigePaket(s); }
    ansicht('themaSeite', s.titel, true);
    var staende = PTSrs.staende(), st = s.pakete.map(function (p) { return paketStand(p, staende); }), reihe = s.pakete.map(function (p, i) { return i; });
    if (s.neuesteZuerst) reihe.reverse();
    var naechstes = reihe.filter(function (i) { return st[i].gesehen < st[i].gesamt; })[0];
    var ges = st.reduce(function (n, x) { return n + x.gesehen; }, 0), sitzt = st.reduce(function (n, x) { return n + x.sitzt; }, 0);
    text(el.themaText, !ges ? s.liste.length + (s.namen ? ' Wörter in ' + s.pakete.length + ' Gruppen. Such dir unten aus, was du üben willst.' : ' Wörter und Sätze, immer zwölf auf einmal. ') + (s.namen ? '' : s.neuesteZuerst ? 'Das zuletzt Gefragte kommt zuerst.' : 'Das Nützlichste kommt zuerst.')
      : sitzt + ' von ' + s.liste.length + ' kannst du, ' + (ges - sitzt) + ' lernst du gerade.');
    text(el.themaLos, naechstes == null ? 'Alles auffrischen' : ges ? 'Weiter üben' : 'Die ersten ' + s.pakete[naechstes].length + ' üben');
    el.themaLos.onclick = function () { freischalten(); beginne(naechstes == null ? { art: 'paket', ids: ids(s.liste), name: s.titel } : { art: 'paket', ids: ids(s.pakete[naechstes]), name: s.titel }); };
    zeig(el.themaCheck, false); mehrDazu(s);
    el.pakete.textContent = '';
    var auf = neuEl('button', 'leise', 'Alle ' + s.pakete.length + ' Päckchen ansehen'), huelle = neuEl('div', 'fuss'); auf.type = 'button'; huelle.appendChild(auf); el.pakete.appendChild(huelle);
    auf.addEventListener('click', function () { huelle.remove(); paketeOffen = s.hash; reihe.forEach(paketZeile); });
    if (paketeOffen === s.hash || s.namen) auf.click();
    function paketZeile(i) {
      var p = s.neuesteZuerst ? s.pakete[i].slice().reverse() : s.pakete[i];
      el.pakete.appendChild(zeile(ring(st[i].anteil, st[i].gesehen === st[i].gesamt && !st[i].hakt ? '✓' : String(i + 1)), s.namen ? s.namen[i] : 'Päckchen ' + (i + 1),
        p.slice(0, 3).map(kurzWort).join(', ') + ' …', function () { gehe(s.hash + '/' + (i + 1)); }, i === naechstes ? 'jetzt' : ''));
    }
  }
  /** „Mehr Wörter dazu“: öffnet Claude mit fertigem Wunsch, die Karten kommen von selbst zurück. */
  function mehrDazu(s) {
    var an = /^thema\//.test(s.hash) && !(s.nr && !s.allein);
    zeig(el.themaMehr, an);
    if (an) el.themaMehr.onclick = function () { wuensche('Mehr Wörter zum Thema ' + s.titel); };
  }
  function zeigePaket(s) {
    var p = s.pakete[s.nr - 1], staende = PTSrs.staende(), st = paketStand(p, staende), farbe = { 'sitzt': 'g', 'geht so': 'm', 'nicht gut': 'r' };
    ansicht('themaSeite', s.allein ? s.titel : s.namen ? s.namen[s.nr - 1] : 'Päckchen ' + s.nr, true);
    text(el.themaText, (s.allein ? '' : s.titel + '. ') + (st.gesehen ? st.gesehen + ' von ' + st.gesamt + ' schon geübt. ' : '') + 'Tippe auf ein Wort, um es zu hören.');
    text(el.themaLos, st.gesehen === st.gesamt ? 'Noch einmal üben' : 'Diese ' + p.length + ' üben');
    el.themaLos.onclick = function () { freischalten(); beginne({ art: 'paket', ids: ids(p), name: s.namen ? s.namen[s.nr - 1] : s.titel }); };
    mehrDazu(s); zeig(el.themaCheck, st.gesehen < st.gesamt);
    el.themaCheck.onclick = function () { starteCheck({ art: 'paket', ids: ids(p) }); };
    el.pakete.textContent = '';
    p.forEach(function (a) {
      var b = neuEl('button', 'wort'), d = neuEl('div'); b.type = 'button';
      b.appendChild(neuEl('i', farbe[PTSrs.kartenfach(a, staende)] || ''));
      d.appendChild(neuEl('b', '', a.pt)); d.appendChild(neuEl('span', '', a.de)); b.appendChild(d); b.appendChild(bild('ton').firstChild);
      b.addEventListener('click', function () { sprich(a.pt.replace(/ \/ /g, ', ')); });
      el.pakete.appendChild(b);
    });
  }
  function zeigeStunden() {
    ansicht('themaSeite', 'Stunden mit Paulo', true);
    var st = PTSrs.uebersicht(daten.aufgaben).stunden, k = Object.keys(st).sort().reverse();
    text(el.themaText, 'Alles, was ihr zusammen aufgeschrieben habt. Die neueste Stunde steht oben.');
    text(el.themaLos, 'Letzte Stunde üben'); zeig(el.themaCheck, false); zeig(el.themaMehr, false);
    el.themaLos.onclick = function () { freischalten(); beginne({ art: 'stunde', klasse: k[0], name: 'Stunde vom ' + tagKurz(k[0]) }); };
    el.pakete.textContent = '';
    kuerze(k, 6, function (x) {
      el.pakete.appendChild(zeile(ring(st[x].gesehen / st[x].gesamt, st[x].gesehen === st[x].gesamt ? '✓' : ''), 'Stunde vom ' + tagKurz(x), stand(st[x]), function () { gehe('stunde/' + x); }));
    });
  }

  // ------------------------------------------------------------------ Reiter Grammatik

  function regelVon(g) { return PTGrammatik.filter(function (b) { return b.id === g; })[0] || null; }
  function stufeVon(b) { return !b.gesehen ? 'noch nicht angefangen' : b.anteil < 0.3 ? 'angefangen' : b.anteil < 0.75 ? 'wird sicherer' : 'sitzt'; }

  function zeigeGrammatik() {
    ansicht('gram', 'Grammatik'); merkeKurz();
    var b = PTSrs.bloecke(daten.aufgaben), f = PTSrs.fokus(daten.aufgaben, b), r = regelVon(f);
    text(el.gramTitel, r.titel);
    text(el.gramText, r.imTest && !b[f].gesehen ? 'Hier hakt es am meisten: Im Einstufungstest waren ' + r.imTest + ' richtig. Zehn Minuten am Tag reichen, um das zu drehen.'
      : b[f].gesehen ? r.unter + '. Du bist dran, bleib bei diesem Thema, bis es sitzt.' : r.unter + '. Das bringt dir gerade am meisten.');
    text(el.gramLos, b[f].gesehen ? 'Weiter üben' : 'Regel ansehen und üben');
    el.gramLos.onclick = function () { if (b[f].gesehen) { freischalten(); beginne({ art: 'block', g: f }); } else gehe('block/' + f); };
    el.gramListe.textContent = '';
    PTSrs.folge().forEach(function (g, nr) {
      var x = regelVon(g); if (!x || !b[g]) return;
      el.gramListe.appendChild(zeile(ring(b[g].anteil, b[g].anteil >= 0.75 ? '✓' : b[g].gesehen ? Math.round(b[g].anteil * 100) + '%' : String(nr + 1)), x.titel,
        x.unter + (b[g].gesehen ? ' · ' + stufeVon(b[g]) : x.imTest ? ' · im Test ' + x.imTest : ''), function () { gehe('block/' + g); }, g === f ? 'jetzt' : ''));
    });
  }
  function zeigeBlock(g) {
    var r = regelVon(g), b = PTSrs.bloecke(daten.aufgaben)[g];
    ansicht('gramSeite', r.titel, true);
    text(el.blockText, r.unter + '. ' + (b.gesehen ? b.gut + ' von ' + b.gesehen + ' geübten Aufgaben konntest du zuletzt.' : 'Lies kurz die Regel, dann übst du sie in echten Sätzen.'));
    text(el.blockLos, b.gesehen ? 'Weiter üben' : 'Üben');
    el.blockLos.onclick = function () { freischalten(); beginne({ art: 'block', g: g }); };
    schreibeRegel(el.blockRegel, r, true);
  }
  function schreibeRegel(ziel, r, tippbar) {
    ziel.textContent = '';
    r.regel.forEach(function (t) { ziel.appendChild(neuEl('p', '', t)); });
    [r.tabelle, r.tabelle2, r.tabelle3, r.tabelle4].forEach(function (t) {
      if (!t) return;
      var tab = neuEl('table', t[0][0] === '' || t[0][0] === 'Verb' ? 'formen' : '');
      t.forEach(function (z, i) { var tr = neuEl('tr'); z.forEach(function (c) { tr.appendChild(neuEl(i ? 'td' : 'th', '', c)); }); tab.appendChild(tr); });
      ziel.appendChild(tab);
    });
    r.beispiele.forEach(function (x) {
      var p = neuEl('div', 'bsp', x[0]); p.appendChild(neuEl('small', '', x[1]));
      if (tippbar) p.addEventListener('click', function () { sprich(x[0]); });
      ziel.appendChild(p);
    });
  }
  function regelBlatt() {
    var r = aktuell && regelVon(aktuell.aufgabe.g); if (!r) return;
    text(el.blattTitel, r.titel); schreibeRegel(el.blattRegel, r); blattAuf();
  }
  function blattAuf() {
    zeig(el.blatt, true); el.blatt.firstElementChild.scrollTop = 0;
    try { history.pushState({ blatt: 1 }, '', location.hash); } catch (e) {}
  }

  // ------------------------------------------------------------------ Einstufung

  var check = null;
  /** wahl: nur ein Päckchen. dannLos: danach gleich die erste Runde starten. */
  function starteCheck(wahl, dannLos) {
    check = { wahl: wahl, nr: 0, kennt: 0, gesamt: 0, dannLos: dannLos };
    ansicht('check', 'Welche kennst du nicht?', true);
    adresse('#runde/einstufung');
    checkSeite();
  }
  function checkSeite() {
    check.liste = PTSrs.einstufung(daten.aufgaben, check.wahl || {}); check.unbekannt = {};
    if (!check.liste.length) return checkEnde();
    check.nr++;
    text(el.checkText, 'Tippe sie an.' + (check.wahl ? '' : ' Seite ' + check.nr + ' von ' + CHECK_RUNDEN + '.'));
    el.chips.textContent = '';
    check.liste.forEach(function (a) {
      var b = neuEl('button', 'chip', a.pt), d = neuEl('span', '', ''); b.type = 'button'; b.appendChild(d);
      b.addEventListener('click', function () {
        var an = !check.unbekannt[a.id];
        if (an) check.unbekannt[a.id] = 1; else delete check.unbekannt[a.id];
        b.classList.toggle('neu', an); text(d, an ? a.de : '');
        checkKnopf();
      });
      el.chips.appendChild(b);
    });
    zeig(el.checkEnde, !check.wahl); text(el.checkEnde, check.dannLos ? 'Überspringen' : 'Beenden');
    window.scrollTo(0, 0); check.gesehen = false; checkKnopf();
  }
  /** Erst wenn alle Wörter zu sehen waren, darf er den Rest als bekannt abhaken. */
  function checkKnopf() {
    if (!check || el.check.classList.contains('versteckt') || !el.chips.lastChild) return;
    if (el.chips.lastChild.getBoundingClientRect().bottom <= el.checkWeiter.getBoundingClientRect().top + 4) check.gesehen = true;
    var u = Object.keys(check.unbekannt).length;
    text(el.checkWeiter, !check.gesehen ? 'Weiter unten geht es weiter' : !u ? 'Alle kenne ich' : u === check.liste.length ? 'Weiter' : 'Den Rest kenne ich');
  }
  function checkWeiter() {
    if (!check.gesehen) return window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    PTSrs.eingestuft(check.liste, check.unbekannt);
    var u = Object.keys(check.unbekannt).length;
    check.gesamt += check.liste.length; check.kennt += check.liste.length - u;
    if (check.wahl || check.nr >= CHECK_RUNDEN) return checkEnde();
    checkSeite();
  }
  function checkEnde() {
    var c = check;
    if (window.PTVokabelSync) PTVokabelSync.sende();
    if (!c.wahl && c.gesamt) PTSrs.geprueft(true);
    // Übersprungen: heute und morgen nicht wieder fragen, unter Vokabeln steht sie weiter bereit.
    if (c.dannLos && !c.gesamt) lokal('pt_check_spaeter', PTSrs.heute());
    if (c.dannLos) return beginne({ art: 'heute' });
    if (verlauf.length > 1) verlauf.pop();
    try { history.replaceState(null, '', verlauf[verlauf.length - 1] || '#vokabeln'); } catch (e) {}
    route();
    if (!c.wahl && c.gesamt) {
      text(el.startTitel, 'Gut, jetzt weiß ich mehr');
      text(el.startText, c.kennt + ' von ' + c.gesamt + ' Wörtern kanntest du schon, die frage ich dich nicht mehr von vorn ab. ' +
        (c.gesamt > c.kennt ? 'Mit den ' + (c.gesamt - c.kennt) + ' anderen geht es jetzt los.' : 'Dann suche ich dir schwierigere.'));
    }
  }

  // ------------------------------------------------------------------ Laufende Runde sichern
  // Jede ANTWORT ist sofort gespeichert. Hier geht es um die Runde selbst, damit
  // er nach einem App-Wechsel nicht von vorne anfängt. Verfällt nach sechs Stunden.

  var RUNDE_KEY = 'pt_vokabel_runde', RUNDE_FRIST = 6 * 3600 * 1000;

  /** Vor jedem Verlassen: eine geprüfte Antwort zählt, auch ohne „Weiter“. */
  function verlassen() {
    merkSichern();
    if (aktuell && gezeigt && aktuell.vorschlag != null && !aktuell.verbucht) {
      verbuche(aktuell.vorschlag);
      zeig(el.andersKnopf, false); zeig(el.tippfehlerKnopf, false); zeig(el.quatschKnopf, false);
      if (!el.noten.classList.contains('versteckt')) { zeig(el.noten, false); zeig(el.weiterGeht, true); }
    }
    rundeSichern();
  }
  function rundeSichern() {
    if (!liste.length || !aktuell || !el.uebung || el.uebung.classList.contains('versteckt')) return;
    lokal(RUNDE_KEY, JSON.stringify({ zeit: Date.now(), pos: pos + (aktuell.verbucht ? 1 : 0), beantwortet: beantwortet,
      bilanz: bilanz, runde: runde, falsche: falsche, aufgaben: liste.map(function (e) { return [e.aufgabe.id, e.richtung, e.nochmal ? 1 : 0].concat(e.nr == null ? [] : e.nr); }) }));
  }
  function rundeVergessen() { try { localStorage.removeItem(RUNDE_KEY); } catch (e) {} }
  function offeneRunde() {
    var r;
    try { r = JSON.parse(lokal(RUNDE_KEY) || 'null'); } catch (e) { return null; }
    if (!r || !r.aufgaben || !r.aufgaben.length) return null;
    if (Date.now() - r.zeit > RUNDE_FRIST || r.pos >= r.aufgaben.length) { ablegen(r); rundeVergessen(); return null; }
    if (r.beantwortet > 0 && !Object.keys(PTSrs.staende()).length) { rundeVergessen(); return null; }
    return r;
  }
  function gleicheRunde(a, b) { return ['art', 'g', 'klasse'].every(function (k) { return (a[k] || '') === (b[k] || ''); }) && String(a.ids || '') === String(b.ids || ''); }
  /** Startet eine Runde. Hat er dieselbe vorhin abgebrochen, geht sie dort weiter. */
  function beginne(wahl) {
    var r = offeneRunde();
    if (r && r.beantwortet > 0 && gleicheRunde(r.runde || {}, wahl) && rundeFortsetzen(r)) return;
    starteRunde(wahl);
  }
  function rundeFortsetzen(r) {
    var je = {}, staende = PTSrs.staende();
    daten.aufgaben.forEach(function (a) { je[a.id] = a; });
    var weiter = r.aufgaben.slice(r.pos).map(function (p) { if (!je[p[0]]) return null; var e = eintrag(je[p[0]], p[1], staende); e.nochmal = !!p[2]; if (p[3] != null) e.nr = p[3]; return e; }).filter(Boolean);
    if (!weiter.length) { rundeVergessen(); return false; }
    liste = weiter; pos = 0; wiederholt = {}; falsche = r.falsche || [];
    beantwortet = r.beantwortet || 0; bilanz = r.bilanz || { 0: 0, 1: 0, 2: 0 };
    runde = r.runde || { art: 'heute' };
    zeigeUebung(); naechste();
    return true;
  }
  function eintrag(a, richtung, staende) {
    var t = PTSrs.stufe(a, staende);
    if (richtung && t.richtung !== richtung) return { aufgabe: a, richtung: richtung, stand: staende[a.id + '|' + richtung] || null };
    return { aufgabe: a, richtung: t.richtung, stand: t.stand, vorherS: t.vorherS };
  }

  // ------------------------------------------------------------------ Runde

  function wahlFuerSrs(ziel) { return { ziel: ziel, art: runde.art, g: runde.g, ids: runde.ids, klasse: runde.klasse }; }
  function starteRunde(wahl) {
    runde = wahl || { art: 'heute' };
    var ziel = parseInt(el.zielWahl.value, 10) || 20;
    if (runde.g) ziel = Math.min(ziel, 12);
    if (runde.ids) ziel = Math.min(ziel, runde.ids.length > 20 ? 20 : Math.max(12, runde.ids.length));
    liste = PTSrs.sitzung(daten.aufgaben, wahlFuerSrs(ziel));
    // Tagespensum geschafft und er will mehr: dann eine Extrarunde mit neuen Wörtern.
    if (!liste.length && (runde.art === 'heute' || runde.art === 'woerter')) liste = PTSrs.sitzung(daten.aufgaben, { ziel: Math.min(ziel, 10), art: runde.art, nurNeu: true });
    if (!liste.length) {
      runde = { art: '' }; try { if (/^#(heute|runde|einstufung)/.test(location.hash)) history.replaceState(null, '', '#vokabeln'); } catch (e) {} route();
      text(el.startTitel, 'Hier ist gerade alles frisch'); text(el.startText, 'Nimm ein anderes Thema, dort findest du jederzeit neue Wörter.');
      return;
    }
    ablegen(offeneRunde()); rundeVergessen();
    pos = 0; bilanz = { 0: 0, 1: 0, 2: 0 }; wiederholt = {}; beantwortet = 0; falsche = [];
    zeigeUebung(); naechste();
  }
  function zeigeUebung() {
    if (!/^#(runde|heute|einstufung)/.test(location.hash)) runde.her = location.hash;
    ansicht('uebung', runde.name || (runde.g ? regelVon(runde.g).titel : runde.art === 'heute' ? 'Heute' : 'Wörter'), true);
    el.titel.style.fontSize = '17px';
    adresse('#runde/' + (runde.g ? 'grammatik' : runde.art === 'heute' ? 'heute' : 'woerter'));
  }

  function naechste() {
    merkSichern();
    if (pos >= liste.length) return schliesse();
    aktuell = liste[pos]; wechsle(aktuell);
    gezeigt = false; begonnen = Date.now();
    zeichne();
    rundeSichern();
  }

  /**
   * Beim Wiederholen wechselt der Satz, die Kennung bleibt. Sonst lernt er die eine Zeile auswendig
   * statt des Wortes oder der Form.
   */
  function wechsle(e) {
    var a = e.aufgabe, ri = e.richtung, x, l, n;
    if (e.gewechselt || (e.nochmal && e.nr == null)) return;
    e.gewechselt = true;
    var satz = ri === 'satz' && a.bsp2, form = a.satz && !a.wann && (ri === 'luecke' || ri === 'wahl');
    if (!satz && !form) return;
    // Gezählt wird, wie oft die Karte in einer Runde dran war, nicht wie oft er geantwortet hat. Sonst käme nach
    // einem Fehler mit Wiederholung am nächsten Tag wieder derselbe Satz.
    if (e.nr == null) {
      var m = {}; try { m = JSON.parse(lokal('pt_satz') || '{}') || {}; } catch (f) {}
      e.nr = m[a.id + '|' + ri] || 0; m[a.id + '|' + ri] = e.nr + 1; lokal('pt_satz', JSON.stringify(m));
    }
    n = e.nr;
    if (satz) {
      // Beim ersten Mal ein Satz, den er noch nicht gelesen hat. Der Satz der Karte kommt erst danach dran.
      if (n % (a.bsp2.length + 1) === a.bsp2.length) return;
      l = a.bsp2[n % (a.bsp2.length + 1)]; x = kopie(a); x.bsp = l[0]; x.bsp_de = l[1]; e.aufgabe = x;
    } else {
      l = daten.aufgaben.filter(function (b) { return b.g === a.g && b.v === a.v && b.satz && !b.wann && b.pt.toLowerCase() === a.pt.toLowerCase() && (ri === 'luecke' || b.wahl); });
      if (l.length < 2) return;
      x = kopie(l[(l.indexOf(a) + n + (ri === 'luecke' ? 1 : 0)) % l.length]); x.id = a.id; e.aufgabe = x;
    }
  }
  function kopie(a) { var n = {}; for (var k in a) n[k] = a[k]; return n; }

  function kurzGenug(pt) { return pt.indexOf('+') < 0 && pt.split(' / ')[0].split(/\s+/).length <= 4; }
  /** Satz mit Lücke in die Karte schreiben. wort = null: Lücke leer lassen. */
  function luecke(satz, wort, falsch) {
    var t = satz.split('___'); el.frage.textContent = '';
    el.frage.appendChild(document.createTextNode(t[0]));
    el.frage.appendChild(neuEl('u', wort == null ? 'leer' : falsch ? 'falsch' : '', wort == null ? '____' : wort));
    el.frage.appendChild(document.createTextNode(t[1] || ''));
  }
  function wahlVon(a) { var w = a.wahl || {}; return { satz: w.satz || a.satz, pt: w.pt || a.pt, falsch: w.falsch || [] }; }

  function zeichne() {
    merkZu(); merkFuer = aktuell.aufgabe;
    var a = aktuell.aufgabe, ri = aktuell.richtung, st = aktuell.stand, opt = PTSrs.optionen();
    var neu = !st && !aktuell.vorherS;
    // Gezählt werden nur die Aufgaben der Runde. Was nach einem Fehler noch einmal kommt, heißt „Nochmal“.
    var offen = liste.slice(pos).filter(function (e) { return !e.nochmal; }).length, alle = beantwortet + offen;
    text(el.zaehler, aktuell.nochmal ? (neu ? 'Dazu' : 'Nochmal') : (beantwortet + 1) + ' / ' + alle);
    el.balken.firstElementChild.style.width = Math.round(beantwortet / Math.max(1, alle) * 100) + '%';

    [el.antwort, el.notiz, el.beispiel, el.noten, el.tippfehlerKnopf, el.andersKnopf, el.quatschKnopf, el.hilf, el.eingabe, el.optionen, el.weissNicht, el.urteil, el.weiterGeht, el.konj, el.merkZeile, el.wortHinweis]
      .forEach(function (e) { zeig(e, false); });
    zeig(el.zeigenKnopf, ri !== 'wahl');
    zeig(el.bekanntKnopf, neu && istKarte(a));
    zeig(el.regelKnopf, !!a.g); text(el.merkKnopf, merkHat(a.id) ? 'Notiz ändern' : 'Notiz');
    el.frage.className = 'frage klein';
    tippt = false; hoert = false; el.zeigenKnopf.classList.add('unten');
    var vorne = neu ? 'Neu · ' : '';

    if (ri === 'wahl') {
      var w = wahlVon(a);
      if (a.wann) { text(el.marke, vorne + 'Wann ist das?'); luecke(a.satz, a.pt); }
      else { text(el.marke, vorne + 'Was passt?'); luecke(w.satz, null); hilfe(a.de); }
      auswahl = a.wahl.alle || mische([w.pt].concat(w.falsch.slice(0, 3)));
      el.optionen.textContent = ''; el.optionen.classList.toggle('lang', auswahl.some(function (x) { return x.length > 15; }));
      auswahl.forEach(function (x, i) {
        var b = neuEl('button', 'option', x); b.type = 'button'; b.addEventListener('click', function () { waehle(i); }); el.optionen.appendChild(b);
      });
      zeig(el.optionen, true); zeig(el.weissNicht, true);
    } else if (ri === 'luecke') {
      text(el.marke, vorne + 'Was fehlt?'); luecke(wahlVon(a).satz, null); hilfe(a.de); tippfeld(a.v ? 'Form von ' + a.platzhalter : a.wahl && a.wahl.platz || a.platzhalter || 'fehlendes Wort');
    } else if (ri === 'tippen') {
      text(el.marke, vorne + a.zeit_de); text(el.frage, a.person + ' … ' + a.verb); hilfe(a.person_de + ', ' + a.verb_de); tippfeld('Form eintippen');
    } else if (ri === 'reihe') {
      text(el.marke, vorne + 'alle fünf Formen'); text(el.frage, a.verb + ', ' + a.zeit_de); hilfe('eu, tu, ele, nós, eles'); text(el.zeigenKnopf, 'Formen zeigen');
    } else if (ri === 'satz') {
      text(el.marke, 'Was fehlt?'); luecke(a.bsp.replace(/\[[^\]]+\]/, '___'), null); hilfe(a.bsp_de);
      if (opt.tippen) tippfeld('fehlendes Wort'); else text(el.zeigenKnopf, 'Antwort zeigen');
    } else if (ri === 'de_pt') {
      text(el.marke, 'Auf Portugiesisch'); text(el.frage, a.de);
      if (a.de.length <= 34) el.frage.className = 'frage';
      if (PTSrs.hartnaeckig(a, PTSrs.staende()) && a.bsp) hilfe('Zur Erinnerung: ' + a.bsp.replace(/\[[^\]]+\]/, '…'));
      if (opt.tippen && kurzGenug(a.pt)) tippfeld('auf Portugiesisch'); else text(el.zeigenKnopf, 'Antwort zeigen');
    } else {
      hoert = !!(opt.hoeren && st && st.zuletzt !== PTSrs.heute() && st.note !== 0 && window.PTVorlesen && PTVorlesen.status().bereit && PTVorlesen.status().geste && a.pt.indexOf('+') < 0);
      text(el.marke, vorne + 'Was heißt das?');
      text(el.zeigenKnopf, 'Antwort zeigen');
      if (hoert) {
        text(el.frage, 'Hör zu. Was heißt das?'); hilfe('Tippe auf die Karte, wenn du es lesen willst.');
        PTVorlesen.sprich(a.pt.replace(/ \/ /g, ', '), { nurNachGeste: true });
      } else textZeigen();
    }
    tonAktualisieren();
  }
  function mische(l) { for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  function hilfe(t) { text(el.hilf, t); zeig(el.hilf, !!t); }
  function textZeigen() {
    var t = aktuell.aufgabe.pt; hoert = false;
    el.frage.className = 'frage' + (t.length > 34 ? ' klein' : '');
    text(el.frage, t); zeig(el.hilf, false);
  }
  function tippfeld(platz) {
    tippt = true; el.zeigenKnopf.classList.remove('unten');
    zeig(el.eingabe, true); el.eingabe.value = ''; el.eingabe.disabled = false; el.eingabe.placeholder = platz;
    setTimeout(function () { try { el.eingabe.focus({ preventScroll: true }); } catch (e) {} }, 60);
    text(el.zeigenKnopf, 'Prüfen');
  }

  /** Immer die PORTUGIESISCHE Seite, und vor dem Aufdecken nur, wenn sie die Lösung nicht verrät. */
  function tonText() {
    if (!aktuell) return '';
    var a = aktuell.aufgabe, ri = aktuell.richtung;
    if (ri === 'pt_de') return a.pt.indexOf('+') < 0 ? a.pt.replace(/ \/ /g, ', ') : '';
    if (!gezeigt) return '';
    if (a.wann) return a.satz.replace('___', a.pt);
    if (ri === 'luecke' || ri === 'wahl') { var w = wahlVon(a); return w.satz.replace('___', w.pt); }
    if (ri === 'reihe') return a.formen.join(', ');
    if (ri === 'satz') return ohneKlammern(a.bsp);
    return a.pt.indexOf('+') < 0 ? a.pt.replace(/ \/ /g, ', ') : '';
  }
  function tonAktualisieren() { if (tonKnopf) zeig(tonKnopf, !!tonText()); }
  function ohneKlammern(s) { return String(s || '').replace(/[\[\]]/g, ''); }

  // ------------------------------------------------------------------ Aufdecken

  function waehle(i) {
    // Der zweite Tipp eines Doppeltipps auf „Weiter“ darf nicht schon die nächste Frage beantworten.
    if (gezeigt || aktuell.richtung !== 'wahl' || Date.now() - begonnen < 250) return;
    gezeigt = true; aufgedeckt = Date.now(); zeig(el.weissNicht, false); aktuell.ms = Date.now() - begonnen;
    var a = aktuell.aufgabe, w = wahlVon(a), wort = auswahl[i] || '', ok = wort === w.pt;
    Array.prototype.forEach.call(el.optionen.children, function (b, n) {
      b.disabled = true; if (auswahl[n] === w.pt) b.classList.add('richtig'); else if (n === i) b.classList.add('daneben');
    });
    if (a.wann) hilfe(a.de); else luecke(w.satz, w.pt);
    aktuell.urteil = { richtig: ok, art: ok ? 'exakt' : wort ? 'falsch' : 'leer' }; aktuell.eingabe = wort;
    fertigGeprueft(a, ok || !wort ? '' : welcheForm(wort, a));
  }

  function aufdecken() {
    if (gezeigt || Date.now() - begonnen < 250) return;
    gezeigt = true; aufgedeckt = Date.now();
    aktuell.ms = Date.now() - begonnen;
    var a = aktuell.aufgabe, ri = aktuell.richtung, ein = el.eingabe.value.trim(), u = null, loesung = '', dazu = '';
    if (tippt) el.eingabe.disabled = true;
    if (hoert) textZeigen();

    if (ri === 'luecke') {
      var lw = wahlVon(a); u = pruefeLuecke(ein, { pt: lw.pt, auch: a.auch, falsch: lw.falsch });
      var wf = u.richtig || u.art !== 'falsch' ? '' : welcheForm(ein, a);
      luecke(lw.satz, lw.pt); dazu = wf || meldeFrei(u, ein, lw.pt);
      if (wf && andereZeit(ein, a)) u.art = 'fast';
    } else if (ri === 'tippen') {
      loesung = a.pt; u = pruefeForm(ein, a);
      if (u.richtig || u.art === 'tippfehler') dazu = meldeFrei(u, ein, a.pt);
      else if (u.art === 'nachbar') dazu = '„' + ein + '“ ist eine echte Form von ' + a.verb + ', aber ' + u.was + '.';
      else if (!u.richtig && ein) dazu = 'Du hattest „' + ein + '“ getippt.';
    } else if (ri === 'reihe') {
      loesung = konjVon(a) ? '' : a.formen.join(', ');
    } else if (ri === 'satz') {
      var wort = (a.bsp.match(/\[([^\]]+)\]/) || [])[1] || a.pt;
      luecke(a.bsp.replace(/\[[^\]]+\]/, '___'), wort);
      if (tippt) { u = pruefeFrei(ein, [wort, ohneKlammern(a.bsp)].concat(a.auch || []), a); dazu = meldeFrei(u, ein, wort); }
    } else if (ri === 'de_pt') {
      loesung = a.pt;
      if (tippt) { u = pruefeFrei(ein, [a.pt], a, a.auch); dazu = meldeFrei(u, ein, a.pt); }
    } else loesung = a.de;

    aktuell.urteil = u; aktuell.eingabe = tippt ? ein : null;
    text(el.antwort, loesung); zeig(el.antwort, !!loesung);
    if (u && u.art === 'tippfehler') zeig(el.tippfehlerKnopf, true);
    zeig(el.zeigenKnopf, false); zeig(el.bekanntKnopf, false); zeig(el.quatschKnopf, istKarte(a));
    if (istKarte(a)) zeigeBeispiel(a, ri);
    if (u) return fertigGeprueft(a, dazu);
    // Nur gedacht statt getippt: Dann bewertet er selbst.
    zeig(el.noten, true);
    zeigeKonj(a); var nz = notizVon(a);
    if (nz) { text(el.notiz, nz); zeig(el.notiz, true); }
    vorlesen();
  }

  /** Die App hat geprüft: Urteil zeigen, ein Tipp auf Weiter genügt. */
  function fertigGeprueft(a, dazu) {
    var u = aktuell.urteil, fast = u.art === 'fast' || u.art === 'tippfehler';
    aktuell.vorschlag = u.richtig ? 2 : fast ? 1 : 0;
    el.urteil.className = 'urteil' + (u.richtig ? '' : fast ? ' fast' : ' falsch');
    text(el.urteil.firstElementChild, u.richtig ? 'Richtig' : fast ? 'Fast' : u.art === 'leer' ? 'So heißt es' : 'Nicht ganz');
    text(el.urteil.lastElementChild, [dazu, notizVon(a)].filter(Boolean).join(' '));
    zeigeKonj(a); zeig(el.urteil, true); zeig(el.weiterGeht, true); zeig(el.andersKnopf, aktuell.richtung !== 'wahl');
    PTSrs.vormerken({ aufgabe: a, richtung: aktuell.richtung, note: aktuell.vorschlag, extra: extraFuer(aktuell.vorschlag) });
    if (!u.richtig && !aktuell.nochmal && falsche.length < 20) falsche.push({ q: (a.satz || a.bsp && aktuell.richtung === 'satz' ? (a.satz || ohneKlammern(a.bsp)) + ' | ' : '') + a.de, user: aktuell.eingabe || '', correct: a.wahl ? wahlVon(a).pt : aktuell.richtung === 'satz' ? (a.bsp.match(/\[([^\]]+)\]/) || [])[1] || a.pt : a.pt });
    vorlesen();
  }
  function vorlesen() {
    tonAktualisieren(); merkZeigen(); tippbar();
    if (window.PTVorlesen && PTVorlesen.optionen().automatisch) PTVorlesen.sprich(tonText(), { nurNachGeste: true });
  }

  function zeigeBeispiel(a, ri) {
    el.beispiel.textContent = '';
    if (ri === 'satz') {
      el.beispiel.appendChild(neuEl('b', '', a.pt)); el.beispiel.appendChild(neuEl('small', '', a.de));
      zeig(el.beispiel, frei(ohneKlammern(a.bsp)) !== frei(a.pt)); return;
    }
    if (!a.bsp || frei(ohneKlammern(a.bsp)) === frei(a.pt)) return;
    var t = a.bsp.split(/[\[\]]/);
    el.beispiel.appendChild(document.createTextNode(t[0])); el.beispiel.appendChild(neuEl('b', '', t[1]));
    el.beispiel.appendChild(document.createTextNode(t[2] || '')); el.beispiel.appendChild(neuEl('small', '', a.bsp_de));
    zeig(el.beispiel, true);
  }

  // ------------------------------------------------------------------ Konjugation unter dem Verb

  var ZEITEN = ['pres', 'perf', 'imp', 'cond'], ZEIT_NAME = ['Gegenwart', 'Vergangenheit', 'Erzählvergangenheit', 'würde-Form'];
  var PERSONEN = ['eu', 'tu', 'ele, ela, você', 'nós', 'eles, elas, vocês'];
  function woerter(s) { return ohneKlammern(s).toLowerCase().match(/[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*/g) || []; }
  function ohnePronomen(w) { return w.replace(/-(me|te|se|lhe|nos|lhes|lo|la|los|las|o|a|os|as)$/, ''); }
  /** Welche Personen einer Reihe kommen in den Wörtern vor? */
  function treffer(reihe, ws) {
    return reihe.map(function (f) { return !!f && ws.some(function (w) { return w === f || ohnePronomen(w) === f; }); });
  }
  function irgendwas(l) { return l.indexOf(true) >= 0; }

  /** { verb, zeit, reihe, hier } oder null. Verb und Zeit kommen aus dem Bau, nur Karten aus dem Chat werden hier erkannt. */
  function konjVon(a) {
    var K = basis && basis.konj; if (!K) return null;
    var v, z, ws;
    if (a.verb && a.zeit) { v = a.verb; z = ZEITEN.indexOf(a.zeit); ws = a.formen ? [] : woerter(a.pt); }
    else {
      var k = a.kj || ((a.paket === 'chat' || a.neuerText) && erkenne(a)); if (!k) return null;
      v = k[0]; z = k[1]; ws = woerter(a.pt);
      if (K[v] && !a.satz && (ws[0] === v || ws[0] === v.replace(/-se$/, ''))) {
        // Karte mit Grundform: Es gilt die Zeit des Beispielsatzes, und der wechselt beim Wiederholen.
        ws = woerter((String(a.bsp || '').match(/\[([^\]]+)\]/) || [])[1] || '');
        var passt = [0, 1, 2, 3].filter(function (i) { return K[v][i] && irgendwas(treffer(K[v][i], ws)); });
        z = passt.indexOf(z) >= 0 ? z : passt.length ? passt[0] : 0;
      }
    }
    var reihe = K[v] && K[v][z];
    return reihe ? { verb: v, zeit: z, reihe: reihe, hier: treffer(reihe, ws) } : null;
  }
  /** Ein Satz aus dem Chat. Im Zweifel lieber keine Tabelle als eine falsche. */
  var formIndex = null, KEIN_VERB = /^(como|para|nada|sobre|entre|parte|fora|caso|certo|casa|conta|compra|marca|volta|janta|almoço|treino|trabalho|jogo|ajuda|visto|dado|segunda|meia)$/;
  var VOR_VERB = /^(eu|tu|ele|ela|você|nós|eles|elas|vocês|não|já|que|se|quem|quando|também)$/, VOR_NOMEN = /^(o|a|os|as|um|uma|do|da|no|na|ao|à|de|em|por|com|meu|minha|teu|tua)$/;
  function erkenne(a) {
    var K = basis.konj, ws = woerter(a.pt), i;
    if (K[ws[0]]) return [ws[0], 0];
    if (!formIndex) {
      formIndex = {};
      Object.keys(K).forEach(function (v) { if (!/-se$/.test(v)) K[v].forEach(function (r, z) { r.forEach(function (f, p) { if (f) (formIndex[f] = formIndex[f] || []).push([v, z, p]); }); }); });
    }
    for (i = 0; i < ws.length; i++) {
      var w = ohnePronomen(ws[i]), l = formIndex[w], vor = ws[i - 1] || '';
      if (!l || KEIN_VERB.test(w) || VOR_NOMEN.test(vor) || (w === 'é' && ws[i + 1] === 'que')) continue;
      if (l.some(function (x) { return x[0] !== l[0][0] || x[1] !== l[0][1]; })) continue;
      // „Compra!“ sieht aus wie „ele compra“.
      if (l.length === 1 && l[0][1] === 0 && l[0][2] === 2 && !VOR_VERB.test(vor) && !/^(é|está|tem|vai|pode|há)$/.test(w)) continue;
      return [l[0][0], l[0][1]];
    }
    return null;
  }
  function zeigeKonj(a) {
    var k = konjVon(a); if (!k) return;
    el.konj.textContent = '';
    var kopf = neuEl('div', 'konjkopf'); kopf.appendChild(neuEl('b', '', k.verb)); kopf.appendChild(neuEl('span', '', ZEIT_NAME[k.zeit])); el.konj.appendChild(kopf);
    k.reihe.forEach(function (f, i) {
      if (!f) return;
      var z = neuEl('div', 'konjzeile' + (k.hier[i] ? ' hier' : '')); z.appendChild(neuEl('span', '', PERSONEN[i])); z.appendChild(neuEl('b', '', f)); el.konj.appendChild(z);
    });
    zeig(el.konj, true);
  }
  /** „ir: eu fui, tu foste …“ steht schon in der Tabelle. */
  function notizVon(a) { return a.notiz && /^[^ ]+: eu /.test(a.notiz) && konjVon(a) ? '' : a.notiz || ''; }

  // ------------------------------------------------------------------ Wort antippen und erklärt bekommen

  /**
   * W.w: { wort: [Bedeutung, Erklärung, Grundform, 1 = nie als Verb deuten, 2 = nur Zusatz zur Verbform] }, W.v: { verb: [Bedeutung, Formen] }.
   * Gruppen 0 bis 3 wie ZEITEN, dazu 4 seja, 5 fosse, 6 for, 7 irmos, 8 feito, 9 fazendo, 10 será, -1 Grundform.
   */
  var W = null, wIndex = null, WORT = /[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*/gi, WORT_KEY = 'pt_wort_tipp', wortDa = null;
  var GRUPPE = { 0: 'Gegenwart', 1: 'Vergangenheit', 2: 'Erzählvergangenheit', 3: 'würde-Form', 4: 'Möglichkeitsform', 5: 'Möglichkeitsform, nur vorgestellt', 6: 'Möglichkeitsform für die Zukunft', 7: 'Grundform mit Person', 10: 'Zukunft' };
  var WOZU = {
    1: 'Etwas ist passiert und vorbei.', 2: 'So beschreibst du, wie es früher war oder was gerade los war.', 3: 'So sagst du, was wäre oder was du tun würdest.',
    4: 'Diese Form steht nach talvez, oxalá und embora. Nach que steht sie, wenn du etwas willst, wünschst oder bezweifelst.',
    5: 'Diese Form steht nach se, wenn du dir etwas nur vorstellst, so wie „wenn ich wäre“.',
    6: 'Diese Form steht nach quando, se und assim que, wenn es um die Zukunft geht.',
    7: 'Das ist die Grundform mit einer Endung für die Person. Sie steht nach Wörtern wie para, sem oder antes de.',
    10: 'Im Alltag sagt man meist vou mit der Grundform.'
  };
  var AUSLOESER = { 4: /^(talvez|oxalá|embora|caso|que)$/, 5: /^(se|que|talvez|oxalá|embora)$/, 6: /^(quando|se|que|enquanto|quem|onde|como)$/, 7: /^(para|de|sem|por|até|ao)$/ };
  var EIGEN = /^(ser|estar|ir|saber|querer|haver|dar)$/, PRONOMEN = { me: 'mich oder mir', te: 'dich oder dir', se: 'sich', nos: 'uns', vos: 'euch', lhe: 'ihm, ihr oder Ihnen', lhes: 'ihnen',
    o: 'ihn oder es', a: 'sie', os: 'sie (mehrere)', as: 'sie (mehrere)', lo: 'ihn oder es', la: 'sie', los: 'sie (mehrere)', las: 'sie (mehrere)', no: 'ihn oder es', na: 'sie' };
  var ANHANG = /-(me|te|se|lhe|nos|vos|lhes|lo|la|los|las|no|na|o|a|os|as)$/, SICH = ['me', 'te', 'se', 'nos', 'se'];

  function ladeWoerter() {
    fetch(DATEN.replace('trainer.json', 'woerter.json')).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { W = d; spaeter(function () { baueIndex(); if (gezeigt) tippbar(); }); }).catch(function () {});
  }
  function reiheVon(v, g) {
    var K = basis.konj[v], M = W.v[v] && W.v[v][1];
    if (g < 4 && K) return K[g] || null;
    return M && M[g] ? M[g].split(' ').map(function (f) { return f === '-' ? '' : f; }) : null;
  }
  function baueIndex() {
    if (wIndex) return;
    wIndex = Object.create(null);
    Object.keys(W.v).forEach(function (v) {
      if (/-se$/.test(v)) return;
      function rein(f, g, p) { if (f) (wIndex[f] = wIndex[f] || []).push({ v: v, g: g, p: p }); }
      rein(v, -1, 0);
      for (var g = 0; g <= 10; g++) (reiheVon(v, g) || []).forEach(function (f, p) { rein(f, g, p); });
    });
  }
  /** Verbformen zu einem Wort, auch mit angehängtem me, te, se, o, a: { l: Treffer, pron, form } */
  function verbformen(w) {
    if (wIndex[w]) return { l: wIndex[w], pron: '', form: w };
    var m = w.match(ANHANG); if (!m) return null;
    var r = w.slice(0, m.index), end = { 'á': 'a', 'ê': 'e' }[r.slice(-1)];
    // levantamo-nos verliert das s, vê-lo und fazê-lo verlieren das r.
    var k = /^l[oa]/.test(m[1]) ? [end ? r.slice(0, -1) + end + 'r' : r + 'r', r + 's', r + 'z'] : m[1] === 'nos' ? [r + 's', r] : [r];
    for (var i = 0; i < k.length; i++) if (wIndex[k[i]]) return { l: wIndex[k[i]], pron: m[1], form: k[i] };
    return null;
  }
  function eintragVon(w) {
    if (Object.prototype.hasOwnProperty.call(W.w, w)) return W.w[w];
    // Karten aus dem Chat bringen Wörter mit, die beim Bau noch fehlten.
    var b = nachPt[w] || nachPt['o ' + w] || nachPt['a ' + w];
    if (b && b.pt.indexOf(' / ') < 0 && (!wIndex[w] || wIndex[w][0].g < 0)) return [b.de, b.notiz || ''];
    var k = /s$/.test(w) ? [[w.slice(0, -1), 'Mehrzahl']] : /a$/.test(w) ? [[w.slice(0, -1) + 'o', 'Weibliche Form']] : [];
    if (k.length && !wIndex[w] && Object.prototype.hasOwnProperty.call(W.w, k[0][0])) return [k[0][1] + ' von ' + k[0][0] + ': ' + W.w[k[0][0]][0]];
    return null;
  }

  /** Bewertet, welche Verbform im Satz gemeint ist, und fasst je Verb zusammen. */
  function verbDeuten(w, ws, i, a) {
    var f = verbformen(w); if (!f) return [];
    var vor = ws[i - 1] || '', davor = ws.slice(Math.max(0, i - 4), i), kj = a.kj || (a.verb && a.zeit ? [a.verb, ZEITEN.indexOf(a.zeit)] : null) || [], je = {}, verben = [];
    var wer = { eu: 0, tu: 1, ele: 2, ela: 2, 'você': 2, gente: 2, 'nós': 3, eles: 4, elas: 4, 'vocês': 4 }[vor];
    f.l.forEach(function (x) {
      var p = x.g < 0 ? 3 : x.g < 4 || x.g === 8 || x.g === 9 ? 2 : x.g === 6 || x.g === 7 ? 0 : 1, wegen = '';
      if (String(kj[0]).replace(/-se$/, '') === x.v) p += 5 + (kj[1] === x.g ? 3 : 0);
      // „Se fosse a Lisboa“ ist ir, „se fosse fácil“ ist ser.
      if (x.v === 'ser') p += 0.5; else if (x.v === 'ir' && /^(ao|aos|à|às|para|a)$/.test(ws[i + 1] || '')) p += 2;
      if (wer != null && x.g >= 0 && x.g < 8) p += wer === x.p ? 3 : -3;
      if (AUSLOESER[x.g]) {
        var t = davor.filter(function (y) { return AUSLOESER[x.g].test(y); }).pop();
        if (t && (x.g !== 7 || t === vor)) { wegen = t; p += t === 'que' ? 2 : 4; }
      }
      var e = { v: x.v, g: x.g, p: p, wegen: wegen, personen: [x.p], pron: f.pron, form: f.form }, alt = je[x.v];
      if (!alt) { je[x.v] = e; verben.push(x.v); }
      else if (alt.g === x.g && alt.p === p) alt.personen.push(x.p);
      else if (p > alt.p) je[x.v] = e;
      else if (p === alt.p) (alt.auch = alt.auch || []).push(x.g);
    });
    var l = verben.map(function (v) { return je[v]; }).sort(function (x, y) { return y.p - x.p; });
    l = l.filter(function (x) { return x.p >= l[0].p - 1; }).slice(0, 2);
    l.forEach(function (x) {
      // „lembro-me“ und „não me lembro“ gehören zu lembrar-se.
      var pr = x.pron || (/^(me|te|nos)$/.test(vor) || (vor === 'se' && i > 1 && x.g !== 5 && x.g !== 6) ? vor : '');
      x.sich = !!(pr && W.v[x.v + '-se'] && (x.g < 0 || x.g > 7 ? /^(me|te|se|nos)$/.test(pr) : x.personen.some(function (p) { return SICH[p] === pr; })));
      x.vor = vor; x.erstes = !i; x.kj = String(kj[0]).replace(/-se$/, '') === x.v;
    });
    return l;
  }
  function absatz(t, klasse) { if (t) el.blattRegel.appendChild(neuEl('p', klasse || '', t)); }
  function zeigeVerb(x, w, auch) {
    var v = x.v + (x.sich ? '-se' : ''), de = (W.v[v] || W.v[x.v])[0], r = reiheVon(x.v, x.g);
    if (x.g < 0) { absatz(de, 'wortde'); absatz(x.pron ? 'Kommt von der Grundform ' + x.v + '.' : 'Das ist die Grundform, so steht das Verb im Wörterbuch.'); }
    else {
      absatz((auch && x.g !== 8 ? 'Kann auch von ' + v + ' kommen' : 'Kommt von ' + v) + ': ' + de, 'wortde');
      if (x.g === 8) absatz('Diese Form beschreibt, was mit etwas passiert ist, so wie „gemacht“ zu „machen“ gehört.');
      else if (x.g === 9) absatz('Diese Form heißt, dass jemand gerade dabei ist. In Portugal sagt man dafür meist estar a und die Grundform.');
      else {
        absatz((x.pron ? x.form : w) + ' ist die Form für ' + x.personen.map(function (p) { return PERSONEN[p]; }).join(' und ') + '.');
        absatz(WOZU[x.g]);
        if (x.auch && x.g < 2 && x.auch.some(function (g) { return g < 2; })) absatz('In Gegenwart und Vergangenheit sieht sie gleich aus.');
        if (x.g === 4 && x.vor === 'não' && !x.wegen) absatz('Hier steht não davor, dann ist es ein Verbot: Tu das nicht!');
        else if (x.wegen) absatz('In diesem Satz steht sie wegen ' + x.wegen + '.');
        else if (x.g === 4 && x.personen.indexOf(2) >= 0) absatz('Ohne so ein Wort davor ist es eine höfliche Aufforderung an eine Person, die du siezt.');
        if (x.g === 0 && x.erstes && x.personen.indexOf(2) >= 0) absatz('Am Satzanfang kann es auch eine Aufforderung an tu sein.');
        var ich = reiheVon(x.v, 0), sie = reiheVon(x.v, 1);
        if (x.g === 4) absatz(EIGEN.test(x.v) || !ich || !ich[0] ? 'Die Form ist unregelmäßig. Lern sie am besten wie ein eigenes Wort.' : 'Gebildet wird sie aus der Ich-Form: eu ' + ich[0] + ', daraus ' + r[0] + '.');
        else if ((x.g === 5 || x.g === 6) && sie && sie[4]) absatz('Gebildet wird sie aus der Vergangenheit: eles ' + sie[4] + ', daraus ' + r[0] + '.');
        else if (x.g < 3 && x.form.charAt(0) !== x.v.charAt(0)) absatz('Sie sieht ganz anders aus als ' + x.v + '. Das ist unregelmäßig, hier hilft nur Merken.');
      }
    }
    if (x.pron) absatz(x.sich ? 'Das -' + x.pron + ' gehört fest zum Verb ' + x.v + '-se.' : 'Das -' + x.pron + ' am Ende heißt ' + PRONOMEN[x.pron] + '.');
    if (r && GRUPPE[x.g] && !auch) {
      absatz(x.v + ', ' + GRUPPE[x.g], 'worttab');
      var tab = neuEl('div', 'konj');
      r.forEach(function (f, i) {
        if (!f) return;
        var z = neuEl('div', 'konjzeile' + (x.personen.indexOf(i) >= 0 ? ' hier' : '')); z.appendChild(neuEl('span', '', PERSONEN[i])); z.appendChild(neuEl('b', '', f)); tab.appendChild(z);
      });
      el.blattRegel.appendChild(tab);
    }
  }
  function zeigeWort(e, auch) { absatz((auch ? 'Kann auch heißen: ' : '') + e[0], 'wortde'); absatz(e[1] && e[1].charAt(0).toUpperCase() + e[1].slice(1)); }

  function wortBlatt(roh, satz, i) {
    var w = roh.toLowerCase(), ws = woerter(satz), a = aktuell.aufgabe, e = eintragVon(w), l = verbDeuten(w, ws, i, a), vor = ws[i - 1] || '';
    text(el.blattTitel, w); el.blattRegel.textContent = '';
    if (e && e[3] === 2) { if (l.length) { zeigeVerb(l[0], w); absatz(e[1]); } else zeigeWort(e); }
    else if (e && l.length && l[0].g < 0 && !l[0].pron) { zeigeWort(e); absatz('Das ist die Grundform, so steht das Verb im Wörterbuch.'); }
    else wortOderVerb();
    function wortOderVerb() {
      if (e && e[3] && !/^(eu|tu|ele|ela|não)$/.test(vor)) l = [];
      if (e && l.length && l[0].g !== 8 && VOR_NOMEN.test(vor)) l = [];
      if (e && l.length && l[0].g !== 8 && (l[0].kj || VOR_VERB.test(vor))) { zeigeVerb(l[0], w); zeigeWort(e, true); }
      else if (e) { zeigeWort(e); if (l.length) zeigeVerb(l[0], w, true); }
      else if (l.length) l.forEach(function (x, n) {
        if (n && x.g === l[0].g) absatz('Genauso sieht die Form von ' + x.v + ' aus: ' + W.v[x.v][0] + '.'); else zeigeVerb(x, w, n > 0);
      });
      else {
        absatz('Dieses Wort kenne ich noch nicht.', 'wortde'); absatz('Speichere es als Notiz oder frag mich im Chat, dann erkläre ich es dir.');
        var m = neuEl('button', 'knopf neben', 'Als Notiz speichern'); m.type = 'button';
        m.addEventListener('click', function () {
          el.blattZu.click(); var alt = merkHat(merkFuer.id); merkAuf();
          el.merkText.value = (alt ? alt + '\n' : '') + 'Bitte erklären: ' + w; merkSichern();
        });
        el.blattRegel.appendChild(m);
      }
      }
    if (window.PTVorlesen) {
      var h = neuEl('div', 'worthoeren');
      [['Wort hören', w], ['Satz hören', satz]].forEach(function (x, n) {
        if (n && ws.length < 2) return;
        var b = neuEl('button', 'knopf neben', x[0]); b.type = 'button'; b.addEventListener('click', function () { sprich(x[1]); }); h.appendChild(b);
      });
      el.blattRegel.appendChild(h);
    }
    lokal(WORT_KEY, String((+lokal(WORT_KEY) || 0) + 1)); zeig(el.wortHinweis, false);
    blattAuf();
  }
  function wortTipp(e) {
    var s = e.target.closest && e.target.closest('.w'); if (!s || !gezeigt || !aktuell) return;
    e.stopImmediatePropagation(); wortBlatt(s.textContent, s.dataset.satz, +s.dataset.nr);
  }
  /** Nach dem Aufdecken wird jedes portugiesische Wort antippbar, das die App erklären kann. */
  function tippbar() {
    if (!W || !aktuell || !gezeigt) return;
    baueIndex();
    var ri = aktuell.richtung, chat = aktuell.aufgabe.paket === 'chat' || aktuell.aufgabe.neuerText, n = 0;
    var ziele = ri === 'de_pt' || ri === 'reihe' || ri === 'tippen' ? [el.antwort] : [el.frage];
    ziele.concat(el.beispiel).forEach(function (z) {
      if (z.classList.contains('versteckt') || z.querySelector('.w')) return;
      var knoten = [], satz = '';
      (function lauf(k) { Array.prototype.forEach.call(k.childNodes, function (x) { if (x.nodeType === 3) { knoten.push(x); satz += x.data; } else if (x.nodeName !== 'SMALL') lauf(x); }); })(z);
      var nr = 0;
      knoten.forEach(function (k) {
        var t = k.data, stueck = document.createDocumentFragment(), ab = 0, m; WORT.lastIndex = 0;
        while ((m = WORT.exec(t))) {
          var w = m[0].toLowerCase(), i = nr++;
          if (!chat && !eintragVon(w) && !verbformen(w)) continue;
          stueck.appendChild(document.createTextNode(t.slice(ab, m.index)));
          var s = neuEl('span', 'w', m[0]); s.dataset.nr = i; s.dataset.satz = satz; stueck.appendChild(s); ab = m.index + m[0].length; n++;
        }
        stueck.appendChild(document.createTextNode(t.slice(ab))); k.parentNode.replaceChild(stueck, k);
      });
    });
    zeig(el.wortHinweis, n > 0 && (+lokal(WORT_KEY) || 0) < 2);
  }

  // ------------------------------------------------------------------ Eigene Notiz an einer Karte

  var MERK_KEY = 'pt_notizen', merkFuer = null;
  function merkAlle() { try { return JSON.parse(lokal(MERK_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function merkHat(id) { return merkAlle()[id] || ''; }
  function merkAuf() {
    if (!merkFuer) return;
    el.merkText.value = merkHat(merkFuer.id); zeig(el.merk, true); zeig(el.merkKnopf, false); zeig(el.merkZeile, false);
    el.merkText.focus(); el.merk.scrollIntoView({ block: 'center' });
  }
  /** Speichert auf dem Gerät und schickt die Notiz an die Datenbank, damit Claude sie im Chat lesen kann. Zählt nie als Antwort. */
  function merkSichern() {
    if (!merkFuer || !el.merk || el.merk.classList.contains('versteckt')) return;
    var a = merkFuer, t = el.merkText.value.trim().slice(0, 400), m = merkAlle();
    if (t === (m[a.id] || '')) return;
    if (t) m[a.id] = t; else delete m[a.id];
    lokal(MERK_KEY, JSON.stringify(m));
    if (window.PTVokabelSync) PTVokabelSync.merke({ aufgabe_id: a.id, pt: a.pt, de: a.de, paket: a.paket, richtung: 'notiz', note: null, antwort: t || '(gelöscht)', quelle: 'uebernahme' });
  }
  function merkZu() {
    merkSichern(); zeig(el.merk, false); zeig(el.merkKnopf, true);
    if (merkFuer) text(el.merkKnopf, merkHat(merkFuer.id) ? 'Notiz ändern' : 'Notiz');
    merkZeigen();
  }
  function merkZeigen() {
    var t = gezeigt && merkFuer ? merkHat(merkFuer.id) : '';
    text(el.merkZeile, t ? 'Deine Notiz: ' + t : ''); zeig(el.merkZeile, !!t && el.merk.classList.contains('versteckt'));
  }

  function meldeFrei(u, ein, soll) {
    soll = String(soll).replace(/[.!?]+$/, '');
    if (u.grund) return (ein ? 'Du hattest „' + ein + '“. ' : '') + u.grund;
    if (u.art === 'akzent') return 'Mit Akzent geschrieben: ' + soll + '.';
    if (u.art === 'strich') return 'Mit Strich geschrieben: ' + soll + '.';
    if (u.art === 'artikel') return 'Lern den Artikel gleich mit: ' + soll + '.';
    if (u.art === 'auch') return '„' + ein + '“ geht auch. Auf der Karte steht ' + soll + '.';
    if (u.art === 'verwechselt') return '„' + ein + '“ heißt „' + u.anderes.de + '“. Die beiden verwechselst du, deshalb kommt das andere gleich mit.';
    return !u.richtig && ein ? 'Du hattest „' + ein + '“ getippt.' : '';
  }

  // ------------------------------------------------------------------ Bewerten

  /** Kommt in dieser Runde noch einmal, aber erst nach ein paar anderen Karten. */
  function nochmal(e, abstand) {
    var k = e.aufgabe.id; wiederholt[k] = (wiederholt[k] || 0) + 1;
    // Höchstens zweimal je Aufgabe und achtmal je Runde, sonst nimmt ein schlechter Tag kein Ende.
    if (wiederholt[k] > 2 || liste.filter(function (x) { return x.nochmal; }).length >= 8) return;
    // Direkt nach der Lösung wäre es nur Abschreiben. Ohne zwei andere Karten dazwischen kommt sie an einem anderen Tag.
    if (liste.length - pos - 1 < 2) return;
    e.nochmal = true;
    liste.splice(Math.min(liste.length, pos + abstand), 0, e);
  }

  function extraFuer(note) {
    var u = aktuell.urteil, x = { ms: aktuell.ms, vorherS: aktuell.vorherS, leicht: aktuell.richtung === 'pt_de' && aktuell.ms < 3500 };
    if (aktuell.eingabe) { x.antwort = aktuell.eingabe; x.richtig = !!(u && u.richtig) || note === 2; }
    return x;
  }
  /** Schreibt die Antwort fest. Genau einmal je Karte, egal auf welchem Weg er sie verlässt. */
  function verbuche(note) {
    var a = aktuell.aufgabe, u = aktuell.urteil, s = PTSrs.antwort(a, aktuell.richtung, note, extraFuer(note));
    aktuell.verbucht = true; PTSrs.vormerken(null);
    if (!aktuell.nochmal) { bilanz[note]++; beantwortet++; }
    if (s.nochmal) nochmal({ aufgabe: a, richtung: aktuell.richtung, stand: s, nr: aktuell.nr, gewechselt: true }, 6);
    if (u && u.art === 'verwechselt') nochmal(eintrag(u.anderes, null, PTSrs.staende()), 4);
  }

  function bewerte(note) {
    if (!gezeigt || !aktuell || Date.now() - aufgedeckt < 350) return;      // zweiter Tipp eines Doppeltipps
    if (note === 2 && !aktuell.verbucht && !aktuell.nochmal && aktuell.urteil && !aktuell.urteil.richtig) falsche.pop();
    if (!aktuell.verbucht) verbuche(note);
    pos++; naechste();
  }
  function kenneIch() {
    if (gezeigt || !aktuell || Date.now() - begonnen < 400) return;      // Doppeltipp
    PTSrs.antwort(aktuell.aufgabe, aktuell.richtung, 2, { ms: Date.now() - begonnen, bekannt: true });
    ersetzen();
  }
  function quatsch() { if (aktuell) { PTSrs.melde(aktuell.aufgabe); ersetzen(); } }
  /** Weggedrückte Karten zählen nicht, dafür rückt eine andere nach. */
  function ersetzen() {
    PTSrs.vormerken(null); if (aktuell.urteil && !aktuell.urteil.richtig && !aktuell.nochmal) falsche.pop();
    var drin = {}; liste.forEach(function (e) { drin[e.aufgabe.id] = 1; });
    var n = PTSrs.sitzung(daten.aufgaben, wahlFuerSrs(40)).filter(function (e) { return !drin[e.aufgabe.id]; })[0];
    if (n) liste.push(n);
    pos++; naechste();
  }
  function tippfehler() {
    PTSrs.vormerken(null); if (!aktuell.nochmal) falsche.pop();
    liste.splice(Math.min(liste.length, pos + 3), 0, { aufgabe: aktuell.aufgabe, richtung: aktuell.richtung, stand: aktuell.stand, vorherS: aktuell.vorherS, nochmal: aktuell.nochmal, nr: aktuell.nr, gewechselt: true });
    pos++; naechste();
  }

  // ------------------------------------------------------------------ Freie Eingabe prüfen

  var STRICH = /[-‐‑‒–—]/g;
  function frei(s) {
    return String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/\([^)]*\)/g, ' ')
      .replace(/[.,!?;:…"'„“”‚‘’¿¡]/g, ' ').replace(STRICH, ' ').replace(/\s+/g, ' ').trim();
  }
  function loesungen(pt) { return String(pt).split(/\s*\/\s*/).map(frei).filter(Boolean); }
  var ARTIKEL = /^(o|a|os|as|um|uma) /;
  var WER = /^(eu|tu|ele|ela|você|nós|vocês|eles|elas) /;
  /** „Eu sei“ und „Sei“, „Onde é que moras“ und „Onde moras“ sind dieselbe Antwort. */
  function locker(s) { return s.replace(WER, '').replace(/ é que /, ' ').replace(/^é que /, ''); }

  // Einzelne deutsche Bedeutungen einer Karte: „der Ort, der Platz“ → ort, platz
  function bedeutungen(de) {
    return String(de).split(/[,;/]| oder /).map(function (x) { return frei(x).replace(/^(der|die|das|ein|eine|den|dem|sich|jemanden|jemandem|etwas) /, ''); })
      .filter(function (x) { return x.length > 2; });
  }
  /** Heißt die andere Karte im Kern dasselbe? Dann ist es ein Synonym und keine Verwechslung. */
  function gleichwertig(a, b, u) {
    var x = bedeutungen(a.de), y = bedeutungen(b.de);
    if (x.some(function (w) { return y.indexOf(w) >= 0; })) return true;
    var k = frei(b.pt).replace(ARTIKEL, '');
    if (k.length > 3 && (' ' + frei(a.notiz) + ' ').indexOf(' ' + k + ' ') >= 0 && /beides|auch|gleich/i.test(a.notiz)) return true;
    return (b.auch || []).some(function (z) { return loesungen(a.pt).indexOf(frei(z)) >= 0; });
  }

  /**
   * Prüft eine getippte Antwort gegen alle gültigen Lösungen. Akzente und Artikel
   * dürfen fehlen, dann steht es im Hinweis. Trifft er ein anderes Wort mit gleicher
   * Bedeutung, gilt das als richtig. Mit anderer Bedeutung ist es eine Verwechslung,
   * und die wird benannt.
   */
  function pruefeFrei(eingabe, soll, a, neben) {
    var teile = String(eingabe).split(/\s*\/\s*/).map(frei).filter(Boolean), u = teile.join(' '), alle = [], i;
    if (!u) return { richtig: false, art: 'leer' };
    if (/^(não sei|nao sei|keine ahnung|weiß nicht|weiss nicht|weiß ich nicht|weiss ich nicht)$/.test(u) && !soll.some(function (s) { return loesungen(s).indexOf(u) >= 0; })) return { richtig: false, art: 'leer' };
    soll.forEach(function (s) { alle = alle.concat(loesungen(s)); });
    if (teile.every(function (t) { return alle.indexOf(t) >= 0; }) || alle.map(locker).indexOf(locker(u)) >= 0) return { richtig: true, art: 'exakt' };
    for (i = 0; i < alle.length; i++) if (entakzent(locker(alle[i])) === entakzent(locker(u))) {
      // „ficamos“ statt „ficámos“ ist eine andere Zeit, kein vergessener Akzent.
      var x = locker(u).split(' '), y = locker(alle[i]).split(' ');
      var andereForm = x.some(function (w, n) { return w !== y[n] && irgendeineForm(w); });
      return andereForm ? { richtig: false, art: 'fast', grund: 'Ohne den Akzent ist es eine andere Form.' } : { richtig: true, art: 'akzent' };
    }
    if ((neben || []).some(function (n) { return loesungen(n).some(function (l) { return entakzent(locker(l)) === entakzent(locker(u)); }); })) return { richtig: true, art: 'auch' };
    for (i = 0; i < alle.length; i++) {
      var l = entakzent(alle[i]), v = entakzent(u);
      if (ARTIKEL.test(l) && l.replace(ARTIKEL, '') === v) return { richtig: true, art: 'artikel' };
      if (ARTIKEL.test(l) && ARTIKEL.test(v) && l.replace(ARTIKEL, '') === v.replace(ARTIKEL, '')) return { richtig: false, art: 'fast', grund: 'Der Artikel ist anders.' };
    }
    var satz = aktuell.richtung === 'satz';
    if (!satz && (nachDeutsch[frei(a.de)] || []).some(function (b) { return b.id !== a.id && loesungen(b.pt).indexOf(u) >= 0; })) return { richtig: true, art: 'auch' };
    var b = nachPt[u] || nachPt['o ' + u] || nachPt['a ' + u];
    if (b && b.id !== a.id) return gleichwertig(a, b, u) ? { richtig: !satz, art: satz ? 'fast' : 'auch', grund: satz ? 'Das Wort passt von der Bedeutung, hier geht es um ein anderes.' : '' }
      : { richtig: false, art: 'verwechselt', anderes: b };
    for (i = 0; i < alle.length; i++) {
      if (entakzent(u).replace(/a(s?)( |$)/g, 'o$1$2') === entakzent(alle[i])) return { richtig: false, art: 'fast', grund: 'Das ist die weibliche Form.' };
      if (alle[i].length >= 4 && abstand(entakzent(u), entakzent(alle[i])) === 1) return { richtig: false, art: irgendeineForm(u) ? 'fast' : 'tippfehler' };
    }
    return { richtig: false, art: 'falsch' };
  }

  // ------------------------------------------------------------------ Bewertung getippter Formen

  /**
   * Streng, aber nicht kleinlich.
   *
   * Groß- und Kleinschreibung und Satzzeichen am Rand zählen nie.
   * Ein fehlender Akzent wird NUR dann verziehen, wenn keine andere Form
   * desselben Verbs genauso aussieht. Damit geht "estavamos" für "estávamos"
   * durch, aber "falamos" für "falámos" nicht, denn falamos ist die Gegenwart.
   *
   * Was eine echte Nachbarform ist, gilt als falsch und wird benannt. Genau
   * hier lag der alte Fehler: eine Ähnlichkeitstoleranz hatte "comem" als
   * "comeram" durchgewinkt und das Ergebnis geschönt. Das passiert nicht mehr.
   */
  function pruefeForm(eingabe, a) {
    var z = norm(a.pt), u = norm(eingabe).replace(WER, '');
    if (!u) return { richtig: false, art: 'leer' };
    // Der Strich zählt nicht als Fehler: „levanto me“ meint levanto-me.
    if (z.indexOf('-') > 0 && u.replace(' ', '-') === z) return { richtig: true, art: 'strich' };
    if (u === z) return { richtig: true, art: 'exakt' };

    var tabelle = (daten.formtabellen && daten.formtabellen[a.verb]) || a.geschwister || [];
    var ohneAkzent = z ? entakzent(z) : '';

    if (entakzent(u) === ohneAkzent) {
      var gleiche = tabelle.filter(function (f) { return entakzent(norm(f)) === ohneAkzent; });
      if (gleiche.length <= 1) return { richtig: true, art: 'akzent' };
      return { richtig: false, art: 'nachbar', was: 'hier fehlt der Akzent, und ohne ihn ist es eine andere Form' };
    }

    for (var i = 0; i < tabelle.length; i++) {
      if (norm(tabelle[i]) === u) {
        return { richtig: false, art: 'nachbar', was: 'nicht die gefragte' };
      }
    }
    // Nur wenn die Eingabe in KEINER Formtabelle vorkommt, darf sie als
    // Tippfehler gelten. "comem" bekommt diesen Knopf deshalb nie.
    if (abstand(entakzent(u), ohneAkzent) === 1 && !irgendeineForm(u)) {
      return { richtig: false, art: 'tippfehler' };
    }
    return { richtig: false, art: 'falsch' };
  }

  /**
   * Lückenaufgabe prüfen. Mehrere richtige Lösungen sind erlaubt, sie stehen
   * in a.auch. Akzente müssen stimmen, Groß- und Kleinschreibung nicht,
   * außer die Lücke steht am Satzanfang und es geht gerade um den Artikel.
   */
  function pruefeLuecke(eingabe, a) {
    var u = norm(eingabe), i, z;
    if (!u) return { richtig: false, art: 'leer' };
    var richtig = [a.pt].concat(a.auch || []).map(norm), falsch = (a.falsch || []).map(norm);
    for (i = 0; i < richtig.length; i++) {
      if (richtig[i] === u || richtig[i] === u.replace(WER, '')) return { richtig: true, art: i ? 'auch' : 'exakt' };
      if (richtig[i].replace(/-/g, ' ') === u) return { richtig: true, art: 'strich' };
    }
    for (i = 0; i < richtig.length; i++) {
      z = entakzent(richtig[i]).replace(/-/g, ' ');
      if (z === entakzent(u).replace(/-/g, ' ')) {
        // a und à, pode und pôde: Hier macht der Akzent den Unterschied.
        return z.length > 2 && falsch.indexOf(u) < 0 && !irgendeineForm(u) ? { richtig: true, art: 'akzent' }
          : { richtig: false, art: 'fast', grund: 'Es fehlt nur der Akzent. Ohne ihn heißt es etwas anderes.' };
      }
    }
    if (falsch.indexOf(u) < 0 && !irgendeineForm(u) && richtig[0].length >= 4 && abstand(entakzent(u), entakzent(richtig[0])) === 1) return { richtig: false, art: 'tippfehler' };
    return { richtig: false, art: 'falsch' };
  }

  /** Alle Formen mit Zeit und Person, gesammelt aus den Formen-Aufgaben. */
  var formenListe = null, ZEIT_KURZ = { pres: 'Gegenwart', perf: 'die Form für etwas, das passiert und vorbei ist', imp: 'die Form für früher oft oder gerade dabei', cond: 'die Form für würde' };
  function formenVon(wort, verb) {
    if (!formenListe) {
      formenListe = {};
      daten.aufgaben.forEach(function (b) { if (b.verb && b.person) { var k = b.verb + '|' + norm(b.pt); (formenListe[k] = formenListe[k] || []).push(b); } });
    }
    return formenListe[verb + '|' + norm(wort).replace(WER, '')] || [];
  }
  /** Dieselbe Person, aber die andere Vergangenheit? */
  function andereZeit(wort, a) {
    return formenVon(wort, a.v).some(function (x) { return formenVon(a.pt, a.v).some(function (y) { return x.person === y.person && x.zeit !== y.zeit && x.zeit !== 'pres' && y.zeit !== 'pres'; }); });
  }
  /** Nach einem Fehler sagen, was er stattdessen erwischt hat: „vai“ ist Gegenwart. */
  function welcheForm(wort, a) {
    var x = formenVon(wort, a.v)[0], ziel = formenVon(a.pt, a.v), y = x && (ziel.filter(function (z) { return z.zeit === x.zeit; })[0] || ziel[0]);
    if (!x || !y) return '';
    return '„' + wort + '“ ist ' + (x.zeit !== y.zeit && ZEIT_KURZ[x.zeit] ? ZEIT_KURZ[x.zeit] : 'die Form für ' + x.person.replace('/', ' und ')) + '.';
  }
  function irgendeineForm(u) {
    var t = daten.formtabellen || {};
    for (var v in t) {
      for (var i = 0; i < t[v].length; i++) if (norm(t[v][i]) === u) return true;
    }
    return false;
  }

  function norm(s) {
    return String(s == null ? '' : s).normalize('NFC').trim().toLowerCase()
      .replace(STRICH, '-').replace(/\s+/g, ' ').replace(/^[.,!?;:"'’¿¡\s]+|[.,!?;:"'’\s]+$/g, '');
  }
  function entakzent(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function abstand(a, b) {
    // Zwei vertauschte Buchstaben sind ein Tippfehler: „etsava“
    if (a.length === b.length) for (var k = 0; k < a.length - 1; k++) {
      if (a[k] !== b[k]) { if (a[k] === b[k + 1] && a[k + 1] === b[k] && a.slice(k + 2) === b.slice(k + 2)) return 1; break; }
    }
    if (Math.abs(a.length - b.length) > 1) return 2;
    var v = [], i, j;
    for (i = 0; i <= b.length; i++) v[i] = i;
    for (i = 1; i <= a.length; i++) {
      var vor = v[0]; v[0] = i;
      for (j = 1; j <= b.length; j++) {
        var t = v[j];
        v[j] = Math.min(v[j] + 1, v[j - 1] + 1, vor + (a[i - 1] === b[j - 1] ? 0 : 1));
        vor = t;
      }
    }
    return v[b.length];
  }

  // ------------------------------------------------------------------ Schluss

  function schliesse() {
    ablegen({ runde: runde, bilanz: bilanz, falsche: falsche });
    rundeVergessen(); aktuell = null;
    var gesamt = bilanz[0] + bilanz[1] + bilanz[2], gut = bilanz[1] + bilanz[2], satz, r = regelVon(runde.g);
    ansicht('schluss', el.titel.textContent, true);
    text(el.schlussZahl, gesamt ? gut + ' / ' + gesamt : '0');
    text(el.schlussTitel, !gesamt ? 'Nichts geübt' : runde.art === 'heute' ? 'Heute geschafft' : 'Runde geschafft');
    if (!gesamt) satz = 'Hier kanntest du schon alles. Nimm das nächste Päckchen.';
    else if (r) {
      var b = PTSrs.bloecke(daten.aufgaben)[r.id];
      satz = bilanz[0] >= gesamt * 0.4 ? 'Das hakt noch. Schau dir kurz die Regel an, die Sätze kommen bald wieder.'
        : b.anteil >= 0.75 ? 'Dieses Thema sitzt. Die App frischt es ab jetzt nur noch ab und zu auf.' : 'Gut gemacht. Übe morgen weiter, dann bleibt es besser hängen.';
    }
    else if (bilanz[2] >= gesamt * 0.7) satz = 'Das meiste saß.' + (gut < gesamt ? ' Was gehakt hat, kommt bald wieder.' : '');
    else if (bilanz[0] >= gesamt * 0.5) satz = 'Vieles war neu. Genau diese Wörter kommen bald wieder.';
    else satz = 'Was gehakt hat, kommt bald wieder.';
    text(el.schlussText, satz);
    if (r && gut < gesamt * 0.6) { el.weiterKnopf.dataset.regel = '1'; text(el.weiterKnopf, 'Regel noch einmal ansehen'); }
    else { delete el.weiterKnopf.dataset.regel; text(el.weiterKnopf, 'Noch eine Runde'); }
    merkeKurz();
    if (window.PTVokabelSync) PTVokabelSync.sende();
  }

  /** Ergebnis einer Runde für die Seite Fortschritt, auch wenn er sie nicht zu Ende gespielt hat. */
  function ablegen(o) {
    if (!o || !o.bilanz || !window.PTProgress) return;
    var w = o.runde || {}, b = o.bilanz, gesamt = b[0] + b[1] + b[2], r = regelVon(w.g);
    if (gesamt < 5) return;
    try {
      PTProgress.save({ exerciseId: r ? 'grammatik-' + r.id : 'vokabeltrainer', exerciseName: r ? r.titel : w.art === 'heute' ? 'Tagesrunde' : 'Vokabeln' + (w.name ? ': ' + w.name : ''),
        topic: r ? r.thema : 'vokabeln', sections: [{ name: 'Runde', score: b[1] + b[2], total: gesamt, wrong: o.falsche || [] }] });
    } catch (e) {}
  }
})();
