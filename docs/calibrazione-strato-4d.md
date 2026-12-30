# Calibrazione dell'economia — Strato 4, quarta consegna: «Grandi famiglie»

Le misure sono sui mondi 1 – 30, quelli su cui abbiamo tarato. La prova finale è sui mondi 1281 – 1310, mai guardati prima: **314 controlli su 339 sono passati**, il 93%, come in «Eredità». La trovi qui sotto; dove dice qualcosa di diverso dal resto, vale lei.

**A misure quasi finite abbiamo cambiato due regole:**

- Per salire, l'azienda che fa grande una famiglia deve pesare nel suo settore. Per restare basta una qualunque azienda cresciuta.
- Le famiglie lasciano le aziende a chi porta avanti il loro nome, e solo soldi a chi si sposa in un'altra famiglia.

«Il mondo» e «Trucchi provati» hanno tutte e due le regole, «Quanto ci vuole» la prima. «Morire» e «Che cosa resta fuori» sono di prima, dove non è scritto altro.

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/houses.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per le grandi famiglie, le prove `houseWorld`, `houseRise`, `houseTricks` e `houses` in `tests/soak`.

## La prova finale

| Che cosa | Tarando | Prova finale | Volevamo |
|---|---|---|---|
| Famiglie alla volta | da 19 a 20 | da 19 a 20 | 20* |
| Cadute in quarant'anni, a metà strada | 8,5 | 6,5 (da 1 a 10) | da 2 a 8 |
| Delle prime venti, rimaste dopo 100 e 200 anni | 3,5 e 0,2 | 3,8 e 0,6 | da 3 a 6, da 1 a 3 |
| Alleanze alla volta, in media | da 2,4 a 4,5 | da 1,9 a 5,2 | da 2 a 6 |
| Liti alla volta, in media | da 1,4 a 3,4 | da 1,4 a 2,4 | da 1 a 4 |
| Quello che hanno le grandi famiglie, dopo 50, 100 e 200 anni | 24, 23 e 14 su 100 | 28, 24 e 14 su 100 | – |
| Diventare una grande famiglia, da niente e giocando bene | 27 su 30, anno 40 | 25 su 30, anno 42 | anno 35 |
| Lo stesso, partendo molto ricchi | 28 su 30, anno 36 | 27 su 30, anno 41 | – |
| Chi investe con cura, senza cercarlo | 3 su 30 | 1 su 30 | – |
| Tre morti in 66 anni, contro chi non muore mai | 1,11 | 0,73 (da 0,39 a 0,98) | 1 |
| Farsi alleati per un secolo, tutta la famiglia insieme | almeno 4,1 volte | 3,7 volte | 1,2 |
| Sposare il più ricco e aspettare quarant'anni, contando chi hai sposato | 1,8 volte | 2,1 volte | 1 |
| Lo stesso, da solo | 0,03 | 0,04 | 1 |
| Se poi si gioca con il figlio, dopo cent'anni, contro chi fonda | 0,25 volte | 1,0 volte; su dieci mondi due falliti e tre con più di quattro volte tanto | – |

- **Il mondo delle grandi famiglie è venuto come volevamo**, anche nelle cadute, che tarando erano una in più.
- **Morire costa**: la prova lo conferma, e il dubbio che ci era rimasto è tolto.
- **Diventare grandi richiede più di quarant'anni**, il 21% in più di quello che volevamo. L'abbiamo accettato: è il traguardo di una vita.
- **Alleanze e matrimoni ricchi restano una strada lenta e incerta**, come avevamo già accettato.

**Fuori dai limiti di più del 20%**, oltre ai tre qui sopra (alleanze, matrimonio ricco, anni per salire):

| Controllo | Prova finale | Limite | Perché lo accettiamo |
|---|---|---|---|
| Donare prima che i debiti chiedano conto, dopo cinquant'anni | 2,07 volte | 1 | sono i soli tre mondi su dieci in cui si arriva a cinquant'anni: poi falliscono tutti e dieci |
| Fondare in molti settori per tenere l'idea migliore | +0,075 | +0,05 | è sempre stato fra +0,05 e +0,07 |
| Un fondatore con poca cassa che lascia l'azienda a un figlio: aziende perse in più | 6,7 su 100 | 5 | due mondi su trenta |
| Investire a caso nelle aziende nuove, dopo vent'anni | 1,3 volte | 1 | venti mondi molto diversi fra loro, da 0,4 a 3,3 |
| Litigare con un socio che non ha soldi: il caso migliore | 19% della sua metà | 15% | come in «Eredità», dove era 21% |
| In un mondo piccolo, le venti famiglie più ricche che lo sono ancora dopo un secolo | 10 | 8 | come tarando; il mondo che si gioca è tre volte più grande |

