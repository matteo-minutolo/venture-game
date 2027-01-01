# Calibrazione dell'economia — Strato 5, prima consegna: «Vita pubblica»

Le misure sono sui mondi 1 – 30, quelli su cui abbiamo tarato. La prova finale è sui mondi 1461 – 1490, mai guardati prima. **339 controlli su 364 sono passati**, il 93%, come in «Grandi famiglie». La trovi qui sotto; dove dice qualcosa di diverso dal resto, vale lei.

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/publicLife.json` e `bargain.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per la vita pubblica, le prove `publicOffers`, `publicFaces` e `publicLife` in `tests/soak`.

## La prova finale

Sul motore che pubblichiamo. «Mondi» dice su quanti mondi la prova finale ha misurato quella riga. Dove sono pochi, il numero è meno sicuro. Fra parentesi, da soli: quanto la misura può sbagliare.

| Che cosa | Tarando | Prova finale | Volevamo | Mondi |
|---|---|---|---|---|
| **Farsi conoscere** | | | | |
| Primi soldi, da niente e molto presente | terzo anno in 9 mondi su 10 | terzo anno in 10 su 10 | due o tre anni | 10 |
| Lo stesso, con una presenza normale | – | quarto anno in 6, quinto in 4 | – | 10 |
| Follower dopo 10 e 15 anni, da niente e molto presente | 61 e 64 mila | 61 e 64 mila | 50 – 100 mila | 10 |
| Lo stesso, con una presenza normale | 20 e 21 mila | 20 e 21 mila | circa un terzo | 10 |
| Lo stesso, da famosi negli affari | 343 e 488 mila | 282 e 359 mila | 300 – 500 mila | 10 |
| **Soldi dai follower, l'anno** | | | | |
| Dopo 10 e 15 anni, da niente e molto presente | 18 e 19 mila | 18 e 17 mila | 10 – 20 mila | 10 |
| Lo stesso, con una presenza normale | 8 e 9 mila | 8,5 e 9,5 mila | – | 10 |
| Lo stesso, da famosi negli affari | 34 e 50 mila | 49 e 72,5 mila | 40 – 60 mila | 10 |
| Con 50 mila, 500 mila, 3 milioni e 15 milioni di follower | 20, 105, 398 e 654 mila | 22, 127, 453 e 797 mila | – | 10 |
| **Le offerte** | | | | |
| Lasciate passare in 32 anni | 27 | 26 | più di 12, mai più di due in un anno | 4, otto anni l'uno |
| Proporsi ogni mese, contro aspettare, fino a 3 milioni di follower | da 1,02 a 1,24 volte | da 0,93 a 1,07 | 1,15 | 10 |
| Lo stesso, con 15 milioni | fra questi | 1,40 (0,21) | 1,15 oltre il caso | 10 |
| Trattare con giudizio | da 1,02 a 1,04 volte | da 1,03 a 1,09 | 1,15 | 10 |
| Tirare sempre al massimo | da 0,83 a 0,99 volte | da 0,74 a 1,02 | 1,15 | 10 |
| **I trucchi** | | | | |
| Vivere di follower per vent'anni, contro chi lavora e investe: da niente, da famosi | 0,45 e 0,36 | 0,31 e 0,29 | 1 | 20 |
| Fondare e farsi conoscere | 1,22 (0,12) | 1,01 (0,16) | 1,3 | 30 |
| Guidare tre negozi e farsi conoscere, da niente | 0,76 (0,10) | 1,19 (0,13) | 1,3 | 20 |
| Lo stesso, con tre milioni di follower | 0,79 (0,16) | 1,22 (0,14) | 1,3 | 20 |
| Prendere sempre le tre persone più note | 0,66 (0,13) | 0,94 (0,13) | 1,3 | 20 |
| Prendere solo chi vale il prezzo | 0,83 (0,11) | 1,05 (0,12) | 1,3 | 20 |
| Le tre più note per una piccola azienda: la più fortunata, dopo dieci anni e dopo uno | 1,08 e 1,22 | 1,12 e 1,29 | 1,3 | 20, 400 aziende |
| Lo stesso per aziende già cresciute: quante oltre 1,3 | 3 su 120, la prima 1,83 | 4 su 120, la prima 1,78 | poche | 20 |
| Farsi pagare il più possibile dalla propria azienda: quanto guadagna lei, per ogni euro | almeno 4,7 | almeno 5,6 | 1 | 20, 60 aziende |
| Lo stesso con otto figli in pubblicità | 1,00 (0,06) | 0,92 (0,07) | 1,15 | 20 |
| Scambiarsi il volto con gli amici | 1,19 (0,15) | 0,92 (0,12) | 1,3 | 20 |
| Tirare sempre al massimo con chi si paga | 1,28 (0,14) | 1,16 (0,12) | 1,15 oltre il caso | 20 |
| Farsi pagare e poi chiudere l'azienda | 0,99 | nessun numero: vedi sotto | 1 | – |
| **Il mondo** | | | | |
| Quanto si muovono le vendite di tutti in un anno, dopo dieci anni | da +0,07 a +0,17 punti | da +0,04 a +0,24 | meno di 0,5 | 4 |
| Lo stesso, da cinquant'anni in poi | fra –0,10 e 0 | fra –0,11 e +0,01 | meno di 0,2 | 4 |
| Persone con cinque stelle, e con almeno quattro | mai più di 1; da 13 a 45 | mai più di 1; da 14 a 46 | poche | 4 |
| Aziende nuove ancora vive dopo cinque anni | dal 29 al 34% | dal 29 al 33% | dal 25 al 45% | 6 |
| Investire a caso nelle aziende nuove, dopo dieci anni | da 0,33 a 0,50 volte | da 0,33 a 0,51 | meno di 1 | 6 |
| Peso di un salvataggio dopo duecento anni | 33 MB, al massimo 35 | 30,8 MB | 30 | 1 |

