/* =============================================================================
   srs.js — wann ein Wort wieder drankommt, in welcher Form, und was heute lohnt
   =============================================================================

   Seit 22.12.2026 rechnet hier FSRS-6, das Gedächtnismodell aus Anki, statt der
   alten festen Stufen 1/3/7/16. Es führt je Aufgabe zwei Werte:
       S  Stabilität: nach so vielen Tagen weiß er es noch mit 90 Prozent
       D  Schwierigkeit von 1 bis 10
   Die 21 Startwerte sind die offiziellen. Sobald genug Antworten da sind, rechnet
   der Nachtlauf (tools/fsrs_anpassen.py) eigene Werte für Moritz aus und legt sie
   in der Datenbank ab, die App holt sie über PTSrs.profil().

   Drei Knöpfe, so wie Moritz sie wollte:
       0 = nicht gut      1 = geht so      2 = sitzt

   Was sonst noch mitdenkt:
   1. JEDES WORT HAT EINE TREPPE: erkennen → selbst sagen → im Satz einsetzen.
      Fällig ist immer nur die oberste erreichte Stufe. Wer ein Wort selbst sagen
      kann, erkennt es auch, das muss niemand doppelt abfragen.
   2. NEUES RICHTET SICH NACH IHM: Hakt viel, kommen weniger neue Wörter. Sitzt
      fast alles, kommen mehr.
   3. WAS ER GEFRAGT HAT, KOMMT ZUERST (Vorrang aus dem Fragen-Chat).
      Dazu lernt die App, wie weit sein Wortschatz reicht (Einstufung und jede erste
      Begegnung), und lässt weg, was er sehr wahrscheinlich schon kann.
   4. GRAMMATIK HAT BLÖCKE (Feld g). In der Tagesrunde kommt Neues nur aus EINEM
      Schwerpunkt, bis der sitzt. Welcher das ist, sagt sein Einstufungstest.
   5. Alltagswörter werden sicherer gehalten als Randwörter.

   Unverändert wichtig:
   - Die Zahl der fälligen Aufgaben wird NIE angezeigt. Wer nach zwei Wochen Pause
     "240 fällig" liest, macht die App nie wieder auf.
   - Der Tag beginnt um 4 Uhr morgens.
   ========================================================================== */

