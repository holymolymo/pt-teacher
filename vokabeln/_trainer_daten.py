#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Baut die Datendatei für den Vokabeltrainer in der App: ../daten/trainer.json

Quellen
  1. die neun Karten-Pakete (vokabeln-*.csv)
  2. die Verb-Datenbank (_verben.py) für die Konjugations-Aufgaben
  3. _haeufigkeit.txt — 50.000 Wortformen aus Untertiteln, EUROPÄISCHES Portugiesisch
     (OpenSubtitles 2018, Liste "pt"; nachgeprüft: telemóvel Rang 873, celular 8162)

Wie die Reihenfolge zustande kommt
----------------------------------
Nicht über Ränge, sondern über den Zipf-Wert, weil Ränge nicht linear sind:
zwischen Rang 100 und 200 liegen Welten, zwischen 5000 und 5100 nichts.

    zipf(w) = log10(Vorkommen) + 0,6735          (Korpus: 212.103.058 Token)
    F       = clamp((zipf − 3,0) / 3,5, 0, 1)    Häufigkeitspunkte

Der Deckel bei zipf 6,5 ist Absicht: darüber stehen nur noch Funktionswörter,
die Moritz längst kann, dort lohnt keine weitere Unterscheidung.

Wie aggregiert wird, hängt vom Kartentyp ab:
    LEXEM  ein Wort              → sein eigener Wert
    CHUNK  zwei bis drei Wörter  → das seltenste Inhaltswort entscheidet
    SATZ   vier und mehr         → max(Median der Inhaltswörter, Anker)
           Das max ist wichtig: ein einziges seltenes Wort darf einen Satz,
           der eine häufige Regel zeigt, nicht nach hinten versenken.
    REGEL  "embora + Konjunktiv" → aus der Häufigkeit des Phänomens, nie aus
           den Wörtern des Beispiels

Der Endwert einer Aufgabe ist nicht die Häufigkeit allein:

    W = 0,50 × F  +  0,35 × G  +  0,15 × A

    G  Diagnosebindung: übt die Aufgabe einen seiner belegten Dauerfehler
    A  Aktualität: war das Thema gerade im Unterricht

W steuert NUR, in welcher Reihenfolge neue Aufgaben eingeführt werden.
Seit 22.12.2026 wählt js/srs.js neue Wörter nach Nutzen, Häufigkeit (F), Frische und
seinen Schwächen aus. Die Wiederholungsabstände kommen allein aus seinen Antworten.

Aufruf:  python3 _trainer_daten.py
"""

import csv, json, math, os, re, statistics, sys

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, '..', 'daten', 'trainer.json')
FREQ = os.path.join(HIER, '_haeufigkeit.txt')

PAKETE = ['scharniere', 'konjugation', 'verben', 'nomen', 'adjektive',
          'redewendungen', 'grammatik', 'fragen', 'umgangssprache']

GRUND = 'grundwortschatz'

ZIPF_MIN, ZIPF_SPANNE, ZIPF_UNBEKANNT = 3.0, 3.5, 2.50

# Wörter, die bei der Aggregation nicht zählen. Sie sind überall häufig und
# würden jeden Mehrwort-Eintrag gleich aussehen lassen.
FUNKTIONSWOERTER = set("""o a os as um uma uns umas de do da dos das em no na nos nas
e que se para por com à ao aos às não é eu tu ele ela nós eles elas me te lhe lhes
mais muito já ser estar ter o's""".split())

# Deutsche Metasprache auf der portugiesischen Seite. Ein Treffer heißt: Regelkarte.
META = set("""vergangenheit gegenwart erzählvergangenheit grundform infinitiv konjunktiv
partizip würde-form standardstellung endung person plural singular artikel inf statt
nach vor wann wie formen alle fünf""".split())

# Anker: das unveränderliche Wort einer Konstruktion. Daraus kommt der Wert der
# Regel- und Satzkarten, statt aus den zufälligen Wörtern des Beispiels.
ANKER = ['embora', 'mesmo que', 'talvez', 'espero que', 'antes de', 'depois de',
         'assim que', 'logo que', 'se calhar', 'pelo menos', 'ter de', 'ter que',
         'estar a', 'acabar de', 'deixar de', 'começar a', 'continuar a', 'andar a',
         'costumava', 'ontem', 'anteontem', 'antigamente', 'normalmente', 'sempre',
         'nunca', 'já', 'ainda', 'por', 'para', 'desde', 'há', 'enquanto', 'quando',
         'porque', 'apesar de', 'em vez de', 'a não ser que', 'até que']

# Phänomene, die einen seiner belegten Dauerfehler treffen. G = 1,0.
# Belege stehen in app_state.md, Abschnitt "wiederkehrende Fehler".
DIAGNOSE = [
    (re.compile(r'\b(o|a|os|as)\s+(meu|minha|meus|minhas|teu|tua|teus|tuas|seu|sua|seus|suas|nosso|nossa|nossos|nossas)\b', re.I),
     'artikel-possessiv'),
    (re.compile(r'\w+-(me|te|lhe|se|nos|lhes|o|a|os|as)\b'), 'pronomen-hinten'),
    (re.compile(r'\b(ontem|anteontem|antigamente|no ano passado|na semana passada|no mês passado|há \w+ (dias|meses|anos))\b', re.I),
     'zeitenwahl'),
    (re.compile(r'\b(embora|mesmo que|talvez|espero que|antes de \w+em|assim que|logo que)\b', re.I),
     'konjunktiv'),
]
# Phänomen kommt vor, wird aber nicht geübt. G = 0,7.
NEBENBEI = re.compile(r'\b(meu|minha|meus|minhas|lhe|me|te|se)\b', re.I)

ZEIT_FRAGE = {'pres': 'Gegenwart', 'perf': 'Vergangenheit (Pretérito Perfeito)',
              'imp': 'Erzählvergangenheit (Imperfeito)', 'cond': 'würde-Form (Condicional)'}
PERSON_DE = {'eu': 'ich', 'tu': 'du', 'ele/ela': 'er/sie', 'nós': 'wir', 'eles/elas': 'sie (mehrere)'}

