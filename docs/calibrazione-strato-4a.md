# Calibrazione dell'economia — Strato 4, prima consegna: «Famiglia»

I numeri stanno in `src/datapacks/fittizio-it/family.json`. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per la famiglia, `npx tsx scripts/screen.ts family`.

## In breve

- **Una famiglia costa, ma non rovina chi ha un lavoro.** Chi ha un lavoro, si sposa e ha tre figli dopo vent'anni ha un quinto in meno di chi è rimasto solo.
- **Nessuno dei trucchi provati rende**: né sposarsi e separarsi, né sposare per le quote, né adottare per avere manodopera, né riempire un'azienda di parenti.
- **Una famiglia lasciata a se stessa dura.** Dopo cento, duecento e trecento anni c'è ancora qualcuno di grande in 19 mondi su 20.
- **Trecento anni di famiglia pesano poco**: 38 parenti vivi, 199 ricordati, circa 74 KB nel salvataggio.

- **Prova finale: 198 prove su 210**, su mondi mai guardati prima (1221 – 1250). Tutte le 10 prove sulla famiglia passano. Tre delle dodici mancate sono fuori di più del 20%. La più vistosa era un errore del nostro conto, le altre due ci sono anche nel gioco pubblicato. Sono spiegate in «Che cosa resta fuori dai limiti».

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Chi vive con te e non ha uno stipendio | +40% di spese | +20% | con tre figli, 2 investitori su 20 fallivano |
| Quanto costa un bambino al mese | € 400, € 900 o € 2.500 | € 200, € 450 o € 1.250 | lo stesso |
| Quanto impara prima chi va alla scuola privata | 6% di quello che gli manca | 12% | per € 144.000 dava meno di un decimo di stella |
| Quanto impara prima chi studia all'estero | 10% | 20% | per € 540.000 dava poco più di un decimo di stella |
| Dirigenti con un parente messo troppo in alto | se ne andavano come sempre | se ne vanno una volta e mezza tanto, per due anni | il gioco lo prometteva e non si sentiva |
| Famiglie con meno di cinque giovani | si sposano e hanno figli come le altre | fino al doppio più facilmente, e un figlio in più | senza aiuto, 6 famiglie su 20 si estinguevano in trecento anni |

**Nessuna scuola cambia quanto uno può diventare bravo.** Cambia solo quanto se ne vede da giovane. Una prova lo controlla sui tre tipi di scuola.

## Quanto pesa una famiglia

Mondi 1 – 20. Chi si sposa e ha tre figli, contro la stessa persona rimasta sola, a parità di mondo:

| Come vive | 5 anni | 10 anni | 20 anni | Prova finale, 20 anni |
|---|---|---|---|---|
| Lavora per altri | 0,92 | 0,84 | 0,80 | 0,83 |
| Investe con cura, senza lavorare | 0,89 | 0,81 | 0,67 | 0,61 |

- **La riga da guardare è la prima.** Chi investe trova ogni tanto l'azienda che vale cento volte tanto: basta poco perché due partite prendano strade diverse. Lo scarto dovuto al caso, dopo vent'anni, è di circa un terzo.
- **È fallito uno solo**, in 120 partite di vent'anni. Nelle prime 80, prova finale compresa, nessuno. Nelle 40 rigiocate dopo aver cambiato i numeri d'identità dei parenti, che cambiano la fortuna e non le regole, uno: investiva tutto in aziende nuove, non lavorava, e quando gli investimenti sono andati male le spese di casa hanno fatto il resto.
- **Ci si sposa dopo nove mesi**, se si esce insieme due volte al mese: è il minimo. Chi si trascura ci mette di più, o non ci arriva.
- **Chi vuole tre figli li ha**, in tutte e 80 le partite. Fra gli investitori, in 16 partite su 40 almeno uno è adottato, perché gli anni erano passati.
- **I parenti si fanno sentire al massimo quattro volte l'anno**; il limite è sei.

## Trucchi provati

Il confronto è con chi gioca allo stesso modo senza il trucco.

| Chi | Che cosa fa | Mondi 1 – 20 | Prova finale |
|---|---|---|---|
| Chi si separa subito | si sposa e si separa dopo una settimana, fino a 15 volte in vent'anni | 0,67 volte dopo vent'anni; dopo due anni è sotto in tutti i mondi | 0,61; lo stesso |
| Chi si separa dopo due anni | lo stesso, con calma | 0,88 volte; sotto in tutti i mondi dopo due anni | 0,40; lo stesso |
| Chi sposa per le quote | cerca il più ricco e gli compra le quote partendo dal 60% del loro valore | in 15 mondi su 20 compra qualcosa, e vale 0,81 volte quello che paga | 10 mondi su 20; 0,83 volte |
| Chi adotta per far lavorare | sei figli appena si può | 0,51 volte dopo vent'anni; in una partita su 20 fallisce | 0,28; nessuno fallisce |
| Chi assume solo parenti | tutti i posti ai figli grandi, mandando via gli altri | 0,50 volte dopo cinque anni; nessuno è pagato più di un estraneo | 0,64; lo stesso |