(function () {
  'use strict';

  var STAND_KEY = 'pt_vokabel_stand';     // { id|richtung: [stufe, ease, iv, faellig, wdh, patzer, note, S, D, zuletzt] }
  var TAG_KEY   = 'pt_vokabel_tage';      // { tag: neue Aufgaben }
  var AKTIV_KEY = 'pt_vokabel_aktiv';     // { tag: alle Antworten }
  var OPT_KEY   = 'pt_vokabel_optionen';
  var QUOTE_KEY = 'pt_vokabel_quote';     // die letzten 60 Wiederholungen als 0/1
  var FEHLER_KEY = 'pt_vokabel_fehler';   // { fehlerart: [gewicht, davon falsch] }
  var RAUS_KEY  = 'pt_vokabel_raus';      // von ihm gemeldete Karten
  var W_KEY     = 'pt_fsrs_werte';
  var WISSEN_KEY = 'pt_vokabel_wissen';   // je Seltenheitsstufe [gesehen, davon schon gekannt]
  var CHECK_KEY = 'pt_vokabel_check';     // Tag der letzten Einstufung
  var OFFEN_KEY = 'pt_vokabel_offen';     // geprüfte Antwort, die noch nicht verbucht ist (App geschlossen vor „Weiter“)
  var WUNSCH_KEY = 'pt_vokabel_wunsch';   // in der Einstufung als unbekannt angetippt: kommt als Nächstes

  var IV_MAX = 365, ZIEL = 20, TAGESBEGINN = 4;
  var NEU_NORMAL = 15;
  // Ab dieser Stabilität kommt die nächste Stufe, und zwar nach WARTE Tagen. Bis 22.12.2026 wartete sie, bis die
  // leichtere Stufe wieder fällig war: Im Schnitt sagte er ein Wort erst nach einem Monat selbst. Wer sprechen
  // will, muss früh selbst abrufen, denn geübt wird genau das, was man tut (Webb 2005, Suzuki & Sunada 2019).
  var AUFSTIEG = { pt_de: 2, de_pt: 2, wahl: 2 }, WARTE = { pt_de: 2, de_pt: 3, wahl: 2 };
  var TREPPE = { pt_de: 0, de_pt: 1, satz: 2, wahl: 0, luecke: 1 };
  var BEHALTEN = { 2: 0.92, 1: 0.90, 0: 0.85 };        // Zielwert je Nutzen

  // ---------------------------------------------------------------- Kalender

  function heute(jetzt) {
    var d = new Date(jetzt || Date.now());
    if (d.getHours() < TAGESBEGINN) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function plusTage(tag, n) {
    var t = tag.split('-');
    var d = new Date(+t[0], +t[1] - 1, +t[2]);
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function tageZwischen(a, b) {
    var x = a.split('-'), y = b.split('-');
    return Math.round((Date.UTC(+y[0], +y[1] - 1, +y[2]) - Date.UTC(+x[0], +x[1] - 1, +x[2])) / 86400000);
  }

  // ---------------------------------------------------------------- Speicher

  // Nimmt das Handy nichts mehr an (Speicher voll, privates Fenster), geht die Runde im
  // Arbeitsspeicher weiter, und die Antworten kommen trotzdem in die Datenbank.
  var ram = {};
  function lies(key, ersatz) {
    try {
      if (Object.prototype.hasOwnProperty.call(ram, key)) return JSON.parse(ram[key]);
      var r = localStorage.getItem(key), w = r ? JSON.parse(r) : ersatz;
      // Beschädigter Eintrag: lieber neu anfangen als die Runde blockieren.
      return w == null || (ersatz != null && (typeof w !== typeof ersatz || Array.isArray(w) !== Array.isArray(ersatz))) ? ersatz : w;
    } catch (e) { return ersatz; }
  }
  function schreib(key, wert) {
    try { localStorage.setItem(key, JSON.stringify(wert)); delete ram[key]; return true; }
    catch (e) {
      ram[key] = JSON.stringify(wert);
      if (window.PTTrainerWarnung) window.PTTrainerWarnung('speicher', e);
      return false;
    }
  }
  function rund(x, n) { var f = Math.pow(10, n); return Math.round(x * f) / f; }
  function klemme(x, a, b) { return Math.min(b, Math.max(a, x)); }

  function packe(s) {
    return [s.stufe || 0, Math.round((s.ease || 0) * 100), s.iv, s.faellig, s.wdh, s.patzer, s.note,
            rund(s.S, 3), rund(s.D, 3), s.zuletzt];
  }
  function entpacke(a) {
    var s = { stufe: a[0], ease: a[1] / 100, iv: a[2], faellig: a[3], wdh: a[4], patzer: a[5],
              note: a.length > 6 ? a[6] : null, S: a[7], D: a[8], zuletzt: a[9] };
    return ergaenze(s);
  }
  /** Alte Stände (vor FSRS) kennen S und D nicht: aus Abstand und altem Faktor ableiten. */
  function ergaenze(s) {
    if (!(s.S > 0)) s.S = Math.max(0.5, s.iv || 1);
    if (!(s.D >= 1)) s.D = s.ease ? klemme(8 - (s.ease - 1.5) * 3.85, 1, 10) : 5;
    if (!s.zuletzt && s.faellig) s.zuletzt = plusTage(s.faellig, -(s.iv || 1));
    return s;
  }
  function alleStaende() {
    var roh = lies(STAND_KEY, {}), raus = {};
    for (var k in roh) if (Object.prototype.hasOwnProperty.call(roh, k)) raus[k] = entpacke(roh[k]);
    return raus;
  }
  function schluessel(id, richtung) { return id + '|' + richtung; }

  // ---------------------------------------------------------------- FSRS-6

  var W_START = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
                 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
  function brauchbar(w) {
    return Array.isArray(w) && w.length === 21 && w.every(function (x) { return typeof x === 'number' && isFinite(x) && x >= 0 && x <= 100; }) &&
           w[20] >= 0.1 && w[20] <= 0.8;
  }
  var w = (function () { var g = lies(W_KEY, null); return brauchbar(g) ? g : W_START.slice(); })();

  function faktor() { return Math.pow(0.9, -1 / w[20]) - 1; }
  function behalten(tage, S) { return Math.pow(1 + faktor() * Math.max(0, tage) / S, -w[20]); }
  function abstand(S, ziel) { return S / faktor() * (Math.pow(ziel, -1 / w[20]) - 1); }
  function startD(g) { return w[4] - Math.exp(w[5] * (g - 1)) + 1; }

  /** g: 1 nicht gewusst, 2 mit Mühe, 3 gewusst, 4 mühelos. s = null beim ersten Mal. */
  function fsrs(s, tage, g) {
    if (!s) return { S: Math.max(0.001, w[g - 1]), D: klemme(startD(g), 1, 10) };
    var S = s.S, D = s.D, R = behalten(tage, S), neuS;
    if (tage < 1) {
      var sinc = Math.pow(S, -w[19]) * Math.exp(w[17] * (g - 3 + w[18]));
      if (g >= 2) sinc = Math.max(sinc, 1);
      neuS = S * sinc;
    } else if (g === 1) {
      neuS = Math.min(w[11] * Math.pow(D, -w[12]) * (Math.pow(S + 1, w[13]) - 1) * Math.exp(w[14] * (1 - R)),
                      S / Math.exp(w[17] * w[18]));
    } else {
      neuS = S * (1 + Math.exp(w[8]) * (11 - D) * Math.pow(S, -w[9]) * (Math.exp(w[10] * (1 - R)) - 1) *
                  (g === 2 ? w[15] : 1) * (g === 4 ? w[16] : 1));
    }
    var dD = D + (-w[6] * (g - 3)) * (10 - D) / 9;
    return { S: klemme(neuS, 0.001, 36500), D: klemme(w[7] * startD(4) + (1 - w[7]) * dD, 1, 10) };
  }

  /** Persönliche Gedächtniswerte aus der Datenbank übernehmen. */
  function profil(p) {
    if (p && brauchbar(p.w)) { w = p.w.slice(); schreib(W_KEY, w); return true; }
    return false;
  }

  /**
   * Der nächste Stand nach einer Antwort.
   * opt.bekannt  er hat bei einem neuen Wort "Kenne ich schon" gedrückt
   * opt.leicht   beim ersten Mal sofort gewusst
   * opt.vorherS  Stabilität der Stufe darunter. Wer ein Wort seit Wochen erkennt,
   *              fängt beim Selbersagen nicht bei null an.
   */
  function rechne(stand, note, tag, opt) {
    opt = opt || {};
    var erstes = !stand || !stand.wdh;
    var g = opt.bekannt ? 4 : note === 0 ? 1 : note === 1 ? 2 : (erstes && opt.leicht ? 4 : 3);
    var tage = erstes ? 0 : Math.max(0, tageZwischen(stand.zuletzt, tag));
    var n = fsrs(erstes ? null : stand, tage, g);
    if (erstes && opt.vorherS && note === 2) n.S = Math.max(n.S, opt.vorherS * 0.5);
    if (opt.bekannt) n.S = Math.max(n.S, 30);

    var iv = Math.round(abstand(n.S, BEHALTEN[opt.nutzen] || 0.9));
    if (iv > 7) iv = Math.round(iv * (0.95 + Math.random() * 0.10));   // nicht alles am selben Tag
    if (!isFinite(iv)) iv = 1;
    iv = klemme(iv, 1, IV_MAX);
    // Schon bekannt heißt: Er erkennt es. Ob er es auch selbst sagen kann, wird in den
    // nächsten Wochen verteilt geprüft statt an einem einzigen Tag.
    if (opt.bekannt) iv = 3 + Math.floor(Math.random() * 26);
    return {
      stufe: 0, ease: 0, S: n.S, D: n.D, iv: iv, faellig: plusTage(tag, iv), zuletzt: tag,
      wdh: (erstes ? 0 : stand.wdh) + 1, patzer: (stand ? stand.patzer || 0 : 0) + (note === 0 ? 1 : 0),
      note: note, nochmal: note === 0 || (erstes && note === 1)
    };
  }

  // ---------------------------------------------------------------- Die Treppe je Wort

  /** Welche Stufe ist dran, und ab wann? Liefert { richtung, stand, faellig, neu, vorherS }. */
  function stufe(a, staende) {
    var rs = a.richtungen || ['pt_de'], oben = -1, i;
    for (i = 0; i < rs.length; i++) { var s = staende[schluessel(a.id, rs[i])]; if (s && s.wdh) oben = i; }
    if (oben < 0) return { richtung: rs[0], stand: null, neu: true, faellig: null };
    var st = staende[schluessel(a.id, rs[oben])];
    if (oben + 1 < rs.length && AUFSTIEG[rs[oben]] && st.S >= AUFSTIEG[rs[oben]] && st.note !== 0)
      return { richtung: rs[oben + 1], stand: null, neu: false, vorherS: st.S, basis: st,
               // In der Einstufung Angegebenes bleibt über Wochen verteilt, sonst kämen hundert Wörter auf einmal.
               faellig: st.wdh === 1 && st.S >= 30 ? st.faellig : frueher(st.faellig, plusTage(st.zuletzt, WARTE[rs[oben]])) };
    return { richtung: rs[oben], stand: st, neu: false, faellig: st.faellig, basis: st };
  }

  function frueher(a, b) { return a < b ? a : b; }

  /** Die Fächer. Seine eigene Bewertung entscheidet zuerst, "sitzt" braucht drei Wochen Halt. */
  function fach(stand) {
    if (!stand || !stand.wdh) return 'neu';
    if (stand.note === 0) return 'nicht gut';
    // „Kannte ich schon“ zählt mit, sonst stünde die Zahl nach der Einstufung wochenlang still.
    if (stand.note !== 1 && (stand.wdh > 1 ? stand.iv >= 21 : stand.S >= 30)) return 'sitzt';
    return 'geht so';
  }
  function kartenfach(a, staende) {
    var t = stufe(a, staende);
    return t.neu ? 'neu' : fach(t.basis);
  }
  function patzerVon(a, staende) {
    var n = 0; (a.richtungen || []).forEach(function (r) { var s = staende[schluessel(a.id, r)]; if (s) n += s.patzer || 0; });
    return n;
  }
  function hartnaeckig(a, staende) { return patzerVon(a, staende) >= 4; }
  // Rückstand in Runden, ab dem Neues langsamer kommt oder ganz wartet. Und der feste Anteil für den nächsten Schritt.
  var STAU_HALB = 1.5, STAU_VOLL = 3, SCHRITT = 0.3;

  // ---------------------------------------------------------------- Was heute lohnt

  var vorrang = {};
  function setzeVorrang(liste) {
    vorrang = {};
    (liste || []).forEach(function (v) { if (v && v.id) vorrang[v.id] = heute(Date.parse(v.seit)); });
  }
  /** Offen, solange er das Wort seit der Frage nicht geübt hat. */
  function hatVorrang(id, basis) { return !!vorrang[id] && !(basis && basis.zuletzt >= vorrang[id]); }

  /** So viele neue Aufgaben verträgt er gerade, gemessen an den letzten 60 Wiederholungen. */
  function neuGrenze() {
    var q = lies(QUOTE_KEY, []);
    if (q.length < 20) return { n: NEU_NORMAL, quote: null, platz: 0.3 };
    var r = q.reduce(function (s, x) { return s + x; }, 0) / q.length;
    // platz: so viel einer Runde bleibt für Neues frei, auch wenn viel Altes fällig ist.
    // Sonst käme nach ein paar Wochen gar kein neues Wort mehr dazu.
    return { n: r < 0.75 ? 5 : r < 0.84 ? 10 : r > 0.93 ? 20 : NEU_NORMAL, quote: r,
             platz: r < 0.75 ? 0.15 : r < 0.84 ? 0.25 : r > 0.93 ? 0.4 : 0.3 };
  }

  /** Fehlerquote je Fehlerart, mit Vorsicht bei wenigen Daten. */
  function fehlerquote(art) {
    var f = lies(FEHLER_KEY, {})[art];
    return f ? (f[1] + 1) / (f[0] + 3) : 0.33;
  }
  function schwaeche(a) {
    var m = 0; (a.fehler || []).forEach(function (f) { m = Math.max(m, fehlerquote(f)); });
    return m;
  }

  // ---- Wie weit reicht sein Wortschatz?
  // Jedes Wort hat eine Seltenheit von 0 (ständig) bis 1 (selten). Aus dem, was er beim
  // ersten Mal schon kannte, ergibt sich die Grenze, bis zu der er Wörter meist kennt.
  function seltenheit(a) {
    return klemme(1 - (a.F != null ? a.F : 0.4) + (a.art === 'saetze' ? 0.1 : 0), 0, 1);
  }
  var grenzwert = null;
  function merkeWissen(a, kennt) {
    var b = lies(WISSEN_KEY, []), i = Math.min(9, Math.floor(seltenheit(a) * 10));
    while (b.length < 10) b.push([0, 0]);
    b[i][0]++; if (kennt) b[i][1]++;
    schreib(WISSEN_KEY, b); grenzwert = null;
  }
  function wortgrenze() {
    if (grenzwert != null) return grenzwert;
    var b = lies(WISSEN_KEY, []), best = -Infinity, wo = 0.45;
    for (var t = 0; t <= 1.2; t += 0.02) {
      var l = -Math.pow((t - 0.45) / 0.2, 2) / 2;           // Startannahme: A2 bis B1
      for (var i = 0; i < b.length; i++) {
        var p = 1 / (1 + Math.exp(-7 * (t - (i + 0.5) / 10)));
        l += b[i][1] * Math.log(p) + (b[i][0] - b[i][1]) * Math.log(1 - p);
      }
      if (l > best) { best = l; wo = t; }
    }
    return (grenzwert = wo);
  }
  function kenntWohl(a) { return 1 / (1 + Math.exp(-7 * (wortgrenze() - seltenheit(a)))); }

  var stundenRang = {};     // Datum der Stunde → 0 für die neueste, 1 für die davor …
  function rangiere(aufgaben) {
    var t = {}; aufgaben.forEach(function (a) { if (a.klasse) t[a.klasse] = 1; });
    stundenRang = {}; Object.keys(t).sort().reverse().forEach(function (k, i) { stundenRang[k] = i; });
  }

  // ---- Grammatikblöcke
  // Wie weit ein Block ist: 20 Aufgaben, die er selbst geschrieben hat und die gut zehn Tage
  // halten, sind 100 Prozent. Nur angetippt zählt höchstens ein Drittel, wiedererkennen ist kein Können.
  // Kommt ganz aus dem Lernstand und stimmt deshalb auf jedem Gerät.
  function bloecke(aufgaben, staende) {
    var m = {}; staende = staende || alleStaende();
    aufgaben.forEach(function (a) {
      if (!a.g) return;
      var b = m[a.g] || (m[a.g] = { gesamt: 0, gesehen: 0, gut: 0, punkte: 0 });
      b.gesamt++;
      var t = stufe(a, staende);
      if (t.neu) return;
      b.gesehen++;
      var getippt = t.stand ? t.richtung !== 'wahl' : false;      // ohne eigenen Stand ist die Stufe erst an der Reihe
      if (t.basis.note !== 0) { b.gut++; b.punkte += getippt ? Math.min(1, (t.basis.S + 4) / 10) : Math.min(0.35, t.basis.S / 10); }
    });
    for (var g in m) m[g].anteil = Math.min(1, m[g].punkte / Math.min(20, m[g].gesamt));
    return m;
  }
  // Ausgangslage je Block in Prozent richtig. Der Einstufungstest überschreibt sie.
  var LAGE = { 'perf-unreg': 20, 'perf-reg': 25, 'pronomen': 30, 'kontra': 40, 'artikel': 42, 'porpara': 52, 'pres-unreg': 38,
               'zeit': 55, 'verbprap': 58, 'imperfeito': 46, 'hoeflich': 44, 'serestar': 85 };
  var lage = {};
  function setzeLage(l) { lage = l || {}; }
  function lageVon(g) { return lage[g] != null ? lage[g] : LAGE[g]; }
  /** Die Blöcke in der Reihenfolge, in der sie ihm am meisten bringen. */
  function folge() {
    return Object.keys(LAGE).sort(function (x, y) { return lageVon(x) - lageVon(y) || LAGE[x] - LAGE[y]; });
  }
  // Ab hier rückt der nächste Block nach. Bei 0,6 kamen in 60 Tagen nur vier von zwölf Blöcken dran.
  var GENUG = 0.25;
  function fokus(aufgaben, b) {
    b = b || bloecke(aufgaben); var f = folge().filter(function (g) { return b[g]; });
    return f.filter(function (g) { return b[g].anteil < GENUG; })[0] || f.sort(function (x, y) { return b[x].anteil - b[y].anteil; })[0] || null;
  }

  // Was man leicht verwechselt, wird gemischt geübt, sobald der Block einmal eingeführt ist. Wer nur eine
  // Zeit am Stück übt, muss nie entscheiden, welche passt (Pan u. a. 2019 und 2024: gemischt deutlich besser).
  var ZEITEN = ['perf-unreg', 'perf-reg', 'pres-unreg', 'imperfeito', 'zeit'], KLEINE = ['kontra', 'artikel', 'porpara', 'verbprap'], EINGEFUEHRT = 12;
  function verwandt(g) { return ZEITEN.indexOf(g) >= 0 ? ZEITEN : KLEINE.indexOf(g) >= 0 ? KLEINE : []; }
  /** Der zweite Schwerpunkt der Tagesrunde: bei Zeiten zuerst die Wahl zwischen den Zeiten. */
  function partner(aufgaben, b, g) {
    if (!g || !b[g] || b[g].gesehen < EINGEFUEHRT) return null;
    if (ZEITEN.indexOf(g) >= 0 && g !== 'zeit' && b.zeit && b.zeit.anteil < 0.6) return 'zeit';
    return folge().filter(function (x) { return x !== g && b[x] && b[x].anteil < 0.6; })[0] || null;
  }

  function neuWert(a, tag) {
    if (a.g) return 1 - (a.gi || 0) / 1000;      // im Block zählt die Reihenfolge: erst Sätze, dann einzelne Formen
    var nutzen = a.nutzen != null ? a.nutzen : 1, frisch = 0;
    if (a.klasse) frisch = 1 / (1 + (stundenRang[a.klasse] || 0) / 4);
    if (a.quelle === 'frage') frisch = 1;
    var gram = a.art === 'grammatik';
    return 0.45 * nutzen / 2 + 0.25 * (a.F || 0) + 0.25 * frisch + (gram ? 0.15 * schwaeche(a) : 0) -
           (gram ? 0 : Math.max(0, kenntWohl(a) - 0.4)) +
           // Frisch gefragt: gehört in die nächste Runde, solange die Situation noch im Kopf ist.
           (a.quelle === 'frage' && a.neu_am && tageZwischen(a.neu_am, tag) <= 30 ? 1.5 : 0) +
           (lies(WUNSCH_KEY, {})[a.id] ? 1 : 0) + (hatVorrang(a.id, null) ? 2 : 0);
  }

  /**
   * Zwölf Wörter für die Einstufung. Ohne Filter liegen sie rund um seine vermutete
   * Grenze, von „kennt er fast sicher“ bis „eher nicht“. Mit Thema oder Stunde kommen
   * die nützlichsten zuerst, damit er einen Bereich zügig durchgehen kann.
   */
  function einstufung(aufgaben, opt) {
    var staende = alleStaende(), raus = lies(RAUS_KEY, {}), wunsch = lies(WUNSCH_KEY, {}), eng = opt && (opt.thema || opt.klasse || opt.ids || opt.art);
    var l = aufgaben.filter(function (a) {
      return (a.richtungen || [])[0] === 'pt_de' && a.art !== 'grammatik' && !raus[a.id] && !wunsch[a.id] && passt(a, opt || {}) && !a.g &&
             stufe(a, staende).neu && (eng || (a.art !== 'saetze' && a.nutzen !== 0));
    });
    if (eng) {
      rangiere(aufgaben); var tag = heute();
      return l.map(function (a) { return [neuWert(a, tag) + Math.max(0, kenntWohl(a) - 0.4), a]; })
        .sort(function (x, y) { return y[0] - x[0]; }).slice(0, 12).map(function (x) { return x[1]; });
    }
    mische(l);
    var ziele = [0.92, 0.85, 0.78, 0.7, 0.62, 0.55, 0.48, 0.4, 0.33, 0.26, 0.2, 0.14], w = [];
    ziele.forEach(function (z) {
      var b = -1, d = 9;
      for (var i = 0; i < l.length; i++) { var x = Math.abs(kenntWohl(l[i]) - z); if (x < d - 0.02) { d = x; b = i; } }
      if (b >= 0) w.push(l.splice(b, 1)[0]);
    });
    mische(w);
    return w;
  }
  /** Ergebnis eines Bildschirms: was er kennt, gilt als erkannt, der Rest kommt als Nächstes. */
  function eingestuft(liste, unbekannt) {
    var wunsch = lies(WUNSCH_KEY, {});
    liste.forEach(function (a) {
      if (!unbekannt[a.id]) return antwort(a, 'pt_de', 2, { bekannt: true, einstufung: true });
      wunsch[a.id] = heute(); merkeWissen(a, false);
      if (window.PTVokabelSync) PTVokabelSync.merke({ aufgabe_id: a.id, pt: a.pt, de: a.de, paket: a.paket, richtung: 'wunsch', note: null });
    });
    // antwort() hat die Liste zwischendurch selbst geändert, deshalb zusammenführen.
    var jetzt = lies(WUNSCH_KEY, {}); for (var k in wunsch) if (unbekannt[k]) jetzt[k] = wunsch[k];
    schreib(WUNSCH_KEY, jetzt);
  }
  /** Einstufung abgeschlossen. Gilt auf jedem Gerät. */
  function geprueft(setzen) {
    if (setzen) {
      schreib(CHECK_KEY, heute());
      if (window.PTVokabelSync) PTVokabelSync.merke({ aufgabe_id: 'einstufung', richtung: 'check', note: null });
    }
    try { return localStorage.getItem(CHECK_KEY); } catch (e) { return null; }
  }

  function passt(a, opt) {
    if (opt.paket && opt.paket !== 'alle' && a.paket !== opt.paket) return false;
    if (opt.thema && a.thema !== opt.thema) return false;
    if (opt.klasse && a.klasse !== opt.klasse) return false;
    if (opt.g && a.g !== opt.g) return false;
    if (opt.ids && opt.ids.indexOf(a.id) < 0) return false;
    var art = opt.art;
    if (art === 'woerter') return (a.richtungen || [])[0] === 'pt_de';
    if (!art || art === 'alle' || art === 'heute' || art === 'thema' || art === 'stunde' || art === 'paket' || art === 'block') return true;
    if (art === 'stunden') return !!a.klasse;
    if (art === 'fragen') return a.quelle === 'frage';
    return a.art === art;
  }

  /**
   * Stellt eine Runde zusammen. art 'heute' ist die kluge Mischung: Vorrang, dann
   * Fälliges nach Dringlichkeit, höchstens ein Viertel Grammatik und Formen, dann
   * Neues aus wechselnden Themen.
   */
  function sitzung(aufgaben, opt) {
    opt = opt || {};
    var tag = opt.tag || heute(), ziel = opt.ziel || optionen().ziel || ZIEL;
    var staende = alleStaende(), raus = lies(RAUS_KEY, {}), mix = opt.art === 'heute' || opt.art === 'woerter', eng = !!(opt.g || opt.ids);
    var faellig = [], neu = [], spaeter = [];
    rangiere(aufgaben);
    var bl = opt.art === 'heute' || opt.g ? bloecke(aufgaben, staende) : null;
    var schwerpunkt = opt.art === 'heute' ? fokus(aufgaben, bl) : null, zweiter = schwerpunkt ? partner(aufgaben, bl, schwerpunkt) : null;
    // Eine Blockrunde mischt Verwandtes unter, sobald der Block eingeführt ist.
    var dazu = opt.g && bl[opt.g] && bl[opt.g].gesehen >= EINGEFUEHRT ? verwandt(opt.g) : [], misch = [];

    aufgaben.forEach(function (a) {
      if (raus[a.id]) return;
      if (!passt(a, opt)) {
        if (a.g && a.g !== opt.g && dazu.indexOf(a.g) >= 0) {
          var m = stufe(a, staende); if (m.neu && a.g !== 'zeit') return;
          misch.push({ aufgabe: a, richtung: m.neu || m.stand ? m.richtung : a.richtungen[TREPPE[m.richtung] - 1] || m.richtung, stand: m.stand || m.basis || null, neu: m.neu,
                       wert: m.neu ? 0.5 - (a.gi || 0) / 1000 : 1 - behalten(Math.max(0, tageZwischen(m.basis.zuletzt, tag)), m.basis.S) + (m.faellig <= tag ? 1 : 0) });
        }
        return;
      }
      var t = stufe(a, staende);
      // Neue Grammatik kommt in der Tagesrunde nur aus dem Schwerpunkt, Regelkarten gar nicht.
      if (mix && t.neu && istGrammatik({ aufgabe: a }) && (!a.g || (a.g !== schwerpunkt && a.g !== zweiter))) return;
      var e = { aufgabe: a, richtung: t.richtung, stand: t.stand, vorherS: t.vorherS };
      if (t.neu) { e.wert = neuWert(a, tag); neu.push(e); return; }
      var v = hatVorrang(a.id, t.basis);
      if (!v && t.faellig > tag) {
        if (eng) spaeter.push({ aufgabe: a, richtung: t.stand ? t.richtung : a.richtungen[TREPPE[t.richtung] - 1] || t.richtung, stand: t.basis, R: behalten(Math.max(0, tageZwischen(t.basis.zuletzt, tag)), t.basis.S) });
        return;
      }
      // Was sechsmal danebenging und immer noch nicht hält, bekommt vier Tage Pause statt eines Platzes in jeder Runde,
      // nach zwölf Fehlern acht Tage, höchstens zwei Wochen.
      var daneben = patzerVon(a, staende); e.hart = !v && t.basis.S < 4 && daneben >= 6;
      if (mix && e.hart && tageZwischen(t.basis.zuletzt, tag) < Math.min(14, 4 * Math.floor(daneben / 6))) return;
      e.wartet = tageZwischen(t.faellig, tag); e.aufstieg = !t.stand && !a.g;
      var R = behalten(Math.max(0, tageZwischen(t.basis.zuletzt, tag)), t.basis.S);
      var nutzen = a.nutzen != null ? a.nutzen : 1;
      e.R = R;
      // Der Schritt zur nächsten Stufe zählt wie etwas halb Vergessenes, sonst schiebt ihn der Rest vor sich her.
      e.wert = Math.max(1 - R, t.stand ? 0 : 0.25) * (0.6 + 0.2 * nutzen) * (1 + schwaeche(a) * 0.3) + (v ? 2 : 0);
      faellig.push(e);
    });

    var nachWert = function (x, y) { return y.wert - x.wert; };
    faellig.sort(nachWert);
    // Je Verb höchstens eine Formaufgabe in der Runde, sonst steht die Lösung schon in der Erklärung davor.
    var verben = {};
    function verbVon(e) { return e.aufgabe.g || e.aufgabe.art === 'formen' ? e.aufgabe.v || e.aufgabe.verb || '' : ''; }
    function frisch(e) { var v = verbVon(e); if (!v) return true; if (verben[v]) return false; verben[v] = 1; return true; }
    var hart = 0, HART_MAX = mix ? 3 : Infinity, stau = faellig.length / ziel;
    var grammatikMax = mix ? Math.max(2, Math.round(ziel / 3)) : Infinity, grammatik = 0;
    function istGrammatik(e) { return !!e.aufgabe.g || e.aufgabe.art === 'formen' || e.aufgabe.art === 'grammatik'; }
    function nimm(liste, max) {
      var g = [];
      for (var i = 0; i < liste.length && g.length < max; i++) {
        if (istGrammatik(liste[i]) && grammatik >= grammatikMax) continue;
        if (g.indexOf(liste[i]) >= 0 || liste[i].drin) continue;
        if (liste[i].hart && hart >= HART_MAX) continue;
        if (!frisch(liste[i])) continue;
        if (liste[i].hart) hart++;
        liste[i].drin = true;
        if (istGrammatik(liste[i])) grammatik++;
        g.push(liste[i]);
      }
      return g;
    }
    // Selbst Gewünschtes kommt auch dann, wenn für heute schon genug Neues dran war: bis zu drei je Runde.
    var gefragt = mix ? neu.filter(function (e) { return e.wert >= 1.5; }).length : 0;
    var g0 = neuGrenze(), offenNeu = Math.max(Math.min(3, gefragt), g0.n - (lies(TAG_KEY, {})[tag] || 0));
    // Staut sich viel an, geht Festigen vor. Ab drei Runden Rückstand kommt nur noch selbst Gewünschtes neu dazu.
    if (mix && !opt.nurNeu && stau > STAU_VOLL) offenNeu = Math.min(3, gefragt);
    var anteil = stau > STAU_HALB ? Math.min(g0.platz, 0.15) : g0.platz;
    var frei = mix ? Math.min(Math.round(ziel * anteil), offenNeu, neu.length) : 0;
    // Ein Teil der Runde gehört dem nächsten Schritt: zum ersten Mal selbst sagen, zum ersten Mal im Satz.
    // Ohne festen Platz bleiben neue Wörter beim Erkennen stecken, sobald sich Aufgaben anstauen.
    var schritt = mix && !opt.nurNeu ? nimm(faellig.filter(function (e) { return e.aufstieg; }).sort(function (x, y) { return y.wartet - x.wartet; }), Math.round(ziel * SCHRITT)) : [];
    var liste = opt.nurNeu ? [] : schritt.concat(nimm(faellig, ziel - frei - schritt.length));

    // Neues füllt auf. Bei einem ausdrücklich gewählten Thema darf er mehr neue Wörter
    // sehen als im Tagesmix, er hat sie ja selbst verlangt.
    var platz = ziel - liste.length, grenze = offenNeu;
    var darf = opt.nurNeu || eng || (!mix && (opt.thema || opt.klasse)) ? platz : Math.max(0, Math.min(platz, grenze));
    if (darf > 0) {
      // Frisch Gefragtes zuerst, vor allem anderen Neuen.
      neu.sort(nachWert);
      // Wörter und Sätze im Wechsel, sonst kämen bei einem Wunsch zuerst lauter ganze Sätze.
      var oben = neu.filter(function (e) { return e.wert >= 1.5; }), kurz = oben.filter(function (e) { return e.aufgabe.art !== 'saetze'; }), lang = oben.filter(function (e) { return e.aufgabe.art === 'saetze'; });
      oben = []; while (kurz.length || lang.length) { if (kurz.length) oben.push(kurz.shift()); if (kurz.length) oben.push(kurz.shift()); if (lang.length) oben.push(lang.shift()); }
      if (mix) oben.slice(0, Math.min(darf, 5)).forEach(function (e) {
        liste.push(e); darf--; neu.splice(neu.indexOf(e), 1);
      });
      // Themen abwechseln: Jedes schon gewählte Thema macht das nächste Wort daraus etwas billiger.
      // Höchstens ein Viertel des Neuen sind ganze Sätze, der Rest Wörter und Wendungen.
      var saetzeMax = mix ? Math.ceil(darf / 4) : Infinity, saetze = 0;
      // Ein Drittel des Neuen stammt aus seinen Stunden mit Paulo, die neueste zuerst.
      var stundenZiel = mix ? Math.round(darf / 3) : 0, ausStunden = 0;
      var drin = {}; liste.forEach(function (e) { drin[e.aufgabe.pt] = 1; });
      var jeThema = {}, kand = neu.sort(nachWert).slice(0, mix ? 900 : 400);
      // Neues aus dem Schwerpunkt gehört in jede Tagesrunde, aber höchstens ein Drittel des Neuen: Wörter sollen auch dazukommen.
      if (opt.art === 'heute' && grammatik < grammatikMax) {
        var ng = neu.filter(istGrammatik).sort(nachWert), eins = ng.filter(function (e) { return e.aufgabe.g === schwerpunkt; }), zwei = ng.filter(function (e) { return e.aufgabe.g === zweiter; });
        var unbenutzt = function (l) { var da = {}; return l.filter(function (e) { var v = verbVon(e); if (!v) return true; if (verben[v] || da[v]) return false; da[v] = 1; return true; }); };
        eins = unbenutzt(eins); zwei = unbenutzt(zwei);
        [zwei[0], eins[0], eins[1], zwei[1], eins[2]].filter(Boolean).filter(frisch)
          .slice(0, Math.min(Math.ceil(darf / 3), 3, grammatikMax - grammatik)).forEach(function (e) {
            liste.push(e); grammatik++; darf--; var k = kand.indexOf(e); if (k >= 0) kand.splice(k, 1);
          });
      }
      while (darf > 0 && kand.length) {
        var best = -1, wert = -1;
        for (var i = 0; i < kand.length; i++) {
          var e = kand[i];
          if (mix && istGrammatik(e)) continue;
          if (e.aufgabe.art === 'saetze' && saetze >= saetzeMax && e.wert < 2) continue;
          if (!eng && drin[e.aufgabe.pt]) continue;          // „foi“ gibt es von ser und von ir
          var x = e.wert - (mix ? 0.12 * (jeThema[e.aufgabe.thema || e.aufgabe.art] || 0) : 0) +
                  (e.aufgabe.klasse && ausStunden < stundenZiel ? 0.3 : 0) - (verben[verbVon(e)] ? 0.45 : 0);
          if (x > wert) { wert = x; best = i; }
        }
        if (best < 0) break;
        var g = kand.splice(best, 1)[0]; frisch(g);
        if (istGrammatik(g)) grammatik++;
        if (g.aufgabe.art === 'saetze') saetze++;
        if (g.aufgabe.klasse) ausStunden++;
        drin[g.aufgabe.pt] = 1;
        var th = g.aufgabe.thema || g.aufgabe.art;
        jeThema[th] = (jeThema[th] || 0) + 1;
        liste.push(g); darf--;
      }
    }
    // Päckchen und Grammatikblock sagen nie „nichts dran“: Dann kommt das dazu, was am ehesten wackelt.
    if (eng && !opt.nurNeu && liste.length < Math.min(ziel, 8)) {
      spaeter.sort(function (x, y) { return x.R - y.R; });
      liste = liste.concat(spaeter.slice(0, Math.min(ziel, 12) - liste.length));
    }
    if (misch.length) {
      misch = misch.sort(nachWert).filter(frisch);
      liste = liste.slice(0, Math.max(ziel - Math.round(ziel / 3), ziel - misch.length)).concat(misch.slice(0, Math.round(ziel / 3)));
    }
    mische(liste);
    // Zum Ankommen zuerst etwas, das er wahrscheinlich weiß.
    liste.sort(function (x, y) { return (y === leichtestes(liste) ? 1 : 0) - (x === leichtestes(liste) ? 1 : 0); });
    return liste;
  }
  function leichtestes(l) {
    var b = null; l.forEach(function (e) { if (e.R != null && (!b || e.R > b.R)) b = e; }); return b;
  }
  function mische(l) {
    for (var i = l.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)); var t = l[i]; l[i] = l[j]; l[j] = t;
    }
  }

  // ---------------------------------------------------------------- Antworten

  function zaehleTag(key, tag) {
    var t = lies(key, {}); t[tag] = (t[tag] || 0) + 1;
    var k = Object.keys(t).sort(); while (k.length > 400) delete t[k.shift()];
    schreib(key, t);
  }

  /** Eine Antwort verbuchen. Schreibt SOFORT: lokal und in die Warteschlange für die Cloud. */
  function antwort(a, richtung, note, extra) {
    extra = extra || {};
    var tag = heute(), roh = lies(STAND_KEY, {}), k = schluessel(a.id, richtung);
    var alt = roh[k] ? entpacke(roh[k]) : null, erstes = !alt || !alt.wdh;
    var neuStand = rechne(alt, note, tag, { bekannt: extra.bekannt, leicht: extra.leicht, vorherS: extra.vorherS, nutzen: a.nutzen });
    roh[k] = packe(neuStand);
    schreib(STAND_KEY, roh);

    if (!extra.einstufung) zaehleTag(AKTIV_KEY, tag);
    if (erstes && richtung === 'pt_de' && !extra.vorherS) {
      merkeWissen(a, !!extra.bekannt || note === 2);
      var wu = lies(WUNSCH_KEY, {}); if (wu[a.id]) { delete wu[a.id]; schreib(WUNSCH_KEY, wu); }
    }
    if (erstes && !extra.vorherS && !extra.bekannt) zaehleTag(TAG_KEY, tag);
    if (!erstes && alt.zuletzt !== tag) {
      var q = lies(QUOTE_KEY, []); q.push(note === 0 ? 0 : 1); schreib(QUOTE_KEY, q.slice(-60));
    }
    if ((a.fehler || []).length) {
      var f = lies(FEHLER_KEY, {});
      a.fehler.forEach(function (x) {
        var v = f[x] || [0, 0]; f[x] = [rund(v[0] * 0.95 + 1, 3), rund(v[1] * 0.95 + (note === 0 ? 1 : 0), 3)];
      });
      schreib(FEHLER_KEY, f);
    }
    if (window.PTTest && extra.quelle !== 'test') { try { PTTest.zaehle(tag); } catch (e) {} }

    if (window.PTVokabelSync) {
      window.PTVokabelSync.merke({
        aufgabe_id: a.id, pt: a.pt, de: a.de, paket: a.paket, richtung: richtung, note: note,
        antwort: extra.antwort != null ? String(extra.antwort) : null,
        richtig: extra.richtig != null ? !!extra.richtig : null,
        ms: extra.ms ? Math.round(extra.ms) : null,
        wdh: neuStand.wdh, intervall: neuStand.iv, faellig: neuStand.faellig,
        stabil: rund(neuStand.S, 3), schwer: rund(neuStand.D, 3)
      });
    }
    return neuStand;
  }

  /**
   * Schon geprüft, aber noch nicht „Weiter“ getippt: Die Antwort liegt so lange hier. Schließt er
   * die App genau jetzt, wird sie beim nächsten Öffnen verbucht. Ohne Argument: nichts mehr offen.
   */
  function vormerken(o) {
    if (!o) { try { localStorage.removeItem(OFFEN_KEY); } catch (e) {} return; }
    var a = o.aufgabe, k = {};
    ['id', 'pt', 'de', 'paket', 'nutzen', 'fehler', 'F', 'art'].forEach(function (f) { k[f] = a[f]; });
    schreib(OFFEN_KEY, { a: k, richtung: o.richtung, note: o.note, extra: o.extra });
  }
  function nachholen() {
    var o = lies(OFFEN_KEY, null); vormerken(null);
    if (!(o && o.a && o.a.id && o.richtung && o.note != null)) return;
    antwort(o.a, o.richtung, o.note, o.extra);
    // Die offene Runde macht danach bei der nächsten Karte weiter und fragt diese nicht noch einmal.
    var r = lies('pt_vokabel_runde', null), k = r && r.aufgaben && r.aufgaben[r.pos];
    if (!k || k[0] !== o.a.id || k[1] !== o.richtung) return;
    r.pos++; r.beantwortet = (r.beantwortet || 0) + 1;
    if (!k[2] && r.bilanz) r.bilanz[o.note] = (r.bilanz[o.note] || 0) + 1;
    schreib('pt_vokabel_runde', r);
  }

  /** "Diese Karte ist Quatsch": sofort weg, und der Nachtlauf sieht sie sich an. */
  function melde(a) {
    var r = lies(RAUS_KEY, {}); r[a.id] = heute(); schreib(RAUS_KEY, r);
    if (window.PTVokabelSync) PTVokabelSync.merke({ aufgabe_id: a.id, pt: a.pt, de: a.de, paket: a.paket, richtung: 'meldung', note: null, antwort: 'raus' });
  }

  // ---------------------------------------------------------------- Überblick

  function uebersicht(aufgaben) {
    var tag = heute(), staende = alleStaende(), raus = lies(RAUS_KEY, {});
    var z = { neu: 0, 'nicht gut': 0, 'geht so': 0, 'sitzt': 0, gesehen: 0, faellig: 0, gesamt: 0 };
    var themen = {}, gruppen = {}, stunden = {}, w = { sitzt: 0, 'geht so': 0, 'nicht gut': 0, neu: 0 };
    function zu(m, k, f) {
      var t = m[k] || (m[k] = { gesamt: 0, gesehen: 0, sitzt: 0, hakt: 0 });
      t.gesamt++; if (f !== 'neu') t.gesehen++; if (f === 'sitzt') t.sitzt++; if (f === 'nicht gut') t.hakt++;
    }
    aufgaben.forEach(function (a) {
      if (raus[a.id]) return;
      var t = stufe(a, staende), f = t.neu ? 'neu' : fach(t.basis);
      z.gesamt++; z[f]++;
      if (!t.neu) { z.gesehen++; if (t.faellig <= tag) z.faellig++; }
      if ((a.richtungen || [])[0] === 'pt_de') { w[f]++; if (a.thema) zu(themen, a.thema, f); }
      zu(gruppen, a.art, f);
      if (a.klasse) { zu(gruppen, 'stunden', f); zu(stunden, a.klasse, f); }
      if (a.quelle === 'frage') zu(gruppen, 'fragen', f);
    });
    return { woerter: w, zahlen: z, themen: themen, gruppen: gruppen, stunden: stunden, heuteNeu: lies(TAG_KEY, {})[tag] || 0,
             heute: lies(AKTIV_KEY, {})[tag] || 0, serie: serie(tag), tag: tag, neu: neuGrenze() };
  }

  function serie(tag) {
    var a = lies(AKTIV_KEY, {}), b = lies(TAG_KEY, {}), n = 0, t = tag;
    function da(x) { return a[x] || b[x]; }
    if (!da(t)) t = plusTage(t, -1);          // heute noch nichts gemacht: gestern zählt
    while (da(t)) { n++; t = plusTage(t, -1); }
    return n;
  }

  function optionen(patch) {
    var o = lies(OPT_KEY, { ziel: ZIEL, art: 'heute' });
    if (o.tippen == null) o.tippen = true;
    if (o.hoeren == null) o.hoeren = true;
    if (patch) { for (var k in patch) o[k] = patch[k]; schreib(OPT_KEY, o); }
    return o;
  }

  /** Stand aus der Cloud übernehmen, wenn dort ein neuerer steht (zweites Gerät). */
  function uebernehme(zeilen) {
    var roh = lies(STAND_KEY, {}), raus = lies(RAUS_KEY, {}), geaendert = 0, weg = 0;
    var wunsch = lies(WUNSCH_KEY, {}), offen = [], tage = {};
    for (var i = 0; i < zeilen.length; i++) {
      var z = zeilen[i];
      if (z.richtung === 'meldung') { if (!raus[z.aufgabe_id]) { raus[z.aufgabe_id] = heute(); weg++; } continue; }
      if (z.richtung === 'wunsch') { offen.push(z); continue; }
      if (z.richtung === 'check') { if (!geprueft()) { schreib(CHECK_KEY, heute(Date.parse(z.client_ts))); weg++; } continue; }
      if (!z.aufgabe_id || z.intervall == null || !z.faellig) continue;
      var eingestuft = (z.wdh || 1) === 1 && +z.stabil >= 30;      // nur angetippt, nicht geübt
      var k = schluessel(z.aufgabe_id, z.richtung || 'pt_de');
      var fern = ergaenze({ stufe: 0, ease: z.stabil ? 0 : (+z.faktor || 0), iv: z.intervall,
                   faellig: String(z.faellig).slice(0, 10), wdh: z.wdh || 1, patzer: 0,
                   note: z.note != null ? z.note : null, S: +z.stabil || 0, D: +z.schwer || 0 });
      var hier = roh[k] ? entpacke(roh[k]) : null;
      if (hier) fern.patzer = hier.patzer;
      if (!eingestuft) tage[fern.zuletzt] = (tage[fern.zuletzt] || 0) + 1;
      // Der neuere Stand gewinnt, am selben Tag der mit mehr Antworten.
      if (!hier || fern.zuletzt > hier.zuletzt || (fern.zuletzt === hier.zuletzt && fern.wdh > hier.wdh)) { roh[k] = packe(fern); geaendert++; }
    }
    // In der Einstufung als unbekannt angetippt und seitdem auf keinem Gerät geübt.
    offen.forEach(function (z) {
      if (!roh[schluessel(z.aufgabe_id, 'pt_de')] && !wunsch[z.aufgabe_id]) { wunsch[z.aufgabe_id] = heute(Date.parse(z.client_ts)); weg++; }
    });
    if (offen.length) schreib(WUNSCH_KEY, wunsch);
    // Übungstage, die auf dem anderen Gerät lagen.
    var aktiv = lies(AKTIV_KEY, {}), mehr = false;
    for (var t in tage) if (tage[t] > (aktiv[t] || 0)) { aktiv[t] = tage[t]; mehr = true; }
    if (mehr) schreib(AKTIV_KEY, aktiv);
    if (geaendert) schreib(STAND_KEY, roh);
    if (weg) schreib(RAUS_KEY, raus);
    return geaendert + weg;
  }

  function zuruecksetzen() {
    [CHECK_KEY, OFFEN_KEY, STAND_KEY, TAG_KEY, AKTIV_KEY, QUOTE_KEY, FEHLER_KEY, WISSEN_KEY, WUNSCH_KEY].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
  }

  window.PTSrs = {
    vormerken: vormerken, nachholen: nachholen, geprueft: geprueft,
    sitzung: sitzung, antwort: antwort, einstufung: einstufung, eingestuft: eingestuft, kenntWohl: kenntWohl, uebersicht: uebersicht, optionen: optionen, melde: melde,
    fach: fach, kartenfach: kartenfach, stufe: stufe, hartnaeckig: hartnaeckig, vorrang: setzeVorrang, profil: profil,
    rechne: rechne, fsrs: fsrs, behalten: behalten, abstand: abstand,
    bloecke: bloecke, fokus: fokus, folge: folge, lage: setzeLage, lageVon: lageVon, tage: function () { return lies(AKTIV_KEY, {}); },
    heute: heute, plusTage: plusTage, tageZwischen: tageZwischen,
    staende: alleStaende, uebernehme: uebernehme, zuruecksetzen: zuruecksetzen,
    KONSTANTEN: { ZIEL: ZIEL, NEU_NORMAL: NEU_NORMAL, AUFSTIEG: AUFSTIEG, TREPPE: TREPPE, W: W_START }
  };

  // Lag noch eine geprüfte Antwort bereit? Erst verbuchen, wenn alle Skripte da sind.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nachholen); else nachholen();
})();