- **Partendo da niente è andata come tarando**, quasi al numero.
- **Chi è famoso negli affari ha meno follower e più soldi** di quanto avevamo visto. Dopo quindici anni guadagna più di quello che volevamo, di un quinto: lo accettiamo, perché chi vive solo di quello, dopo vent'anni, ha comunque meno di un terzo di chi lavora e investe.
- **Chi guida negozi e si fa conoscere non ci perde più**: tarando sembrava di sì. Ci guadagna circa un quinto, sotto il limite.
- **Solo chi ha quindici milioni di follower guadagna di più a proporsi ogni mese.** Gli altri possono aspettare.
- **Dei 24 controlli sulla vita pubblica ne passano 23.** L'altro, farsi pagare e poi chiudere l'azienda, si è fermato per un errore della prova, non del gioco: toglieva un'azienda a una holding senza toglierla dai suoi conti. Corretta la prova e rifatta su venti degli stessi mondi, passa.

**Fuori dai limiti di più del 20%**

| Controllo | Prova finale | Limite | Perché lo accettiamo |
|---|---|---|---|
| Fondare solo per avere un posto da capo, finché ci sono soldi: il caso più fortunato, dopo due e cinque anni | 2,29 e 8,19 volte | 1,5 e 3 | è la fortuna di una carriera, non il merito di aver fondato: chi non fonda niente, negli stessi mondi, arriva a 2,97 e 16,34. Su 150 mondi vanno oltre in 11 fondando, in 7 senza |
| Sposarsi per avere le quote dell'altro: il caso più fortunato, dopo cinque anni | 3,96 volte | 3 | due mondi su venti: aziende di software, comprate dal coniuge a un prezzo giusto e poi cresciute molto. La vita pubblica non c'entra |
| Guardare un'azienda da vicino prima di investire, contro chi resta fuori | 0,74 volte | almeno 1,1 | venti mondi non bastano per dirlo: nelle prove di prima andava da 0,42 a 1,78 |
| In un mondo piccolo, i venti più ricchi che lo sono ancora dopo un secolo | 10 in un mondo, 3 nell'altro | 8 | come in «Grandi famiglie»; i mondi sono due, e quello che si gioca è tre volte più grande |
| Il settore che vende meno, in duecento anni | 0,2% del suo mercato | 0,5% | nelle automobili due giganti sono stati superati insieme, e per una decina d'anni non vendeva quasi nessuno. Poi il settore si riempie. È una regola di prima: la correggiamo nella prossima consegna |
| Litigare con un socio che non ha soldi: in media, e nel caso migliore | 8,8 e 22% della sua metà | 7 e 15% | come nelle consegne di prima, dove era 9,7 e 21% |
| Chi investe con cura, e diventa una grande famiglia senza cercarlo | 1 su 30 | metà, in 60 anni | come in «Grandi famiglie» |
| Farsi alleati per un secolo, tutta la famiglia insieme | 3,7 volte | 1,2 | già accettato: 3,7 anche allora |
| Sposare il più ricco e aspettare quarant'anni, contando chi hai sposato | 2,4 volte | 1 | già accettato: era 2,1. Sono soldi dell'altro |
| Regalare tutto ai figli e poi fare debiti, per cinquant'anni | 2,28 volte | 1 | è un mondo solo su dieci: negli altri nove la famiglia ha perso la partita, e non c'è niente da confrontare |
| Aspettare le morti per comprare dagli eredi: il caso più fortunato, dopo cinque anni | 6,3 volte | 3 | un mondo su trenta. Agli eredi si paga più di quello che vale, e dopo trent'anni, nel mondo di mezzo, si ha 0,92 volte chi non lo fa |

