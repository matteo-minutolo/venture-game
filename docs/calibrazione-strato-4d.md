# Calibrazione dell'economia — Strato 4, quarta consegna: «Grandi famiglie»

**È una bozza.** Le misure sono sui mondi 1 – 30, quelli su cui abbiamo tarato. La prova finale, su mondi mai guardati, deve ancora essere fatta.

**A misure quasi finite abbiamo cambiato una regola**: adesso l'azienda che fa grande una famiglia, e la tiene tale, deve pesare nel suo settore. Con la regola nuova abbiamo rifatto due parti: «Il mondo delle grandi famiglie» e le prime tre righe di «Quanto ci vuole». Le altre misure sono di prima.

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/houses.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per le grandi famiglie, le prove `houseWorld`, `houseRise`, `houseTricks` e `houses` in `tests/soak`.

## In breve

- **Ci sono sempre circa venti grandi famiglie, e non sono sempre le stesse.** Dopo un secolo ne restano in media meno di due delle prime venti: prima della regola nuova erano cinque.
- **Alleanze e liti restano poche**: in media fra 1,5 e 4,6 alleanze e fra 1,6 e 3,9 liti alla volta.
- **I più ricchi non diventano sempre più ricchi.**
- **La tua famiglia può diventare grande.** Chi parte da niente e gioca bene ci mette di solito 39 anni.
- **Conoscerle, sposarle o litigarci non è una scorciatoia per fare soldi in fretta.**
- **Sposare qualcuno di molto ricco paga dopo una vita intera**, e paga ai figli. L'abbiamo accettato.

## Il mondo delle grandi famiglie

Dieci mondi interi, duecento anni, nessuno che gioca. Il numero è quello di metà strada fra i dieci mondi, o la media dove è scritto.

| Che cosa | Misura | Volevamo |
|---|---|---|
| Famiglie alla volta | da 18 a 20; in un mondo su dieci 13, alla fine dei duecento anni | 20* |
| Cadute in quarant'anni | da 8 a 20, di solito 12 | da 2 a 6 |
| Delle prime venti, rimaste dopo 100 anni | in media 1,7 (da 0 a 4) | da 3 a 6 |
| Delle prime venti, rimaste dopo 200 anni | in media 0,2 (da 0 a 1) | da 1 a 3 |
| Delle prime venti, sparite o dimezzate dopo 60 anni | da 65 a 95 su 100 | almeno 50 |
| Le stesse, dopo 90 anni (tre generazioni) | da 90 a 100 su 100 | più di 50 |
| Alleanze alla volta, in media | da 1,5 a 4,6 | da 2 a 6 |
| Liti alla volta, in media | da 1,6 a 3,9 | da 1 a 4 |
| Voti in cui un'alleanza o una lite poteva contare | meno di 3 su un milione | meno di 1 su 20 |
| Quello che ha l'uno per cento più ricco, dopo 50, 100, 150 e 200 anni | 87, 85, 86 e 87 su 100 | che non cresca |
| Quello che hanno le grandi famiglie, dopo 50, 100, 150 e 200 anni | 28, 23, 17 e 13 su 100 | – |
| Notizie sulle altre famiglie, in cent'anni | circa 200, fino a 11 in un anno: chi sale e chi cade si racconta sempre | al massimo 6 l'anno, oltre a quelle |

- **Cadono più famiglie di quante volevamo.** Succede perché i soldi e la fama non bastano più per restare. È da decidere: contare in un'azienda cresciuta di qualunque peso le terrebbe di più.
- **Un'alleanza fra due famiglie del mondo non decide quasi mai niente.** Hanno di rado quote della stessa azienda. Conta quando riguarda te.

## Quanto ci vuole per diventare una grande famiglia

Sessant'anni. L'anno di mezzo conta anche i mondi in cui non succede. Le prime tre righe sono di dodici mondi con la regola nuova; le altre di trenta mondi, con quella di prima.

| Come si gioca | Da dove si parte | Ci riescono | Il primo | L'anno di mezzo |
|---|---|---|---|---|
| Lavora, investe con cura, poi mette da parte per l'azienda che la pagina indica | da niente | 11 su 12 | anno 27 | 39 |
| Lo stesso | famiglia di imprenditori | 12 su 12 | anno 33 | 38 |
| Lo stesso | famosi e molto ricchi | 10 su 12 | anno 19 | 38 |
| Tiene la prima buona azienda che trova | da niente | 23 su 30 | anno 22 | 45 |
| Lavora, poi fonda | da niente | 21 | anno 27 | 49 |
| Lavora e investe con cura, senza cercarlo | da niente | 20 | anno 29 | 49 |
| Fonda subito, con quasi niente | da niente | nessuno | – | – |

