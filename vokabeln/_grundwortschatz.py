#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Grundwortschatz: Zahlen, Farben, Monate, Tage, Maße, Formen und was sonst fehlte.
Moritz' Wunsch vom 24.12.2026.

GRUPPEN   steht im eigenen Thema 18 und ist dort nach Gruppen geordnet. Ein Eintrag ist
          entweder die Kennung einer vorhandenen Karte (sie behält Text und Lernstand und
          zieht nur um) oder eine neue Karte:
          (pt, de, Notiz, Beispiel mit [Lücke], Beispiel auf Deutsch, Alltagsnutzen 0 bis 2)
DAZU      neue Karten für vorhandene Themen, Schlüssel ist die Themennummer.

Kennungen vergibt wie immer _katalog.json. pt nicht mehr ändern, daran hängt der Lernstand.
"""

GRUPPEN = [
    ('Zahlen 0 bis 10', [
        ('zero', 'null', 'In Telefonnummern sagst du jede Null einzeln: zero.', 'Hoje estão [zero] graus.', 'Heute sind es null Grad.', 1),
        ('um / uma', 'eins, ein / eine', 'Die Eins richtet sich nach dem Wort dahinter: um café, uma cerveja.', 'Queria [um] café, por favor.', 'Ich hätte gern einen Kaffee, bitte.', 2),
        ('dois / duas', 'zwei', 'Auch die Zwei hat zwei Formen: dois cafés, duas cervejas.', 'São [duas] cervejas, por favor.', 'Zwei Bier, bitte.', 2),
        ('três', 'drei', 'Mit Dach auf dem e. Drei hat nur eine Form, egal was dahinter steht.', 'O comboio parte às [três].', 'Der Zug fährt um drei ab.', 2),
        ('quatro', 'vier', 'Nicht verwechseln: quatro ist vier, quarto ist das Zimmer oder der vierte.', 'Somos [quatro] pessoas.', 'Wir sind vier Personen.', 2),
        ('cinco', 'fünf', 'Cinco para as oito heißt fünf vor acht.', 'Volto daqui a [cinco] minutos.', 'Ich bin in fünf Minuten zurück.', 2),
        ('seis', 'sechs', 'Am Telefon hörst du dafür in Brasilien oft meia.', 'Acordo sempre às [seis].', 'Ich wache immer um sechs auf.', 2),
        ('sete', 'sieben', 'Das e am Ende hörst du in Portugal kaum.', 'A semana tem [sete] dias.', 'Die Woche hat sieben Tage.', 2),
        ('oito', 'acht', 'Daqui a oito dias heißt in einer Woche, wie bei uns in acht Tagen.', 'O jantar é às [oito].', 'Das Abendessen ist um acht.', 2),
        ('nove', 'neun', 'Klingt fast wie novo, das heißt aber neu.', 'A loja abre às [nove].', 'Der Laden macht um neun auf.', 2),
        ('dez', 'zehn', 'In Portugal klingt das z am Ende wie sch.', 'Isto custa [dez] euros.', 'Das kostet zehn Euro.', 2),
    ]),
    ('Zahlen 11 bis 20', [
        ('onze', 'elf', 'Von elf bis fünfzehn enden alle Zahlen auf ze.', 'Normalmente vou dormir às [onze].', 'Normalerweise gehe ich um elf schlafen.', 2),
        ('doze', 'zwölf', 'Nicht verwechseln: doze ist zwölf, dois ist zwei.', 'O ano tem [doze] meses.', 'Das Jahr hat zwölf Monate.', 2),
        ('treze', 'dreizehn', 'Kommt von três, daher das tre am Anfang.', 'O autocarro número [treze] vai para o centro.', 'Der Bus Nummer dreizehn fährt ins Zentrum.', 1),
        ('catorze', 'vierzehn', 'In Brasilien siehst du auch quatorze.', 'A consulta é às [catorze] horas.', 'Der Termin ist um vierzehn Uhr.', 2),
        ('quinze', 'fünfzehn', 'Quinze dias heißt zwei Wochen, wörtlich fünfzehn Tage.', 'Chego daqui a [quinze] minutos.', 'Ich komme in fünfzehn Minuten an.', 2),
        ('dezasseis', 'sechzehn', 'In Portugal mit a: dezasseis. In Brasilien mit e: dezesseis.', 'O meu voo é às [dezasseis] horas.', 'Mein Flug geht um sechzehn Uhr.', 2),
        ('dezassete', 'siebzehn', 'In Portugal dezassete, in Brasilien dezessete.', 'O quarto custa [dezassete] euros por noite.', 'Das Zimmer kostet siebzehn Euro pro Nacht.', 2),
        ('dezoito', 'achtzehn', 'Aus dez und oito zusammengezogen.', 'Ela tem [dezoito] anos.', 'Sie ist achtzehn Jahre alt.', 2),
        ('dezanove', 'neunzehn', 'In Portugal dezanove, in Brasilien dezenove.', 'O jogo começa às [dezanove] horas.', 'Das Spiel beginnt um neunzehn Uhr.', 2),
        ('vinte', 'zwanzig', 'Danach mit e weiterzählen: vinte e um, vinte e dois. Vor weiblichen Wörtern vinte e uma.', 'Tenho uma nota de [vinte] euros.', 'Ich habe einen Zwanzigeuroschein.', 2),
    ]),
    ('Große Zahlen', [
        ('trinta', 'dreißig', 'Einunddreißig heißt trinta e um, also erst der Zehner und dann die Eins.', 'Este mês tem [trinta] dias.', 'Dieser Monat hat dreißig Tage.', 2),
        ('quarenta', 'vierzig', 'Mit qua am Anfang wie quatro.', 'Corro [quarenta] minutos por dia.', 'Ich laufe vierzig Minuten am Tag.', 2),
        ('cinquenta', 'fünfzig', 'Nicht verwechseln: cinquenta ist fünfzig, quinze ist fünfzehn.', 'Pode trocar uma nota de [cinquenta]?', 'Können Sie einen Fünfziger wechseln?', 2),
        ('sessenta', 'sechzig', 'Achte auf das e: sessenta ist sechzig, setenta ist siebzig.', 'Uma hora tem [sessenta] minutos.', 'Eine Stunde hat sechzig Minuten.', 2),
        ('setenta', 'siebzig', 'Mit t wie sete. Sechzig hat zwei s: sessenta.', 'O meu avô tem [setenta] anos.', 'Mein Opa ist siebzig Jahre alt.', 2),
        ('oitenta', 'achtzig', 'Kommt von oito.', 'Peso [oitenta] quilos.', 'Ich wiege achtzig Kilo.', 2),
        ('noventa', 'neunzig', 'Kommt von nove, hat aber nur noch nov.', 'Aqui só se pode andar a [noventa].', 'Hier darf man nur neunzig fahren.', 2),
        ('cem', 'hundert', 'Genau hundert heißt cem. Kommt noch etwas dazu, heißt es cento: cento e vinte.', 'O casaco custou [cem] euros.', 'Die Jacke hat hundert Euro gekostet.', 2),
        ('duzentos / duzentas', 'zweihundert', 'Ab zweihundert gibt es wieder zwei Formen: duzentos euros, duzentas pessoas.', 'A renda subiu [duzentos] euros.', 'Die Miete ist um zweihundert Euro gestiegen.', 2),
        ('quinhentos / quinhentas', 'fünfhundert', 'Tanzt aus der Reihe, es heißt nicht cincocentos.', 'Queria [quinhentos] gramas de frango.', 'Ich hätte gern fünfhundert Gramm Hähnchen.', 2),
        ('mil', 'tausend', 'Ohne um davor: mil euros. Zweitausend heißt dois mil.', 'Ganhei [mil] euros.', 'Ich habe tausend Euro gewonnen.', 2),
        ('um milhão', 'eine Million', 'Danach kommt de: um milhão de euros. Die Mehrzahl heißt milhões.', 'A cidade tem [um milhão] de habitantes.', 'Die Stadt hat eine Million Einwohner.', 1),
    ]),
    ('Reihenfolge und Teile', [
        'a2899',
        'a3391',
        'a3570',
        'a3704',
        'a3747',
        ('décimo / décima', 'zehnter / zehnte', 'Mit Akzent auf dem e. Der elfte heißt décimo primeiro.', 'O apartamento é no [décimo] andar.', 'Die Wohnung ist im zehnten Stock.', 1),
        'a0814',
        'a0895',
        ('o dobro', 'das Doppelte', 'O dobro de heißt doppelt so viel wie.', 'Aqui paguei o [dobro].', 'Hier habe ich das Doppelte bezahlt.', 1),
        ('um terço', 'ein Drittel', 'Zwei Drittel heißt dois terços.', 'Já li [um terço] do livro.', 'Ich habe schon ein Drittel des Buches gelesen.', 1),
        ('a dúzia', 'das Dutzend', 'Eier kaufst du so: uma dúzia de ovos. Ein halbes Dutzend heißt meia dúzia.', 'Queria uma [dúzia] de ovos.', 'Ich hätte gern ein Dutzend Eier.', 1),
    ]),
    ('Farben', [
        'a3498', 'a1198', 'a0971', 'a1073', 'a1165', 'a1006', 'a1313', 'a1361', 'a1366', 'a1296', 'a1399',
        ('roxo / roxa', 'lila', 'Für ein helles Lila hörst du auch lilás.', 'Ela comprou uma mala [roxa].', 'Sie hat eine lila Tasche gekauft.', 1),
        ('bege', 'beige', 'Bleibt bei männlich und weiblich gleich.', 'As calças [bege] ficam-te bem.', 'Die beige Hose steht dir gut.', 1),
        'a1223',
        ('prateado / prateada', 'silbern', 'Kommt von a prata, das Silber.', 'O meu carro é [prateado].', 'Mein Auto ist silbern.', 0),
        ('azul-claro', 'hellblau', 'Claro heißt hell und kommt hinter die Farbe. So geht es mit jeder Farbe: verde-claro.', 'Hoje levo a camisa [azul-claro].', 'Heute ziehe ich das hellblaue Hemd an.', 1),
        ('azul-escuro', 'dunkelblau', 'Escuro heißt dunkel und kommt hinter die Farbe: verde-escuro.', 'Procuro um fato [azul-escuro].', 'Ich suche einen dunkelblauen Anzug.', 1),
        ('às riscas', 'gestreift', 'Kariert heißt aos quadrados.', 'Gosto daquela camisola [às riscas].', 'Mir gefällt der gestreifte Pullover da.', 1),
    ]),
    ('Monate', [
        'a3741',
        ('fevereiro', 'Februar', 'Alle Monate schreibst du klein.', 'O Carnaval é quase sempre em [fevereiro].', 'Karneval ist fast immer im Februar.', 2),
        ('março', 'März', 'Mit Häkchen unter dem c, gesprochen wie ein scharfes s.', 'A primavera começa em [março].', 'Der Frühling beginnt im März.', 2),
        ('abril', 'April', 'Der 25 de Abril ist in Portugal ein großer Feiertag, der Tag der Freiheit.', 'Em [abril] chove muito.', 'Im April regnet es viel.', 2),
        'a3713',
        ('junho', 'Juni', 'Nur ein Buchstabe Unterschied: junho ist Juni, julho ist Juli.', 'As festas de Lisboa são em [junho].', 'Die Stadtfeste in Lissabon sind im Juni.', 2),
        'a3695',
        ('agosto', 'August', 'Im August sind in Portugal viele Leute im Urlaub.', 'Em [agosto] vamos de férias.', 'Im August fahren wir in den Urlaub.', 2),
        ('setembro', 'September', 'Vor dem Monat steht em ohne Artikel: em setembro.', 'As aulas começam em [setembro].', 'Der Unterricht beginnt im September.', 2),
        'a3719',
        ('novembro', 'November', 'Beim Datum sagst du de: dia dois de novembro.', 'O tempo piora em [novembro].', 'Das Wetter wird im November schlechter.', 2),
        ('dezembro', 'Dezember', 'Mit z in der Mitte.', 'O Natal é em [dezembro].', 'Weihnachten ist im Dezember.', 2),
    ]),
    ('Wochentage und Jahreszeiten', ['a1166', 'a1194', 'a1211', 'a1191', 'a1108', 'a1056', 'a1106']),
    ('Maße und Mengen', [
        ('o grama', 'das Gramm', 'Männlich, auch wenn es auf a endet: duzentos gramas.', 'São só dois [gramas] de sal.', 'Es sind nur zwei Gramm Salz.', 1),
        ('o quilo', 'das Kilo', 'Kurz für quilograma. Ein halbes Kilo heißt meio quilo.', 'Levo um [quilo] de batatas.', 'Ich nehme ein Kilo Kartoffeln.', 2),
        ('o litro', 'der Liter', 'Danach kommt de: um litro de leite.', 'Bebo dois [litros] de água por dia.', 'Ich trinke zwei Liter Wasser am Tag.', 2),
        ('o centímetro', 'der Zentimeter', 'Bei Körpergrößen sagst du um metro e oitenta für 1,80 Meter.', 'A mesa tem oitenta [centímetros] de largura.', 'Der Tisch ist achtzig Zentimeter breit.', 1),
        ('o metro quadrado', 'der Quadratmeter', 'O metro allein heißt der Meter und auch die U-Bahn.', 'A casa tem noventa [metros quadrados].', 'Die Wohnung hat neunzig Quadratmeter.', 1),
        'a1074',
        'a3734',
        'a1121',
        ('o par', 'das Paar (zwei Stück)', 'Für Dinge, die zusammengehören. Ein Liebespaar heißt o casal.', 'Preciso de um [par] de meias.', 'Ich brauche ein Paar Socken.', 1),
        'a4968',
    ]),
    ('Formen und Material', [
        ('redondo / redonda', 'rund', 'Steht hinter dem Wort: uma mesa redonda.', 'Temos uma mesa [redonda].', 'Wir haben einen runden Tisch.', 1),
        ('quadrado / quadrada', 'quadratisch, viereckig', 'O quadrado ist auch das Quadrat.', 'Prefiro o prato [quadrado].', 'Ich mag den viereckigen Teller lieber.', 0),
        ('o círculo', 'der Kreis', 'Mit Akzent auf dem ersten i.', 'Desenha um [círculo] no papel.', 'Zeichne einen Kreis auf das Papier.', 0),
        ('o triângulo', 'das Dreieck', 'Auch das Warndreieck im Auto heißt so.', 'Tens o [triângulo] no carro?', 'Hast du das Warndreieck im Auto?', 0),
        ('a linha', 'die Linie', 'Auch bei der U-Bahn: a linha verde.', 'Apanha a [linha] verde do metro.', 'Nimm die grüne U-Bahn-Linie.', 1),
        'a3608',
        ('o vidro', 'das Glas (Material)', 'Das Trinkglas heißt o copo.', 'Cuidado, a porta é de [vidro].', 'Vorsicht, die Tür ist aus Glas.', 1),
        ('o metal', 'das Metall', 'Die Mehrzahl heißt os metais.', 'A caixa é de [metal].', 'Die Kiste ist aus Metall.', 0),
        ('o plástico', 'das Plastik', 'Eine Plastiktüte heißt in Portugal um saco de plástico.', 'Não preciso de saco de [plástico].', 'Ich brauche keine Plastiktüte.', 1),
        ('o algodão', 'die Baumwolle', 'Auch die Watte heißt so.', 'Esta camisola é de [algodão].', 'Dieser Pullover ist aus Baumwolle.', 1),
    ]),
]

DAZU = {
    6: [
        ('o nariz', 'die Nase', 'Eine verstopfte Nase haben heißt ter o nariz entupido.', 'Tenho o [nariz] entupido.', 'Meine Nase ist verstopft.', 1),
        ('a boca', 'der Mund', 'Das c klingt wie k.', 'Abra a [boca], por favor.', 'Machen Sie bitte den Mund auf.', 1),
        ('a orelha', 'das Ohr (außen)', 'Das Ohr innen, mit dem du hörst, heißt o ouvido.', 'Ela tem brincos nas duas [orelhas].', 'Sie hat Ohrringe an beiden Ohren.', 1),
        ('o ouvido', 'das Ohr (innen)', 'Bei Ohrenschmerzen sagst du ouvido, nicht orelha.', 'Dói-me o [ouvido] esquerdo.', 'Mir tut das linke Ohr weh.', 1),
        ('o pescoço', 'der Hals, der Nacken', 'Der Hals innen, der bei Erkältung wehtut, heißt a garganta.', 'Acordei com dores no [pescoço].', 'Ich bin mit Nackenschmerzen aufgewacht.', 1),
        ('o ombro', 'die Schulter', 'Männlich, anders als im Deutschen.', 'Magoei o [ombro] no treino.', 'Ich habe mir im Training die Schulter verletzt.', 1),
    ],
    13: [
        ('o gato / a gata', 'die Katze', 'Ohne nähere Angabe sagst du o gato.', 'O meu [gato] dorme o dia todo.', 'Meine Katze schläft den ganzen Tag.', 1),
        ('o cavalo', 'das Pferd', 'Reiten heißt andar a cavalo.', 'Já andaste a [cavalo]?', 'Bist du schon mal geritten?', 0),
        ('a vaca', 'die Kuh', 'Rindfleisch heißt in Portugal carne de vaca.', 'As [vacas] estão no campo.', 'Die Kühe sind auf der Weide.', 1),
        ('o porco', 'das Schwein', 'Auch das Fleisch heißt so: carne de porco.', 'Não como carne de [porco].', 'Ich esse kein Schweinefleisch.', 1),
        ('o pássaro', 'der Vogel', 'Betont wird die erste Silbe, daher der Akzent.', 'Está um [pássaro] na janela.', 'Da sitzt ein Vogel am Fenster.', 1),
        ('o mosquito', 'die Mücke', 'Klingt fast wie im Deutschen Moskito.', 'Há muitos [mosquitos] aqui à noite.', 'Hier gibt es nachts viele Mücken.', 1),
    ],
    3: [
        ('a camisola', 'der Pullover', 'In Brasilien ist camisola ein Nachthemd, der Pullover heißt dort suéter.', 'Leva uma [camisola], está frio.', 'Nimm einen Pullover mit, es ist kalt.', 1),
        ('o vestido', 'das Kleid', 'Vestir heißt anziehen.', 'Ela comprou um [vestido] para a festa.', 'Sie hat ein Kleid für die Feier gekauft.', 1),
        ('as meias', 'die Socken', 'Einzeln: a meia. Meia heißt auch halb.', 'Onde estão as minhas [meias]?', 'Wo sind meine Socken?', 1),
        ('o chapéu', 'der Hut', 'Die Mehrzahl heißt os chapéus. Die Kappe heißt o boné.', 'Põe o [chapéu], está muito sol.', 'Setz den Hut auf, die Sonne ist stark.', 0),
        ('o cinto', 'der Gürtel', 'Auch der Gurt im Auto: o cinto de segurança.', 'Põe o [cinto], vamos embora.', 'Schnall dich an, wir fahren los.', 1),
        ('as cuecas', 'die Unterhose', 'Steht meist in der Mehrzahl.', 'Preciso de comprar [cuecas] novas.', 'Ich muss neue Unterhosen kaufen.', 1),
    ],
    2: [
        ('o tomate', 'die Tomate', 'Männlich, anders als im Deutschen.', 'Queria uma salada de [tomate].', 'Ich hätte gern einen Tomatensalat.', 1),
        ('o pimento', 'die Paprika', 'In Brasilien heißt sie o pimentão. Der Pfeffer heißt a pimenta.', 'Gosto de [pimento] vermelho na salada.', 'Ich mag rote Paprika im Salat.', 1),
        ('as uvas', 'die Trauben', 'Einzeln: a uva.', 'As [uvas] estão muito doces.', 'Die Trauben sind sehr süß.', 1),
        ('a pera', 'die Birne', 'Seit der Rechtschreibreform ohne Akzent.', 'Esta [pera] ainda está dura.', 'Diese Birne ist noch hart.', 0),
    ],
    4: [
        ('o norte', 'der Norden', 'No norte heißt im Norden.', 'O Porto fica no [norte] de Portugal.', 'Porto liegt im Norden von Portugal.', 1),
        ('o sul', 'der Süden', 'No sul heißt im Süden.', 'O Algarve fica no [sul].', 'Die Algarve liegt im Süden.', 1),
        ('o leste', 'der Osten', 'Auch o este ist richtig, este heißt aber sonst dieser.', 'O sol nasce a [leste].', 'Die Sonne geht im Osten auf.', 0),
        ('o oeste', 'der Westen', 'A oeste de heißt westlich von.', 'O vento vem de [oeste].', 'Der Wind kommt von Westen.', 0),
    ],
}


def neue_karten():
    """Alle neuen Karten, mit Thema, Gruppe und Platz in der Gruppe."""
    for g, (name, eintraege) in enumerate(GRUPPEN):
        for i, e in enumerate(eintraege):
            if not isinstance(e, str):
                # Zahlen und Monate kennt er großteils. Sie sollen in der Tagesrunde nicht vor
                # die Wörter rutschen, die ihm wirklich fehlen.
                if name.startswith(('Zahlen', 'Große', 'Monate')):
                    e = e[:5] + (min(e[5], 1),)
                yield e, 18, name, g * 100 + i
    for thema, eintraege in DAZU.items():
        for e in eintraege:
            yield e, thema, '', None


def umzug():
    """Vorhandene Karten, die ins Thema 18 ziehen: Kennung -> (Gruppe, Platz)."""
    return {e: (name, g * 100 + i) for g, (name, l) in enumerate(GRUPPEN) for i, e in enumerate(l) if isinstance(e, str)}