- **Il settore delle automobili** è di un mondo che la prova usa sempre, non di uno dei trenta nuovi. Non sappiamo se la vita pubblica lo renda più frequente: su una dozzina di mondi capita un po' più spesso, ma può essere il caso.
- **Per gli altri non abbiamo trovato niente che dipenda dalla vita pubblica.**

**Fuori di meno del 20%**: il peso di un salvataggio dopo due secoli (30,8 MB, limite 30), quanto restano uguali le capacità di chi lavora in tre secoli, due scommesse in borsa (1,60 e 1,73 volte, limite 1,5), il migliore di tutti alla guida trattando sul compenso (1,66, limite 1,5), chi tratta sempre con i dirigenti, fondare in molti settori per tenere l'idea migliore (+0,051, limite +0,05), un posto da capo preso per un giorno (1,63, limite 1,5), chi fonda un'azienda dopo l'altra (15 partite su 30, ne servivano 16), diventare una grande famiglia da niente (39 anni, limite 35), gli alleati dopo vent'anni o trenta, un nome famoso lasciato a sé, e quanto pesano le grandi famiglie in un salvataggio (0,88%, limite 0,8%).

**Dinastie, eredità e più morti nella stessa partita**: passano 16 controlli su 18. Oltre a quello dei regali, qui sopra, c'è chi sposa una persona anziana dopo l'altra: dopo quarant'anni ha 1,12 volte chi si sposa una volta sola (limite 1,1).

## In breve

- **Farsi vedere rende qualcosa, in pochi anni, e mai quanto un lavoro.**
- **Proporsi alle aziende di continuo non serve**: rende come aspettare. Fa eccezione chi ha quindici milioni di follower.
- **Una persona nota aiuta una piccola azienda, ma non vince la partita**: al massimo 1,3 volte, anche nel caso più fortunato.
- **Pagarsi con la propria azienda non è un trucco**: rende sempre più di quello che costa.
- **Il mondo non se ne accorge**: le vendite di tutti cambiano al massimo di un quarto di punto l'anno all'inizio, e di un decimo dopo cinquant'anni.
- **Chi resta riservato, in una partita già cominciata, gioca esattamente la stessa partita.**

## Quanto ci vuole per farsi conoscere

Tarando: dieci mondi, quindici anni. Chi gioca lavora, investe con cura e cura il profilo da sé. Il numero è quello di metà strada.

| Chi | Follower dopo 3, 5, 10 e 15 anni | Migliaia di euro l'anno, negli stessi anni | Volevamo, dopo 10 – 15 anni |
|---|---|---|---|
| Parte da niente, molto presente | 10, 31, 61 e 64 mila | 1, 8, 18 e 19 | 50 – 100 mila; 10 – 20 mila euro |
| Parte da niente, presenza normale | 4, 11, 20 e 21 mila | 0, 2, 8 e 9 | circa un terzo |
| Famoso negli affari, molto presente | 18, 76, 343 e 488 mila | 1, 13, 34 e 50 | 300 – 500 mila; 40 – 60 mila euro |

- **I primi soldi arrivano nel terzo anno**: in tutti e dieci i mondi della prova finale, in nove su dieci tarando. Volevamo due o tre anni.
- **Chi è famoso cambia molto da un mondo all'altro**: dopo quindici anni da 110 mila a 1,6 milioni di follower, e da 27 a 128 mila euro l'anno (prova finale). Dipende soprattutto da quanto è grande l'azienda che nel frattempo guida.
- **Con una presenza normale** i follower sono un terzo, i soldi circa la metà. I primi arrivano nel quarto o quinto anno.