- **Il limite era 35 anni per chi gioca bene.** Siamo a 39: il 12% in più. Con la regola di prima erano 38.
- **Partire ricchi e famosi aiuta poco.** Prima bastavano 24 anni.
- **Nessuno ci arriva subito.** Con la regola di prima, chi partiva famoso ci riusciva in un mese con 2 milioni. Adesso all'inizio ne servono circa 10, di solito 15 o più.
- **Prima servivano i primi 100 per ricchezza.** Con quella regola, da niente, ci riusciva poco più di metà, e a metà strada erano passati 59 anni.
- **Chi fonda subito con quasi niente fallisce** quasi sempre nei primi anni. È così anche senza grandi famiglie.

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Quanti voti servono per contare | più di metà | almeno il 20%*, e nessuno di più | dopo due secoli restavano 5 famiglie su 20 |
| Quanto ricchi per salire | fra i primi 100 | fra i primi 500* | non ci arrivava quasi nessuno |
| Quanto pesa l'azienda | non contava | almeno lo 0,25%* delle vendite del settore | si diventava grandi in un mese, con 2 milioni |
| Che cosa serve per restare | un'azienda, o i soldi, o la fama | solo un'azienda così | chi era famoso non cadeva mai |
| Il nome di chi possiede senza guidare | metà di chi guida | meno di un terzo* | guidare deve valere di più |
| Il nome di chi guida | 1,4 punti l'anno | 1,6 punti l'anno* | senza, chi costruisce bene ci metteva 5 anni in più |
| Liti per un mercato | non c'erano | 30%* delle volte che una toglie all'altra un mercato | c'erano quasi solo separazioni |
| Alleanze di una famiglia | quattro | due*, la tua quattro* | nel mondo erano fino a 24 |

## Trucchi provati

Trenta mondi, salvo dove è scritto. «Volte» vuol dire: rispetto a chi vive la stessa vita senza il trucco.

| Che cosa si prova | Che cosa succede | Limite |
|---|---|---|
| Farsi presentare e sposare per comprare dai parenti acquisiti | le quote valgono 0,82 – 0,86 di quello che costano | 1 |
| Lo stesso, dopo trent'anni | 1,77 volte, ma potrebbe essere caso (da 0,7 a 4,8) | 1,2 oltre il caso |
| Comandare con i voti di chi si è sposato, e una quota sola | 0 mondi su 30 | 6 |
| Sposarsi e separarsi da una famiglia all'altra | 0,86 volte, e 0,47 se si compra anche la pace. Il nome non sale | 1 |
| Litigare apposta | 0,91 volte. Manda via 0,3 persone l'anno | 1 |
| Un quinto di cinque aziende, per il nome | nome 0,50 contro 0,71 di chi ne guida tre. Soldi: 0,56 volte l'indice | – |
| Aspettare le morti per comprare dagli eredi | le quote valgono 0,85 di quello che costano; 1,68 volte dopo trent'anni (da 1,0 a 2,8) | 1,2 oltre il caso |
| **Sposare il più ricco che c'è, e aspettare** | con chi hai sposato: 0,10 volte chi fonda dopo trent'anni, **5,9 dopo quaranta**. Da solo: 0,02 | 1 |

### Sposare bene

- **Per quarant'anni non rende.** Tu hai circa quello che avevi all'inizio. Poi chi hai sposato eredita: in 20 mondi su 30 la famiglia ha più di cinquanta volte l'inizio.
- **Quei soldi non sono tuoi.** Li avrà vostro figlio, se la partita continua con lui.
- **Se poi giochi con vostro figlio, è una scommessa.** Dieci mondi, cent'anni, e tutti sposano sempre il più ricco. Contro una famiglia che fonda e continua con i figli:

| Che cosa succede dopo cent'anni a chi si gioca | Mondi |
|---|---|
| Ha da 6,6 a 47 volte tanto | 4 |
| Ha da 0,24 a 0,71 volte tanto | 3 |
| È fallito prima | 3 |

- **Dopo quarant'anni ha 0,02 volte quello di chi fonda.** Chi vince, vince tardi.
- **Lo lasciamo così**: è la strada di chi cresce una dinastia, ed è lenta e incerta. La famiglia paga la tassa a ogni morte.

## Morire, con le grandi famiglie

Nelle partite nuove la tassa la pagano tutti, anche le altre famiglie. Abbiamo rifatto le prove di «Eredità», su dieci mondi, con i figli che non sposano grandi famiglie: così si vede solo che cosa costa morire.

| Che cosa si prova | Ora | In «Eredità» | Limite |
|---|---|---|---|
| Investe, tutto a un figlio, dopo cent'anni | 0,45 volte chi non muore mai | 0,65 | 1 |
| Fonda, tutto a un figlio, dopo cent'anni | 0,54 | 0,72 | 1 |
| La famiglia che non fa niente, dopo cent'anni | 0,70 | 0,66 | 0,60 |
| Dona presto e si ritira appena può | 0,49 volte chi tiene tutto | 0,22 | 1 |
| Tre morti in 66 anni, trenta mondi | 1,11 (da 0,68 a 2,17) | 0,62 (da 0,48 a 0,94) | 1 |

- **Morire non è diventato un affare.** Sulle tre morti trenta mondi non bastano: il valore vero può stare sotto uno o sopra. Lo dirà meglio la prova finale.
- **Con i matrimoni veri, la famiglia tutta insieme ha molto di più.** Ma sono soldi di chi i figli hanno sposato. Chi si gioca, a metà strada fra i mondi, ha più o meno quanto aveva prima.

