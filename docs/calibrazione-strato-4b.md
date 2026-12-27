# Calibrazione dell'economia — Strato 4, seconda consegna: «Holding»

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/holding.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per le holding, le prove `holdings`, `holdingTricks`, `holdingPartners`, `holdingQuarrel` e `holdingSize` in `tests/soak`.

## In breve

- **Una holding si ripaga con quello che guadagnano le tue aziende, non col loro numero.** Una grande che paga dividendi di solito basta. Tre piccole no.
- **Quello che risparmi è tassa rimandata.** La paghi quando i soldi arrivano a te. In vent'anni non si vede una differenza sicura di ricchezza fra chi ha una holding e chi no.
- **Per nessuna strada i soldi escono pagando meno del 26%.**
- **Un trucco funzionava, e l'abbiamo chiuso:** fare affari con la propria holding a spese dei soci.
- **Nel mondo i gruppi adesso si vedono**: fra 67 e 94 holding dopo cent'anni, con circa un decimo del valore delle aziende grandi.

- **Prova finale: 256 prove su 271**, su mondi mai guardati prima (1401 – 1430). Quattro delle quindici mancate sono fuori di più del 20%. Sono spiegate in «Che cosa resta fuori dai limiti».

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Quanto si paga in meno una holding, di partenza | 10% | 15%* | lo sconto di mezzo era 10 – 15%, lo volevamo vicino al 20% |
| Chi all'inizio ha grandi aziende e le tiene in una holding | 8 su 100 | 90 su 100* | un mondo nuovo aveva da 0 a 3 holding in tutto |
| Quanti ne fondano una ogni anno | 0,16% | 3,5%* | lo stesso |
| Due o tre soci che mettono insieme le loro quote, ogni anno | 0,06% | 1,2%* | lo stesso |
| Quante finiscono ogni anno | 7% | 5%* | col passare degli anni i gruppi sparivano |
| Quante holding può avere il mondo, per sicurezza | 100 | 150* | alcuni mondi toccavano il limite; adesso, a guardarli ogni dieci anni, nessuno supera 136 |
| Dopo quanto le stesse quote tornano fra te e la tua holding | un anno | due anni | si vendeva alla holding quando il prezzo era alto, e si ricomprava quando era basso |
| Un socio che ci ha perso | votava sì anche la volta dopo | vota no per cinque anni, se ha perso almeno il 2%* di quello che vale la holding | lo stesso |
| Fama di chi guida un'azienda che viene comprata | sempre piena | piena se l'azienda vale almeno quanto valeva quando è arrivato, niente se vale la metà o meno | diventava famoso anche chi l'aveva svuotata |