# Welche der 560 Zellen überhaupt in die Rotation kommen.
# Bei den regelmäßigen Mustern ist die Form ableitbar, dort lohnt nur die Zelle,
# die man NICHT ableiten kann: die Ich-Form im Presente, die Wir-Form im Perfeito
# mit ihrem Akzent (falámos).
ZELLEN = {
    'top':    None,                                    # alle zwanzig
    'unreg':  None,                                    # alle zwanzig
    'eu':     [('pres', 0), ('pres', 2), ('perf', 0)],
    'muster': [('perf', 0), ('perf', 2)],
}
ZELLEN_ALLTAG = [('perf', 0), ('perf', 1), ('perf', 2), ('perf', 3), ('perf', 4), ('imp', 0), ('imp', 3)]
ALLTAG = 40          # so viele regelmäßige Verben bekommen die größere Auswahl


# ------------------------------------------------------------------ Häufigkeit

def lies_haeufigkeit():
    if not os.path.exists(FREQ):
        print(f'  ! {os.path.basename(FREQ)} fehlt. Es wird ohne Häufigkeit gebaut,')
        print('    die Reihenfolge ist dann nur nach Diagnose gewichtet.')
        return {}, 0
    zahl, gesamt = {}, 0
    with open(FREQ, encoding='utf-8') as fh:
        for zeile in fh:
            t = zeile.split()
            if len(t) == 2:
                zahl[t[0]] = int(t[1]); gesamt += int(t[1])
    return zahl, gesamt


WORT = re.compile(r"[a-zà-öø-ÿ]+(?:-[a-zà-öø-ÿ]+)*", re.I)


class Haeufigkeit:
    def __init__(self, zahl, korpus):
        self.zahl = zahl
        self.konstante = (9 - math.log10(korpus)) if korpus else 0.0

    def zipf(self, wort):
        c = self.zahl.get(wort.lower())
        return math.log10(c) + self.konstante if c else ZIPF_UNBEKANNT

    def punkte(self, zipf):
        return round(max(0.0, min(1.0, (zipf - ZIPF_MIN) / ZIPF_SPANNE)), 4)

    def tokens(self, text):
        """Bindestrich-Formen bleiben ganz, sonst wird die Pronomenstellung unsichtbar."""
        return [t.lower() for t in WORT.findall(text)]

    def inhaltswoerter(self, text):
        return [t for t in self.tokens(text) if t not in FUNKTIONSWOERTER and t not in META]

    def anker_zipf(self, text):
        t = text.lower()
        treffer = [a for a in ANKER if a in t]
        if not treffer:
            return None
        # Der häufigste vorkommende Anker trägt die Karte.
        return max(self.zipf(a.split()[0]) for a in treffer)


# ------------------------------------------------------------------ Kartentyp

def typ_der_karte(pt, h):
    t = pt.lower()
    if '+' in pt or any(m in t.split() for m in META):
        return 'REGEL'
    n = len(h.tokens(pt))
    if n >= 4 or pt.strip()[-1:] in '.?!':
        return 'SATZ'
    if n >= 2:
        return 'CHUNK'
    return 'LEXEM'


def punkte_der_karte(pt, typ, h):
    inhalt = h.inhaltswoerter(pt)
    anker = h.anker_zipf(pt)

    if typ == 'REGEL':
        return h.punkte(anker if anker is not None else 4.0), 'anker' if anker else 'geschätzt'
    if typ == 'LEXEM':
        w = h.tokens(pt)
        return h.punkte(max(h.zipf(x) for x in w) if w else ZIPF_UNBEKANNT), 'wort'
    if typ == 'CHUNK':
        if not inhalt:
            inhalt = h.tokens(pt)
        return h.punkte(min(h.zipf(x) for x in inhalt)), 'seltenstes'
    # SATZ: Median der Inhaltswörter, aber der Anker kann ihn heben
    med = statistics.median([h.zipf(x) for x in inhalt]) if inhalt else ZIPF_UNBEKANNT
    if anker is not None and anker > med:
        return h.punkte(anker), 'anker'
    return h.punkte(med), 'median'


def diagnose_bindung(pt, notiz):
    text = pt + ' ' + notiz
    treffer = [name for muster, name in DIAGNOSE if muster.search(pt)]
    if treffer:
        return 1.0, treffer
    if NEBENBEI.search(pt):
        return 0.7, []
    if any(muster.search(text) for muster, _ in DIAGNOSE):
        return 0.4, []
    return 0.0, []


# ------------------------------------------------------------------ Karten lesen

