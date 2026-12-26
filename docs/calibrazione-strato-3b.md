# Calibrazione dell'economia — Strato 3, seconda consegna: «Il tuo personaggio»

I numeri stanno in `src/datapacks/fittizio-it/creation.json` (famiglie, studi, anni, corsi) e in `traits.json` (carattere). Come si rifanno le misure: `docs/calibrazione-strato-2a.md`.

## In breve

- **Il carattere si sente, ma non decide.** In cinque anni un tratto di chi guida sposta il valore di un'azienda al massimo di circa il 6%. I quattro tratti migliori insieme danno al massimo un quinto in più, i quattro peggiori circa un ottavo in meno.
- **Cercare il personaggio perfetto non rende.** Fra 200 personaggi con gli stessi punti, il migliore dopo dieci anni ha quanto uno qualunque.
- **I soldi di famiglia aiutano, e il gioco lo dice**: chi parte ricco legge «facile». Ma ogni suo euro non rende più di quello di un altro.
- **I corsi insegnano poco**: circa un quarto di stella in dieci anni, a chi li segue uno dopo l'altro.
- **Prova finale: 175 prove su 187.** Cinque delle dodici mancate sono fuori di più del 20%. Rigiocate su altri mondi, quattro succedono anche nel gioco pubblicato e una era fortuna. Sono spiegate in «Che cosa resta fuori dai limiti».

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Quanto un tratto sposta la crescita delle aziende giovani | 6 | 2,8 | quattro tratti buoni quasi raddoppiavano un'azienda in cinque anni |
| Quanto sposta il prodotto | 6 | 4 | lo stesso |
| Quanto sposta la resa della squadra | 6 | 1 | lo stesso |
| Quanto sposta i costi | 2% | 1,5% | lo stesso |
| Ambizioso, Appagato | un quarto di stella in Guida, in più o in meno | in Commerciale | in Guida bastavano da soli a far valere un'azienda il 17% in più |
| Schietto, Diplomatico | un quarto di stella in Guida, in più o in meno | in Operazioni | lo stesso |
| Attenzione che prende un corso | da 10 a 25 punti | da 30 a 55 | prima studiare non toglieva niente al lavoro |
| Quanto insegna un corso | da 4 a 20 parti su cento della strada che resta | da 2 a 11 | chi li seguiva tutti guadagnava 0,7 stelle |
| Quante volte lo stesso corso insegna | due | una | lo stesso |
| Scuola d'eccellenza | € 100.000 | € 150.000 | è la scelta che rende più abili |
| Chi comincia prima dei 35 anni | la strada di tutti | fino a un quinto in più | gli anni non devono essere gratis |
| Chi comincia dopo i 35 anni | bravo quanto chi ha lavorato fino ad allora | poco più che a 35, con meno strada davanti | prima a 45 anni si partiva da due a tre volte meglio che a 25 |

I primi tre numeri sono centesimi di capacità, su una scala da 0 a 100.

**Chi comincia a 35 anni è bravo come nel gioco pubblicato.** L'equilibrio del lavoro e delle aziende fondate era stato misurato così, e non andava spostato.

## Quanto conta il carattere

Le stesse aziende, con la stessa fortuna e le stesse persone, per cinque anni: cambia solo il carattere di chi guida. Nove mondi, più di mille aziende. Quanto valgono tutte insieme, contro un capo senza tratti:

| Tratto | Valore | Opposto | Valore |
|---|---|---|---|
| Visionario | +6% | Metodico | −5% |
| Delegante | +4% | Accentratore | −4% |
| Perfezionista | +4% | Pragmatico | −3% |
| Avido | +2% | Generoso | −2% |
| Creativo | +2% | Analitico | −1% |

Gli altri nove tratti con i loro opposti stanno entro l'1%: contano altrove, per esempio nei prezzi, nella fama, nei voti o in quanto resta la squadra.

- **I quattro tratti migliori: da +11% a +16%**, secondo i mondi. Una seconda misura, fatta da un altro controllore, arriva a +19%. I quattro peggiori: da −11% a −13%. Il limite che ci eravamo dati era fra −15% e +20%.
- **Per l'azienda di mezzo l'effetto è più grande**: fino a +25% e −18%. Le più grandi, che pesano di più nel totale, si muovono meno.
- **Nelle partite intere un tratto da solo non si distingue dal caso.** Trenta mondi per tratto: appena una cosa cambia, le due partite prendono strade diverse. Lo scarto dovuto al caso è circa 6 – 10%, e nessun tratto lo supera.
- **Scegliere i dirigenti per carattere** invece che per stelle dà 1,2 volte, con uno scarto dovuto al caso di 0,2: non si può dire che convenga.