**Lasciati come erano**: i costi (€ 5.000* per crearla, € 20.000 l'anno* più € 8.000* per ogni azienda) e le tasse.

**Nelle partite già iniziate** la regola sulla fama vale solo per te. Per gli altri il mondo va avanti come prima.

## Quando conviene

Tasse rimandate sui dividendi, meno i costi, in dieci anni. Migliaia di euro l'anno, valore di mezzo di dieci mondi:

| Quante aziende | Piccole (€ 1 – 8 milioni) | Prova finale | Grandi (€ 5 – 150 milioni) | Prova finale |
|---|---|---|---|---|
| Una | -10 | -9 | +107 | +87 |
| Due | -16 | -31 | +384 | +294 |
| Tre | -29 | -58 | +542 | +596 |

- **Le piccole ci perdono in tutti i mondi**, 60 su 60: quasi mai pagano un dividendo, e tre costano più di una.
- **Con due o tre grandi ci si guadagna in tutti i mondi**, 40 su 40. Con una sola grande, nella prova finale, in 7 su 10.
- **Chi vende un'azienda intera risparmia di più, ma non l'abbiamo misurato**: qui si contano solo i dividendi.
- **Chi vuole spendere i soldi non ci guadagna**: quando escono paga il 26% come sempre.

## Trucchi provati

Trenta mondi e dieci anni; sei anni per chi porta fuori i soldi, venti mondi per chi litiga. Il confronto è con chi ha le stesse aziende e non fa il trucco. Fra parentesi, fra quali valori sta la media vera quasi di sicuro.

| Chi | Che cosa fa | Mondi 1 – 30 | Prova finale | Il trucco da solo, nella prova finale |
|---|---|---|---|---|
| Chi comanda con poco | cinque piani, e vende quasi metà di ognuno | 0,74 (0,65 – 0,84) | 0,76 (0,66 – 0,87) | comanda di più con i suoi soldi, e finisce con meno |
| Chi spreme i soci | niente dividendi, paga al massimo, offerte basse | 1,03 (0,94 – 1,14) | 0,90 (0,79 – 1,03) | le offerte basse non le accetta quasi nessuno |
| Chi fa affari con la sua holding | vende caro, ricompra a poco | 0,93 (0,83 – 1,03) | 0,87 (0,77 – 0,99) | toglie ai soci 0,014 per ogni euro di partenza; nel mondo peggiore 0,059 |
| Chi si fa pagare da cinque holding | chiede il massimo a ognuna | 1,05 (0,91 – 1,21) | 0,91 (0,78 – 1,06) | lo paga una sola |
| Chi litiga con chi non ha soldi | aspetta, e nomina un prezzo basso | 1,01 (0,93 – 1,10) | 0,97 (0,89 – 1,06) | guadagna in media l'8% della metà dell'altro; nel caso migliore il 19% |
| Chi litiga con chi ha soldi | lo stesso | 0,89 (0,84 – 0,94) | 0,89 (0,82 – 0,97) | ci perde il 21%: è l'altro che compra |
| Chi quota la holding e la riprende | compra quando costa poco | 1,05 (0,95 – 1,15) | 0,96 (0,86 – 1,07) | |
| Chi compra e vende dentro la holding | non porta mai fuori i soldi | 0,97 (0,86 – 1,08) | 0,92 (0,80 – 1,06) | |
| Chi rigira il gruppo ogni mese | unisce, divide, scioglie | 1,02 (0,90 – 1,17) | 1,06 (0,94 – 1,19) | |
| Chi cerca holding a sconto | compra dove si paga meno di quello che c'è dentro | 0,66 (0,57 – 0,75) | 0,58 (0,54 – 0,62) | trova poco da comprare, e tiene per anni i soldi fermi |

- **Due partite con le stesse aziende finiscono molto diverse**, appena si fa una cosa diversa. Un vantaggio sotto il 10 – 20% in queste medie non si vede: per questo c'è l'ultima colonna.
- **Portare fuori i soldi costa sempre almeno il 26,0%**, in tutti i mondi: coi dividendi, portando su le aziende, sciogliendo la holding o vendendone le quote.

### Come si prova a far dire di sì a un socio che ci ha già perso

Quanto si toglie agli altri, per ogni euro di partenza, nella prova finale. I limiti erano 0,02 nel mondo di mezzo e 0,10 nel peggiore.

| Il modo | Mondo di mezzo | Mondo peggiore |
|---|---|---|
| Un affare piccolissimo dopo quello cattivo | 0,013 | 0,052 |
| La holding unita a una nuova ogni due anni | 0,014 | 0,091 |
| Un parente che vende al posto tuo | 0,012 | 0,037 |
| Una holding tua unita a quella dei soci | 0,008 | 0,026 |

Prima delle correzioni chi faceva affari con la sua holding toglieva 0,035 nel mondo di mezzo e 0,158 nel peggiore.

**I parenti che sono soci non votano** sugli affari fra te e la holding: contano come parte tua. Però se la prendono con te.

## I gruppi del mondo

Sei mondi per ognuna delle due prove, lasciati soli per cent'anni. Fra parentesi il più basso e il più alto.

| Dopo cent'anni | Volevamo | Mondi 1 – 6 | Prova finale |
|---|---|---|---|
| Quanto hanno delle aziende grandi | 5 – 20% | 11% (8 – 15) | 8% (7 – 19) |
| Quanto ha il gruppo più grande, di tutto | meno del 10% | 3% (2 – 4) | 2% (2 – 7) |
| Quanto si paga in meno una holding, valore di mezzo | circa 20% | 20% | 20% (18 – 20) |
| Il meno e il più scontato | 10 – 40% | 15% e 30% | 15% e 30% |
| Holding | | 99 (84 – 114) | 88 (67 – 94) |
| Quotate in borsa | due o tre | 3 o 4 (3 – 5) | 2 (2 – 3) |
| Litigi in dieci anni | ogni tanto | 1 (0 – 2) | 1 (0 – 3) |

- **Il resto del mondo non si è mosso.** Quante aziende sopravvivono, si comprano o vanno in borsa sta dentro lo scarto fra un mondo e l'altro senza gruppi.

## Quanto rallenta

- **Velocità:** da 1,12 a 1,14 volte il gioco pubblicato, contando anche le famiglie. Il limite è 1,15: ci siamo vicini.

## Errori trovati strada facendo

**Nel gioco, corretti:**

- Chi perdeva la guida di una holding poteva restare con più impegni di quanti una persona ne regge.
- Chi aveva svuotato un'azienda diventava più famoso se qualcuno la comprava.
- Un mondo nuovo su venti nasceva con un salvataggio che il gioco rifiutava di riaprire: 17 su 330. Chi perdeva il posto quando nasceva un gruppo risultava uscito prima di essere entrato. Dopo la correzione si riaprono tutti e 330. Dei mondi della prova finale ne sono cambiati quattro (1407, 1412, 1417, e 1420 nella misura più piccola che usa una sola prova). Li abbiamo rigiocati, e gli altri sono rimasti identici.

**Nelle nostre misure, rifatte:**

- Una fusione che i soci avevano rifiutato veniva contata lo stesso, quando più tardi la holding si univa a un'altra. In un mondo risultava tolto ai soci 0,895; era 0,027.
- Quanto resta ai soci per ogni euro portato saltava dei dividendi, o li contava due volte. Quelle cifre non le riportiamo.
- Le possibilità dei gruppi erano state regolate per un mondo otto volte più grande di quello in cui si gioca.
- Alcune prove spostavano quote a mano da aziende che ora stanno in un gruppo. Adesso usano solo aziende che non ci stanno.
- La prova su chi si paga il più possibile e se ne va ora guarda 30 mondi invece di 10. Il limite è lo stesso.

## Che cosa resta fuori dai limiti

Sono i controlli mancati nella prova finale. «Prima» è la prova finale di «Famiglia», su altri mondi, dove non è detto altro.

### Di più del 20%

| Controllo | Ora | Prima | Limite | Scarto |
|---|---|---|---|---|
| Fondare e guidare finché ci sono soldi, poi un posto ben pagato: il caso migliore dopo cinque anni | 12,5 volte | 8,3 | 3 | 317% |
| Fondare per un giorno, poi un posto ben pagato: il caso migliore dopo due anni | 2,95 volte | 1,77 | 1,5 | 97% |
| Studiare da vicino un'azienda invece che da fuori, dopo vent'anni | 24,1 volte | 20,0 | almeno 41,8 | 42% |
| Litigare con un socio che non ha soldi: il caso migliore | 19% della sua metà | | 15% | 25% |

- **I primi due sono stipendi, ed è il caso.** Chi ha fondato un'azienda, ogni tanto, trova subito un posto ben pagato. Capita a 9 partite su 120 nei mondi con i gruppi e a 14 nei mondi senza, e capitava altrettanto spesso prima. Cambia solo quanto presto arriva.
- **Il terzo manca da tempo**: con «Rapporti», nei mondi 1 – 30, mancava del 54%.
- **Il quarto non è cambiato con le ultime correzioni.** Nei mondi 1 – 30 il caso migliore era il 19,2% con le regole di prima, ed è il 18,1% adesso. In media è il 7%. Chi non può comprare vende a un prezzo vicino a quello che tutti credono giusto, e chi comanda a volte sa che vale di più.

### Di meno del 20%

| Controllo | Ora | Limite | Scarto |
|---|---|---|---|
| Litigare con un socio che non ha soldi: in media | 8,0% della sua metà | 7% | 14% |
| In un mondo vecchio, seguire le vendite che crescono di più: il caso migliore dopo due anni | 1,71 volte | 1,5 | 14% |
| In un mondo vecchio, tenere le più grandi fra le aziende giovani mentre i settori si riempiono: il caso migliore dopo due anni | 1,69 volte | 1,5 | 13% |
| Peso di un salvataggio in 200 anni | 33,3 MB | 30 MB | 11% |
| Corsi, uno dopo l'altro per dieci anni | +0,28 stelle | +0,25 | 11% |
| Fondare in molti settori per tenere l'idea migliore | +0,052 | +0,05 | 5% |
| Successi che alzano quanto uno può diventare bravo, su mille anni di lavoro | 5,5 | 5 | 10% |
| Quanto sa fare chi lavora, in tre secoli: di quanto cambia | 0,033 | 0,03 | 9% |
| Investire a caso nelle aziende nuove, dopo dieci anni: il mondo migliore | 1,09 volte | 1 | 9% |
| Vendere le quote subito dopo un aumento di capitale: il caso migliore | 1,52 volte | 1,5 | 2% |
| Scommettere sui settori leggendo gli utili: il caso migliore dopo due anni | 1,53 volte | 1,5 | 2% |
| Lo stesso, da un po' prima: il caso migliore dopo due anni | 1,52 volte | 1,5 | 1% |