# Aus welcher Stunde eine Karte stammt (JJJJ-MM-TT). Damit kann die App
# gezielt das abfragen, worüber Moritz und Paulo zuletzt gesprochen haben.
import unicodedata
def _hnorm(s):
    s = unicodedata.normalize('NFD', (s or '').strip().lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = re.sub(r'''[.!?,;:'"„“”\\/()–—-]''', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()
try:
    HERKUNFT = json.load(open(os.path.join(HIER, '_herkunft.json'), encoding='utf-8'))
except FileNotFoundError:
    HERKUNFT = {}


# Thema (1 bis 17), Alltagsnutzen (0 bis 2), Beispielsatz mit [Lücke] und weitere
# richtige Antworten je Kennung. Aus der Kartenprüfung vom 22.12.2026.
try:
    ZUSATZ = json.load(open(os.path.join(HIER, '_karten_zusatz.json'), encoding='utf-8'))
except FileNotFoundError:
    ZUSATZ = {}


def satz_mit_luecke(pt, h):
    """Ganze Sätze ohne eigenes Beispiel: das seltenste echte Wort wird zur Lücke."""
    if '+' in pt or '/' in pt or len(pt.split()) < 4:
        return None
    kand = []
    for m in WORT.finditer(pt):
        w = m.group(0)
        if w.lower() in FUNKTIONSWOERTER or len(w) < 3 or (w[0].isupper() and m.start() > 0) or pt.lower().count(w.lower()) > 1:
            continue
        z = h.zipf(w)
        if z > ZIPF_UNBEKANNT:
            kand.append((z, m))
    if not kand:
        return None
    m = min(kand, key=lambda k: k[0])[1]
    return pt[:m.start()] + '[' + m.group(0) + ']' + pt[m.end():]


def reihe_als_notiz(a, verben):
    """Die ganze Reihe zum Verb, damit nach einem Fehler steht, wo die Form hingehört."""
    zeit = {'perf-unreg': 'perf', 'perf-reg': 'perf', 'pres-unreg': 'pres', 'imperfeito': 'imp', 'hoeflich': 'imp'}.get(a.get('g'))
    inf = a.get('verb') or re.sub(r',.*', '', a.get('platzhalter', ''))
    v = verben.get(inf, {})
    if a.get('zeit') == 'cond' or a['pt'].lower() in [x.lower() for x in v.get('cond', [])]:
        zeit = 'cond'
    if not zeit or zeit not in v:
        return ''
    return inf + ': ' + ', '.join(f'{p} {f}' for p, f in zip(('eu', 'tu', 'ele', 'nós', 'eles'), v[zeit]))


def feinschliff(aufgaben):
    """Letzte Hand: kurze Notizen, Korrekturen je Kennung, eine Erklärung für jede Grammatikaufgabe.
    Läuft ganz am Ende, damit Kennungen und Reihenfolge davon unberührt bleiben."""
    _, verben, _ = alle_verben()
    kurz = lade('_notizen_kurz.json')
    fein = lade('_korrekturen.json')
    for a in aufgaben:
        a['notiz'] = kurz.get(a['notiz'], a['notiz'])
        a.update(fein.get(a['id'], {}))
        if a.get('g'):
            r = reihe_als_notiz(a, verben)
            if a['typ'] == 'form' and a['gruppe'] != 'reflexiv' or not a['notiz']:
                a['notiz'] = r or a['notiz']
            if a.get('satz') and a['satz'][-1] not in '.?!…':
                a['satz'] += '.'
                if a.get('wahl', {}).get('satz'):
                    a['wahl']['satz'] += '.'
    ohne = [(a['g'], a.get('platzhalter'), a['pt']) for a in aufgaben if a.get('wahl') and not a['notiz']]
    assert not ohne, f'Grammatikaufgabe ohne Erklärung: {ohne}'


def lade(name):
    p = os.path.join(HIER, name)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}


def ergaenze(aufgaben, h):
    from _grundwortschatz import umzug
    um = umzug()
    for a in aufgaben:
        if not a['schluessel'].startswith('karte|'):
            continue
        z = a.pop('zusatz', None) or ZUSATZ.get(a['id'], {})
        a['thema'], a['nutzen'] = z.get('thema', 16), z.get('nutzen', 1)
        if z.get('bsp'):
            a['bsp'], a['bsp_de'] = z['bsp'], z['bsp_de']
        else:
            b = satz_mit_luecke(a['pt'], h)
            if b:
                a['bsp'], a['bsp_de'] = b, a['de']
        if z.get('quelle'):
            a['quelle'] = z['quelle']
        if z.get('auch'):
            a['auch'] = z['auch']
        if a.get('bsp'):
            a['richtungen'] = ['pt_de', 'de_pt', 'satz']
        if a['id'] in um:
            a['thema'], (a['gr'], a['gn']) = 18, um[a['id']]
        if not a.get('gr'):
            a.pop('gr', None), a.pop('gn', None)


def lies_pakete(h):
    raus = []
    for paket in PAKETE:
        pfad = os.path.join(HIER, f'vokabeln-{paket}.csv')
        if not os.path.exists(pfad):
            continue
        with open(pfad, encoding='utf-8-sig', newline='') as fh:
            for zeile in list(csv.reader(fh, delimiter=';'))[1:]:
                pt, de, notiz = (zeile + ['', ''])[:3]
                pt, de, notiz = pt.strip(), de.strip(), notiz.strip()
                if not pt or not de:
                    continue
                typ = typ_der_karte(pt, h)
                F, quelle = punkte_der_karte(pt, typ, h)
                G, fehler = diagnose_bindung(pt, notiz)
                # Aktualität: was erkennbar aus einer Live-Klasse stammt, steht vorne.
                A = 1.0 if re.search(r'(deiner Klasse|in der Klasse|dein Lehrer|Hat dein Lehrer)', notiz) else 0.0
                raus.append({
                    'klasse': HERKUNFT.get(_hnorm(pt), ''),
                    'typ': typ.lower(), 'pt': pt, 'de': de, 'notiz': notiz, 'paket': paket,
                    'F': F, 'G': G, 'A': A, 'fehler': fehler, 'fquelle': quelle,
                    'richtungen': ['pt_de', 'de_pt'],
                })
    # Grundwortschatz (Zahlen, Farben, Monate …), Texte und Thema stehen in _grundwortschatz.py.
    import _grundwortschatz as GW
    for (pt, de, notiz, bsp, bsp_de, nutzen), thema, gruppe, platz in GW.neue_karten():
        typ = typ_der_karte(pt, h)
        F, quelle = punkte_der_karte(pt, typ, h)
        raus.append({
            'klasse': '', 'typ': typ.lower(), 'pt': pt, 'de': de, 'notiz': notiz, 'paket': GRUND,
            'F': F, 'G': 0.0, 'A': 0.0, 'fehler': [], 'fquelle': quelle, 'richtungen': ['pt_de', 'de_pt', 'satz'],
            'zusatz': {'thema': thema, 'nutzen': nutzen, 'bsp': bsp, 'bsp_de': bsp_de}, 'gr': gruppe, 'gn': platz,
        })
    return raus


# ------------------------------------------------------------------ Konjugation

def alle_verben():
    """
    Die von Hand geprüften aus _verben.py plus die gerechneten aus _verben_neu.py.
    Beide zusammen, damit jedes Verb aus den Klassen seine Formen hat, so wie
    Moritz es wollte: nicht nur das Wort, sondern auch seine Konjugation.
    """
    sys.path.insert(0, HIER)
    import _verben as V
    V.selbsttest()          # bricht ab, wenn eine Form von Hand falsch eingetippt wurde
    verben = dict(V.VERBEN)
    reflexive = dict(V.REFLEXIVE)
    try:
        import _verben_neu as N
        verben.update(N.VERBEN_NEU)
        reflexive.update(N.REFLEXIVE_NEU)
    except ImportError:
        pass
    try:
        import _verben_klassen as K      # aus dem Klassen-Dokument, gerechnet
        for inf, v in K.VERBEN_KLASSEN.items():
            verben.setdefault(inf, v)
    except ImportError:
        pass
    return V, verben, reflexive


def baue_konjugation(h):
    V, VERBEN, REFLEXIVE = alle_verben()

    raus = []
    muster = sorted((i for i, v in VERBEN.items() if v.get('gruppe', 'muster') == 'muster'), key=lambda i: -h.zipf(i))
    alltag = set(muster[:ALLTAG])
    for inf, v in VERBEN.items():
        gruppe = v.get('gruppe', 'muster')
        erlaubt = ZELLEN_ALLTAG if inf in alltag else ZELLEN.get(gruppe, None)
        for zeit in ('pres', 'perf', 'imp', 'cond'):
            if zeit not in v:
                continue
            for i, person in enumerate(V.PERSONEN):
                if erlaubt is not None and (zeit, i) not in erlaubt:
                    continue
                form = v[zeit][i]
                z = h.zipf(form)
                raus.append({
                    'typ': 'form', 'verb': inf, 'verb_de': v['de'], 'zeit': zeit,
                    'zeit_de': ZEIT_FRAGE[zeit], 'person': person, 'person_de': PERSON_DE[person],
                    'pt': form, 'de': f'{inf} · {ZEIT_FRAGE[zeit]} · {PERSON_DE[person]}',
                    'notiz': v.get('hinweis', ''), 'paket': 'konjugation', 'gruppe': gruppe,
                    'F': h.punkte(z), 'zipf': round(z, 2),
                    'G': 1.0 if zeit in ('perf', 'imp') else 0.4, 'A': 0.0,
                    'fehler': ['zeitenwahl'] if zeit in ('perf', 'imp') else [],
                    'geschwister': [f for f in v[zeit]],
                    'richtungen': ['tippen'],
                })

    # Reflexive: beide Stellungen. Genau hier macht er seinen zweithäufigsten Fehler.
    for inf, v in REFLEXIVE.items():
        for i, person in enumerate(V.PERSONEN):
            form, vorne = v['nach'][i], v['vor'][i]
            z = h.zipf(form)
            raus.append({
                'typ': 'form', 'verb': inf, 'verb_de': v['de'], 'zeit': 'pres',
                'zeit_de': 'Gegenwart', 'person': person, 'person_de': PERSON_DE[person],
                'pt': form, 'de': f'{inf} · Gegenwart · {PERSON_DE[person]}',
                'notiz': f'Normal {form}. Nach não, já, que oder quando steht es vorne: {vorne}.',
                'paket': 'konjugation', 'gruppe': 'reflexiv',
                'F': h.punkte(z), 'zipf': round(z, 2), 'G': 1.0, 'A': 0.0,
                'fehler': ['pronomen-hinten'], 'geschwister': v['nach'],
                'richtungen': ['tippen'],
            })

    # Ganze Reihe als Merkhilfe, eine je Verb und Zeit. Die Reihe hält die Form
    # zusammen, die Einzelzellen trainieren den Abruf.
    for inf, v in VERBEN.items():
        if v.get('gruppe') not in ('top', 'unreg'):
            continue
        for zeit in ('pres', 'perf', 'imp', 'cond'):
            if zeit not in v:
                continue
            z = max(h.zipf(f) for f in v[zeit])      # die häufigste Form trägt die Reihe
            raus.append({
                'typ': 'reihe', 'verb': inf, 'verb_de': v['de'], 'zeit': zeit,
                'zeit_de': ZEIT_FRAGE[zeit], 'formen': v[zeit],
                'pt': ', '.join(v[zeit]), 'de': f'{inf} · {ZEIT_FRAGE[zeit]} · alle fünf Formen',
                'notiz': v.get('hinweis', ''), 'paket': 'konjugation', 'gruppe': v.get('gruppe', ''),
                'F': h.punkte(z), 'zipf': round(z, 2),
                'G': 1.0 if zeit in ('perf', 'imp') else 0.4, 'A': 0.0,
                'fehler': [], 'richtungen': ['reihe'],
            })
    return raus


def sammle_formtabellen():
    """
    Alle Formen je Verb, damit die App eine getippte Antwort gegen die
    NACHBARFORMEN prüfen kann. Nur so lässt sich "comem" statt "comeram" als
    falsche Person melden, statt es als Tippfehler durchzuwinken.
    """
    V, VERBEN, REFLEXIVE = alle_verben()
    t = {}
    for inf, v in VERBEN.items():
        formen = []
        for zeit in ('pres', 'perf', 'imp', 'cond'):
            formen += v.get(zeit, [])
        t[inf] = sorted(set(formen))
    for inf, v in REFLEXIVE.items():
        t[inf] = sorted(set(v['nach'] + v['vor']))
    return t


# ------------------------------------------------------------------ Grammatikübungen

# Die Lückenaufgaben greifen genau die Fehler an, die in zehn Klassen hintereinander
# belegt sind. Sie werden aus den vorhandenen Sätzen erzeugt, nicht von Hand geschrieben,
# damit jede neue Klasse automatisch neue Übungen mitbringt.
L_POSSESSIV = re.compile(r'\b(o|a|os|as)\s+(meu|minha|meus|minhas|teu|tua|teus|tuas|seu|sua|seus|suas|nosso|nossa|nossos|nossas)\b', re.I)
L_ENKLISE   = re.compile(r'\b(\w+)-(me|te|lhe|se|nos|lhes)\b')
L_PROKLISE  = re.compile(r'\b(não|nunca|já|também|que|quando|porque|onde|quem|só|sempre)\s+(me|te|lhe|se|nos|lhes)\s+(\w+)', re.I)


def artikel_notiz(pt, m):
    """o meu irmão → „Vor meu gehört der Artikel. irmão ist männlich, also o meu irmão.“"""
    art, mein = m.group(1).lower(), m.group(2).lower()
    rest = re.match(r'\s+(\w+)', pt[m.end():])
    ganz = f'{art} {mein}' + (f' {rest.group(1)}' if rest else '')
    return f'Vor {mein} gehört hier der Artikel: {ganz}. ' + \
           {'o': 'Männlich o meu, weiblich a minha.', 'a': 'Weiblich a minha, männlich o meu.',
            'os': 'Mehrzahl: os meus, as minhas.', 'as': 'Mehrzahl: as minhas, os meus.'}[art]


def baue_luecken(karten, h):
    """
    Erzeugt Grammatikübungen mit Eingabefeld aus den vorhandenen Sätzen.

    Anders als bei Karteikarten ist eine Lücke hier erlaubt, weil getippt wird
    und es keine Rückrichtung gibt, die daran zerbrechen könnte.
    """
    raus = []

    for k in karten:
        pt, de = k['pt'], k['de']
        # Nur ganze Sätze. Bruchstücke wie „já te ligo“ oder „dar-se bem com“ sind keine Übung.
        if len(pt.split()) < 3 or pt[0].islower() or de[:1].islower():
            continue

        # 1. Der Artikel vor dem Possessiv. Sein häufigster Fehler überhaupt,
        #    belegt in zehn Klassen hintereinander.
        m = L_POSSESSIV.search(pt)
        if m:
            satz = pt[:m.start(1)] + '___' + pt[m.end(1):]
            raus.append({
                'typ': 'luecke', 'thema': 'artikel-possessiv',
                'satz': satz, 'pt': m.group(1), 'de': de,
                'platzhalter': 'ein kleines Wort',
                'notiz': artikel_notiz(pt, m),
                'paket': 'grammatik', 'F': h.punkte(6.0), 'G': 1.0, 'A': 0.0,
                'fehler': ['artikel-possessiv'], 'richtungen': ['luecke'],
            })
            continue

        # 2. Pronomen hinten am Verb, solange kein Auslöserwort davorsteht.
        m = L_ENKLISE.search(pt)
        if m and not L_PROKLISE.search(pt):
            satz = pt[:m.start(2)] + '___' + pt[m.end(2):]
            raus.append({
                'typ': 'luecke', 'thema': 'pronomen-hinten',
                'satz': satz, 'pt': m.group(2), 'de': de,
                'platzhalter': 'me, te, lhe, se, nos',
                'notiz': ('Nur im eigenen Satzteil zieht ein Wort wie quando oder se nach vorne. Nach dem Komma fängt es neu an.'
                          if re.match(r'(quando|se|assim que|enquanto|como|porque|já que)\b[^,]*,', pt, re.I) and pt.index(',') < m.start()
                          else 'Kein Wort davor zieht das Pronomen nach vorne, also hängt es mit Bindestrich hinten am Verb.'),
                'paket': 'grammatik', 'F': h.punkte(6.0), 'G': 1.0, 'A': 0.0,
                'fehler': ['pronomen-hinten'], 'richtungen': ['luecke'],
            })
            continue

        # 3. Pronomen nach vorn, sobald ein Auslöserwort davorsteht. Genau das
        #    hat er am 02.10. falsch gemacht: "Quando mudei-me" statt "Quando me mudei".
        m = L_PROKLISE.search(pt)
        if m:
            satz = pt[:m.start(2)] + '___' + pt[m.end(2):]
            raus.append({
                'typ': 'luecke', 'thema': 'pronomen-vorn',
                'satz': satz, 'pt': m.group(2), 'de': de,
                'platzhalter': 'me, te, lhe, se, nos',
                'notiz': f'{m.group(1).lower()} zieht das Pronomen nach vorne, vor das Verb.',
                'paket': 'grammatik', 'F': h.punkte(6.0), 'G': 1.0, 'A': 0.0,
                'fehler': ['pronomen-vorn'], 'richtungen': ['luecke'],
            })

    return raus


# ------------------------------------------------------------------ Grammatikblöcke (Reiter „Grammatik“)

# Jede Übung gehört zu einem Block (Feld g). Zuerst wird angetippt (wahl), später
# getippt (luecke). Handgeschriebene Sätze stehen in _grammatik.txt.
WANN = {'j': 'jetzt, bald oder regelmäßig', 'g': 'passiert und vorbei', 'f': 'früher oft oder gerade dabei'}


VERBBLOECKE = ('perf-unreg', 'perf-reg', 'pres-unreg', 'imperfeito', 'zeit', 'hoeflich')


def lies_grammatik(h):
    GRUNDFORM = {f.lower(): inf for inf, v in alle_verben()[1].items() for f in v.get('pres', [])}
    raus, g, n, zaehler = [], None, 0, {}
    zeilen = [z for d in ('_grammatik.txt', '_grammatik_mehr.txt') for z in open(os.path.join(HIER, d), encoding='utf-8')]
    for zeile in zeilen:
        zeile = zeile.strip()
        if zeile.startswith('## '):
            zaehler[g] = n
            g = zeile[3:].strip()
            n = zaehler.get(g, 0)
            continue
        if not zeile or zeile.startswith('#'):
            continue
        if g == 'wann':
            # Nur die Verbform verrät die Zeit. Kein Zeitwort und vor der Antwort kein Deutsch.
            satz, de, art, reihe, eigene = ([x.strip() for x in zeile.split('|')] + [''])[:5]
            m = re.search(r'\[([^\]]+)\]', satz)
            jetzt, einmal, frueher = [x.strip() for x in reihe.split(',')]
            raus.append({
                'typ': 'luecke', 'thema': 'wann', 'g': 'zeit', 'gi': n * 3 // 2, 'wann': 1, 'satz': satz[:m.start()] + '___' + satz[m.end():],
                'pt': m.group(1), 'de': de, 'notiz': eigene or f'{jetzt} ist jetzt, {einmal} ist vorbei, {frueher} war früher oft so.',
                'wahl': {'pt': WANN[art], 'falsch': [WANN[k] for k in 'jgf' if k != art], 'alle': list(WANN.values())}, 'v': GRUNDFORM.get(jetzt.lower(), jetzt.lower()),
                'paket': 'grammatik', 'F': 0.9, 'G': 1.0, 'A': 0.0, 'fehler': ['zeitenwahl'], 'richtungen': ['wahl'],
            })
            n += 1
            continue
        satz, de, falsch, platz, notiz, auch = ([x.strip() for x in zeile.split('|')] + ['', ''])[:6]
        m = re.search(r'\[([^\]]+)\]', satz)
        falsch = [x.strip() for x in falsch.split(';') if x.strip()]
        assert m and len(falsch) >= 2 and m.group(1) not in falsch, zeile
        raus.append({
            'typ': 'luecke', 'thema': g, 'g': g, 'gi': n, 'satz': satz[:m.start()] + '___' + satz[m.end():],
            'pt': m.group(1), 'de': de, 'platzhalter': platz, 'notiz': notiz, 'wahl': {'falsch': falsch},
            'paket': 'grammatik', 'F': 0.9, 'G': 1.0, 'A': 0.0,
            'fehler': [], 'richtungen': ['wahl', 'luecke'],
        })
        # Welche Zeit gemeint ist, verrät das Eingabefeld nicht. Genau das soll er selbst entscheiden.
        if g in VERBBLOECKE:
            raus[-1]['v'] = re.sub(r'-se$', '', platz)
        if auch:
            raus[-1]['auch'] = [x.strip() for x in auch.split(';')]
            assert not set(raus[-1]['auch']) & set(falsch), zeile
        n += 1
    return raus


VORNE_HINTEN = {'me': ('te', 'se'), 'te': ('me', 'se'), 'se': ('me', 'te'), 'lhe': ('me', 'se'), 'lhes': ('me', 'se'), 'nos': ('se', 'me')}
MEIN = {'meu': 'o', 'teu': 'o', 'seu': 'o', 'nosso': 'o', 'minha': 'a', 'tua': 'a', 'sua': 'a', 'nossa': 'a',
        'meus': 'os', 'teus': 'os', 'seus': 'os', 'nossos': 'os', 'minhas': 'as', 'tuas': 'as', 'suas': 'as', 'nossas': 'as'}


GEGEN = {'meu': 'minha', 'teu': 'tua', 'seu': 'sua', 'nosso': 'nossa', 'meus': 'minhas', 'teus': 'tuas', 'seus': 'suas', 'nossos': 'nossas'}
GEGEN.update({b: a for a, b in list(GEGEN.items())})


def gross(s):
    return s[:1].upper() + s[1:]


def wahl_fuer(a):
    """Aus einer alten Lücke (nur me oder nur o) wird die Frage nach der Stellung bzw. dem Artikel."""
    satz, pt = a['satz'], a['pt']
    if '+' in satz or len(satz.split()) < 3 or ',' in satz and a['thema'] == 'artikel-possessiv':
        return None
    if a['thema'] == 'artikel-possessiv':
        m = re.search(r'___ (\w+)', satz)
        if not m or m.group(1) not in MEIN:
            return None
        w = m.group(1)
        falscher = {'o': 'a', 'a': 'o', 'os': 'as', 'as': 'os'}[MEIN[w]]
        f = [w, f'{falscher} {w}', f'{falscher} {GEGEN[w]}']
        l = f'{pt} {w}'
        if pt[0].isupper():
            f = [gross(x) for x in f]
        return {'satz': satz[:m.start()] + '___' + satz[m.end():], 'pt': l, 'falsch': f, 'platz': f'{w}, mit Artikel'}
    if a['thema'] == 'pronomen-hinten':
        m = re.search(r'(\w+)-___', satz)
        if not m:
            return None
        v = m.group(1)
        voll = v + 's' if pt == 'nos' and re.search('mo$', v) else v
        andere = VORNE_HINTEN[pt][0]
        f = [f'{pt} {voll[0].lower() + voll[1:]}', f'{v}-{andere}', f'{andere} {voll[0].lower() + voll[1:]}']
        if m.start() == 0:
            f = [gross(x) for x in f]
        return {'satz': satz[:m.start()] + '___' + satz[m.end():], 'pt': f'{v}-{pt}', 'falsch': f, 'platz': f'{voll.lower()} + {pt}'}
    if a['thema'] == 'pronomen-vorn':
        m = re.search(r'___ (\w+)', satz)
        if not m:
            return None
        v = m.group(1)
        kurz = v[:-1] if pt == 'nos' and v.endswith('mos') else v
        andere = VORNE_HINTEN[pt][0]
        return {'satz': satz[:m.start()] + '___' + satz[m.end():], 'pt': f'{pt} {v}',
                'falsch': [f'{kurz}-{pt}', f'{andere} {v}', f'{v}-{andere}'], 'platz': f'{v} + {pt}'}
    return None


UNREG_PERF = {'ser', 'ir', 'fazer', 'ter', 'estar', 'dizer', 'ver', 'vir', 'poder', 'pôr', 'dar', 'querer', 'saber', 'trazer'}


def ordne_bloecke(aufgaben):
    formen = [a for a in aufgaben if a['typ'] == 'form']
    for a in aufgaben:
        if a['typ'] == 'luecke' and 'g' not in a:
            a['g'] = 'artikel' if a['thema'] == 'artikel-possessiv' else 'pronomen'
            w = wahl_fuer(a)
            if w:
                a['wahl'], a['richtungen'] = w, ['wahl', 'luecke']
    alt = [a for a in aufgaben if a['typ'] == 'luecke' and 'gi' not in a]
    # Vorne und hinten abwechseln, sonst übt er zuerst achtzigmal dieselbe Seite.
    je = {}
    for a in alt:
        je[a['thema']] = je.get(a['thema'], -1) + 1
        a['gi'] = 100 + je[a['thema']] * 2 + (1 if a['thema'] == 'pronomen-vorn' else 0)
    for a in formen:
        z, v = a['zeit'], a['verb']
        if a['gruppe'] == 'reflexiv':
            a['g'] = 'pronomen'
        elif z == 'perf':
            a['g'] = 'perf-unreg' if v in UNREG_PERF else 'perf-reg'
        elif z == 'pres':
            a['g'] = 'pres-unreg'
        elif z == 'imp':
            a['g'] = 'imperfeito'
        else:
            a['g'] = 'hoeflich'
        a['gi'] = 400 + round((1 - a['F']) * 100)


def weitere_saetze(aufgaben):
    """Bis zu zwei weitere Beispielsätze je Wort aus dem geprüften Bestand. Wechselnde Sätze übertragen
    sich besser auf neue Situationen als immer derselbe (Butler u. a. 2017)."""
    klar = lambda t: re.sub(r'[\[\]]', '', t)
    pool, wo = [], {}
    for a in aufgaben:
        if a.get('richtungen', [''])[0] != 'pt_de' or a['paket'] == GRUND:
            continue
        if a.get('bsp') and a.get('bsp_de'):
            pool.append((klar(a['bsp']), a['bsp_de']))
        if a.get('art') == 'saetze' and not re.search(r'[/(+…]|\.\.', a['pt']) and 3 <= len(a['pt'].split()) <= 9:
            pool.append((a['pt'], a['de']))
    for i, (s, _) in enumerate(pool):
        for w in set(re.findall(r'[\wÀ-ÿ-]+', s.lower())):
            wo.setdefault(w, set()).add(i)
    n = 0
    for a in aufgaben:
        m = re.search(r'\[([^\]]+)\]', a.get('bsp') or '')
        if not m or a.get('art') == 'saetze' or a['paket'] == GRUND:
            continue
        f = m.group(1).lower()
        ws = re.findall(r'[\wÀ-ÿ-]+', f)
        # Kurze Allerweltswörter (a, de, que) bedeuten in jedem Satz etwas anderes.
        if not ws or len(f) < 4:
            continue
        muster, gesehen, neu = re.compile(r'(?<![\wÀ-ÿ-])' + re.escape(f) + r'(?![\wÀ-ÿ-])', re.I), {klar(a['bsp']).lower()}, []
        for i in sorted(set.intersection(*[wo.get(w, set()) for w in ws])):
            s, d = pool[i]
            t = muster.search(s)
            if t and s.lower() not in gesehen and len(muster.findall(s)) == 1 and gleiche_bedeutung(a, d):
                gesehen.add(s.lower())
                neu.append([s[:t.start()] + '[' + s[t.start():t.end()] + ']' + s[t.end():], d])
        if neu:
            neu.sort(key=lambda x: abs(len(x[0]) - 30))
            a['bsp2'] = neu[:2]
            n += 1
    # Von einer Lehrerin gelesen: 101 Sätze ersetzt oder gestrichen, dazu neue für die häufigsten Wörter ohne zweiten Satz.
    ersatz = {(x['id'], x['satz']): x.get('neu') for x in lade('_saetze_korrektur.json')}
    mehr = lade('_saetze_mehr.json')
    benutzt = set()
    for a in aufgaben:
        if a.get('bsp2'):
            alt, a['bsp2'] = a['bsp2'], []
            for s, d in alt:
                k = (a['id'], s)
                if k in ersatz:
                    benutzt.add(k)
                    if ersatz[k]:
                        a['bsp2'].append(ersatz[k])
                else:
                    a['bsp2'].append([s, d])
            if not a['bsp2']:
                del a['bsp2']
        elif a.get('bsp') and a['id'] in mehr:
            a['bsp2'] = [mehr[a['id']]]
            n += 1
    if set(ersatz) - benutzt:
        print('Korrekturen ohne Satz:', sorted(set(ersatz) - benutzt)[:9])
    print(f'{n} Wörter mit wechselnden Sätzen')


def gleiche_bedeutung(a, d):
    """Nur Sätze, in deren Übersetzung die deutsche Bedeutung der Karte wiederzufinden ist (Wortstamm)."""
    satz = d.lower()
    for w in re.findall(r'[a-zäöüß]{4,}', re.sub(r'\([^)]*\)', '', a['de'].lower())):
        if w[:max(4, len(w) - 2)] in satz:
            return True
    return False


# ------------------------------------------------------------------ Übungsart

ARTIKELWOERTER = {'o', 'a', 'os', 'as', 'um', 'uma'}


def uebungsart(a):
    """
    In welche Schublade gehört eine Aufgabe, wenn Moritz vorher auswählen soll,
    was abgefragt wird.

    Der Anlass: Beim ersten echten Versuch bekam er sechzehn ganze Sätze als
    erste Aufgaben, darunter einen mit zwölf Wörtern, und keine einzige Vokabel.
    Wer eine Vokabel-App öffnet, will Vokabeln.

    Entscheidend ist das PAKET, nicht die Wortzahl. Eine Vokabel ist ein
    Inhaltswort: ein Substantiv, ein Verb, ein Adjektiv. "Como" und "Mas" sind
    zwar einzelne Wörter und sehr häufig, aber niemand lernt sie als Vokabel.
    Sie gehören zu den Scharnieren und zur Grammatik.

        vokabeln    Substantive, Verben, Adjektive als Einzelwort
        wendungen   feste Verbindungen, Scharnierwörter, Fragen, Redewendungen
        saetze      ganze Sätze als Muster
        grammatik   Regelkarten und Lückenaufgaben mit Eingabefeld
        formen      Verbformen zum Tippen und ganze Formenreihen
    """
    if a['typ'] in ('form', 'reihe'):
        return 'formen'
    if a['typ'] in ('regel', 'luecke'):
        return 'grammatik'

    w = a['pt'].split(' / ')[0].split()      # „o amigo / a amiga“ ist ein Wort, kein Satz
    kurz = len(w) == 1 or (len(w) == 2 and w[0].lower().strip('„“"') in ARTIKELWOERTER)

    if a['paket'] in ('nomen', 'verben', 'adjektive', GRUND):
        return 'vokabeln' if kurz else 'wendungen' if len(w) <= 3 else 'saetze'
    if len(w) >= 4 or a['pt'].strip()[-1:] in '.?!':
        return 'saetze'
    return 'wendungen'


# ------------------------------------------------------------------ Gewichten

KATALOG = os.path.join(HIER, '_katalog.json')


def dauerhafte_kennung(a):
    """
    Ein Schlüssel, der sich NICHT ändert, wenn sich die Reihenfolge ändert.

    Das ist der wichtigste Punkt der ganzen Datei. Wäre die Kennung die
    Sortierposition, würde jede neue Klasse alle Nummern verschieben und
    Moritz' gespeicherter Lernstand läge anschließend auf den falschen
    Aufgaben. Deshalb hängt sie allein am Inhalt.
    """
    if a['typ'] == 'form':
        return f"form|{a['verb']}|{a['zeit']}|{a['person']}"
    if a['typ'] == 'reihe':
        return f"reihe|{a['verb']}|{a['zeit']}"
    if a['typ'] == 'luecke':
        # Der Satz MIT der Lücke identifiziert die Übung, nicht das Lückenwort.
        # Sonst heißen alle Artikel-Übungen gleich, weil dort immer nur "o" steht.
        # Bei „Wann ist das?“ gibt es denselben Satz mit mehreren Formen (falo, falei).
        return f"luecke|{a['thema']}|{a['satz']}" + (f"|{a['pt']}" if a.get('wann') else '')
    return f"karte|{a['paket']}|{a['pt']}"


def gewichte(aufgaben):
    for a in aufgaben:
        a['W'] = round(0.50 * a['F'] + 0.35 * a['G'] + 0.15 * a['A'], 4)
        a['art'] = uebungsart(a)

    # Kennungen aus dem Katalog holen. Einmal vergeben, bleibt eine Kennung für
    # immer bei ihrer Aufgabe. Verschwindet eine Aufgabe, wird ihre Kennung
    # trotzdem nicht neu vergeben, sonst erbt eine neue Karte einen fremden
    # Lernstand.
    katalog = {}
    if os.path.exists(KATALOG):
        with open(KATALOG, encoding='utf-8') as fh:
            katalog = json.load(fh)
    naechste = katalog.get('_naechste', 0)
    neu_vergeben = 0
    for a in sorted(aufgaben, key=lambda x: (-x['W'], x.get('verb', ''), x['pt'])):
        k = dauerhafte_kennung(a)
        if k not in katalog:
            katalog[k] = f'a{naechste:04d}'
            naechste += 1
            neu_vergeben += 1
        a['id'] = katalog[k]
        a['schluessel'] = k
    katalog['_naechste'] = naechste
    with open(KATALOG, 'w', encoding='utf-8') as fh:
        json.dump(katalog, fh, ensure_ascii=False, indent=0, sort_keys=True)

    # Die Sortierung bestimmt nur noch, was zuerst eingeführt wird.
    aufgaben.sort(key=lambda a: (-a['W'], a.get('verb', ''), a['pt']))
    for i, a in enumerate(aufgaben):
        a['platz'] = i

    # Eigene Reihenfolge je Übungsart. Bei Vokabeln und Wendungen zählt allein
    # die Häufigkeit: das alltäglichste Wort kommt zuerst, dann wird es Stück
    # für Stück seltener. Bei Grammatik und Formen bleibt das Gesamtgewicht,
    # dort ist die Bindung an seine Dauerfehler wichtiger als die Worthäufigkeit.
    for art in ('vokabeln', 'wendungen', 'saetze', 'grammatik', 'formen'):
        teil = [a for a in aufgaben if a['art'] == art]
        if art in ('vokabeln', 'wendungen'):
            # Häufigkeit entscheidet, ABER reine Funktionswörter wandern ans
            # Ende. Eu, mas, se und como sind die häufigsten Wörter überhaupt
            # und stünden sonst ganz vorn, obwohl sie niemand als Vokabel lernt.
            def schluessel(a):
                w = [x.lower().strip('„“"?!.,') for x in a['pt'].split()]
                kern = [x for x in w if x not in ARTIKELWOERTER]
                nur_funktion = bool(kern) and all(x in FUNKTIONSWOERTER for x in kern)
                return (1 if nur_funktion else 0, -a['F'], a['pt'])
            teil.sort(key=schluessel)
        else:
            teil.sort(key=lambda a: (-a['W'], a.get('verb', ''), a['pt']))
        for i, a in enumerate(teil):
            a['stufe'] = i
    if neu_vergeben:
        print(f'   {neu_vergeben} neue Kennungen vergeben, {naechste} insgesamt')
    return aufgaben


# ------------------------------------------------------------------ Hauptlauf

def main():
    zahl, korpus = lies_haeufigkeit()
    h = Haeufigkeit(zahl, korpus)
    print(f'Häufigkeitsliste: {len(zahl)} Wortformen, {korpus:,} Vorkommen'.replace(',', '.'))
    if korpus:
        print(f'Zipf-Konstante {h.konstante:.4f}  ·  Kontrolle: que {h.zipf("que"):.2f}, '
              f'ontem {h.zipf("ontem"):.2f}, congelador {h.zipf("congelador"):.2f}')

    karten = lies_pakete(h)
    alle = karten + baue_konjugation(h) + baue_luecken(karten, h) + lies_grammatik(h)
    ordne_bloecke(alle)
    alle = gewichte(alle)
    ergaenze(alle, h)
    feinschliff(alle)
    weitere_saetze(alle)
    import _konj_tabellen as KT
    konj = KT.baue(alle)
    schlank = ('typ', 'G', 'A', 'W', 'fquelle', 'zipf', 'gruppe', 'geschwister', 'platz', 'stufe')
    # Felder, die nur beim Bauen gebraucht werden, bleiben draußen: kleinere Datei auf dem Handy.
    alle_app = [{k: v for k, v in a.items() if k not in schlank or (k == 'geschwister' and a['typ'] == 'form')} for a in alle]
    formtabellen = sammle_formtabellen()

    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    with open(ZIEL, 'w', encoding='utf-8') as fh:
        json.dump({
            'version': 2,
            'quelle': 'Häufigkeit: OpenSubtitles 2018, Liste pt (europäisch), 50.000 Wortformen, '
                      f'{korpus} Token. Zipf = log10(Vorkommen) + {h.konstante:.4f}.',
            'formel': 'W = 0,50 × Häufigkeit + 0,35 × Diagnosebindung + 0,15 × Aktualität',
            'pakete': PAKETE,
            'arten': ['vokabeln', 'wendungen', 'saetze', 'grammatik', 'formen'],
            'formtabellen': formtabellen,
            'konj': konj,
            'aufgaben': alle_app,
        }, fh, ensure_ascii=False, separators=(',', ':'))

    import collections
    print(f'\n{len(alle)} Aufgaben, {os.path.getsize(ZIEL)/1024:.0f} kB')
    for typ, n in collections.Counter(a['typ'] for a in alle).most_common():
        print(f'   {typ:8} {n:5}')
    print(f'\n{sum(1 for a in alle if a["G"] == 1.0)} Aufgaben treffen einen belegten Dauerfehler.')
    print('\nSo führt die App die ersten zwanzig Aufgaben ein:')
    for a in alle[:20]:
        print(f'   W {a["W"]:.2f}  F {a["F"]:.2f} G {a["G"]:.1f}  {a["paket"][:12]:13} '
              f'{a["pt"][:42]:44} {a["de"][:30]}')


if __name__ == '__main__':
    main()