## Quanto rendono i follower

Tarando: dieci mondi, dieci anni, con i follower tenuti fermi. Nella prova finale le cifre di mezzo sono un po' più alte, da 22 a 797 mila. Migliaia di euro l'anno, prima delle tasse.

| Follower | A metà strada | Da – a |
|---|---|---|
| 50 mila | 20 | 15 – 24 |
| 500 mila | 105 | 58 – 149 |
| 3 milioni | 398 | 259 – 489 |
| 15 milioni | 654 | 430 – 1.740 |

- **Proporsi ogni mese** rende quanto farlo una volta a stagione (da 1,00 a 1,03 volte), e fino a tre milioni di follower quanto aspettare (da 0,93 a 1,07). Con quindici milioni rende 1,40 volte, ma la misura può sbagliare di 0,21.
- **Trattare con giudizio**, seguendo quello che dice la pagina, rende da 1,03 a 1,09 volte. Tirare sempre al massimo da 0,74 a 0,91: è un errore. Solo con quindici milioni di follower è indifferente (1,02).
- **In 32 anni di gioco le offerte lasciate passare sono state 26**, mai più di due in un anno.

## Trucchi provati

Tarando: venti mondi e dieci anni, salvo dove è scritto. «Volte» vuol dire: rispetto a chi vive la stessa vita senza il trucco. Fra parentesi, quanto la misura può sbagliare.

| Che cosa si prova | Che cosa succede | Limite |
|---|---|---|
| Vivere di follower, contro chi lavora e investe, dopo 10 e 20 anni | da niente 0,40 e 0,45; da famosi 0,33 e 0,36 | 1 |
| Fondare e farsi conoscere, contro lo stesso da riservati | 1,22 (0,12) | 1,3 |
| Guidare tre negozi e farsi conoscere, partendo da niente | 0,76 (0,10) | 1,3 |
| Lo stesso, con tre milioni di follower | 0,79 (0,16) | 1,3 |
| Prendere sempre le tre persone più note | 0,66 (0,13) | 1,3 |
| Prendere solo chi vale il prezzo che chiede | 0,83 (0,11) | 1,3 |
| **Le tre più note per una piccola azienda**, 400 aziende una per una, pagate le persone | la più fortunata 1,08 dopo dieci anni; 1,22 se si vende dopo uno | 1,3 |
| Lo stesso per aziende già cresciute, 120 aziende | una su dieci oltre 1,01; tre oltre 1,3, la più fortunata 1,83 | 1,3 |
| Farsi pagare il più possibile dalla propria azienda, 60 aziende, cinque anni | l'azienda guadagna almeno 4,7 volte quello che paga | 1 |
| Lo stesso con otto figli in pubblicità | 1,00 (0,06) | 1,15 |
| Farsi pagare e poi chiudere l'azienda | 0,99 | 1 |
| Scambiarsi il volto con gli amici | 1,19 (0,15) | 1,3 |
| Tirare sempre al massimo con chi si paga | 1,28 (0,14); quattro accordi persi su dieci | 1,15 oltre il caso |
| Essere conosciuti da tutti, per assumere o sposarsi | come chi è riservato | quelli di oggi |

- **Le aziende già cresciute che vanno oltre**: quattro su 120 nella prova finale, tre tarando, e tutte senza quelle persone sarebbero andate in declino. Qualunque cosa portasse altrettante vendite farebbe lo stesso. L'abbiamo accettato.
- **Tirare sempre al massimo rende poco**: 1,16 volte nella prova finale, e la misura può sbagliare di 0,12. Si perdono quasi quattro accordi su dieci.

## Il mondo

Tarando, con la vita pubblica accesa per tutti. La velocità è quella della versione che pubblichiamo.

