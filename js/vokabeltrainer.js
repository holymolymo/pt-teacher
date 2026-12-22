/* =============================================================================
   vokabeltrainer.js — Startbild, Themenblöcke und der Ablauf einer Übungsrunde
   =============================================================================
   Welche Aufgabe wann und in welcher Form kommt, entscheidet js/srs.js. Hier
   steht nur, wie sie gezeigt, geprüft und bewertet wird.

   Karten kommen aus zwei Quellen und werden hier zusammengelegt:
     daten/trainer.json          der feste Bestand, gebaut aus vokabeln/*.csv
     pt-app/karten (Datenbank)   was aus dem Fragen-Chat und neuen Stunden kommt
   Texte aus der Datenbank werden nur als Text eingesetzt, nie als HTML.
   ========================================================================== */

(function () {
  'use strict';

  var DATEN = 'daten/trainer.json?v=20261222g';
  var FRAGEN_CHAT = 'https://claude.ai/new?q=Portugiesisch-Frage%3A%20';   // neuer Chat, dort greift die Fähigkeit „portugiesisch“

  var THEMEN = { 1: 'Kennenlernen und Smalltalk', 2: 'Essen und Restaurant', 3: 'Einkaufen und Geld', 4: 'Reisen und Wege',
    5: 'Wohnen und Haushalt', 6: 'Körper und Gesundheit', 7: 'Sport', 8: 'Arbeit und Geschäft', 9: 'Familie und Menschen',
    10: 'Gefühle und Meinung', 11: 'Zeit und Termine', 12: 'Telefon und Technik', 13: 'Wetter und Natur',
    14: 'Ämter und Dienste', 15: 'Freizeit und Kultur', 16: 'Gesprächswörter', 17: 'Grundbausteine' };
  var THEMEN_FOLGE = [16, 1, 2, 3, 10, 11, 9, 4, 5, 6, 7, 8, 12, 14, 15, 13, 17];

  function spaeter(fn) {
    if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 4000 });
    else setTimeout(fn, 1200);
  }

  var el = {}, daten = null, basis = null, liste = [], pos = 0, aktuell = null, gezeigt = false;
  var begonnen = 0, bilanz = { 0: 0, 1: 0, 2: 0 }, wiederholt = {}, beantwortet = 0, obergrenze = 20;
  var tonKnopf = null, runde = { art: 'heute' }, thema = null, nachDeutsch = null, nachPt = null, tippt = false, hoert = false;

  function $(id) { return document.getElementById(id); }
  function zeig(e, ja) { if (e) e.classList.toggle('versteckt', !ja); }
  function text(e, t) { if (e) e.textContent = t == null ? '' : t; }
  function neuEl(tag, klasse, inhalt) {
    var e = document.createElement(tag); if (klasse) e.className = klasse; if (inhalt != null) e.textContent = inhalt; return e;
  }

  document.addEventListener('DOMContentLoaded', start);

  function start() {
    ['start','uebung','schluss','startTitel','startText','kacheln','losKnopf','zielWahl','startHinweis','karte','marke','frage',
     'hilf','antwort','notiz','beispiel','eingabe','zeigenKnopf','bekanntKnopf','tippfehlerKnopf','noten','tipp','zaehler','balken',
     'titel','schlussZahl','schlussTitel','schlussText','weiterKnopf','genugKnopf','quatschKnopf','artWahl','themen','themaSeite',
     'themaText','themaLos','themaNeu','wortliste','optTippen','optHoeren','zurueck',
     'check','checkText','chips','checkWeiter','checkEnde','checkKnopf','checkNochmal','themaCheck','stundenListe'].forEach(function (id) { el[id] = $(id); });

    el.losKnopf.addEventListener('click', function () {
      freischalten();
      if (el.losKnopf.dataset.check) { starteCheck(null); return; }
      if (el.losKnopf.dataset.fortsetzen) {
        var r = offeneRunde();
        delete el.losKnopf.dataset.fortsetzen;
        if (r && rundeFortsetzen(r)) return;
      }
      starteRunde({ art: 'heute' });
    });
    el.checkKnopf.addEventListener('click', function () { starteCheck(null); });
    el.checkNochmal.addEventListener('click', function () { starteCheck(null); });
    el.themaCheck.addEventListener('click', function () { starteCheck(thema); });
    el.checkWeiter.addEventListener('click', checkWeiter);
    el.checkEnde.addEventListener('click', checkEnde);
    el.themaLos.addEventListener('click', function () { freischalten(); starteRunde(thema); });
    el.themaNeu.addEventListener('click', function () {
      freischalten(); starteRunde({ art: thema.art, thema: thema.thema, klasse: thema.klasse, nurNeu: true });
    });
    el.zeigenKnopf.addEventListener('click', aufdecken);
    el.bekanntKnopf.addEventListener('click', kenneIch);
    el.quatschKnopf.addEventListener('click', quatsch);
    el.tippfehlerKnopf.addEventListener('click', tippfehler);
    el.weiterKnopf.addEventListener('click', function () { starteRunde(runde); });
    el.genugKnopf.addEventListener('click', schliesse);
    el.karte.addEventListener('click', function () { if (hoert && !gezeigt) textZeigen(); });
    el.beispiel.addEventListener('click', function () {
      if (aktuell && aktuell.aufgabe.bsp && window.PTVorlesen) { PTVorlesen.freischalten(); PTVorlesen.sprich(ohneKlammern(aktuell.aufgabe.bsp)); }
    });
    el.zurueck.addEventListener('click', function (e) {
      // Aus einem Thema oder einer Runde führt der Pfeil erst zum Startbild.
      if (el.start.classList.contains('versteckt')) { e.preventDefault(); rundeSichern(); zurueckZumStart(); }
    });
    var o = PTSrs.optionen();
    el.zielWahl.value = String(o.ziel || 20); el.optTippen.checked = o.tippen; el.optHoeren.checked = o.hoeren;
    el.zielWahl.addEventListener('change', function () { PTSrs.optionen({ ziel: parseInt(el.zielWahl.value, 10) }); });
    el.optTippen.addEventListener('change', function () { PTSrs.optionen({ tippen: el.optTippen.checked }); });
    el.optHoeren.addEventListener('change', function () { PTSrs.optionen({ hoeren: el.optHoeren.checked }); });
    Array.prototype.forEach.call(el.artWahl.querySelectorAll('.art'), function (b) {
      b.addEventListener('click', function () { freischalten(); starteRunde({ art: b.dataset.art }); });
    });
    Array.prototype.forEach.call(el.noten.querySelectorAll('.note'), function (b) {
      b.addEventListener('click', function () { bewerte(parseInt(b.dataset.note, 10)); });
    });
    el.eingabe.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!gezeigt) { el.eingabe.blur(); aufdecken(); } }
    });
    document.addEventListener('keydown', function (e) {
      if (el.uebung.classList.contains('versteckt') || document.activeElement === el.eingabe) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!gezeigt) aufdecken(); }
      if (gezeigt && e.key >= '1' && e.key <= '3') bewerte(parseInt(e.key, 10) - 1);
    });

    if (window.PTVorlesen) {
      tonKnopf = PTVorlesen.knopf(function () { return tonText(); }, 'Hören');
      tonKnopf.id = 'tonKnopf';
      el.karte.insertAdjacentElement('afterend', tonKnopf);
      zeig(tonKnopf, false);
    }
    window.PTTrainerWarnung = function (art) {
      if (art === 'speicher') hinweis('Dieses Gerät lässt gerade nichts speichern, etwa weil du im ' +
        'privaten Fenster bist. Du kannst üben, aber der Fortschritt wird nicht gemerkt.');
    };
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') rundeSichern();
    });
    window.addEventListener('pagehide', rundeSichern);
    lade();
  }
  function freischalten() { if (window.PTVorlesen) PTVorlesen.freischalten(); }

  // ------------------------------------------------------------------ Laden

  function lade() {
    // Der Abruf wurde schon im Kopf der Seite angestoßen, hier wird nur gewartet.
    (window.__ptDaten || fetch(DATEN).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })).then(function (d) {
      basis = d;
      vereine(window.PTVokabelSync ? PTVokabelSync.kartenGemerkt() : null);
      zeigeStart();
      if (!window.PTVokabelSync) return;
      // Neue Karten aus dem Fragen-Chat sollen sofort da sein, deshalb gleich.
      PTVokabelSync.holeKarten().then(function (k) {
        if (k && k.neu) { vereine(k.daten); if (!el.start.classList.contains('versteckt')) zeigeStart(); }
      });
      // Der Abgleich des Lernstands hat Zeit, bis die Seite steht.
      spaeter(function () {
        PTVokabelSync.reicheStandNach(daten.aufgaben);
        PTVokabelSync.hole().then(function (r) {
          if (r && r.uebernommen && !el.start.classList.contains('versteckt')) zeigeStart();
        });
      });
    }).catch(function () {
      if (daten) return;
      text(el.startTitel, 'Die Aufgaben fehlen');
      text(el.startText, 'Die Datei mit den Aufgaben ließ sich nicht laden. Bist du online? ' +
        'Wenn du die Seite schon einmal offen hattest, versuch es gleich noch einmal.');
      zeig(el.losKnopf, false);
    });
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
        n.pt = c.pt; n.de = c.de; n.notiz = c.notiz || ''; n.bsp = c.bsp; n.bsp_de = c.bsp_de; n.auch = null;
        auf[je[c.id]] = mitTreppe(n); return;
      }
      if (je[c.id] != null) return;
      je[c.id] = auf.length;
      auf.push(mitTreppe({ id: c.id, typ: 'karte', pt: c.pt, de: c.de, notiz: c.notiz || '', bsp: c.bsp, bsp_de: c.bsp_de,
        thema: c.thema, art: c.art, nutzen: c.nutzen, quelle: c.quelle, klasse: c.klasse || '', neu_am: c.neu_am, paket: 'chat', F: 0.6, fehler: [] }));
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

  // ------------------------------------------------------------------ Start

  function zeigeStart() {
    if (!daten) return;
    var u = PTSrs.uebersicht(daten.aufgaben), z = u.zahlen;
    text(el.titel, 'Vokabeln');
    // Die Zahl der fälligen Aufgaben wird bewusst NICHT angezeigt.
    el.kacheln.innerHTML = kachel('gut', z['sitzt'], 'sitzt fest') + kachel('mittel', z['geht so'], 'auf dem Weg') +
                           kachel('schwach', z['nicht gut'], 'hakt noch');
    zeig(el.kacheln, z.gesehen > 0);

    if (!z.gesehen) {
      text(el.startTitel, 'Was kannst du schon?');
      text(el.startText, 'Du fängst nicht bei null an. In etwa einer Minute tippst du an, welche Wörter du nicht kennst. ' +
        'Danach übst du nur, was dir wirklich fehlt.');
    } else {
      text(el.startTitel, u.serie >= 2 ? u.serie + ' Tage am Stück' : 'Weiter geht\'s');
      var q = u.neu.quote, satz;
      if (z.faellig === 0) satz = 'Heute ist nichts Altes fällig, du bekommst Neues.';
      else if (q != null && q < 0.84) satz = 'Zuletzt hat einiges gehakt. Deshalb festigen wir heute mehr und nehmen weniger Neues dazu.';
      else if (q != null && q > 0.93) satz = 'Fast alles saß zuletzt. Deshalb kommt heute mehr Neues dazu.';
      else satz = 'Die Mischung heute: was du sonst bald vergisst, dazu ein paar neue Wörter.';
      text(el.startText, satz);
    }
    var geprueft = !!lokal(CHECK_KEY);
    text(el.losKnopf, z.gesehen || geprueft ? 'Heute üben' : 'Einstufen und loslegen');
    if (z.gesehen || geprueft) delete el.losKnopf.dataset.check; else el.losKnopf.dataset.check = '1';
    zeig(el.checkKnopf, z.gesehen > 0 && !geprueft);
    delete el.losKnopf.dataset.fortsetzen;
    zeig(el.losKnopf, true);
    var offen = offeneRunde();
    if (offen) {
      text(el.losKnopf, 'Weiter, wo du warst');
      el.losKnopf.dataset.fortsetzen = '1';
      text(el.startTitel, 'Du warst mittendrin');
      text(el.startText, 'Deine angefangene Runde ist noch da, ' + (offen.beantwortet === 1 ? 'eine Karte hast' : (offen.beantwortet || 0) + ' Karten hast') +
        ' du schon gemacht. Alles ist gespeichert.');
    }

    el.themen.textContent = '';
    if (FRAGEN_CHAT) {
      var f = neuEl('a', 'thema breit'); f.href = FRAGEN_CHAT; f.target = '_blank'; f.rel = 'noopener';
      f.appendChild(neuEl('b', '', 'Etwas auf Portugiesisch fragen'));
      f.appendChild(neuEl('small', '', 'Öffnet deinen Chat in Claude. Was du fragst, wird hier zur Karte.'));
      el.themen.appendChild(f);
    }
    block('Aus deinen Fragen', u.gruppen.fragen, { art: 'fragen' }, true);
    block('Aus deinen Stunden mit Paulo', u.gruppen.stunden, { art: 'stunden' }, true);
    THEMEN_FOLGE.forEach(function (t) { block(THEMEN[t], u.themen[t], { art: 'thema', thema: t }); });

    Array.prototype.forEach.call(el.artWahl.querySelectorAll('.art'), function (b) {
      var g = u.gruppen[b.dataset.art] || { gesamt: z.gesamt, gesehen: z.gesehen };
      text(b.querySelector('span'), g.gesehen ? g.gesehen + ' von ' + g.gesamt + ' gesehen' : g.gesamt + ' Stück');
    });

    var st = window.PTVokabelSync ? PTVokabelSync.status() : null;
    if (st && st.offen > 20 && st.fehler) {
      hinweis('Auf diesem Gerät warten ' + st.offen + ' Antworten darauf, in die Cloud zu kommen. ' +
        'Das liegt an der Verbindung, nicht an dir. Nichts geht verloren, es wird später nachgeholt.');
    } else { zeig(el.startHinweis, false); }
  }

  function block(name, g, wahl, breit) {
    if (!g || !g.gesamt) return;
    var b = neuEl('button', 'thema' + (breit ? ' breit' : '')); b.type = 'button';
    b.appendChild(neuEl('b', '', name));
    b.appendChild(neuEl('small', '', stand(g)));
    if (!breit) b.appendChild(leiste(g));
    b.addEventListener('click', function () { zeigeThema(name, g, wahl); });
    el.themen.appendChild(b);
  }
  function stand(g) {
    return !g.gesehen ? g.gesamt + ' Wörter und Sätze' : g.sitzt ? g.sitzt + ' von ' + g.gesamt + ' sitzen' : g.gesehen + ' von ' + g.gesamt + ' gesehen';
  }
  function leiste(g) {
    var l = neuEl('div', 'leiste');
    [['g', g.sitzt], ['m', g.gesehen - g.sitzt - g.hakt], ['r', g.hakt]].forEach(function (x) {
      if (!x[1]) return; var i = neuEl('i', x[0]); i.style.width = Math.max(2, x[1] / g.gesamt * 100) + '%'; l.appendChild(i);
    });
    return l;
  }

  // ------------------------------------------------------------------ Einstufung

  var CHECK_KEY = 'pt_vokabel_check', CHECK_RUNDEN = 5;
  var check = null;
  function lokal(k, v) { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } }

  function starteCheck(wahl) {
    check = { wahl: wahl, nr: 0, kennt: 0, gesamt: 0 };
    if (wahl) check.zurueck = function () {
      var u = PTSrs.uebersicht(daten.aufgaben);
      zeigeThema(wahl.name, wahl.thema ? u.themen[wahl.thema] : wahl.klasse ? u.stunden[wahl.klasse] : u.gruppen[wahl.art], wahl);
    };
    zeig(el.start, false); zeig(el.themaSeite, false); zeig(el.schluss, false); zeig(el.check, true);
    text(el.titel, 'Was kennst du schon?');
    checkSeite();
  }
  function checkSeite() {
    check.liste = PTSrs.einstufung(daten.aufgaben, check.wahl || {}); check.unbekannt = {};
    if (!check.liste.length) return checkEnde();
    check.nr++;
    text(el.checkText, 'Tippe auf alles, was du nicht sicher kennst. ' + (check.wahl ? '' : 'Seite ' + check.nr + ' von ' + CHECK_RUNDEN + '.'));
    el.chips.textContent = '';
    check.liste.forEach(function (a) {
      var b = neuEl('button', 'chip', a.pt), d = neuEl('span', '', ''); b.type = 'button'; b.appendChild(d);
      b.addEventListener('click', function () {
        var an = !check.unbekannt[a.id];
        if (an) check.unbekannt[a.id] = 1; else delete check.unbekannt[a.id];
        b.classList.toggle('neu', an); text(d, an ? a.de : '');
        text(el.checkWeiter, Object.keys(check.unbekannt).length === check.liste.length ? 'Weiter' : 'Den Rest kenne ich');
      });
      el.chips.appendChild(b);
    });
    text(el.checkWeiter, 'Alle kenne ich');
    text(el.checkEnde, check.wahl ? 'Fertig, zurück zum Thema' : 'Reicht, weiter zum Üben');
    window.scrollTo(0, 0);
  }
  function checkWeiter() {
    PTSrs.eingestuft(check.liste, check.unbekannt);
    var u = Object.keys(check.unbekannt).length;
    check.gesamt += check.liste.length; check.kennt += check.liste.length - u;
    if (!check.wahl && check.nr >= CHECK_RUNDEN) return checkEnde();
    checkSeite();
  }
  function checkEnde() {
    var c = check; zeig(el.check, false);
    if (window.PTVokabelSync) PTVokabelSync.sende();
    if (c.wahl) { zeig(el.start, true); zeigeStart(); if (c.zurueck) c.zurueck(); return; }
    if (c.gesamt) lokal(CHECK_KEY, PTSrs.heute());
    zurueckZumStart();
    if (c.gesamt) {
      text(el.startTitel, 'Gut, jetzt weiß ich mehr');
      text(el.startText, c.kennt + ' von ' + c.gesamt + ' Wörtern kanntest du schon, die frage ich dich nicht mehr von vorn ab. ' +
        (c.gesamt > c.kennt ? 'Mit den ' + (c.gesamt - c.kennt) + ' anderen geht es jetzt los.' : 'Dann suche ich dir schwierigere.'));
    }
  }

  /** Datum einer Stunde in Worten: 16.10. */
  function tagKurz(k) { var t = k.split('-'); return +t[2] + '.' + +t[1] + '.' + (t[0] === PTSrs.heute().slice(0, 4) ? '' : t[0]); }

  function zeigeThema(name, g, wahl) {
    thema = wahl;
    // Bei den Stunden stehen die einzelnen Stunden obenan, die neueste zuerst.
    el.stundenListe.textContent = '';
    if (wahl.art === 'stunden') {
      var st = PTSrs.uebersicht(daten.aufgaben).stunden;
      Object.keys(st).sort().reverse().slice(0, 12).forEach(function (k) {
        var b = neuEl('button', 'thema'); b.type = 'button';
        b.appendChild(neuEl('b', '', 'Stunde vom ' + tagKurz(k))); b.appendChild(neuEl('small', '', stand(st[k]))); b.appendChild(leiste(st[k]));
        b.addEventListener('click', function () { zeigeThema('Stunde vom ' + tagKurz(k), st[k], { art: 'stunde', klasse: k }); });
        el.stundenListe.appendChild(b);
      });
    }
    zeig(el.start, false); zeig(el.themaSeite, true);
    text(el.titel, name);
    thema.name = name;
    text(el.themaText, stand(g) + '. Tippe auf ein Wort, um es zu hören.');
    var staende = PTSrs.staende(), farbe = { 'sitzt': 'g', 'geht so': 'm', 'nicht gut': 'r' };
    var l = daten.aufgaben.filter(function (a) {
      return istKarte(a) && (wahl.thema ? a.thema === wahl.thema : wahl.art === 'fragen' ? a.quelle === 'frage' : wahl.klasse ? a.klasse === wahl.klasse : !!a.klasse);
    });
    l.sort(function (x, y) {
      if (!wahl.thema) { var kx = x.klasse || x.id, ky = y.klasse || y.id; if (kx !== ky) return kx < ky ? 1 : -1; }
      return (y.nutzen || 0) - (x.nutzen || 0) || (y.F || 0) - (x.F || 0);
    });
    el.wortliste.textContent = '';
    var teil = document.createDocumentFragment();
    l.slice(0, 300).forEach(function (a) {
      var b = neuEl('button', 'wort'); b.type = 'button';
      b.appendChild(neuEl('i', farbe[PTSrs.kartenfach(a, staende)] || ''));
      b.appendChild(neuEl('b', '', a.pt)); b.appendChild(neuEl('span', '', a.de));
      b.addEventListener('click', function () { if (window.PTVorlesen) { PTVorlesen.freischalten(); PTVorlesen.sprich(a.pt.replace(/ \/ /g, ', ')); } });
      teil.appendChild(b);
    });
    el.wortliste.appendChild(teil);
    window.scrollTo(0, 0);
  }

  function kachel(art, n, label) { return '<div class="kachel ' + art + '"><b>' + n + '</b><span>' + label + '</span></div>'; }
  function hinweis(t) { text(el.startHinweis, t); zeig(el.startHinweis, true); }

  // ------------------------------------------------------------------ Laufende Runde sichern
  // Jede ANTWORT ist sofort gespeichert. Hier geht es um die Runde selbst, damit
  // er nach einem App-Wechsel nicht von vorne anfängt. Verfällt nach sechs Stunden.

  var RUNDE_KEY = 'pt_vokabel_runde', RUNDE_FRIST = 6 * 3600 * 1000;

  function rundeSichern() {
    if (!liste.length || !el.uebung || el.uebung.classList.contains('versteckt')) return;
    try {
      localStorage.setItem(RUNDE_KEY, JSON.stringify({ zeit: Date.now(), pos: pos, beantwortet: beantwortet, obergrenze: obergrenze,
        bilanz: bilanz, runde: runde, aufgaben: liste.map(function (e) { return [e.aufgabe.id, e.richtung]; }) }));
    } catch (e) {}
  }
  function rundeVergessen() { try { localStorage.removeItem(RUNDE_KEY); } catch (e) {} }
  function offeneRunde() {
    var r;
    try { r = JSON.parse(localStorage.getItem(RUNDE_KEY) || 'null'); } catch (e) { return null; }
    if (!r || !r.aufgaben || !r.aufgaben.length) return null;
    if (Date.now() - r.zeit > RUNDE_FRIST || r.pos >= r.aufgaben.length) { rundeVergessen(); return null; }
    if (r.beantwortet > 0 && !Object.keys(PTSrs.staende()).length) { rundeVergessen(); return null; }
    return r;
  }
  function rundeFortsetzen(r) {
    var je = {}, staende = PTSrs.staende();
    daten.aufgaben.forEach(function (a) { je[a.id] = a; });
    var weiter = r.aufgaben.slice(r.pos).map(function (p) { return je[p[0]] ? eintrag(je[p[0]], p[1], staende) : null; }).filter(Boolean);
    if (!weiter.length) { rundeVergessen(); return false; }
    liste = weiter; pos = 0; wiederholt = {};
    beantwortet = r.beantwortet || 0; obergrenze = r.obergrenze || 20; bilanz = r.bilanz || { 0: 0, 1: 0, 2: 0 };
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

  function starteRunde(wahl) {
    runde = wahl || { art: 'heute' };
    var ziel = parseInt(el.zielWahl.value, 10) || 20;
    liste = PTSrs.sitzung(daten.aufgaben, { ziel: ziel, art: runde.art, thema: runde.thema, klasse: runde.klasse, nurNeu: !!runde.nurNeu });
    // Tagespensum geschafft und er will mehr: dann eine Extrarunde mit neuen Wörtern.
    if (!liste.length && runde.art === 'heute') liste = PTSrs.sitzung(daten.aufgaben, { ziel: Math.min(ziel, 10), art: 'heute', nurNeu: true });
    if (!liste.length) {
      zurueckZumStart();
      text(el.startTitel, 'Hier ist gerade alles frisch');
      text(el.startText, runde.art === 'heute' ? 'Für heute ist alles geübt. In einem Thema unten findest du jederzeit neue Wörter.'
        : 'In diesem Bereich ist heute nichts dran. Nimm ein anderes Thema oder die Tagesmischung.');
      window.scrollTo(0, 0);
      return;
    }
    rundeVergessen();
    pos = 0; bilanz = { 0: 0, 1: 0, 2: 0 }; wiederholt = {}; beantwortet = 0; obergrenze = liste.length;
    zeigeUebung(); naechste();
  }
  function zeigeUebung() {
    zeig(el.start, false); zeig(el.themaSeite, false); zeig(el.schluss, false); zeig(el.uebung, true);
    zeig(el.zaehler, true); zeig(el.balken, true);
    text(el.titel, runde.thema ? THEMEN[runde.thema] : runde.art === 'heute' ? 'Heute' : 'Üben');
    window.scrollTo(0, 0);
  }
  function zurueckZumStart() {
    zeig(el.uebung, false); zeig(el.schluss, false); zeig(el.themaSeite, false); zeig(el.check, false); zeig(el.start, true);
    zeig(el.zaehler, false); zeig(el.balken, false);
    if (window.PTVorlesen) PTVorlesen.stopp();
    zeigeStart();
  }

  function naechste() {
    // Wiedervorlagen zählen mit. Eine Runde endet bei der gewählten Zahl, sonst
    // wird aus zwanzig Karten unbemerkt eine halbe Stunde.
    if (beantwortet >= obergrenze || pos >= liste.length) return schliesse();
    aktuell = liste[pos];
    gezeigt = false; begonnen = Date.now();
    zeichne();
    rundeSichern();
  }

  function kurzGenug(pt) { return pt.indexOf('+') < 0 && pt.split(' / ')[0].split(/\s+/).length <= 4; }

  function zeichne() {
    var a = aktuell.aufgabe, ri = aktuell.richtung, st = aktuell.stand, opt = PTSrs.optionen();
    var neu = !st && !aktuell.vorherS;
    text(el.zaehler, Math.min(beantwortet + 1, obergrenze) + ' / ' + obergrenze);
    el.balken.firstElementChild.style.width = Math.round(beantwortet / obergrenze * 100) + '%';

    [el.antwort, el.notiz, el.beispiel, el.noten, el.tippfehlerKnopf, el.quatschKnopf, el.hilf, el.eingabe].forEach(function (e) { zeig(e, false); });
    zeig(el.zeigenKnopf, true);
    zeig(el.bekanntKnopf, neu && istKarte(a));
    el.antwort.classList.remove('falsch'); text(el.tipp, '');
    el.frage.className = 'frage klein';
    tippt = false; hoert = false;
    var marke = neu ? 'neu' : aktuell.vorherS ? 'nächste Stufe' : PTSrs.fach(st);

    if (ri === 'luecke') {
      text(el.marke, marke + ' · Lücke füllen'); text(el.frage, a.satz.replace('___', '＿＿＿')); hilfe(a.de);
      tippfeld(a.platzhalter || 'fehlendes Wort');
    } else if (ri === 'tippen') {
      text(el.marke, marke + ' · Verbform'); text(el.frage, a.verb + ', ' + a.zeit_de); hilfe(a.person_de + ' (' + a.person + ')');
      tippfeld('Form eintippen');
    } else if (ri === 'reihe') {
      text(el.marke, marke + ' · alle fünf Formen'); text(el.frage, a.verb + ', ' + a.zeit_de); hilfe('eu, tu, ele, nós, eles');
      text(el.zeigenKnopf, 'Formen zeigen');
    } else if (ri === 'satz') {
      text(el.marke, marke + ' · im Satz'); text(el.frage, a.bsp.replace(/\[[^\]]+\]/, '＿＿＿')); hilfe(a.bsp_de);
      if (opt.tippen) tippfeld('was fehlt?'); else text(el.zeigenKnopf, 'Antwort zeigen');
    } else if (ri === 'de_pt') {
      text(el.marke, marke + ' · auf Portugiesisch'); text(el.frage, a.de);
      if (a.de.length <= 34) el.frage.className = 'frage';
      if (PTSrs.hartnaeckig(a, PTSrs.staende()) && a.bsp) hilfe('Zur Erinnerung: ' + a.bsp.replace(/\[[^\]]+\]/, '＿＿＿'));
      if (opt.tippen && kurzGenug(a.pt)) tippfeld('auf Portugiesisch'); else text(el.zeigenKnopf, 'Antwort zeigen');
    } else {
      hoert = !!(opt.hoeren && st && st.zuletzt !== PTSrs.heute() && st.note !== 0 && window.PTVorlesen && PTVorlesen.status().bereit && a.pt.indexOf('+') < 0);
      text(el.marke, marke + (hoert ? ' · hören' : ' · was heißt das?'));
      text(el.zeigenKnopf, 'Antwort zeigen');
      if (hoert) {
        text(el.frage, 'Hör zu. Was heißt das?'); hilfe('Tippe auf die Karte, wenn du es lesen willst.');
        PTVorlesen.sprich(a.pt.replace(/ \/ /g, ', '), { nurNachGeste: true });
      } else textZeigen();
    }
    tonAktualisieren();
  }
  function hilfe(t) { text(el.hilf, t); zeig(el.hilf, !!t); }
  function textZeigen() {
    var t = aktuell.aufgabe.pt; hoert = false;
    el.frage.className = 'frage' + (t.length > 34 ? ' klein' : '');
    text(el.frage, t); zeig(el.hilf, false);
  }
  function tippfeld(platz) {
    tippt = true;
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
    if (ri === 'luecke') return a.satz.replace('___', a.pt);
    if (ri === 'reihe') return a.formen.join(', ');
    if (ri === 'satz') return ohneKlammern(a.bsp);
    return a.pt.indexOf('+') < 0 ? a.pt.replace(/ \/ /g, ', ') : '';
  }
  function tonAktualisieren() { if (tonKnopf) zeig(tonKnopf, !!tonText()); }
  function ohneKlammern(s) { return String(s || '').replace(/[\[\]]/g, ''); }

  // ------------------------------------------------------------------ Aufdecken

  function aufdecken() {
    if (gezeigt) return;
    gezeigt = true;
    aktuell.ms = Date.now() - begonnen;
    var a = aktuell.aufgabe, ri = aktuell.richtung, ein = el.eingabe.value.trim(), u = null, loesung;
    if (tippt) el.eingabe.disabled = true;
    if (hoert) textZeigen();

    if (ri === 'luecke') {
      loesung = a.satz.replace('___', a.pt);
      u = pruefeLuecke(ein, a) ? { richtig: true, art: 'exakt' } : { richtig: false, art: ein ? 'falsch' : 'leer' };
      if (!u.richtig && ein) text(el.tipp, 'Du hattest ' + ein + ' getippt, richtig ist ' + a.pt + '.');
    } else if (ri === 'tippen') {
      loesung = a.pt; u = pruefeForm(ein, a);
      if (u.art === 'akzent') text(el.tipp, 'Richtig. Mit Akzent geschrieben heißt es ' + a.pt + '.');
      else if (u.art === 'nachbar') text(el.tipp, 'Das ist eine echte Form von ' + a.verb + ', aber ' + u.was + '.');
      else if (u.art === 'tippfehler') zeig(el.tippfehlerKnopf, true);
      else if (!u.richtig && ein) text(el.tipp, 'Du hattest ' + ein + ' getippt.');
    } else if (ri === 'reihe') {
      loesung = a.formen.join(', ');
    } else if (ri === 'satz') {
      var wort = (a.bsp.match(/\[([^\]]+)\]/) || [])[1] || a.pt;
      loesung = ohneKlammern(a.bsp);
      if (tippt) { u = pruefeFrei(ein, [wort].concat(a.auch || []), a); meldeFrei(u, ein, wort); }
    } else if (ri === 'de_pt') {
      loesung = a.pt;
      if (tippt) { u = pruefeFrei(ein, [a.pt], a); meldeFrei(u, ein, a.pt); }
    } else loesung = a.de;

    aktuell.urteil = u; aktuell.eingabe = tippt ? ein : null;
    text(el.antwort, loesung);
    el.antwort.classList.toggle('falsch', !!(u && !u.richtig && u.art !== 'leer' && u.art !== 'fast'));
    zeig(el.antwort, true); zeig(el.noten, true);
    markiereVorschlag(!u ? null : u.art === 'leer' ? null : u.richtig ? 2 : u.art === 'fast' ? 1 : 0);

    if (istKarte(a)) zeigeBeispiel(a, ri);
    if (a.notiz) { text(el.notiz, a.notiz); zeig(el.notiz, true); }
    zeig(el.zeigenKnopf, false); zeig(el.bekanntKnopf, false); zeig(el.quatschKnopf, istKarte(a));
    tonAktualisieren();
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

  function meldeFrei(u, ein, soll) {
    if (u.art === 'akzent') text(el.tipp, 'Richtig. Mit Akzent geschrieben heißt es ' + soll + '.');
    else if (u.art === 'artikel') text(el.tipp, 'Richtig. Lern den Artikel gleich mit: ' + soll + '.');
    else if (u.art === 'auch') text(el.tipp, ein + ' geht auch. Hier geht es um ' + soll + '.');
    else if (u.art === 'fast') text(el.tipp, 'Fast. Du hattest ' + ein + ' getippt.');
    else if (u.art === 'verwechselt') {
      text(el.tipp, ein + ' heißt „' + u.anderes.de + '“. Die beiden verwechselst du, deshalb kommt das andere gleich mit.');
    } else if (!u.richtig && ein) text(el.tipp, 'Du hattest ' + ein + ' getippt.');
  }
  function markiereVorschlag(note) {
    Array.prototype.forEach.call(el.noten.querySelectorAll('.note'), function (b) {
      b.style.opacity = note == null || parseInt(b.dataset.note, 10) === note ? '1' : '0.5';
    });
  }

  // ------------------------------------------------------------------ Bewerten

  /** Kommt in dieser Runde noch einmal, aber erst nach ein paar anderen Karten. */
  function nochmal(e, abstand) {
    var k = e.aufgabe.id; wiederholt[k] = (wiederholt[k] || 0) + 1;
    if (wiederholt[k] > 2) return;
    var stelle = Math.min(liste.length, pos + abstand);
    liste.splice(stelle, 0, e);
    // Am Ende der Runde darf sie dafür um höchstens fünf Karten wachsen.
    if (stelle >= obergrenze - beantwortet + pos - 1 && obergrenze < 45 && (runde.extra || 0) < 5) { obergrenze++; runde.extra = (runde.extra || 0) + 1; }
  }

  function bewerte(note) {
    if (!gezeigt) return;
    var a = aktuell.aufgabe, u = aktuell.urteil;
    var extra = { ms: aktuell.ms, vorherS: aktuell.vorherS,
                  leicht: aktuell.richtung === 'pt_de' && aktuell.ms < 3500 };
    if (aktuell.eingabe) { extra.antwort = aktuell.eingabe; extra.richtig = !!(u && u.richtig); }
    var s = PTSrs.antwort(a, aktuell.richtung, note, extra);
    bilanz[note]++; beantwortet++;
    if (s.nochmal) nochmal({ aufgabe: a, richtung: aktuell.richtung, stand: s }, 5);
    if (u && u.art === 'verwechselt') nochmal(eintrag(u.anderes, null, PTSrs.staende()), 3);
    pos++; naechste();
  }
  function kenneIch() {
    if (gezeigt || !aktuell) return;
    PTSrs.antwort(aktuell.aufgabe, aktuell.richtung, 2, { ms: Date.now() - begonnen, bekannt: true });
    ersetzen();
  }
  function quatsch() { if (aktuell) { PTSrs.melde(aktuell.aufgabe); ersetzen(); } }
  /** Weggedrückte Karten zählen nicht, dafür rückt eine andere nach. */
  function ersetzen() {
    var drin = {}; liste.forEach(function (e) { drin[e.aufgabe.id] = 1; });
    var n = PTSrs.sitzung(daten.aufgaben, { ziel: 40, art: runde.art, thema: runde.thema, klasse: runde.klasse, nurNeu: !!runde.nurNeu })
      .filter(function (e) { return !drin[e.aufgabe.id]; })[0];
    if (n) liste.push(n); else obergrenze = Math.max(beantwortet, obergrenze - 1);
    pos++; naechste();
  }
  function tippfehler() {
    liste.splice(Math.min(liste.length, pos + 3), 0, { aufgabe: aktuell.aufgabe, richtung: aktuell.richtung, stand: aktuell.stand });
    pos++; naechste();
  }

  // ------------------------------------------------------------------ Freie Eingabe prüfen

  function frei(s) {
    return String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/\([^)]*\)/g, ' ')
      .replace(/[.,!?;:…"'„“”‚‘’¿¡]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function loesungen(pt) { return String(pt).split(' / ').map(frei).filter(Boolean); }
  var ARTIKEL = /^(o|a|os|as|um|uma) /;

  /**
   * Prüft eine getippte Antwort gegen alle gültigen Lösungen. Akzente und Artikel
   * dürfen fehlen, dann steht es im Hinweis. Trifft er ein anderes Wort aus dem
   * Bestand mit gleicher Bedeutung, gilt das als richtig. Mit anderer Bedeutung
   * ist es eine Verwechslung, und die wird benannt.
   */
  function pruefeFrei(eingabe, soll, a) {
    var u = frei(eingabe), alle = [], i;
    if (!u) return { richtig: false, art: 'leer' };
    soll.forEach(function (s) { alle = alle.concat(loesungen(s)); });
    if (alle.indexOf(u) >= 0) return { richtig: true, art: 'exakt' };
    for (i = 0; i < alle.length; i++) if (entakzent(alle[i]) === entakzent(u)) return { richtig: true, art: 'akzent' };
    for (i = 0; i < alle.length; i++) {
      var l = entakzent(alle[i]), v = entakzent(u);
      if (ARTIKEL.test(l) && l.replace(ARTIKEL, '') === v) return { richtig: true, art: 'artikel' };
      if (ARTIKEL.test(l) && ARTIKEL.test(v) && l.replace(ARTIKEL, '') === v.replace(ARTIKEL, '')) return { richtig: false, art: 'fast' };
    }
    if (aktuell.richtung === 'de_pt') {
      var gleich = (nachDeutsch[frei(a.de)] || []).some(function (b) { return b.id !== a.id && loesungen(b.pt).indexOf(u) >= 0; });
      if (gleich) return { richtig: true, art: 'auch' };
    }
    var b = nachPt[u];
    if (b && b.id !== a.id && frei(b.de) !== frei(a.de)) return { richtig: false, art: 'verwechselt', anderes: b };
    for (i = 0; i < alle.length; i++) if (alle[i].length >= 5 && abstand(entakzent(u), entakzent(alle[i])) === 1) return { richtig: false, art: 'fast' };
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
    var u = norm(eingabe), z = norm(a.pt);
    if (!u) return { richtig: false, art: 'leer' };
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
    var u = norm(eingabe);
    if (!u) return false;
    var richtig = [a.pt].concat(a.auch || []);
    for (var i = 0; i < richtig.length; i++) if (norm(richtig[i]) === u) return true;
    return false;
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
      .replace(/\s+/g, ' ').replace(/^[.,!?;:"'¿¡]+|[.,!?;:"']+$/g, '');
  }
  function entakzent(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function abstand(a, b) {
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
    rundeVergessen();
    if (window.PTVorlesen) PTVorlesen.stopp();
    delete runde.extra;
    zeig(el.uebung, false); zeig(el.schluss, true); zeig(el.zaehler, false); zeig(el.balken, false);
    var gesamt = bilanz[0] + bilanz[1] + bilanz[2], satz;
    text(el.schlussZahl, gesamt);
    text(el.schlussTitel, gesamt === 1 ? 'Eine Karte gemacht' : gesamt + ' Karten gemacht');
    if (gesamt < 5) satz = 'Auch das zählt. Jede einzelne Karte ist gespeichert, und die App weiß jetzt mehr über dich als vorher.';
    else if (bilanz[2] >= gesamt * 0.7) satz = 'Das meiste saß. Was du sicher konntest, siehst du jetzt länger nicht wieder.';
    else if (bilanz[0] >= gesamt * 0.5) satz = 'Vieles hakte noch. Das ist normal bei neuen Wörtern, und genau die kommen bald wieder.';
    else satz = 'Solide Runde. Was wackelte, legt die App in ein paar Tagen noch einmal vor.';
    text(el.schlussText, satz);
    window.scrollTo(0, 0);
    if (window.PTVokabelSync) PTVokabelSync.sende();
    if (window.PTProgress && gesamt >= 5) {
      try {
        PTProgress.save({ exerciseId: 'vokabeltrainer', exerciseName: 'Vokabeltrainer', topic: 'vokabeln',
          sections: [{ name: 'Runde', score: bilanz[2] + bilanz[1], total: gesamt, wrong: [] }] });
      } catch (e) {}
    }
  }
})();
