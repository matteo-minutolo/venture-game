# Calibrazione dell'economia — Strato 4, seconda consegna: «Holding»

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/holding.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per le holding, le prove `holdings`, `holdingTricks`, `holdingQuarrel` e `holdingSize` in `tests/soak`.

## In breve

- **Una holding si ripaga con quello che guadagnano le tue aziende, non col loro numero.** Una grande che paga dividendi di solito basta. Tre piccole no.
- **Quello che risparmi è tassa rimandata.** La paghi quando i soldi arrivano a te. In vent'anni non si vede una differenza sicura di ricchezza fra chi ha una holding e chi no.
- **Nessuna strada per portare fuori i soldi paga meno del 26%.**
- **Nessuno dei trucchi provati è una scorciatoia.** Uno lo era: fare affari con la propria holding a spese dei soci. L'abbiamo corretto.
- **Nel mondo i gruppi adesso si vedono**: fra 70 e 100 holding, con circa un decimo del valore delle aziende grandi.

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Quanto si paga in meno una holding, di partenza | 10% | 15%* | lo sconto di mezzo era 10 – 15%, lo volevamo vicino al 20% |
| Chi all'inizio ha grandi aziende e le tiene in una holding | 8 su 100 | 90 su 100* | nei mondi nuovi c'erano da 0 a 3 holding in tutto |
| Quanti ne fondano una ogni anno | 0,16% | 3,5%* | lo stesso |
| Due o tre soci che mettono insieme le loro quote, ogni anno | 0,06% | 1,2%* | lo stesso |
| Quante finiscono ogni anno | 7% | 5%* | dopo cinquant'anni i gruppi sparivano |
| Quante holding può avere il mondo, per sicurezza | 100 | 150* | alcuni mondi toccavano il limite |
| Dopo quanto le stesse quote tornano fra te e la tua holding | un anno | due anni | si vendeva alla holding quando il prezzo era alto, e si ricomprava quando era basso |
| Un socio che ci ha perso | votava sì anche la volta dopo | vota no per cinque anni, e pensa peggio di te | lo stesso |

**Lasciati come erano**: i costi (€ 5.000* per crearla, € 20.000 l'anno* più € 8.000* per ogni azienda) e le tasse.

**Un errore corretto.** Chi perdeva la guida di una holding poteva restare con più impegni di quanti una persona ne regge.

## Quando conviene

Tasse rimandate sui dividendi, meno i costi, in dieci anni. Mondi 1 – 10, migliaia di euro l'anno, valore di mezzo:

| Quante aziende | Piccole (€ 1 – 8 milioni) | Grandi (€ 5 – 150 milioni) |
|---|---|---|
| Una | -13 | +171 |
| Due | -17 | +465 |
| Tre | -20 | +563 |

- **Le piccole ci perdono in tutti i mondi**: quasi mai pagano un dividendo, e tre costano più di una.
- **Le grandi ci guadagnano in tutti e dieci i mondi.** In una prova di prima, con una sola azienda, in 8 su 10.
- **Chi vende un'azienda intera risparmia di più, ma non l'abbiamo misurato**: qui si contano solo i dividendi.
- **Chi vuole spendere i soldi non ci guadagna**: quando escono paga il 26% come sempre.

## Trucchi provati

Mondi 1 – 30, dieci anni; sei per chi porta fuori i soldi, venti mondi per chi litiga. Il confronto è con chi ha le stesse aziende e non fa il trucco. Fra parentesi, fra quali valori sta la media vera quasi di sicuro.

| Chi | Che cosa fa | Quanto ha, contro gli altri | Il trucco da solo |
|---|---|---|---|
| Chi comanda con poco | cinque piani, e vende quasi metà di ognuno | 0,73 (0,63 – 0,85) | comanda di più con i suoi soldi, e finisce con meno |
| Chi spreme i soci | niente dividendi, paga al massimo, offerte basse | 1,04 (0,91 – 1,19) | i soci hanno 1,07 per ogni euro portato, contro 1,08 |
| Chi fa affari con la sua holding | vende caro, ricompra a poco | 0,95 (0,85 – 1,06) | toglie ai soci 0,014 per ogni euro di partenza; nel mondo peggiore 0,041 |
| Chi si fa pagare da cinque holding | chiede il massimo a ognuna | 0,93 (0,79 – 1,09) | lo paga una sola |
| Chi litiga con chi non ha soldi | aspetta, e nomina un prezzo basso | 1,06 (0,97 – 1,15) | guadagna in media il 5% della metà dell'altro; nel caso migliore il 17,5% |
| Chi litiga con chi ha soldi | lo stesso | 0,91 (0,81 – 1,02) | ci perde: è l'altro che compra |
| Chi quota la holding e la riprende | compra quando costa poco | 0,96 (0,87 – 1,05) | |
| Chi compra e vende dentro la holding | non porta mai fuori i soldi | 0,97 (0,85 – 1,11) | |
| Chi rigira il gruppo ogni mese | unisce, divide, scioglie | 1,17 (1,02 – 1,33) | in altre due corse 0,91 e 0,88 |

- **Due partite con le stesse aziende finiscono molto diverse**, appena si fa una cosa diversa. Un vantaggio sotto il 10 – 20% in queste medie non si vede: per questo c'è l'ultima colonna.
- **Chi rigira il gruppo**: ogni corsa sta su 30 partite, contro altre 30. Due volte su tre ha di meno, una di più: ci sembra il caso, e non l'abbiamo ritoccato.
- **Portare fuori i soldi costa sempre il 26,0%**, nel mondo peggiore di 30: coi dividendi, portando su le aziende, sciogliendo la holding o vendendone le quote.

## I gruppi del mondo

DA COMPLETARE con la prova intera.

## Che cosa resta fuori dai limiti

DA COMPLETARE con la prova finale.
