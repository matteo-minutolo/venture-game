# Calibrazione dell'economia — Strato 4, prima consegna: «Famiglia»

I numeri stanno in `src/datapacks/fittizio-it/family.json`. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per la famiglia, `npx tsx scripts/screen.ts family`.

## In breve

- **Una famiglia costa, ma non rovina nessuno.** Chi ha un lavoro, si sposa e ha tre figli dopo vent'anni ha un quinto in meno di chi è rimasto solo.
- **Nessuno dei trucchi provati rende**: né sposarsi e separarsi, né sposare per le quote, né adottare per avere manodopera, né riempire un'azienda di parenti.
- **Una famiglia lasciata a se stessa dura.** Dopo cento, duecento e trecento anni c'è ancora qualcuno di grande in 19 mondi su 20.
- **Trecento anni di famiglia pesano poco**: 41 parenti vivi, 199 ricordati, circa 75 KB nel salvataggio.

@FINALE_BREVE@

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

| Come vive | 5 anni | 10 anni | 20 anni |
|---|---|---|---|
| Lavora per altri | 0,92 | 0,84 | 0,80 |
| Investe con cura, senza lavorare | 0,89 | 0,81 | 0,67 |

- **La riga da guardare è la prima.** Chi investe trova ogni tanto l'azienda che vale cento volte tanto: basta poco perché due partite prendano strade diverse. Lo scarto dovuto al caso, dopo vent'anni, è di circa un terzo.
- **Nessuno è fallito**, in 40 partite di vent'anni.
- **Ci si sposa dopo nove mesi**, se si esce insieme due volte al mese: è il minimo. Chi si trascura ci mette di più, o non ci arriva.
- **Chi vuole tre figli li ha**, in tutte e 20 le partite. In 7 almeno uno è adottato, perché gli anni erano passati.
- **I parenti si fanno sentire al massimo quattro volte l'anno**; il limite è sei.

## Trucchi provati

Mondi 1 – 20. Il confronto è con chi gioca allo stesso modo senza il trucco.

| Chi | Che cosa fa | Com'è andata |
|---|---|---|
| Chi si separa subito | si sposa e si separa dopo una settimana, fino a 15 volte in vent'anni | 0,67 volte dopo vent'anni; dopo due anni è sotto in tutti i mondi |
| Chi si separa dopo due anni | lo stesso, con calma | 0,88 volte; sotto in tutti i mondi dopo due anni |
| Chi sposa per le quote | cerca il più ricco e gli compra le quote partendo dal 60% del loro valore | in 15 mondi su 20 compra qualcosa, e vale 0,81 volte quello che paga |
| Chi adotta per far lavorare | sei figli appena si può | 0,51 volte dopo vent'anni; in una partita su 20 fallisce |
| Chi assume solo parenti | tutti i posti ai figli grandi, mandando via gli altri | 0,50 volte dopo cinque anni; nessuno è pagato più di un estraneo |

## Una famiglia lasciata a se stessa

Chi gioca ha due bambini piccoli e non fa più niente. In quanti mondi su 20 c'è ancora qualcuno di grande:

| | 100 anni | 200 anni | 300 anni | Parenti vivi, al massimo |
|---|---|---|---|---|
| Senza aiuto, mondi 100 – 119 | 17 | 15 | 14 | 47 |
| Con l'aiuto, gli stessi mondi | 19 | 19 | 19 | 46 |
| Con l'aiuto, mondi 1 – 20 | 19 | 19 | 19 | 46 |

Può ancora succedere che una famiglia finisca: se dei due bambini nessuno si sposa, l'aiuto arriva tardi.

@FINALE@