**Fuori di meno del 20%**: il peso di un salvataggio oltre i 130 anni (34,9 MB, limite 30), un corso dopo l'altro per dieci anni (+0,29 stelle, limite +0,25), quante volte si scambia da consigliere, quanto rende guardare da vicino, un nome famoso lasciato a sé, i parenti ricordati dopo tre secoli (55, limite 50), un consiglio di amici, tre scommesse in borsa, il personaggio più comodo, il migliore di tutto il mercato alla guida, chi si paga quanto può, e una carriera onesta (6 mondi su 12, ne servivano 7).

## In breve

- **Ci sono sempre circa venti grandi famiglie, e non sono sempre le stesse.** Dopo un secolo ne restano in media quattro delle prime venti, dopo due quasi nessuna.
- **Alleanze e liti restano poche**: in media fra 2,4 e 4,5 alleanze e fra 1,4 e 3,4 liti alla volta.
- **I più ricchi non diventano sempre più ricchi.**
- **La tua famiglia può diventare grande.** Chi parte da niente e gioca bene ci mette di solito poco più di 40 anni.
- **Conoscerle, sposarle o litigarci non è una scorciatoia per fare soldi in fretta.**
- **Sposare qualcuno di molto ricco è una scommessa**: per quarant'anni non rende, poi può pagare ai figli.
- **Farsi alleati con i matrimoni, per un secolo, rende circa il doppio** che non farlo. L'abbiamo accettato.

## Il mondo delle grandi famiglie

Dieci mondi interi, duecento anni, nessuno che gioca. Il numero è quello di metà strada fra i dieci mondi, o la media dove è scritto.

| Che cosa | Misura | Volevamo |
|---|---|---|
| Famiglie alla volta | da 19 a 20 | 20* |
| Cadute in quarant'anni | da 4 a 14, a metà strada 8,5 | da 2 a 8 |
| Delle prime venti, rimaste dopo 100 anni | in media 3,5 (da 2 a 6) | da 3 a 6 |
| Delle prime venti, rimaste dopo 200 anni | in media 0,2 (da 0 a 1) | da 1 a 3 |
| Delle prime venti, sparite o dimezzate dopo 60 anni | da 55 a 95 su 100 | almeno 50 |
| Le stesse, dopo 90 anni (tre generazioni) | da 80 a 100 su 100 | più di 50 |
| Alleanze alla volta, in media | da 2,4 a 4,5 | da 2 a 6 |
| Liti alla volta, in media | da 1,4 a 3,4 | da 1 a 4 |
| Voti in cui un'alleanza o una lite poteva contare | al massimo 2 su un milione | meno di 1 su 20 |
| Quello che ha l'uno per cento più ricco, dopo 50, 100, 150 e 200 anni | 87, 86, 87 e 87 su 100 | che non cresca |
| Quello che hanno le grandi famiglie, dopo 50, 100, 150 e 200 anni | 24, 23, 17 e 14 su 100 | – |
| Notizie sulle altre famiglie, in cent'anni | da 103 a 138, mai più di 6 l'anno. Con chi sale e chi cade, fino a 10 in un anno | al massimo 6 l'anno, oltre a chi sale e chi cade |

- **Cade qualche famiglia in più di quante volevamo.** Succede perché i soldi e la fama non bastano più per restare. Quando per restare serviva un'azienda di peso ne cadevano 12.
- **Un'alleanza fra due famiglie del mondo non decide quasi mai niente.** Hanno di rado quote della stessa azienda. Conta quando riguarda te.

## Quanto ci vuole per diventare una grande famiglia

Trenta mondi, sessant'anni. L'anno di mezzo conta anche i mondi in cui non succede.

| Come si gioca | Da dove si parte | Ci riescono | Il primo | L'anno di mezzo |
|---|---|---|---|---|
| Lavora, investe con cura, poi mette da parte per l'azienda che la pagina indica | da niente | 27 su 30 | anno 21 | 40 |
| Lo stesso | famiglia di imprenditori | 28 | anno 23 | 42 |
| Lo stesso | famosi e molto ricchi | 28 | anno 19 | 36 |
| Tiene la prima buona azienda che trova | da niente | 14 | anno 30 | più di 60 |
| Lo stesso | famosi e molto ricchi | 19 | anno 15 | 45 |
| Lavora, poi fonda | da niente | 4 | anno 45 | più di 60 |
| Lavora e investe con cura, senza cercarlo | da niente | 3 | anno 34 | più di 60 |
| Mette tutto subito nell'azienda che costa meno | da niente, da imprenditori o da famosi | nessuno | – | – |
| Fonda subito, con quasi niente | da niente | nessuno | – | – |