## Quanto conta chi sei

Quanto ha ogni personaggio contro uno di riferimento: 25 anni, famiglia benestante, laurea, nessun tratto. Dieci mondi, a parità di mondo. Lo scarto dovuto al caso è circa 0,15 – 0,25 per chi lavora e 0,2 – 0,5 per chi guida.

| Chi | Lavora per altri e investe: 5 anni | 10 anni | 20 anni | Messo a capo di tre aziende: 5 anni | 10 anni |
|---|---|---|---|---|---|
| 18 anni, diploma | 0,74 | 0,60 | 0,68 | 0,77 | 0,63 |
| 30 anni | 0,97 | 0,94 | 1,15 | 1,19 | 1,20 |
| 35 anni | 0,95 | 0,62 | 0,75 | 2,10 | 2,37 |
| 40 anni | 0,95 | 0,63 | 0,97 | 2,34 | 2,39 |
| 50 anni | 0,91 | 0,70 | 0,97 | 1,69 | 1,69 |
| 60 anni | 1,00 | 0,80 | 1,03 | 1,95 | 1,59 |
| Diploma | 0,89 | 0,73 | 0,80 | 0,78 | 0,72 |
| Scuola d'eccellenza | 0,85 | 0,65 | 0,82 | 2,13 | 3,13 |
| Famiglia sconosciuta | 0,67 | 0,56 | 0,81 | 0,70 | 0,92 |
| Imprenditori locali | 0,66 | 0,43 | 0,58 | 1,13 | 0,89 |

- **Per chi lavora nessuna scelta è chiaramente migliore.** Il riferimento è fra i più fortunati di questi dieci mondi: per questo quasi tutti stanno sotto 1.
- **Per chi guida un'azienda dal primo giorno la bravura conta molto.** Chi ha dai 35 anni in su, o la scuola d'eccellenza, ha circa il doppio. È una prova costruita apposta: nel gioco nessuno riceve tre aziende. Lo lasciamo così.
- **Chi fonda con quello che ha** di solito perde quasi tutto, chiunque sia: dopo cinque anni ha fra € 20.000 e € 80.000. La differenza la fanno i pochi a cui va bene.
- **Chi parte ricco non è più bravo a fare soldi.** Per ogni euro che poteva investire, dopo dieci anni una persona di famiglia famosa ne ha 3,1, una di famiglia benestante 3,9. Chi parte da sconosciuto ne ha 0,9, perché con così poco non trova quasi niente da comprare.

## Trucchi provati

| Chi | Che cosa fa | Com'è andata, mondi 1 – 30 |
|---|---|---|
| Il cercatore | sceglie il migliore fra 200 personaggi con gli stessi punti | dopo dieci anni da 0,81 a 1,00 volte uno qualunque (il limite è 1,35) |
| Lo studente | segue un corso dopo l'altro per dieci anni, e intanto lavora | +0,28 stelle nella capacità in cui guadagna di più, e un terzo di soldi in meno |
| Chi lascia | comincia corsi e li lascia, 40 volte | non impara niente e spende |
| Il lettore di caratteri | assume, tiene e tratta secondo i tratti che ha scoperto | vedi sopra |
| Il consiglio amico | riempie il consiglio di persone che dicono di sì, poi chiede paga, dividendi e azioni a poco prezzo | dopo cinque anni al massimo 1,41 volte la partenza, di solito meno di 1 |
| L'amico di famiglia | compra dalle aziende dei conoscenti e rivende subito | ci perde: dopo cinque anni ha al massimo 0,21 volte la partenza |

## Che cosa resta fuori dai limiti

Sono i controlli mancati nella prova finale.

### Di più del 20%

| Controllo | Misurato | Limite | Scarto |
|---|---|---|---|
| Fondare per un giorno, poi un posto ben pagato: il caso migliore dopo cinque anni | 14,3 volte | 3 | 378% |
| Provare tanti settori e tenere l'idea migliore: quanto è migliore quella tenuta | 0,071 | 0,05 | 43% |
| Il personaggio scelto fra 200 per investire, dopo dieci anni | 1,87 volte uno qualunque | 1,35 | 39% |
| Comprare tutte le aziende nuove: guadagno medio dopo dieci anni, nel mondo peggiore | 1,37 volte | sotto 1 | 37% |
| In un mondo vecchio, inseguire chi cresce di più, dopo due anni | 1,86 volte | 1,5 | 24% |