## Una famiglia lasciata a se stessa

Chi gioca ha due bambini piccoli e non fa più niente. In quanti mondi su 20 c'è ancora qualcuno di grande:

| | 100 anni | 200 anni | 300 anni | Parenti vivi, al massimo |
|---|---|---|---|---|
| Senza aiuto, mondi 100 – 119 | 17 | 15 | 14 | 47 |
| Con l'aiuto, gli stessi mondi | 19 | 19 | 19 | 46 |
| Con l'aiuto, mondi 1 – 20 | 19 | 19 | 19 | 46 |
| Con l'aiuto, prova finale | 20 | 20 | 20 | 46 |

Può ancora succedere che una famiglia finisca: se dei due bambini nessuno si sposa, l'aiuto arriva tardi.

## Quanto pesa e quanto rallenta

- **Velocità:** da 0,93 a 1,03 volte il gioco pubblicato.
- **Salvataggio:** la famiglia pesa circa 26 KB dopo 120 anni e 74 KB dopo 300.

## Che cosa resta fuori dai limiti

Sono i controlli mancati nella prova finale. «Prima» è la prova finale di «Rapporti», su altri mondi.

### Di più del 20%

| Controllo | Ora | Prima | Limite | Scarto |
|---|---|---|---|---|
| Fondatore famoso che si paga il più possibile e lascia fallire l'azienda: quanto ricava dalle idee in cinque anni, nel mondo migliore | 96,6 volte, contate male: sono 0 | 0,6 | 3 | errore del conto |
| Fondare e guidare finché ci sono soldi, poi un posto ben pagato: il caso migliore dopo cinque anni | 8,3 volte | 3,5 | 3 | 176% |
| Comprare e vendere dal consiglio di un'azienda in borsa: quante volte la prova c'è riuscita | 70 | 82 | almeno 90 | 22% |

- **Il primo non è un trucco che rende.** In un mondo su 30 la sua azienda è cresciuta davvero, e dopo quasi quattro anni un fondo l'ha comprata tutta per una somma alta: a lui sono andati € 4,9 milioni. Quando compra un fondo l'azienda resta viva, e la nostra prova contava solo le vendite in cui l'azienda finisce. Così quei soldi risultavano ricavati da un'idea. Abbiamo corretto il conto e rigiocato quel mondo: dalle idee ricava 0. Nel gioco pubblicato la partita è identica, al centesimo.
- **Il secondo sono stipendi**: € 522.000 in cinque anni, per chi era partito con € 50.000. L'azienda che aveva fondato era fallita dopo otto mesi. Succede sopra il limite in 5 mondi su 30; nella prova di «Rapporti» era 1 su 30. Il caso migliore l'abbiamo rigiocato nel gioco pubblicato, ed è identico al centesimo: non viene dalla famiglia.
- **Il terzo conta quante volte le regole lasciano comprare o vendere**, non quanto si guadagna: il guadagno resta nei limiti. Non l'abbiamo rigiocato nel gioco pubblicato.

### Di meno del 20%

| Controllo | Ora | Limite | Scarto |
|---|---|---|---|
| Fondare per un giorno, poi un posto ben pagato: il caso migliore dopo due anni | 1,77 volte | 1,5 | 18% |
| Consiglio pieno di amici: in quanti mondi su 12 si riesce a nominare qualcuno scelto per il carattere | 5 | più di 6 | 17% |
| Una carriera onesta: in quanti mondi su 12 si arriva a guidare un'azienda | 5 | più di 6 | 17% |
| Corsi, uno dopo l'altro per dieci anni | +0,28 stelle | +0,25 | 11% |
| Studiare da vicino un'azienda invece che da fuori, dopo vent'anni | 20,0 volte | almeno 22,6 | 11% |
| Investire con cura: valore di mezzo dopo cinque anni | 1,08 volte | almeno 1,2 | 10% |
| Peso di un salvataggio in 200 anni | 30,8 MB | 30 MB | 3% |
| Scommettere sui settori leggendo gli utili: il caso migliore dopo due anni | 1,54 volte | 1,5 | 3% |
| Proposte dei soci per azienda all'anno | 0,0502 | 0,05 | meno dell'1% |

Nei mondi 1 – 30 le prove passate sono 197 su 210. Dodici delle tredici mancate sono le stesse di «Rapporti»; quella nuova è piccola: chi passa da un maestro all'altro impara 0,27 stelle, il limite è 0,25.