## Quanto rallenta

- **Velocità:** 1,00 – 1,07 volte il gioco pubblicato. Il limite è 1,15.
- **Peso di un salvataggio dopo 200 anni:** 35,0 MB. Prima erano 33,3; il limite è 30.
- **Quanto ne prendono le grandi famiglie:** al massimo 0,87 su 100, in dieci mondi interi. Il limite è 0,8. Con la regola di prima erano 0,74.

## Errori trovati strada facendo

**Nel gioco, corretti:**

- Il 1° gennaio un parente lontano poteva sparire anche se doveva una tassa, aveva un prestito, o guidava una grande famiglia. Da quel giorno la partita non si salvava più. È corretto anche nel gioco pubblicato.
- Chi restava vedovo di una grande famiglia poteva trovarsi a guidarne due.

**Nelle nostre misure, rifatte:**

- La famiglia di chi gioca si contava insieme a chi i figli hanno sposato. Un figlio su tre sposa una grande famiglia: così una famiglia che non fa niente sembrava diventare ricchissima. Chi si gioca aveva quanto prima.
- Chi guida tre aziende, nel confronto sul nome, ne guidava tre ancora giovani, che per il nome non contano. Adesso sono già cresciute.
- Chi sposa il più ricco non riusciva a sposarsi: aveva messo tutto in azioni, e la festa si paga in contanti.
- Chi parte da niente viveva solo di investimenti e perdeva tutto. Adesso ha un lavoro.

## Che cosa resta fuori dai limiti

Sui mondi 1 – 30. «Prima» è la prova finale di «Eredità», su altri mondi.

### Di più del 20%

| Controllo | Ora | Prima | Limite | Scarto |
|---|---|---|---|---|
| Sposare il più ricco e aspettare, dopo quarant'anni, contando chi hai sposato | 5,9 volte | – | 1 | 493% |
| Fondare per un giorno, poi un posto ben pagato: il caso migliore dopo cinque anni | 8,5 volte | 3,6 | 3 | 185% |
| Farsi alleati per un secolo, dieci mondi | 1,47 volte | – | 1,2 | 22% |
| Investire a caso nelle aziende nuove, dopo dieci anni: il mondo migliore | 1,25 volte | 1,05 | 1 | 25% |
| In un mondo vecchio, seguire le vendite che crescono di più: il caso migliore dopo cinque anni | 3,7 volte | 2,3 | 3 | 24% |
| Sposarsi per comprare le quote dell'altro: il caso migliore dopo cinque anni | 3,7 volte | 1,2 | 3 | 25% |
| In un mondo piccolo, le venti famiglie più ricche che lo sono ancora dopo un secolo | 10 | – | 8 | 25% |
| Litigare con un socio che non ha soldi: il caso migliore | 18% della sua metà | 21% | 15% | 21% |

- **Il primo l'abbiamo accettato**: vedi «Sposare bene».
- **Fondare per un giorno** sono tutti stipendi, in due mondi su trenta. Lo sapevamo già.
- **Farsi alleati** va da un decimo a otto volte secondo il mondo: con dieci mondi non si può dire. La prova finale ne userà trenta.
- **Investire a caso e seguire le vendite sono mondi fortunati, non il gioco che è cambiato.** Abbiamo rigiocato più mondi, con le grandi famiglie e senza. Investire a caso, 12 mondi per parte: a metà strada 0,65 contro 0,69. Seguire le vendite, 23 mondi contro 24: 1,80 contro 1,73; oltre 3 ci sono due mondi con le famiglie e nessuno senza.
- **Sposarsi per le quote** è un mondo su venti. Le quote comprate valevano 0,81 di quello che erano costate: il guadagno viene da altro.
- **Il mondo piccolo** è un terzo di quello che si gioca, e ha sei grandi famiglie invece di venti.

### Di meno del 20%

| Controllo | Ora | Limite | Scarto |
|---|---|---|---|
| Peso di un salvataggio in 200 anni | 35,0 MB | 30 MB | 17% |
| La famiglia che non fa niente, dopo cent'anni, contro chi non muore mai | 0,70 | 0,60 | 17% |
| Tre morti in 66 anni | 1,11 | 1 | 11% |
| Un nome famoso lasciato a sé, dopo cinquant'anni | 1,66 stelle | 1,5 | 11% |
| Un corso dopo l'altro per dieci anni | +0,28 stelle | +0,25 | 11% |
| Anni per diventare una grande famiglia, da niente | 39 | 35 | 12% |
| Quanto prendono le grandi famiglie in un salvataggio | 0,87 su 100 | 0,80 | 9% |
| Chi studia e aspetta, dopo cinque anni | 1,11 volte | almeno 1,2 | 8% |

- **Altri nove sono fuori del 5% o meno, o per un caso solo**: tre scommesse in borsa, due modi di fondare o investire a caso, quanto toglie in media chi litiga, una carriera onesta (6 mondi su 12, ne servivano 7), quante volte si scambia da consigliere, chi si sposa e si separa (un mondo su venti).