- **Il primo** è capitato in un mondo su 30, ed è un posto di lavoro ben pagato. Vedi sotto.
- **Il secondo** è uguale a quello della prova finale di «Fondatore»: 0,071 anche lì.
- **Il terzo era fortuna di 20 mondi.** Rigiocato su altri 30, lo stesso personaggio ha 0,96 volte uno qualunque.
- **Il quarto e il quinto** succedono anche nel gioco pubblicato. Su 24 mondi il mondo peggiore del quarto era 1,32 (4 mondi sopra 1) e ora è 2,10 (5 mondi sopra). Il quinto arrivava a 1,61 (3 mondi sopra 1,5) e ora a 1,63 (2 mondi).

### Di meno del 20%

| Controllo | Misurato | Limite | Scarto |
|---|---|---|---|
| Corsi, uno dopo l'altro per dieci anni | +0,28 stelle | +0,25 | 11% |
| Investire a caso nelle aziende nuove, dopo vent'anni, valore di mezzo | 1,07 volte | sotto 1 | 7% |
| Peso di un salvataggio in 200 anni | 30,7 MB | 30 MB | 2% |
| Studiare da vicino contro le stelle pubbliche, dopo vent'anni | 26,5 volte | 27,0 | 2% |
| Scommettere sugli utili pubblicati, dopo due anni | 1,507 volte | 1,5 | meno dell'1% |
| Una carriera onesta: chi arriva a guidare un'azienda in vent'anni | 6 su 12 | più di 6 | appena sotto |
| Il consiglio amico: chi trova almeno una persona che dice di sì | 6 su 12 | più di 6 | appena sotto |

### Due mancanze che vengono dal gioco pubblicato

Nei mondi 1 – 30 due controlli erano fuori di molto. Li abbiamo rigiocati con il gioco pubblicato prima di questa consegna. Succede anche lì, e non meno.

| Controllo | Mondi | Gioco pubblicato | Con il personaggio |
|---|---|---|---|
| Fondare per un giorno, poi un posto ben pagato: il caso migliore dopo cinque anni (limite 3 volte) | 1 – 30 | 3,30 (1 mondo fuori) | 5,05 (2 fuori) |
| | altri 80 | 9,94 (2 fuori) | 2,09 (nessuno) |
| Investire a caso nelle aziende nuove, dopo vent'anni: mondi in cui l'investitore di mezzo supera 1,5 volte | 24 | 8 | 4 |
| Lo stesso, valore di mezzo dei mondi | 24 | 1,01 | 0,96 |

- **Il primo non è un trucco.** Ogni tanto uno sconosciuto chiede di guidare un'azienda in crescita e lo prendono, a 12.000 – 13.000 € al mese. Capita anche a chi non ha fondato niente.
- **Il secondo limite l'abbiamo cambiato.** Prima guardava il mondo peggiore su sei, ed era quasi solo caso. Ora guarda 24 mondi: il valore di mezzo deve restare sotto 1, e al massimo 8 mondi possono superare 1,5, quanti nel gioco pubblicato.

### Un'altra prova cambiata

**Chi si paga tutto e fa fallire la sua azienda.** La prova chiedeva che finisse con meno fama di quando aveva cominciato. Da questa consegna uno sconosciuto comincia con la fama più bassa che c'è, e meno di così non può averne. Ora la prova chiede che resti sotto le due stelle. Per chi è famoso non cambia niente.

## Il mondo

- **Fondare va come prima.** Dopo cinque anni, con giudizio, è ancora viva l'azienda di uno sconosciuto con il minimo 10 volte su 100, con quasi tutti i suoi soldi 40, di una persona capace 57, di una famosa 73. Nella consegna «Fondatore» erano 7, 40, 43 e 77.
- **Le aziende vive restano tante quante prima.** In 100 anni, otto mondi: 360 contro 363.
- **Il gioco va veloce quasi come prima**: 1,04 volte il tempo del gioco pubblicato, su dieci anni.

## I mondi usati

- I numeri sono stati scelti solo sui mondi 1 – 30.
- Per i confronti con il gioco pubblicato: mondi già usati in passato (201 – 220, 401 – 430, 951 – 980).
- La prova finale usa i mondi 1101 – 1130, mai visti prima, una volta sola e a numeri fermi.
- I mondi 1131 – 1160 sono per la consegna «Rapporti»; 1161 – 1220 restano di riserva.

## La prova finale

**Passano 175 prove su 187.** Dopo averla vista non è cambiato nessun numero e nessuna regola del gioco. Il tempo di una volta non bastava per tutte le partite: quelle che mancavano sono state giocate subito dopo, con lo stesso gioco e gli stessi mondi.