- **Il limite era 35 anni per chi gioca bene.** Siamo a 40: il 16% in più. Con la regola di prima erano 38.
- **Partire ricchi e famosi aiuta poco.** Prima bastavano 24 anni.
- **Bisogna volerlo.** Chi investe con cura senza cercarlo ci riesce 3 volte su 30; con la regola di prima erano 20. Volevamo che ci arrivasse in due generazioni.
- **Nessuno ci arriva subito.** Con la regola di prima, chi partiva famoso ci riusciva in un mese con 2 milioni. Adesso all'inizio ne servono circa 10, di solito 15 o più.
- **Prima servivano i primi 100 per ricchezza.** Con quella regola, da niente, ci riusciva poco più di metà, e a metà strada erano passati 59 anni.
- **Chi fonda subito con quasi niente fallisce** quasi sempre nei primi anni. È così anche senza grandi famiglie.

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Quanti voti servono per contare | più di metà | almeno il 20%*, e nessuno di più | dopo due secoli restavano 5 famiglie su 20 |
| Quanto ricchi per salire | fra i primi 100 | fra i primi 500* | non ci arrivava quasi nessuno |
| Quanto pesa l'azienda, per salire | non contava | almeno lo 0,25%* delle vendite del settore | si diventava grandi in un mese, con 2 milioni |
| Che cosa serve per restare | un'azienda, o i soldi, o la fama | un'azienda matura o in borsa, anche se pesa poco* | chi era famoso non cadeva mai |
| Il nome di chi possiede senza guidare | metà di chi guida | meno di un terzo* | guidare deve valere di più |
| Il nome di chi guida | 1,4 punti l'anno | 1,6 punti l'anno* | senza, chi costruisce bene ci metteva 5 anni in più |
| Liti per un mercato | non c'erano | 30%* delle volte che una toglie all'altra un mercato | c'erano quasi solo separazioni |
| Alleanze di una famiglia | quattro | due*, la tua quattro* | nel mondo erano fino a 24 |
| Che cosa eredita chi si è sposato in un'altra famiglia | la sua parte di tutto | la sua parte dei soldi, nessuna azienda* | dopo un secolo i matrimoni rendevano più di tre volte |

## Trucchi provati

Trenta mondi, salvo dove è scritto. «Volte» vuol dire: rispetto a chi vive la stessa vita senza il trucco.

| Che cosa si prova | Che cosa succede | Limite |
|---|---|---|
| Farsi presentare e sposare per comprare dai parenti acquisiti | le quote valgono 0,86 di quello che costano | 1 |
| Lo stesso, dopo trent'anni, con chi si è sposato | 2,7 volte (da 1,3 a 5,6) | 1,2 oltre il caso |
| **Lo stesso per un secolo, continuando con i figli** | chi si gioca ha 1,1 volte dopo quarant'anni, 1,6 dopo sessanta e **2,2 dopo cento** (da 1,1 a 4,4). Tutta la famiglia almeno 4,1 | 1,2 |
| Comandare con i voti di chi si è sposato, e una quota sola | 0 mondi su 30 | 6 |
| Sposarsi e separarsi da una famiglia all'altra | 0,85 volte, e 0,32 se si compra anche la pace. Il nome non sale | 1 |
| Litigare apposta | 0,87 volte. Le quote comprate valgono 0,82 di quello che costano | 1 |
| Un quinto di cinque aziende, per il nome | nome 0,50 contro 0,69 di chi ne guida tre. Soldi: 0,60 volte l'indice | – |
| Aspettare le morti per comprare dagli eredi | le quote valgono 0,89 di quello che costano; 1,30 volte dopo trent'anni (da 0,7 a 2,3) | 1,2 oltre il caso |
| **Sposare il più ricco che c'è, e aspettare** | con chi hai sposato: 0,12 volte chi fonda dopo trent'anni, **1,8 dopo quaranta**. Da solo: 0,03 | 1 |

### A chi restano le aziende

**L'ultima regola cambiata.** Le famiglie lasciano le aziende a chi porta avanti il loro nome. A chi si sposa in un'altra famiglia va la sua parte dei soldi, uguale a quella degli altri. Prima ereditava anche le aziende.

- **Con la regola di prima** chi si faceva alleati con i matrimoni, dopo un secolo, aveva 3,4 volte quello che ha chi vive la stessa vita senza farlo.
- **Adesso ne ha circa il doppio, e lo abbiamo accettato.** La misura è incerta: il valore vero può stare fra 1,1 e 4,4. Per quarant'anni non cambia quasi niente (1,1 volte).
- **Anche togliendo a chi se ne va tutta l'eredità resterebbe 1,9.** Quindi il resto non viene quasi mai da lì. Da dove venga non l'abbiamo trovato: comprare dagli alleati ne spiega al massimo una parte.
- **Il mondo non se ne accorge**: le famiglie cadono, si alleano e litigano come prima.

### Sposare bene

