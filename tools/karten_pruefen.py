#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Nimmt das Ergebnis des Abgleich-Workflows, prüft jede Karte mechanisch und
schreibt die Einfüge-Datei für _klasse_einfuegen.py.

Aufruf: python3 zusammenfuehren.py <ergebnis.json> <ziel.json>

Was hier hart geprüft wird (jede Regel war schon einmal ein echter Fehler):
  - kein Semikolon, kein gerades Anführungszeichen
  - portugiesische Seite ist nicht Deutsch
  - deutsche Seite ist nicht Englisch
  - Schrägstrich nur für männlich/weiblich desselben Wortes
  - Notiz ist ein Satz und nicht leer
  - keine Dublette zur Bestandskarte (weder pt- noch de-Seite)
  - keine Dublette innerhalb der neuen Karten
Bestandskarten werden NIE überschrieben: sie tragen seinen Lernstand.
"""
import csv, json, os, re, sys, unicodedata

VOK = '/Users/moritzneumann/Claude/PT Teacher/vokabeln'
KATEGORIEN = ['scharniere', 'verben', 'nomen', 'adjektive', 'redewendungen', 'grammatik', 'fragen', 'umgangssprache']

def norm(s):
    s = (s or '').strip().lower()
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = re.sub(r'[.!?,;:\'"„“”\\/()–—-]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def bestand():
    pt, de = {}, {}
    for kat in ['konjugation'] + KATEGORIEN:
        p = os.path.join(VOK, f'vokabeln-{kat}.csv')
        rows = list(csv.reader(open(p, encoding='utf-8-sig'), delimiter=';'))[1:]
        for r in rows:
            if not r or not r[0].strip(): continue
            pt.setdefault(norm(r[0]), (kat, r[0]))
            de.setdefault(norm(r[1]), (kat, r[0]))
    return pt, de

DEUTSCH = re.compile(r'\b(ich|du|nicht|und|der|die|das|ist|ein|eine|wie|was|mit|für|auf|von|zu|wenn|oder|aber|auch|sich|wir|ihr|sie|haben|sein|wird|man|sagt|heißt)\b', re.I)
ENGLISCH = re.compile(r'\b(the|and|you|with|what|how|this|that|have|not|are|was|for|your|from|they|would|there)\b', re.I)
PT_ZEICHEN = re.compile(r'[ãõçáéíóúâêôà]', re.I)

def sieht_deutsch_aus(s):
    if re.search(r'[äöüß]', s, re.I): return True
    w = re.findall(r'[A-Za-zÀ-ÿ]+', s)
    if not w: return False
    treffer = [x for x in w if DEUTSCH.fullmatch(x)]
    # „que“, „de“, „a“ kollidieren nicht mit der Liste; „die“/„man“ gibt es im Portugiesischen nicht
    # Vorsicht bei „das“ (pt: de + as) und „sie“ – deshalb zwei Treffer verlangen oder Anteil
    hart = [x for x in treffer if x.lower() not in ('das', 'man', 'die')]
    return len(hart) >= 2 or (len(w) <= 3 and len(hart) >= 1 and not PT_ZEICHEN.search(s))

def sieht_englisch_aus(s):
    w = re.findall(r'[A-Za-zÀ-ÿ]+', s)
    t = [x for x in w if ENGLISCH.fullmatch(x)]
    return len(t) >= 2 and not re.search(r'[äöüß]', s, re.I)

def schraegstrich_ok(pt):
    if '/' not in pt: return True
    teile = [t.strip() for t in pt.split('/')]
    if len(teile) != 2: return False
    a, b = norm(teile[0]), norm(teile[1])
    # männlich / weiblich: gleicher Stamm, mindestens drei gemeinsame Anfangsbuchstaben
    wa, wb = a.split()[-1] if a else '', b.split()[-1] if b else ''
    gem = os.path.commonprefix([wa, wb])
    return len(gem) >= 3 or (len(gem) >= 2 and abs(len(wa) - len(wb)) <= 2)

def main(quelle, ziel):
    roh = json.load(open(quelle, encoding='utf-8'))
    karten = roh['karten'] if isinstance(roh, dict) else roh
    b_pt, b_de = bestand()
    gut, raus = [], []
    n_pt, n_de = {}, {}
    for k in karten:
        pt, de, notiz, kat = (k.get('pt') or '').strip(), (k.get('de') or '').strip(), (k.get('notiz') or '').strip(), k.get('kategorie')
        # Zeichen reparieren statt verwerfen
        for feld in ('pt', 'de', 'notiz'):
            v = (k.get(feld) or '').strip()
            v = v.replace(';', ',')
            v = re.sub(r'"([^"]*)"', r'„\1“', v).replace('"', '')
            v = v.replace('—', ',').replace(' – ', ', ')
            v = re.sub(r'\s+', ' ', v)
            k[feld] = v
        pt, de, notiz = k['pt'], k['de'], k['notiz']
        grund = None
        if not pt or not de: grund = 'leer'
        elif kat not in KATEGORIEN: grund = f'Kategorie {kat}'
        elif sieht_deutsch_aus(pt): grund = 'pt-Seite sieht deutsch aus'
        elif sieht_englisch_aus(de): grund = 'de-Seite sieht englisch aus'
        elif not schraegstrich_ok(pt): grund = 'Schrägstrich mit zwei verschiedenen Wörtern'
        elif len(notiz) < 40: grund = 'Notiz zu kurz'
        elif norm(pt) in b_pt: grund = f'pt schon im Bestand ({b_pt[norm(pt)][0]})'
        elif norm(pt) in n_pt: grund = 'pt doppelt in der Ernte'
        elif norm(de) in b_de: grund = f'de schon im Bestand: {b_de[norm(de)][1]}'
        elif norm(de) in n_de: grund = f'de doppelt in der Ernte: {n_de[norm(de)]}'
        if grund:
            raus.append({**k, 'grund': grund}); continue
        n_pt[norm(pt)] = pt; n_de[norm(de)] = pt
        gut.append(k)
    json.dump([{x: k[x] for x in ('pt', 'de', 'notiz', 'kategorie')} for k in gut],
              open(ziel, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(raus, open(ziel.replace('.json', '_raus.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(gut, open(ziel.replace('.json', '_voll.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(f'{len(karten)} geerntet, {len(gut)} bestehen, {len(raus)} fallen heraus')
    print('  Gründe:', dict(Counter(re.sub(r'[:(].*', '', r['grund']).strip() for r in raus).most_common()))
    print('  je Kategorie:', dict(Counter(k['kategorie'] for k in gut).most_common()))
    print('  je Klasse:', dict(sorted(Counter(k.get('klasse', '?') for k in gut).items(), key=lambda x: x[0][6:] + x[0][3:5] + x[0][:2])))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
