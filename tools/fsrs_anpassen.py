#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Passt das Gedächtnismodell (FSRS-6) an Moritz an.

Die App rechnet zuerst mit den offiziellen Startwerten. Dieses Skript liest alle
Antworten, prüft, wie gut die Vorhersage „weiß er es noch?“ stimmt, und sucht
Werte, die besser zu ihm passen. Übernommen werden sie nur, wenn sie auch auf den
neuesten 20 Prozent der Antworten besser sind, die beim Suchen nicht dabei waren.

    python3 tools/fsrs_anpassen.py          Bericht und, falls besser, eine Zeile JSON „PROFIL …“
    python3 tools/fsrs_anpassen.py --test   Selbsttest mit erfundenen Antworten

Das Skript schreibt nichts. Die Zeile „PROFIL“ trägt der Nachtlauf in pt.profil ein
(name = 'fsrs'), die App holt sie beim nächsten Öffnen.
"""
import re
import json, math, random, sys, urllib.request
from datetime import datetime, timedelta

URL = 'https://hbidncsgqxucqmubjdjq.supabase.co/functions/v1/pt-app/vokabel_log?limit=10000'
W0 = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796,
      1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542]
# Nur die Werte, die mit wenigen hundert Antworten verlässlich zu schätzen sind.
FREI = [0, 1, 2, 3, 6, 8, 10, 11, 14, 15, 20]
MINDEST = 400


def klemme(x, a, b): return max(a, min(b, x))


def R(t, S, w): return (1 + (0.9 ** (-1 / w[20]) - 1) * t / S) ** -w[20]


def schritt(S, D, t, g, w):
    if S is None:
        return max(0.001, w[g - 1]), klemme(w[4] - math.exp(w[5] * (g - 1)) + 1, 1, 10)
    r = R(t, S, w)
    if t < 1:
        f = S ** -w[19] * math.exp(w[17] * (g - 3 + w[18]))
        n = S * (max(f, 1) if g >= 2 else f)
    elif g == 1:
        n = min(w[11] * D ** -w[12] * ((S + 1) ** w[13] - 1) * math.exp(w[14] * (1 - r)), S / math.exp(w[17] * w[18]))
    else:
        n = S * (1 + math.exp(w[8]) * (11 - D) * S ** -w[9] * (math.exp(w[10] * (1 - r)) - 1)
                 * (w[15] if g == 2 else 1) * (w[16] if g == 4 else 1))
    d = D - w[6] * (g - 3) * (10 - D) / 9
    d0 = w[4] - math.exp(w[5] * 3) + 1
    return klemme(n, 0.001, 36500), klemme(w[7] * d0 + (1 - w[7]) * d, 1, 10)


def verlaeufe(log):
    """Je Karte und Stufe die Folge (Tag, Bewertung). Lerntag beginnt um 4 Uhr."""
    je = {}
    for z in log:
        if z.get('quelle') == 'uebernahme' or z.get('note') is None or z.get('richtung') in ('meldung', 'wunsch', 'check', 'notiz'):
            continue
        t = datetime.fromisoformat(re.sub(r'\.\d+', '', z['client_ts']).replace('Z', '+00:00')).astimezone() - timedelta(hours=4)
        je.setdefault((z['aufgabe_id'], z['richtung']), []).append((t, t.date().toordinal(), {0: 1, 1: 2, 2: 3}[z['note']]))
    return [[(t, g) for _, t, g in sorted(v)] for v in je.values() if len(v) > 1]


def verlust(v, w, von=None, bis=None):
    """Mittlere Überraschung (log loss) über alle Wiederholungen an einem anderen Tag."""
    s = n = 0
    for folge in v:
        S = D = letzter = None
        for t, g in folge:
            tage = 0 if letzter is None else t - letzter
            if S is not None and tage >= 1 and (von is None or t >= von) and (bis is None or t < bis):
                p = klemme(R(tage, S, w), 1e-4, 1 - 1e-4)
                s -= math.log(p if g > 1 else 1 - p); n += 1
            S, D = schritt(S, D, tage, g, w); letzter = t
    return (s / n if n else 0), n


def suche(v, bis):
    """Koordinatenweise Suche, mit Zug zurück zu den Startwerten, damit nichts ausreißt."""
    def ziel(w, n=[None]):
        l, n0 = verlust(v, w, bis=bis)
        return l + sum(math.log(w[i] / W0[i]) ** 2 for i in FREI) * 6 / max(n0, 1)
    w = list(W0); best = ziel(w); weite = 0.35
    while weite > 0.03:
        besser = False
        for i in FREI:
            for f in (math.exp(weite), math.exp(-weite)):
                x = list(w); x[i] = klemme(w[i] * f, W0[i] / 5, W0[i] * 5)
                if i == 20: x[i] = klemme(x[i], 0.1, 0.8)
                if not x[0] <= x[1] <= x[2] <= x[3]: continue
                z = ziel(x)
                if z < best - 1e-6: w, best, besser = x, z, True
        if not besser: weite /= 2
    return w


def bericht(log):
    v = verlaeufe(log)
    tage = sorted(t for f in v for i, (t, _) in enumerate(f) if i and t > f[i - 1][0])
    if len(tage) < MINDEST:
        print(f'{len(tage)} Wiederholungen an verschiedenen Tagen, ab {MINDEST} wird angepasst. Bis dahin gelten die Startwerte.')
        return None
    grenze = tage[int(len(tage) * 0.8)]
    w = suche(v, grenze)
    alt, n = verlust(v, W0, von=grenze); neu, _ = verlust(v, w, von=grenze)
    print(f'{len(tage)} Wiederholungen. Prüfung auf den neuesten {n}: Startwerte {alt:.4f}, angepasst {neu:.4f} (kleiner ist besser).')
    if n < 50 or neu >= alt * 0.995:
        print('Kein klarer Gewinn, es bleibt bei den bisherigen Werten.')
        return None
    p = {'w': [round(x, 4) for x in w], 'n': len(tage), 'vorher': round(alt, 4), 'nachher': round(neu, 4)}
    print('PROFIL ' + json.dumps(p))
    return p


def selbsttest():
    random.seed(4)
    wahr = list(W0); wahr[2], wahr[3], wahr[8] = 0.9, 3.2, 1.3       # jemand, der schneller vergisst
    log, start = [], datetime(2026, 1, 1, 12)
    for k in range(260):
        S = D = None; tag = random.randrange(40); letzter = None
        for _ in range(9):
            t = 0 if letzter is None else tag - letzter
            g = random.choice([1, 2, 3, 3]) if S is None else (3 if random.random() < R(t, S, wahr) else 1)
            log.append({'aufgabe_id': f'a{k}', 'richtung': 'pt_de', 'note': g - 1, 'quelle': 'uebung',
                        'client_ts': (start + timedelta(days=tag)).isoformat() + '+00:00'})
            S, D = schritt(S, D, t, g, wahr); letzter = tag
            tag += max(1, round(S * random.uniform(0.7, 1.8)))
    p = bericht(log); assert p, 'hätte anpassen müssen'
    assert p['w'][2] < W0[2], 'Richtung falsch'
    assert bericht(log[:50]) is None
    print('Selbsttest bestanden')


if __name__ == '__main__':
    if '--test' in sys.argv: selbsttest()
    else:
        with urllib.request.urlopen(URL, timeout=40) as r: bericht(json.load(r))