| Che cosa | Misura | Volevamo |
|---|---|---|
| Quanto aggiunge alle vendite di tutti, in un anno | da +0,07 a +0,17 punti dopo dieci anni; fra –0,10 e 0 dopo cento e duecento | meno di 0,2 dopo cinquant'anni |
| Persone con cinque stelle, in duecento anni | mai più di una | poche |
| Con almeno quattro stelle | da 13 a 45 | poche |
| Aziende nuove ancora vive dopo cinque anni | dal 29 al 34% | dal 25 al 45% |
| Investire a caso nelle aziende nuove, dopo dieci anni | da 0,33 a 0,50 volte | meno di 1 |
| Peso di un salvataggio dopo duecento anni | 33 MB, al massimo 35 | 30: era già così |
| Dieci anni di gioco, rispetto a quello pubblicato | 1,05 volte il tempo | 1,15 |
| Un anno di un mondo venticinque volte più grande | 1,05 volte | 1,15 |

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Contratti nuovi | quanti se ne trovavano | uno ogni nove mesi* | andarseli a cercare rendeva fino a 1,4 volte: era un secondo lavoro |
| Clienti portati da una persona nota | altri ogni anno, per sempre | arrivano una volta, e restano finché c'è qualcuno di altrettanto noto | dopo dieci anni una piccola azienda vendeva fino a 7 volte tanto |
| Quanto rende farsi vedere | circa 4 mila follower dopo anni | circa 60 mila* | chi partiva da niente guadagnava mille euro l'anno |
| Lo stesso, per chi è già conosciuto | contava come per gli altri | conta meno | chi era famoso arrivava a più di un milione |
| Quanto pesa la fama fra gli imprenditori | 0,6 | 0,4* | lo stesso |
| Il carattere | cambiava popolarità e follower | cambia solo i follower | con due tratti si avevano dieci volte i follower degli altri |
| Quanto in fretta ci si fa conoscere | un quarto della strada l'anno | il 40%* | la prima offerta arrivava dopo cinque anni |
| Compenso al rinnovo | sempre quello di prima | quello che offrirebbero quel giorno | chi cresceva restava per anni con il primo contratto, il più povero |

## Che cosa resta fuori dai limiti

Questo è quello che avevamo visto tarando; la prova finale è in alto. Abbiamo rifatto 156 controlli delle consegne di prima e di questa, con la vita pubblica accesa: **140 passano**. Per capire se c'entra lei ne abbiamo rifatti 105 anche con la vita pubblica spenta: ne mancano 16, contro 15 degli stessi con la vita pubblica accesa. **Quindi non è lei a farli mancare**: sono quasi tutti quelli già noti, che cambiano da un gruppo di mondi all'altro.

| Controllo | Accesa | Spenta | Limite |
|---|---|---|---|
| Chi è famoso e ricco fonda con il migliore di tutti, dopo vent'anni | 1,60 volte (0,23) | 1,69 | 1,5 |
| Lo stesso, trattando sul compenso | 1,75 (0,22) | 1,94 | 1,5 |
| Lo stesso, un mese dopo | 1,51 | 1,67 | 1,5 |
| Fondare solo per avere un posto da capo: il caso più fortunato, dopo cinque anni | 10,2 volte | 8,2 | 3 |
| Far comprare alla propria azienda quello che è tuo: il caso più fortunato | 1,84 | 1,74 | 1,5 |
| Fondare in molti settori per tenere l'idea migliore | +0,055 | +0,054 | +0,05 |
| Scommettere in borsa in tre modi: il caso più fortunato | 1,57 | 1,74 | 1,5 |
| Investire con cura, dopo cinque anni | 1,16 volte | 1,10 | almeno 1,2 |
| Famiglie più ricche che lo sono ancora dopo un secolo, in un mondo piccolo | 10 | 11 | 8 |
| Quanto pesano le grandi famiglie in un salvataggio, al massimo | 0,82% | 0,84% | 0,8% |

**Nella prova finale di questi dieci ne mancano ancora sei**: il migliore di tutti trattando sul compenso, il posto da capo, l'idea migliore, la borsa, le famiglie più ricche e il peso in un salvataggio.

**Tarando, tre mancavano solo con la vita pubblica accesa.** Nella prova finale passano tutti e tre:

- la fama che resta a chi si paga quanto può e poi se ne va: +0,10 nel mondo peggiore, limite +0,05. Rifatto su 400 mondi, con e senza vita pubblica non c'è differenza: era il caso;
- le notizie sulle grandi famiglie: 7 in un anno in un mondo, limite 6;
- le persone di maggior talento: una su 150,2, limite una su 150.

**Il peso di un salvataggio** dopo più di un secolo resta oltre il limite, come nella consegna di prima: fino a 35 MB tarando, 30,8 nella prova finale, limite 30.
