#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
klassen_abgleich.py — zeigt, was im Klassen-Dokument NEU ist.

Paulo schreibt in jeder Stunde in ein fortlaufendes Google Doc. Dieses Werkzeug
holt das Dokument, zerlegt es in Stunden und vergleicht jede Stunde mit dem
Stand, der zuletzt zu Karten verarbeitet wurde. So wird bei jedem Abruf nur das
bearbeitet, was wirklich dazugekommen ist, und nichts doppelt angelegt.

    python3 tools/klassen_abgleich.py            zeigt neue und geänderte Stunden
    python3 tools/klassen_abgleich.py --text     gibt deren Text aus (zum Verarbeiten)
    python3 tools/klassen_abgleich.py --merken   hält den jetzigen Stand als verarbeitet fest

Der Stand liegt in vokabeln/_klassen_stand.json. Verglichen wird zeilenweise:
ergänzt Paulo nachträglich eine alte Stunde, tauchen nur die neuen Zeilen auf.
"""
import hashlib, json, os, re, sys, urllib.request, datetime

DOC = 'https://docs.google.com/document/d/1Mlbc12UdTlo5Ue1-XS-mcO_tauyFVAcbob1mZyUVWXQ/export?format=txt'
WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAND = os.path.join(WURZEL, 'vokabeln', '_klassen_stand.json')
DATUM = re.compile(r'^\s*(\d{1,2})[./](\d{1,2})[./](\d{2,4})\s*$')

def hole():
    with urllib.request.urlopen(urllib.request.Request(DOC, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40) as r:
        return r.read().decode('utf-8').lstrip('﻿').replace('\r\n', '\n')

def zerlege(text):
    """Liefert {datum: [zeilen]} in der Reihenfolge des Dokuments."""
    stunden, aktuell = {}, None
    for z in text.split('\n'):
        m = DATUM.match(z)
        if m:
            t, mo, j = m.groups()
            aktuell = f'{int(t):02d}.{int(mo):02d}.{j if len(j) == 4 else "20" + j}'
            stunden.setdefault(aktuell, [])
            continue
        if aktuell is None:
            aktuell = 'ohne Datum'; stunden.setdefault(aktuell, [])
        z = z.strip()
        if z: stunden[aktuell].append(z)
    return stunden

def kurz(z):
    return hashlib.sha1(re.sub(r'\s+', ' ', z.strip().lower()).encode('utf-8')).hexdigest()[:12]

def main():
    stunden = zerlege(hole())
    stand = json.load(open(STAND, encoding='utf-8')) if os.path.exists(STAND) else {}

    if '--merken' in sys.argv:
        heute = datetime.date.today().isoformat()
        neu = {}
        for d, zeilen in stunden.items():
            alt = stand.get(d, {})
            hashes = sorted({kurz(z) for z in zeilen})
            neu[d] = {'zeilen': len(zeilen), 'hashes': hashes,
                      'verarbeitet': alt.get('verarbeitet', heute) if alt.get('hashes') == hashes else heute}
        json.dump(neu, open(STAND, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        print(f'{len(neu)} Stunden mit {sum(v["zeilen"] for v in neu.values())} Zeilen als verarbeitet festgehalten.')
        return

    offen = {}
    for d, zeilen in stunden.items():
        bekannt = set(stand.get(d, {}).get('hashes', []))
        frisch = [z for z in zeilen if kurz(z) not in bekannt]
        if frisch: offen[d] = (frisch, d not in stand)

    if not offen:
        print(f'Nichts Neues. {len(stunden)} Stunden, alle verarbeitet.'); return

    if '--text' in sys.argv:
        for d, (frisch, _) in offen.items():
            print(d); print('\n'.join(frisch)); print()
        return

    print(f'{len(stunden)} Stunden im Dokument, {len(offen)} mit neuem Inhalt:')
    for d, (frisch, ganz_neu) in offen.items():
        print(f'  {d}   {len(frisch):4d} neue Zeilen   {"neue Stunde" if ganz_neu else "nachträglich ergänzt"}')

if __name__ == '__main__':
    main()
