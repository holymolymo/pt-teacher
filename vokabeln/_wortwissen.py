#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Wort antippen und erklärt bekommen (Moritz' Wunsch vom 26.12.2026): ../daten/woerter.json

w: {wort: [Bedeutung, Erklärung, Grundform]}   leere Felder hinten fehlen
v: {verb: [Bedeutung, {Formengruppe: "fünf Formen"}]}
Formengruppen: 0 bis 3 wie in _konj_tabellen.py (nur bei Verben, die dort fehlen), 4 seja, 5 fosse,
6 for, 7 irmos (nur wenn anders als 6), 8 feito/feita/feitos/feitas, 9 fazendo, 10 será.

Quellen in dieser Reihenfolge: _woerter.txt (von Hand), Einzelkarten, Ableitung (Mehrzahl, weiblich,
-mente). Verbformen werden gerechnet. Prüfen:  python3 -B _wortwissen.py
Läuft nach _trainer_daten.py und liest dessen Ergebnis.
"""
import json, os, re, sys, collections

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
from _formen import konjugiere

TRAINER = os.path.join(HIER, '..', 'daten', 'trainer.json')
ZIEL = os.path.join(HIER, '..', 'daten', 'woerter.json')
WORT = re.compile(r"[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*", re.I)
PRON = re.compile(r'-(me|te|se|lhe|nos|vos|lhes|lo|la|los|las|no|na|o|a|os|as)$')
GLATT = str.maketrans('áâéêíóôú', 'aaeeioou')

KONJ = {'ser': 'seja sejas seja sejamos sejam', 'estar': 'esteja estejas esteja estejamos estejam', 'ir': 'vá vás vá vamos vão',
        'saber': 'saiba saibas saiba saibamos saibam', 'querer': 'queira queiras queira queiramos queiram',
        'haver': 'haja hajas haja hajamos hajam', 'dar': 'dê dês dê dêmos deem',
        'acontecer': '  aconteça  aconteçam', 'chover': '  chova  ', 'calhar': '  calhe  calhem', 'doer': '  doa  doam'}
PART = {'fazer': 'feito', 'dizer': 'dito', 'ver': 'visto', 'escrever': 'escrito', 'abrir': 'aberto', 'pôr': 'posto', 'vir': 'vindo',
        'descobrir': 'descoberto', 'ganhar': 'ganho', 'gastar': 'gasto', 'pagar': 'pago', 'inscrever': 'inscrito', 'cobrir': 'coberto'}
AUCH_PART = {'entregar': 'entregue entregue entregues entregues', 'acender': 'aceso acesa acesos acesas'}
# Karten, die nur eine Verbform sind: Hier zählt die gerechnete Erklärung.
NUR_VERB = set('acertaste chove conheces consegui conseguiste depende escuta esquece estou parece percebes quis reservei seria adivinha imagina olha'.split())
# Hier wäre die Verbform fast immer die falsche Erklärung.
NUR_WORT = set('''bateria brinco curto curta desse deste entre leste leve mente sobre giro gira verão lixo furo filme filmes farto duro baixo atraso
melhoras teste telefone venda como para nada fora caso casa casas certo caro seca seco canto pais saia meta metas rio pele cara vaga cubo cubos fato fatos'''.split())
STARK = ('ser ir ter estar fazer dizer ver pôr vir dar poder querer saber trazer haver manter').split()


def moden(inf, t):
    """Die Formen, die in den Lerntabellen fehlen."""
    m = {}
    kl = 'or' if inf == 'pôr' else inf[-2:]
    dritte = '' == t['pres'][0]
    if inf in KONJ:
        m[4] = KONJ[inf].split(' ')
    else:
        s, wir = t['pres'][0][:-1], t['pres'][3]
        if kl == 'ar':
            s = re.sub('c$', 'qu', s); s = re.sub('g$', 'gu', s); s = re.sub('ç$', 'c', s)
            e = ['e', 'es', 'e', 'emos', 'em']
        else:
            e = ['a', 'as', 'a', 'amos', 'am']
        m[4] = [s + x for x in e]
        if inf.endswith('ear') or inf == 'odiar':
            m[4][3] = inf[:-2] + 'emos'
        elif re.search('[áâéêíóôú]', s) and s.translate(GLATT)[:4] == wir.translate(GLATT)[:4]:
            m[4][3] = s.translate(GLATT) + e[3]
    if not dritte:
        p = t['perf'][4][:-3]                              # eles fizeram → fize
        glatt = p[:-1] + 'i' if p.endswith('í') else p
        akz = {'a': 'á', 'e': 'é' if inf in STARK else 'ê', 'i': 'í', 'í': 'í', 'o': 'ô'}[p[-1]]
        m[5] = [p + 'sse', p + 'sses', p + 'sse', p[:-1] + akz + 'ssemos', p + 'ssem']
        m[6] = [glatt + 'r', p + 'res', glatt + 'r', glatt + 'rmos', p + 'rem']
        i = 'por' if inf == 'pôr' else inf
        j = i[:-2] + 'ír' if p.endswith('í') else i
        m[7] = [inf, j + 'es', inf, i + 'mos', j + 'em']
        if m[7] == m[6]:
            del m[7]
        f = {'dizer': 'dir', 'fazer': 'far', 'trazer': 'trar'}.get(inf, i)
        m[10] = [f + x for x in ('ei', 'ás', 'á', 'emos', 'ão')]
    p = PART.get(inf) or (inf[:-2] + ('ado' if kl == 'ar' else 'ído' if inf[-3:-2] in list('aou') and inf[-4:] != 'guir' else 'ido'))
    m[8] = [p, p[:-1] + 'a', p + 's', p[:-1] + 'as']
    if inf in AUCH_PART:
        m[8] = AUCH_PART[inf].split()
    m[9] = [(inf[:-1] if inf != 'pôr' else 'po') + 'ndo']
    return m


def lies_hand():
    w, verben, bed, nur = {}, {}, {}, set()
    for z in open(os.path.join(HIER, '_woerter.txt'), encoding='utf-8'):
        z = z.strip()
        if not z or z.startswith('#'):
            continue
        k, r = [x.strip() for x in z.split('=', 1)]
        if k.startswith('verb '):                          # verb pedir e_i = um etwas bitten
            k = k.split()[1:]
            bed[k[0]] = r
            verben[k[0]] = k[1] if len(k) > 1 else None
            continue
        if k.startswith('!'):
            k = k[1:].strip()
            nur.update(x.strip() for x in k.split(','))
        teile = [x.strip() for x in r.split('|')]
        for x in k.split(','):
            assert x.strip() not in w, 'doppelt: ' + x
            w[x.strip()] = teile
    return w, verben, bed, nur


def texte(a):
    if a.get('formen'):
        return
    for t, de in [(a['pt'], a['de']), (a.get('bsp'), a.get('bsp_de'))] + [tuple(x[:2]) for x in a.get('bsp2') or []]:
        if t and not re.search(r', (Gegenwart|Vergangenheit|Erzählvergangenheit|Standardstellung)', t):
            yield re.sub(r'[\[\]]', '', t), de
    for s, p in ((a.get('satz'), a['pt']), ((a.get('wahl') or {}).get('satz'), (a.get('wahl') or {}).get('pt') or a['pt'])):
        if s:
            yield s.replace('___', p), a['de']


def baue(d):
    hand, extra, bed, nur = lies_hand()
    A = d['aufgaben']
    import _konj_tabellen as KT
    tab = {v: dict(zip(KT.ZEITEN, z)) for v, z in d['konj'].items()}
    einzel = {}
    for a in A:
        if a['richtungen'][0] != 'pt_de' or '+' in a['pt']:
            continue
        pt, de = a['pt'].split(' / '), a['de'].split(' / ')
        for i, p in enumerate(pt):
            q = re.sub(r'^(o|a|os|as|um|uma)\s+', '', p.strip().lower().strip('.!?'))
            if WORT.fullmatch(q):
                # „alto / baixo“ gehört zu „groß / klein“: Teil für Teil zuordnen.
                b = de[i] if len(pt) == len(de) else a['de']
                if len(pt) == 1 or q not in einzel:
                    einzel[q] = [b.strip(), a.get('notiz', '') if len(pt) == 1 else '']
        if a.get('verb') and a.get('verb_de'):
            bed.setdefault(a['verb'], a['verb_de'])
    for a in A:
        if a.get('verb') and a.get('verb_de'):
            bed.setdefault(a['verb'], a['verb_de'])
    V, index = {}, collections.defaultdict(list)
    for v in list(d['konj']) + [x for x in extra if x not in d['konj']]:
        if v.endswith('-se'):
            b = bed.get(v) or (einzel.get(v) or [''])[0]
            if b:
                V[v] = [b]
            continue
        neu = v not in tab
        t = konjugiere(v, extra[v]) if neu else tab[v]
        m = moden(v, t)
        if neu:
            m = {**{i: t[z] for i, z in enumerate(KT.ZEITEN)}, **m}
        for g, f in {**{i: t[z] for i, z in enumerate(KT.ZEITEN)}, **m}.items():
            for i, x in enumerate(f):
                if x:
                    index[x].append((v, g, i))
        index[v].append((v, -1, 0))
        b = bed.get(v) or (einzel.get(v) or [''])[0]
        V[v] = [b, {g: ' '.join(x or '-' for x in f) for g, f in m.items()}]
    for v in bed:
        if v.endswith('-se'):
            V.setdefault(v, [bed[v]])

    def grund(w):
        """Mehrzahl oder weibliche Form eines bekannten Wortes."""
        kand = []
        if w.endswith('s'):
            kand += [(w[:-1], 'Mehrzahl')]
            for a, b in (('ões', 'ão'), ('ães', 'ão'), ('ãos', 'ão'), ('ais', 'al'), ('éis', 'el'), ('eis', 'el'), ('eis', 'il'), ('óis', 'ol'), ('is', 'il'), ('ns', 'm'), ('res', 'r'), ('zes', 'z'), ('ses', 's')):
                if w.endswith(a):
                    kand.append((w[:-len(a)] + b, 'Mehrzahl'))
        if w.endswith('a'):
            kand.append((w[:-1] + 'o', 'weibliche Form'))
        if w.endswith('as'):
            kand.append((w[:-2] + 'o', 'weibliche Mehrzahl'))
        for k, art in kand:
            if k in hand or k in einzel:
                return k, art
        return None

    # Deutsche Wörter in zwei Fragekarten und Fachwörter.
    keine = set('auf es europäischem gab man portugiesisch sagt wie conjuntivo'.split())
    W, offen, kontext = {}, collections.Counter(), {}
    alle = collections.Counter()
    for a in A:
        for t, de in texte(a):
            for x in WORT.findall(re.sub(r'\+.*', '', t)):          # „depois de + Infinitiv“
                alle[x.lower()] += 1
                kontext.setdefault(x.lower(), (t, de))
    for w in sorted((set(alle) | set(hand)) - keine):
        e = None
        if w in hand:
            e = list(hand[w])
        elif w in einzel and w not in NUR_VERB and w not in V:
            e = list(einzel[w])
        elif w not in index and grund(w):
            k, art = grund(w)
            b = (hand.get(k) or einzel.get(k))[0]
            e = [art[0].upper() + art[1:] + ' von ' + k + ': ' + b]
        if e:
            if w in ('era', 'queria'):
                e = (e + ['', '', ''])[:3] + [2]
            elif w in nur or w in NUR_WORT:
                e = (e + ['', '', ''])[:3] + [1]
            while e and not e[-1]:
                e.pop()
            W[w] = e
            continue
        if w in index:
            continue
        r = PRON.sub('', w)
        kandidaten = [r, r + 's', r + 'r', r.translate(GLATT) + 'r', r[:-1] + {'á': 'a', 'ê': 'e', 'í': 'i', 'ô': 'ô'}.get(r[-1:], r[-1:]) + 'r']
        if r != w and any(x in index for x in kandidaten):
            continue
        offen[w] = alle[w]
    ohne = [v for v, x in V.items() if not x[0]]
    return {'w': W, 'v': V}, offen, kontext, ohne, index


def main():
    d = json.load(open(TRAINER, encoding='utf-8'))
    raus, offen, kontext, ohne, index = baue(d)
    if '-v' in sys.argv:
        for v, x in raus['v'].items():
            if len(x) > 1:
                print(v, '|', x[0], '|', ' / '.join(f'{g}: {f}' for g, f in x[1].items()))
    if '-w' in sys.argv:
        for w, x in raus['w'].items():
            print(w, '=', ' | '.join(map(str, x)))
    with open(ZIEL, 'w', encoding='utf-8') as fh:
        json.dump(raus, fh, ensure_ascii=False, separators=(',', ':'))
    print(f"{len(raus['w'])} Wörter, {len(raus['v'])} Verben, {len(index)} Verbformen, {os.path.getsize(ZIEL)//1024} kB")
    print('Verben ohne Bedeutung:', ' '.join(ohne))
    print(len(offen), 'Wörter ohne Erklärung:')
    for w in sorted(offen):
        print('  ', w, '|', kontext[w][0][:60], '|', (kontext[w][1] or '')[:60])


if __name__ == '__main__':
    main()
