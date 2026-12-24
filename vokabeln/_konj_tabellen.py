#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Konjugation unter jeder Verb-Karte (Moritz' Wunsch vom 23.12.2026).

baue(aufgaben) liefert die Tabellen {verb: [Gegenwart, Vergangenheit, Früher, würde]} mit je fünf
Formen und trägt in jede passende Karte kj = [verb, Zeitnummer] ein. Die Zeit ist die, die auf der
Karte wirklich vorkommt. Ist nicht eindeutig, welches Verb oder welche Zeit gemeint ist, bleibt die
Karte ohne Tabelle: lieber keine als eine falsche.

Die Verben hier unten bekommen NUR eine Tabelle, keine eigenen Übungen. Übungen entstehen aus
_verben.py, _verben_neu.py und _verben_klassen.py.

Prüfliste ansehen:  python3 -B _konj_tabellen.py
"""
import os, re, sys

HIER = os.path.dirname(os.path.abspath(__file__))
ZEITEN = ('pres', 'perf', 'imp', 'cond')

REGEL = """abrir adiar aguentar apagar aperceber arranjar aproximar atrasar avisar buscar carregar casar chamar chorar
combinar confundir convidar cortar dançar defender deitar demitir demorar descontar desligar desmarcar devolver distinguir
emprestar ensinar escrever estacionar explicar faltar festejar gozar guardar habituar inscrever lembrar levantar lidar
magoar marcar meter mexer planear preencher preocupar puxar recuperar resultar saltar sentar sobrar tornar""".split()
WECHSEL = {'seguir': 'e_i', 'servir': 'e_i', 'vestir': 'e_i', 'mentir': 'e_i', 'divertir': 'e_i', 'repetir': 'e_i', 'descobrir': 'o_u'}
# Nur in der dritten Person üblich.
NUR_DRITTE = ['acontecer', 'chover', 'calhar']
VON_HAND = {
    'subir': {'pres': 'subo sobes sobe subimos sobem'},
    'fugir': {'pres': 'fujo foges foge fugimos fogem'},
    'medir': {'pres': 'meço medes mede medimos medem'},
    'valer': {'pres': 'valho vales vale valemos valem'},
    'odiar': {'pres': 'odeio odeias odeia odiamos odeiam'},
    'conduzir': {'pres': 'conduzo conduzes conduz conduzimos conduzem'},
    'produzir': {'pres': 'produzo produzes produz produzimos produzem'},
    'traduzir': {'pres': 'traduzo traduzes traduz traduzimos traduzem'},
    'reduzir': {'pres': 'reduzo reduzes reduz reduzimos reduzem'},
    'rir': {'pres': 'rio ris ri rimos riem'},
    'construir': {'pres': 'construo constróis constrói construímos constroem', 'perf': 'construí construíste construiu construímos construíram',
                  'imp': 'construía construías construía construíamos construíam'},
    'cair': {'pres': 'caio cais cai caímos caem', 'perf': 'caí caíste caiu caímos caíram', 'imp': 'caía caías caía caíamos caíam'},
    'trair': {'pres': 'traio trais trai traímos traem', 'perf': 'traí traíste traiu traímos traíram', 'imp': 'traía traías traía traíamos traíam'},
    'descontrair': {'pres': 'descontraio descontrais descontrai descontraímos descontraem', 'perf': 'descontraí descontraíste descontraiu descontraímos descontraíram',
                    'imp': 'descontraía descontraías descontraía descontraíamos descontraíam'},
    'manter': {'pres': 'mantenho manténs mantém mantemos mantêm', 'perf': 'mantive mantiveste manteve mantivemos mantiveram',
               'imp': 'mantinha mantinhas mantinha mantínhamos mantinham'},
}
DOER = {'pres': ['', '', 'dói', '', 'doem'], 'perf': ['', '', 'doeu', '', 'doeram'], 'imp': ['', '', 'doía', '', 'doíam'], 'cond': ['', '', 'doeria', '', 'doeriam']}


def tabellen():
    sys.path.insert(0, HIER)
    import _trainer_daten as T
    from _formen import konjugiere, reflexiv_formen
    _, verben, reflexive = T.alle_verben()
    t = {inf: {z: list(v[z]) for z in ZEITEN} for inf, v in verben.items()}
    for inf in REGEL + list(WECHSEL) + NUR_DRITTE + list(VON_HAND):
        if inf in t:
            continue
        k = konjugiere(inf, WECHSEL.get(inf))
        for z, reihe in VON_HAND.get(inf, {}).items():
            k[z] = reihe.split()
        if inf in NUR_DRITTE:
            k = {z: [f if i in (2, 4) and not (inf == 'chover' and i == 4) else '' for i, f in enumerate(k[z])] for z in ZEITEN}
        t[inf] = {z: k[z] for z in ZEITEN}
    t['doer'] = DOER
    for v in t.values():
        assert all(len(v[z]) == 5 for z in ZEITEN)
    # Mit me, te, se: Grundverb plus Pronomen. Die würde-Form schiebt das Pronomen in die Mitte
    # (chamar-me-ia), das sagt im Alltag niemand. Sie fehlt deshalb.
    r = {}
    for inf in list(t):
        if '' in t[inf]['pres']:
            continue
        r[inf + '-se'] = {z: reflexiv_formen(t[inf][z])[0] for z in ZEITEN[:3]}
    for inf, v in reflexive.items():
        assert r[inf]['pres'] == v['nach'], inf
    return t, r


# Sehen aus wie Verbformen, sind im Satz aber fast immer etwas anderes.
NIE = set('''como para nada sobre fora parte partes era cedo caso caros caro certo entre pelo pela marca marcas testes
sente sentes vão mande cada tudo pares passo rio ria junto pronto completo suma meta metas casa casas certa seca seco
canto fumo voo voos envio regresso cheiro grelha dado visto assado posto pago gasto gastos limpo limpa vendo provas
prova conta contas cozinha cozinhas compras compra corte cortes janta almoço treino treinos trabalho trabalhos desconto descontos
encomenda encomendas entrega entregas reserva reservas baixo baixa curto curta giro gira procura pesquisa pesquisas escolha escolhas ajuda controlo registo
desejo desejos nota notas visita visitas luta troca trocas conversa conversas melhoras mostra custo custos volta voltas
jogo jogos pergunta perguntas passeio passeios toca trato trata usos uso cria crias seguro segue segura espera foca'''.split())
VOR_NOMEN = set('''o a os as um uma uns umas do da dos das no na nos nas ao à aos às de em por para com sem pelo pela meu minha meus minhas teu tua
teus tuas seu sua seus suas nosso nossa nossos nossas este esta estes estas esse essa esses essas aquele aquela muito muita muitos muitas
mais menos dois duas três outro outra cada qual boa bom nova novo primeiro primeira próxima próximo alguma algum nenhum nenhuma'''.split())
VOR_VERB = set('''eu tu ele ela nós eles elas você vocês não já nunca se que quando também só sempre me te lhe nos lhes gente ainda porque onde quem'''.split())
GEHEN = re.compile(r'\b(ging\w*|gegangen|gefahren|fuhr\w*|geflogen|flog\w*|gereist|gelaufen|unterwegs)\b', re.I)
SEIN = re.compile(r'\b(war\w*|gewesen|wurde\w*|worden)\b', re.I)
WOERTER = re.compile(r'[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*', re.I)
PRON = re.compile(r'-(me|te|se|lhe|nos|lhes|lo|la|los|las|o|a|os|as)$')


def index(t):
    ix = {}
    for inf, v in t.items():
        for zi, z in enumerate(ZEITEN):
            for i, f in enumerate(v[z]):
                if f:
                    ix.setdefault(f, set()).add((inf, zi, i))
    return ix


def finde(satz, de, ix, t):
    """Alle sicher erkannten Verbformen des Satzes: [(Wort, Verb, Zeit, Personen, Stelle)]."""
    raus, ws = [], list(WOERTER.finditer(satz))
    for n, m in enumerate(ws):
        roh = m.group(0).lower()
        w = PRON.sub('', roh)
        angehaengt = w != roh
        if roh.endswith('mo-nos'):
            w += 's'
        moeglich = ix.get(w)
        if not moeglich:
            continue
        davor = ws[n - 1].group(0).lower() if n and not re.search(r'[.!?;,:]', satz[ws[n - 1].end():m.start()]) else ''
        if davor in VOR_NOMEN and not angehaengt:
            continue
        if w in NIE and davor not in VOR_VERB and not angehaengt:
            continue
        if w in ('como', 'para', 'nada', 'era', 'parte') and davor != 'eu' and w != 'era':
            continue
        verben = {v for v, _, _ in moeglich}
        if w == 'é' and re.match(r'\s+que\b', satz[m.end():]):
            continue                              # „Onde é que vais?“: das é que ist nur Füllung
        if w == 'preciso' and davor in ('é', 'foi', 'era'):
            continue                              # „É preciso …“ heißt man muss
        if verben == {'ser', 'ir'}:
            # „Fui ao médico“ heißt auf Deutsch oft „Ich war beim Arzt“, ist aber ir.
            wohin = re.match(r'\s+(ao|aos|à|às|para|a uma?|[a-zà-ÿ]+(ar|er|ir))\b', satz[m.end():])
            geht = bool(wohin or GEHEN.search(de))
            ist = not wohin and bool(SEIN.search(de))
            if geht == ist:
                continue
            moeglich = {x for x in moeglich if x[0] == ('ir' if geht else 'ser')}
        elif len(verben) > 1:
            continue
        zeiten = {z for _, z, _ in moeglich}
        if len(zeiten) > 1:
            continue
        verb, zeit = next(iter(moeglich))[:2]
        personen = {i for _, _, i in moeglich}
        # Aufforderungen sehen aus wie die Er-Form: „Fala mais devagar.“
        if zeit == 0 and personen == {2} and not davor:
            if not re.match(r'\W*(er|sie|es|man|das|der|die|hier|heute|ist|hat|kann|darf|geht|gibt|mein|meine)\b', de, re.I):
                continue
        # „Mudei-me“ gehört zu mudar-se, wenn Person und Pronomen zusammenpassen.
        if angehaengt and zeit < 3 and len(personen) == 1:
            if roh.endswith(('-me', '-te', '-se', '-nos', '-se')[next(iter(personen))]) and '' not in t[verb]['pres']:
                verb += '-se'
        raus.append((m.group(0), verb, zeit, personen, m.start()))
    return raus


def baue(aufgaben):
    t, r = tabellen()
    ix = index(t)
    alle = {**t, **r}
    benutzt = set()
    for a in aufgaben:
        kj = None
        if a['typ'] in ('form', 'reihe'):
            benutzt.add(a['verb'])               # Verb und Zeit stehen schon in der Aufgabe
            continue
        if a['typ'] == 'luecke':
            v = a.get('v')
            if v in t:
                f = a['pt'].lower()
                if v + '-se' in r and re.search('-(me|te|se|nos)$', f):
                    z = [i for i, x in enumerate(ZEITEN[:3]) if f in r[v + '-se'][x]]
                    if len(z) == 1:
                        a['kj'] = [v + '-se', z[0]]
                        benutzt.add(v + '-se')
                    continue
                z = [i for i, x in enumerate(ZEITEN) if f in t[v][x]]
                if len(z) > 1:
                    z = [i for i in z if i == {'perf-reg': 1, 'perf-unreg': 1, 'pres-unreg': 0, 'imperfeito': 2}.get(a['g'])]
                if len(z) == 1:
                    kj = [v, z[0]]
        elif '+' not in a['pt'] and not re.search(r', (Gegenwart|Vergangenheit|Erzählvergangenheit|Standardstellung)', a['pt']):
            kj = karte(a, t, r, ix)
        if kj:
            a['kj'] = kj
            benutzt.add(kj[0])
    print(f"{sum(1 for a in aufgaben if a.get('kj'))} Karten mit Konjugation, {len(alle)} Tabellen")
    # Alle Grundverben gehen mit, damit auch Karten aus dem Chat ihre Tabelle finden. Von den
    # Verben mit -se nur die, die vorkommen.
    return {v: [x[z] for z in ZEITEN if z in x] for v, x in alle.items() if v in t or v in benutzt}


def karte(a, t, r, ix):
    erst = re.split(r' / ', a['pt'])[0].strip()
    w = erst.split()[0].lower().strip('.,!?') if erst else ''
    lu = re.search(r'\[([^\]]+)\]', a.get('bsp') or '')
    bsp = re.sub(r'[\[\]]', '', a.get('bsp') or '')
    if w in t or w in r:                         # Karte mit Grundform: „conduzir“, „dar uma volta“
        verb = w
        # Welche Zeit zeigt der Beispielsatz?
        if lu:
            basis = w[:-3] if w.endswith('-se') else w
            for f in finde(bsp, a.get('bsp_de') or '', ix, t):
                if f[1] in (basis, basis + '-se') and lu.start() <= f[4] < lu.end():
                    return [verb, min(f[2], 2) if verb in r else f[2]]
        return [verb, 0]
    funde = finde(a['pt'], a['de'], ix, t)
    if not funde:
        return None
    # Bei mehreren Verben zählt das inhaltlich wichtigere: erst Vergangenes, dann alles außer den Hilfswörtern.
    hilfe = {'ser', 'estar', 'ter', 'ir'}
    funde.sort(key=lambda f: (f[2] not in (1, 2), f[1] in hilfe, f[4]))
    return [funde[0][1], funde[0][2]]


if __name__ == '__main__':
    import json
    d = json.load(open(os.path.join(HIER, '..', 'daten', 'trainer.json'), encoding='utf-8'))
    for a in d['aufgaben']:
        if a.get('kj') and a['richtungen'][0] == 'pt_de':
            print(a['id'], a['kj'][0], ZEITEN[a['kj'][1]], '|', a['pt'], '|', a['de'][:60], '|', a.get('bsp', '') if len(a['pt'].split()) < 3 else '')
