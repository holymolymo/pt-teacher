/* =============================================================================
   grammatik-regeln.js — die zwölf Grammatikblöcke mit ihrer Kurzregel
   =============================================================================
   Die Aufgaben dazu stehen in vokabeln/_grammatik.txt (Feld g = id hier).
   Ein Block erklärt GENAU eine Sache, in Alltagssprache und auf einen Blick.
   test: Abschnitt im Einstufungstest, aus dem die Ausgangslage kommt.
   thema: unter diesem Namen landet das Ergebnis auf der Seite Fortschritt.
   ========================================================================== */
(function () {
  'use strict';
  var P = ['ich', 'du', 'er/sie/Sie', 'wir', 'sie/ihr'];
  window.PTGrammatik = [
    { id: 'perf-unreg', titel: 'Gestern: fui, fiz, tive', unter: 'Vergangenheit der wichtigsten Verben', test: /Perfeito/, thema: 'perfeito',
      regel: ['Was gestern oder letzte Woche passiert und vorbei ist, steht in dieser Zeit.',
              'Die häufigsten Verben haben eigene Formen. Lern zuerst ich und er/sie, die brauchst du am meisten.',
              'ir heißt gehen, ser sein, fazer machen, ter haben, estar sein, ver sehen, vir kommen, dizer sagen, poder können, dar geben, querer wollen, saber wissen, trazer mitbringen, pôr legen.'],
      tabelle: [['', 'ir / ser', 'fazer', 'ter', 'estar'], [P[0], 'fui', 'fiz', 'tive', 'estive'], [P[1], 'foste', 'fizeste', 'tiveste', 'estiveste'],
                [P[2], 'foi', 'fez', 'teve', 'esteve'], [P[3], 'fomos', 'fizemos', 'tivemos', 'estivemos'], [P[4], 'foram', 'fizeram', 'tiveram', 'estiveram']],
      tabelle2: [['', 'ver', 'vir', 'dizer', 'poder'], [P[0], 'vi', 'vim', 'disse', 'pude'], [P[1], 'viste', 'vieste', 'disseste', 'pudeste'],
                [P[2], 'viu', 'veio', 'disse', 'pôde'], [P[3], 'vimos', 'viemos', 'dissemos', 'pudemos'], [P[4], 'viram', 'vieram', 'disseram', 'puderam']],
      tabelle3: [['', 'dar', 'querer', 'saber'], [P[0], 'dei', 'quis', 'soube'], [P[1], 'deste', 'quiseste', 'soubeste'], [P[2], 'deu', 'quis', 'soube'],
                [P[3], 'demos', 'quisemos', 'soubemos'], [P[4], 'deram', 'quiseram', 'souberam']],
      tabelle4: [['', 'trazer', 'pôr'], [P[0], 'trouxe', 'pus'], [P[1], 'trouxeste', 'puseste'], [P[2], 'trouxe', 'pôs'], [P[3], 'trouxemos', 'pusemos'], [P[4], 'trouxeram', 'puseram']],
      beispiele: [['Ontem fui ao ginásio.', 'Gestern war ich im Fitnessstudio.'], ['O que é que fizeste?', 'Was hast du gemacht?']] },
    { id: 'perf-reg', titel: 'Gestern: falei, comi, abri', unter: 'Vergangenheit der regelmäßigen Verben', test: /Perfeito/, thema: 'perfeito',
      regel: ['Endet das Verb auf -ar, nimm die Spalte falar. Bei -er nimm comer, bei -ir nimm abrir.',
              'Bei Verben auf -ar hat die Form für „wir“ in Portugal einen Akzent: falámos. So hört man den Unterschied zur Gegenwart falamos.',
              'Damit es gleich klingt, schreibt man bei ich manchmal anders: ficar wird fiquei, pagar wird paguei.'],
      tabelle: [['', 'falar', 'comer', 'abrir'], [P[0], 'falei', 'comi', 'abri'], [P[1], 'falaste', 'comeste', 'abriste'], [P[2], 'falou', 'comeu', 'abriu'],
                [P[3], 'falámos', 'comemos', 'abrimos'], [P[4], 'falaram', 'comeram', 'abriram']],
      beispiele: [['Ontem falei com o meu irmão.', 'Gestern habe ich mit meinem Bruder gesprochen.'], ['Já comeste?', 'Hast du schon gegessen?']] },
    { id: 'pronomen', titel: 'Me, te, se: davor oder dahinter?', unter: 'chamo-me, aber: não me chamo', test: /Reflexiv/, thema: 'reflexive',
      regel: ['Normalerweise hängt me, te, se hinten am Verb: Chamo-me Pedro. Am Satzanfang steht es nie vorne.',
              'Steht eines dieser Wörter davor, rutscht es nach vorne: não, nunca, já, ainda, também, só, que, se, porque, alguém, ninguém und jedes Fragewort.',
              'quando und se ziehen nur im eigenen Satzteil. Nach dem Komma fängt es neu an: Quando chegares, liga-me.'],
      tabelle: [['normal', 'mit Auslöser'], ['Lembro-me.', 'Não me lembro.'], ['Levanto-me cedo.', 'Também me levanto cedo.'], ['Ligo-te amanhã.', 'Acho que te ligo amanhã.'], ['Vemo-nos lá.', 'Quando nos vemos?']],
      beispiele: [['Esqueci-me das chaves.', 'Ich habe die Schlüssel vergessen.'], ['Nunca me esqueço de ti.', 'Ich vergesse dich nie.']] },
    { id: 'kontra', titel: 'No, do, ao, pelo', unter: 'Kleine Wörter, die verschmelzen', test: /Präpositionen/, thema: 'praepositionen',
      regel: ['em (in), de (von), a (zu) und por (durch, für) verschmelzen mit dem Artikel.',
              'Mit um und uma geht es genauso: num café, numa rua.',
              'Ohne Artikel stehen dein Zuhause, die meisten Städte und Portugal: em casa, em Lisboa, em Portugal. Mit Artikel: no Porto, na Alemanha.'],
      tabelle: [['', 'o', 'a', 'os', 'as'], ['em', 'no', 'na', 'nos', 'nas'], ['de', 'do', 'da', 'dos', 'das'], ['a', 'ao', 'à', 'aos', 'às'], ['por', 'pelo', 'pela', 'pelos', 'pelas']],
      beispiele: [['Vou ao supermercado.', 'Ich gehe in den Supermarkt.'], ['Passeei pelo centro.', 'Ich bin durchs Zentrum spaziert.']] },
    { id: 'artikel', titel: 'O meu, a minha', unter: 'Mein und dein fast immer mit Artikel', thema: 'possessiv',
      regel: ['Kommt nach meu, teu oder seu eine Sache oder Person, steht davor der Artikel: o meu irmão. Ohne ihn klingt es brasilianisch.',
              'Das Wort richtet sich nach der Sache, die dir gehört: o meu carro, a minha casa.',
              'Ohne Artikel: Isto é meu. Um amigo meu. Em minha casa.',
              'Sein und ihr sagst du mit dele und dela: o carro dele, o carro dela. O seu heißt meistens Ihr.'],
      tabelle: [['', 'o', 'a', 'os', 'as'], ['mein', 'o meu', 'a minha', 'os meus', 'as minhas'], ['dein', 'o teu', 'a tua', 'os teus', 'as tuas'], ['unser', 'o nosso', 'a nossa', 'os nossos', 'as nossas']],
      beispiele: [['O meu irmão mora em Berlim.', 'Mein Bruder wohnt in Berlin.'], ['Onde estão as minhas chaves?', 'Wo sind meine Schlüssel?']] },
    { id: 'porpara', titel: 'Por oder para?', unter: 'Beides heißt oft für', test: /Präpositionen/, thema: 'praepositionen',
      regel: ['para zeigt nach vorne: Ziel, Empfänger, Zweck, Frist.', 'por nennt den Grund, den Tausch oder den Weg hindurch.'],
      tabelle: [['para', 'por'], ['para ti (für dich)', 'por ti (deinetwegen)'], ['para casa (nach Hause)', 'pelo centro (durchs Zentrum)'], ['para viver cá (um hier zu leben)', 'por email (per Mail)'], ['para amanhã (bis morgen)', 'por semana (pro Woche)']],
      beispiele: [['Este café é para ti.', 'Dieser Kaffee ist für dich.'], ['Obrigado por tudo.', 'Danke für alles.']] },
    { id: 'pres-unreg', titel: 'Ich-Formen: sei, faço, vejo', unter: 'Gegenwart mit Ausnahmen', test: /Unregelmäßige/, thema: 'presente-unregel',
      regel: ['Bei vielen wichtigen Verben fällt nur die Ich-Form aus der Reihe.', 'Der Rest läuft meistens normal: faço, aber fazes, faz, fazemos, fazem.'],
      tabelle: [['Verb', 'ich', 'er/sie'], ['saber', 'sei', 'sabe'], ['fazer', 'faço', 'faz'], ['ver', 'vejo', 'vê'], ['vir', 'venho', 'vem'], ['dizer', 'digo', 'diz'], ['trazer', 'trago', 'traz'], ['poder', 'posso', 'pode'], ['querer', 'quero', 'quer'], ['pôr', 'ponho', 'põe'], ['pedir', 'peço', 'pede']],
      beispiele: [['Não sei.', 'Ich weiß es nicht.'], ['Vejo-te amanhã.', 'Ich sehe dich morgen.']] },
    { id: 'zeit', titel: 'Jetzt, gestern oder früher?', unter: 'Die richtige Zeit wählen', thema: 'perfeito',
      regel: ['Einmal passiert und vorbei: fui. Früher regelmäßig, ein Zustand oder der Hintergrund: ia.',
              'Ein Wort wie ontem oder antigamente hilft meistens. há dois anos kann beides heißen: vor zwei Jahren und seit zwei Jahren.'],
      tabelle: [['Zeitwort', 'Form'], ['agora, todos os dias', 'trabalho'], ['ontem, no ano passado', 'trabalhei'], ['há dois anos (vor zwei Jahren)', 'mudei-me'], ['há dois anos (seit zwei Jahren)', 'moro'], ['antigamente, quando era criança', 'trabalhava']],
      beispiele: [['Ontem trabalhei em casa.', 'Gestern habe ich zu Hause gearbeitet.'], ['Antigamente trabalhava num escritório.', 'Früher habe ich in einem Büro gearbeitet.'], ['Estava a dormir quando o telefone tocou.', 'Ich habe gerade geschlafen, als das Telefon geklingelt hat.']] },
    { id: 'verbprap', titel: 'Gostar de, começar a', unter: 'Verben mit festem kleinen Wort', thema: 'praepositionen',
      regel: ['Viele Verben brauchen immer dasselbe kleine Wort. Lern beides zusammen wie ein Wort.', 'Das kleine Wort verschmilzt mit dem nächsten: gosto deste café, preciso do carro.'],
      tabelle: [['mit de', 'mit a', 'mit em / com'], ['gostar de', 'começar a', 'pensar em'], ['precisar de', 'continuar a', 'participar em'], ['ter de', 'ajudar a', 'falar com'], ['esquecer-se de', 'voltar a', 'sonhar com'], ['deixar de', 'estar a', 'casar-se com']],
      beispiele: [['Preciso de ajuda.', 'Ich brauche Hilfe.'], ['Comecei a correr.', 'Ich habe angefangen zu laufen.']] },
    { id: 'imperfeito', titel: 'Früher: era, tinha, fazia', unter: 'Erzählen, wie es war', thema: 'imperfeito',
      regel: ['So erzählst du, wie es früher war, was du immer gemacht hast oder was gerade lief.', 'Die gute Nachricht: Nur vier Verben sind unregelmäßig, nämlich ser, ter, vir und pôr.'],
      tabelle: [['', 'falar', 'comer', 'ser', 'ter'], [P[0], 'falava', 'comia', 'era', 'tinha'], [P[1], 'falavas', 'comias', 'eras', 'tinhas'], [P[2], 'falava', 'comia', 'era', 'tinha'], [P[3], 'falávamos', 'comíamos', 'éramos', 'tínhamos'], [P[4], 'falavam', 'comiam', 'eram', 'tinham']],
      beispiele: [['Quando era criança, tinha um cão.', 'Als Kind hatte ich einen Hund.'], ['Estava a dormir.', 'Ich habe gerade geschlafen.']] },
    { id: 'hoeflich', titel: 'Queria, podia, gostava de', unter: 'Höflich bitten, Wünsche sagen', thema: 'konditional',
      regel: ['Mit queria und podia klingst du im Café und am Telefon höflich. Zu einer Person, die du siezt, sagst du podia, zu Freunden podias.', 'Für würde nimmt man im Alltag oft dieselbe Form wie für früher: ia, falava, gostava. Faria und seria gibt es auch.'],
      tabelle: [['du willst sagen', 'so geht es'], ['Ich hätte gern …', 'Queria …'], ['Könntest du …?', 'Podias …?'], ['Könnten Sie …?', 'Podia …?'], ['Ich würde gern …', 'Gostava de …'], ['Du solltest …', 'Devias …'], ['Das wäre …', 'Seria …']],
      beispiele: [['Queria um café, por favor.', 'Ich hätte gern einen Kaffee.'], ['Podias ajudar-me?', 'Könntest du mir helfen?']] },
    { id: 'serestar', titel: 'Ser oder estar?', unter: 'Zweimal sein', test: /Ser vs/, thema: 'ser-estar',
      regel: ['ser sagt, was etwas ist: Beruf, Herkunft, Eigenschaft, Uhrzeit. Auch wo ein Fest oder Treffen stattfindet.', 'estar sagt, wie es gerade ist und wo jemand gerade ist: müde, kalt, zu Hause.',
              'Wo ein Gebäude oder Ort liegt, sagst du mit ser oder ficar: Onde fica a estação?'],
      tabelle: [['', 'ser', 'estar'], [P[0], 'sou', 'estou'], [P[1], 'és', 'estás'], [P[2], 'é', 'está'], [P[3], 'somos', 'estamos'], [P[4], 'são', 'estão']],
      tabelle2: [['ser', 'estar'], ['Sou alemão.', 'Estou cansado.'], ['Ela é médica.', 'Ela está em casa.'], ['São três horas.', 'Está frio hoje.'], ['A festa é aqui.', 'A porta está aberta.']],
      beispiele: [['Ele é simpático.', 'Er ist nett.'], ['Ele está doente.', 'Er ist krank.']] }
  ];

  /** Der letzte Einstufungstest sagt, mit welchem Block es losgeht. Liefert den ersten in der Reihe. */
  window.PTGrammatikLage = function () {
    var h = [], l = {};
    try { h = PTProgress.getAll().filter(function (x) { return x.exerciseId === 'diagnose' && x.totalCount >= 20; }); } catch (e) {}
    var test = h[h.length - 1];
    if (test) PTGrammatik.forEach(function (b) {
      var s = b.test && (test.sections || []).filter(function (x) { return b.test.test(x.name); })[0];
      if (s && s.total) { l[b.id] = Math.round(s.score / s.total * 100); b.imTest = s.score + ' von ' + s.total; }
    });
    PTSrs.lage(l);
    var erste = PTSrs.folge()[0];
    return PTGrammatik.filter(function (b) { return b.id === erste; })[0];
  };
})();