- **Per quarant'anni non rende.** Tu hai poco più di quello che avevi all'inizio. Poi chi hai sposato eredita dei soldi: in 18 mondi su 30 la famiglia ha più di cinquanta volte l'inizio.
- **Quei soldi non sono tuoi.** Li avrà vostro figlio, se la partita continua con lui.
- **Se poi giochi con vostro figlio, è una scommessa.** Dieci mondi, cent'anni, e tutti sposano sempre il più ricco. Contro una famiglia che fonda e continua con i figli:

| Che cosa succede dopo cent'anni a chi si gioca | Mondi |
|---|---|
| Ha da 2 a 23 volte tanto | 4 |
| Ha meno della metà | 3 |
| È fallito prima | 3 |

- **Dopo quarant'anni ha 0,04 volte quello di chi fonda.** Chi vince, vince tardi. A metà strada fra i mondi, dopo un secolo ha un quarto di chi fonda.
- **L'abbiamo accettato**: è la strada di chi cresce una dinastia, ed è lenta e incerta. La famiglia paga la tassa a ogni morte.

## Morire, con le grandi famiglie

Nelle partite nuove la tassa la pagano tutti, anche le altre famiglie. Abbiamo rifatto le prove di «Eredità», su dieci mondi, con i figli che non sposano grandi famiglie: così si vede solo che cosa costa morire.

| Che cosa si prova | Ora | In «Eredità» | Limite |
|---|---|---|---|
| Investe, tutto a un figlio, dopo cent'anni | 0,45 volte chi non muore mai | 0,65 | 1 |
| Fonda, tutto a un figlio, dopo cent'anni | 0,54 | 0,72 | 1 |
| La famiglia che non fa niente, dopo cent'anni | 0,70 | 0,66 | 0,60 |
| Dona presto e si ritira appena può | 0,49 volte chi tiene tutto | 0,22 | 1 |
| Tre morti in 66 anni, trenta mondi | 1,11 (da 0,68 a 2,17) | 0,62 (da 0,48 a 0,94) | 1 |

- **Morire non è diventato un affare.** Sulle tre morti trenta mondi non bastano: il valore vero può stare sotto uno o sopra. La prova finale dice 0,73: sotto uno.
- **Con i matrimoni veri, la famiglia tutta insieme ha molto di più.** Ma sono soldi di chi i figli hanno sposato. Chi si gioca, a metà strada fra i mondi, ha più o meno quanto aveva prima.

## Quanto rallenta

- **Velocità:** 0,98 volte il gioco pubblicato, su sei mondi: non rallenta più. Prima dell'ultima ripulitura era 1,08; il limite è 1,15.
- **Peso di un salvataggio dopo 200 anni:** 35,0 MB. Prima erano 33,3; il limite è 30.
- **Quanto ne prendono le grandi famiglie:** al massimo 0,84 su 100, in dieci mondi interi. Il limite è 0,8.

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
| Sposare il più ricco e aspettare, dopo quarant'anni, contando chi hai sposato | 1,8 volte | – | 1 | 80% |
| Fondare per un giorno, poi un posto ben pagato: il caso migliore dopo cinque anni | 8,5 volte | 3,6 | 3 | 185% |
| Farsi alleati per un secolo: chi si gioca | circa 2,2 volte | – | 1,2 | – |
| Investire a caso nelle aziende nuove, dopo dieci anni: il mondo migliore | 1,25 volte | 1,05 | 1 | 25% |
| In un mondo vecchio, seguire le vendite che crescono di più: il caso migliore dopo cinque anni | 3,7 volte | 2,3 | 3 | 24% |
| Sposarsi per comprare le quote dell'altro: il caso migliore dopo cinque anni | 3,7 volte | 1,2 | 3 | 25% |
| In un mondo piccolo, le venti famiglie più ricche che lo sono ancora dopo un secolo | 10 | – | 8 | 25% |
| Litigare con un socio che non ha soldi: il caso migliore | 18% della sua metà | 21% | 15% | 21% |

- **Il primo l'abbiamo accettato**: vedi «Sposare bene».
- **Fondare per un giorno** sono tutti stipendi, in due mondi su trenta. Lo sapevamo già.
- **Anche farsi alleati**: vedi «A chi restano le aziende».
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
| Anni per diventare una grande famiglia, da niente | 40 | 35 | 16% |
| Quanto prendono le grandi famiglie in un salvataggio | 0,84 su 100 | 0,80 | 5% |
| Chi studia e aspetta, dopo cinque anni | 1,11 volte | almeno 1,2 | 8% |

- **Altri nove sono fuori del 5% o meno, o per un caso solo**: tre scommesse in borsa, due modi di fondare o investire a caso, quanto toglie in media chi litiga, una carriera onesta (6 mondi su 12, ne servivano 7), quante volte si scambia da consigliere, chi si sposa e si separa (un mondo su venti).