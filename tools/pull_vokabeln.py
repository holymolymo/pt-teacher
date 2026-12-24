#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Liest Moritz' Stand im Vokabeltrainer aus Supabase.

Am Anfang jeder Sitzung aufrufen, zusammen mit pull_results.py:

    python3 tools/pull_vokabeln.py            # Überblick
    python3 tools/pull_vokabeln.py --schwach  # nur was hakt
    python3 tools/pull_vokabeln.py --tage 7   # nur die letzte Woche
    python3 tools/pull_vokabeln.py --json     # roh zum Weiterrechnen

Die Daten liegen seit 22.12.2026 im Brain-Projekt (Schublade pt), der Weg führt
über die Edge Function „pt-app“ und braucht keinen Schlüssel. Kommt hier ein
Verbindungsfehler, geht nichts verloren: Moritz' Antworten warten auf seinem
Gerät in der Warteschlange.

Zeilen mit quelle = 'uebernahme' sind keine Antworten. Das ist der Lernstand,
den ein Gerät beim Umzug einmal nachgereicht hat. Sie zählen beim Stand mit,
aber nicht bei Antworten und Lerntagen.
"""

import argparse, collections, json, sys, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

URL   = 'https://hbidncsgqxucqmubjdjq.supabase.co/functions/v1/pt-app'
NOTEN = {0: 'nicht gut', 1: 'geht so', 2: 'sitzt'}


def hole(pfad, params):
    req = urllib.request.Request(f'{URL}/{pfad}?{urllib.parse.urlencode(params)}')
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--tage', type=int, help='nur Antworten der letzten N Tage')
    p.add_argument('--schwach', action='store_true', help='nur Aufgaben, die zuletzt nicht saßen')
    p.add_argument('--json', action='store_true', help='Rohdaten ausgeben')
    a = p.parse_args()

    params = {'limit': '10000'}
    if a.tage:
        seit = (datetime.now(timezone.utc) - timedelta(days=a.tage)).isoformat()
        params['seit'] = seit

    try:
        log = hole('vokabel_log', params)
    except urllib.error.URLError as e:
        print(f'Kein Zugriff auf die Datenbank: {e}')
        sys.exit(1)

    if a.json:
        print(json.dumps(log, ensure_ascii=False, indent=1))
        return

    if not log:
        print('Noch keine einzige Antwort im Vokabeltrainer.')
        print('Entweder hat Moritz noch nicht angefangen, oder seine Antworten hängen')
        print('noch auf dem Gerät und kommen beim nächsten Öffnen der App.')
        return

    # Karten, die er in der App als unpassend weggedrückt hat (keine Antworten)
    gemeldet = [z for z in log if z.get('richtung') == 'meldung']
    # ebenso „wunsch“ und „check“ aus der Einstufung: Merkzettel, keine Antworten
    # Notizen, die er beim Üben an eine Karte geschrieben hat, je Karte die neueste
    notizen = {}
    for z in log:
        if z.get('richtung') == 'notiz':
            notizen.setdefault(z['aufgabe_id'], z)
    log = [z for z in log if z.get('richtung') not in ('meldung', 'wunsch', 'check', 'notiz')]
    if notizen:
        print(f'Seine Notizen an Karten ({len(notizen)}):')
        for z in notizen.values():
            print(f'   {z["aufgabe_id"]:7} {(z.get("pt") or "")[:40]:42} {z.get("antwort") or ""}')
        print()
    if gemeldet:
        print(f'Von ihm als unpassend gemeldet ({len(gemeldet)}):')
        for z in gemeldet[:30]:
            print(f'   {z["aufgabe_id"]:7} {(z.get("pt") or "")[:50]:52} {(z.get("de") or "")[:40]}')
        print()

    # Aktueller Stand je Aufgabe = neueste Zeile (die Liste kommt absteigend sortiert)
    stand = {}
    for z in log:
        stand.setdefault(z['aufgabe_id'], z)
    uebernommen = sum(1 for z in log if z.get('quelle') == 'uebernahme')
    log = [z for z in log if z.get('quelle') != 'uebernahme']

    noten = collections.Counter(z['note'] for z in stand.values())
    pakete = collections.defaultdict(lambda: collections.Counter())
    for z in stand.values():
        pakete[z.get('paket') or '?'][z['note']] += 1

    tage = collections.Counter(z['client_ts'][:10] for z in log)

    print(f'{len(log)} Antworten, {len(stand)} verschiedene Aufgaben mit Lernstand')
    if uebernommen:
        print(f'davon {uebernommen} Lernstände beim Umzug vom Gerät übernommen (ohne einzelne Antworten)')
    if log:
        print(f'von {log[-1]["client_ts"][:16]} bis {log[0]["client_ts"][:16]}, an {len(tage)} verschiedenen Tagen')
    print()

    print('Wie steht es um die Aufgaben, die er schon gesehen hat:')
    for n in (2, 1, 0):
        anteil = noten[n] / len(stand) * 100 if stand else 0
        print(f'   {NOTEN[n]:10} {noten[n]:5}  ({anteil:.0f} %)')

    print('\nJe Paket (sitzt / geht so / nicht gut):')
    for paket, c in sorted(pakete.items(), key=lambda kv: -sum(kv[1].values())):
        gesamt = sum(c.values())
        print(f'   {paket:16} {gesamt:4} gesehen   {c[2]:4} / {c[1]:4} / {c[0]:4}')

    print('\nDie letzten sieben Lerntage:')
    for tag, n in sorted(tage.items(), reverse=True)[:7]:
        print(f'   {tag}   {n:4} Antworten')

    schwach = sorted([z for z in stand.values() if z['note'] == 0],
                     key=lambda z: (z.get('paket') or '', z.get('pt') or ''))
    if schwach:
        grenze = len(schwach) if a.schwach else 25
        print(f'\nWas gerade nicht sitzt ({len(schwach)} Aufgaben, hier {min(grenze, len(schwach))}):')
        for z in schwach[:grenze]:
            antwort = f'  er tippte: {z["antwort"]}' if z.get('antwort') else ''
            print(f'   [{(z.get("paket") or "?")[:12]:13}] {(z.get("pt") or "")[:40]:42} {(z.get("de") or "")[:34]}{antwort}')

    falsch = [z for z in log if z.get('antwort') and z.get('richtig') is False]
    if falsch:
        print(f'\nGetippte Antworten, die falsch waren ({len(falsch)}, hier die letzten 20):')
        for z in falsch[:20]:
            print(f'   {z["client_ts"][:10]}  {(z.get("de") or "")[:40]:42} er: {z["antwort"][:22]:24} richtig: {(z.get("pt") or "")[:22]}')


if __name__ == '__main__':
    main()
