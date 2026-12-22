# Calibrazione dell'economia — Strato 1

Il mondo del gioco vive da solo: aziende che nascono, cercano soldi, crescono, vengono comprate o falliscono.
*Calibrare* significa scegliere i numeri che lo governano perché resti credibile anche dopo 50 anni di gioco.
Questo documento dice che cosa è stato misurato, quali numeri sono stati scelti e perché.

I numeri stanno in `src/datapacks/fittizio-it/params.json` e `sectors.json`.
Le misure si rifanno con `npx tsx scripts/soak.ts --years 50 --seed 1` (circa un minuto e mezzo); la verifica automatica è `npm run test:soak` (circa cinque minuti).

## Risultato

Tre mondi diversi (semi 1, 2 e 3), 50 anni ciascuno, a grandezza piena. Tutti gli obiettivi sono raggiunti e i controlli di coerenza, fatti ogni mese, non hanno trovato errori.

| Misura | Obiettivo | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|---|
| Aziende vive all'inizio | — | 2.261 | 1.879 | 2.042 |
| Aziende vive dopo 50 anni | da metà al doppio dell'inizio | 2.541 | 2.104 | 2.308 |
| Minimo e massimo a fine anno | — | 1.718 – 2.541 | 1.354 – 2.216 | 1.637 – 2.500 |
| Nuove aziende ancora vive dopo 5 anni | 25% – 45% | 33,1% | 30,1% | 33,1% |
| Valore in mano al 10% delle startup migliori | più del 60% | 89,6% | 92,7% | 92,3% |
| Nascite nel decennio con meno nascite | almeno 1 | 4.322 | 3.752 | 3.984 |
| Chiusure nel decennio con meno chiusure | almeno 1 | 3.906 | 3.402 | 3.845 |
| Quotazioni in borsa | almeno 1 | 184 | 227 | 244 |
| Acquisizioni | almeno 1 | 4.093 | 3.783 | 3.927 |
| Persona più ricca | meno di 500 miliardi € | 37,5 mld | 38,7 mld | 33,3 mld |
| Investitore a caso: risultato mediano | sotto 1 | 0,82 | 0,73 | 0,63 |
| Investitore a caso: miglior decimo | sopra 3 | 5,1 | 8,5 | 6,7 |
| Comprare tutto: risultato medio dopo 10 anni | sotto 1 | 0,49 | 0,54 | 0,49 |
| Comprare tutto: rendimento annuo a lungo termine | sotto il 4% | 2,8% | 3,7% | 3,4% |

Altri cinque semi (4–8) sono stati usati come controprova: sopravvivenza 30,9% – 33,8%, mediana 0,49 – 0,87, rendimento annuo di chi compra tutto 1,6% – 3,4%.
Quattro raggiungono tutti gli obiettivi. Il seme 5 ne manca uno: il miglior decimo si ferma a 2,5 invece di superare 3.

## Conviene investire a caso?

**In dieci anni no: in media si perde circa metà dei soldi. In molti decenni, comprando tutto, si ottiene un piccolo rendimento positivo.**

La prova immagina di mettere la stessa cifra in *ogni* aumento di capitale «pre-seed» e «seed», senza guardare l'azienda. «0,49» vuol dire che di 100 € ne restano 49, contando dividendi, vendite e valore delle azioni in quel momento.

| Risultato medio | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| Dopo 5 anni | 0,43 | 0,44 | 0,42 |
| Dopo 10 anni | 0,49 | 0,54 | 0,49 |
| Dopo 20 anni | 0,97 | 1,08 | 1,11 |
| Alla fine dei 50 anni | 2,0 | 2,8 | 2,6 |
| Rendimento annuo a lungo termine | 2,8% | 3,7% | 3,4% |

- Dopo 5, 10 e 20 anni si contano tutti gli aumenti della prova che hanno almeno quell'età. Dopo circa 20 anni si torna in pari.
- Il risultato alla fine e il rendimento annuo riguardano gli aumenti dei primi 20 anni, tenuti da 30 a 50 anni o fino alla vendita dell'azienda.
- Il rendimento annuo è il tasso che rende uguali i soldi messi e quelli tornati, tenendo conto del giorno di ogni movimento (tasso interno di rendimento). Contando anche gli aumenti più recenti scende a 2,1%, 3,1% e 2,5%.
- Le tasse non sono considerate.

Il guadagno di lungo periodo viene da pochissime aziende. Per questo conta quante se ne comprano. Il risultato mediano dopo 50 anni è:

| Aumenti comprati a caso | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| 10 | 0,38 | 0,32 | 0,42 |
| 30 | 0,82 | 0,73 | 0,63 |
| 100 | 1,4 | 1,9 | 1,7 |
| 300 | 1,8 | 2,4 | 2,1 |
| Tutti (circa 8.000) | 2,0 | 2,8 | 2,6 |

Chi compra a caso 30 aziende di solito perde, anche dopo 50 anni. Chi ne compra 100 o più di solito guadagna, ma solo dopo decenni e poco per anno.

### Come si leggono

- **Sopravvivenza a 5 anni**: si contano le aziende nate durante la prova almeno 5 anni prima della fine. È sopravvissuta quella ancora viva 5 anni dopo la nascita, e anche quella venduta o quotata prima di allora. Fallimento e liquidazione contano come morte.
- **Valore del 10% migliore**: tutte le aziende nate durante la prova, in ordine di valore finale. Il valore è quello di mercato se l'azienda è viva, il prezzo pagato se è stata assorbita da un'altra, zero se è fallita.
- **Investitore a caso**: 200 investitori immaginari, che esistono solo nel programma di misura e non toccano il mondo. Ognuno mette la stessa cifra in 30 aumenti di capitale scelti a caso fra quelli «pre-seed» e «seed» chiusi nei primi 20 anni, senza guardare l'azienda. Dopo 50 anni si somma che cosa ha ottenuto:
  - il prezzo della prima vendita dell'intera azienda dopo l'investimento, se c'è stata;
  - altrimenti il valore attuale delle azioni, oppure zero se l'azienda è fallita (anche in una liquidazione, senza contare quanto torna ai soci);
  - più i dividendi incassati, senza tasse e senza reinvestirli.

  «0,82» vuol dire che di 100 € ne tornano 82. «Miglior decimo» è il risultato superato da un investitore su dieci.

Per un singolo aumento di capitale la mediana è zero: circa il 60% dei biglietti perde tutto. Uno su cento, invece, rende almeno 34–65 volte la cifra.

## I numeri che contano

| Parametro | Che cosa significa | Prima | Ora |
|---|---|---|---|
| `investing.margin` | Quanto un investitore deve ritenere conveniente il prezzo prima di mettere soldi | 5% | 32% |
| `investing.perStar` | Quanto pesa ogni stella (azienda e amministratore) sopra o sotto la media | — | 30% |
| `investing.sentimentOnAppraisal` | Quanto l'umore del mercato rende generosi o prudenti | — | 10% |
| `investing.roundsPerInvestor` | Quanti aumenti di capitale aperti segue di solito ogni investitore | — | 1,2 |
| `roundPriceNoise` | Di quanto il prezzo di un aumento di capitale, trattato tra le parti, può scostarsi dal valore vero (in su o in giù) | 0 | 25% |
| `roundPriceSentiment` | Di quanto l'umore del mercato alza o abbassa quel prezzo | 0 | 15% |
| `investing.choosiness` | Di quanto si riduce o si allarga il margine quando le richieste sono poche o troppe | — | da 0,4 a 2 volte |
| `baseGrowth` seed / early / growth | Crescita mensile di un'azienda media, oltre a quella del settore | 3% / 2% / 1% | 1% / −0,5% / −1,3% |
| `traitWeight.growth` | Quanto contano qualità e amministratore nelle aziende in crescita | 0,6 | 0,9 |
| `traitWeight.mature` | Lo stesso per le aziende mature | 0,1 | 0,15 |
| `edgeHalvedAtRevenueY` | Fatturato annuo a cui la concorrenza dimezza il vantaggio di qualità e guida | — | 100 mln € |
| `valuationFloor` idea / seed / early | Valore minimo riconosciuto a un'azienda giovane | 300 / 800 / 1.500 mila € | 1.000 / 1.000 / 1.200 mila € |
| `offerProbabilityM` seed / early / growth | Probabilità mensile di ricevere un'offerta d'acquisto | 0,2% / 0,4% / 0,5% | 0,4% / 0,8% / 0,8% |
| `ipoMinRevenueY` | Fatturato annuo minimo per andare in borsa | 50 mln € | 30 mln € |
| `foundingRate` (somma dei settori) | Aziende fondate in un anno normale | 340 | 441 |
| `market.longRunGrowth` | Crescita annua a cui tendono, col tempo, tutti i settori | — | 1,5% |
| `market.reversion` | Quanta della distanza da quella crescita si percorre ogni mese | — | 0,6% |
| `worldgen.stageMix` | Composizione del mondo iniziale | molte aziende in crescita | vicina a quella che il mondo mantiene da solo |

Un'azienda media in crescita ora tende a rimpicciolire: arrivano lontano quelle con qualità e guida sopra la media. È questo che rende rari i grandi successi e utile saper scegliere.

## Regole aggiunte

1. **Gli investitori guardano l'azienda, non solo il prezzo.** Prima metteva soldi chiunque stimasse il valore appena sopra il prezzo, buona o cattiva che fosse l'azienda. Ora contano le stelle che l'investitore vede, imprecise come quelle del giocatore, e l'umore del mercato.
2. **Gli investitori diventano più esigenti quando le richieste sono troppe**, e meno quando sono poche. È il freno che tiene stabile il numero di aziende, senza tetti artificiali.
3. **Un aumento di capitale già coperto non accetta nuovi investitori simulati**; chi è già socio può ancora seguirlo. I soci per azienda scendono da circa 55 a circa 12.
4. **I mercati dei settori crescono nel tempo**, ognuno al suo ritmo, che rallenta verso l'1,5% l'anno. Senza rallentamento il fintech, al 10% annuo, in 50 anni diventerebbe 117 volte più grande.
5. **Il successo attira concorrenti.** Più un'azienda è grande, meno conta essere migliore delle altre: a 100 milioni di fatturato il vantaggio è dimezzato, a 900 milioni è un decimo. Restano i grandi successi, ma non i colossi che crescono per decenni e da soli rendevano conveniente comprare tutto.

In due mondi seguiti per 30 anni, con mercato depresso si chiudono circa 67 aumenti di capitale al mese e ne falliscono 46 su 100; con mercato euforico se ne chiudono 93 e ne falliscono 34 su 100.

## Diario delle prove

Prove di 50 anni, salvo dove indicato. «Mediana» e «miglior decimo» sono quelli dell'investitore a caso.

| # | Che cosa è cambiato | Effetto |
|---|---|---|
| 0 | Situazione di partenza (seme 1) | 7.797 aziende vive e in aumento, nessuna nuova azienda morta entro 5 anni, 58 soci per azienda, mediana 60, fino a 13 secondi per anno |
| 1 | Regole 1, 3 e 4, margine 25% (12 anni) | Soci a 14, 1,5 secondi per anno; sopravvivenza ancora al 73% |
| 2 | Margine a 35% e 45%, crescita più bassa (25 anni) | A 35% sopravvivenza 35–40%; a 45% scende al 20%, troppo poco |
| 3 | Stessa cosa su 50 anni, valori minimi più alti per le aziende giovani | Sopravvivenza 34–49%, ma mediana fra 8 e 15: troppe aziende diventano grandi |
| 4 | Crescita negativa per l'azienda media in crescita, più offerte d'acquisto | Mediana fra 0,6 e 2,7; ma il numero di aziende oscilla e in un caso scende a 742 |
| 5 | Regola 2, meno peso all'umore del mercato | Numero di aziende stabile, fra 1.200 e 1.700 |
| 6 | Peso delle doti sulle aziende mature a 0,25 | La persona più ricca passa da 49 a 198 miliardi: troppo, ridotto a 0,15 |
| 7 | Fondazioni +30%, quotazione da 30 milioni, minimo iniziale a 1 milione | Fra 1.500 e 1.900 aziende vive; mediana appena sopra 1 |
| 8 | Crescita iniziale più bassa, doti più importanti; poi, in più prove, grandi successi resi più rari | Le prime prove danno mediane fra 0,9 e 3,4; le ultime fra 0,5 e 0,8, con miglior decimo 4,6 – 9,7 su quattro semi |
| 9 | Mondo iniziale vicino all'equilibrio | Avvio più regolare; il seme 3 torna però a una mediana di 1,05 |
| 10 | Crescita da −1,3% a −1,5%, margine da 33% a 32% | Obiettivi raggiunti su tutti gli otto semi |
| 11 | Nuova misura: comprare tutto (stessi valori della prova 10) | Dopo 10 anni si perde (0,49 – 0,52), ma a lungo termine il rendimento è 5,1%, 3,6% e 4,2% l'anno: due semi su tre oltre il 4% |
| 12 | Regola 5, con vantaggio dimezzato a 70 e 200 milioni | Rendimento fra 0,1% e 2,9%, ma il miglior decimo scende fino a 1,9 |
| 13 | Dimezzato a 500 milioni e a 1 miliardo | Rendimento fino al 4,4%, miglior decimo fra 2,9 e 8,7: poco margine su entrambi |
| 14 | Più aziende diventano grandi: crescita a −1,1% (250 milioni) | Rendimento fino al 5,7% |
| 15 | Crescita a −1,3%, doti a 0,9, dimezzato a 200 milioni | Miglior decimo 6,7 – 11,8, rendimento 3,0% – 4,1% |
| 16 | Come la 15, dimezzato a 100 milioni | Rendimento 1,6% – 3,7% su otto semi, miglior decimo sopra 3 in sette: valori finali |

## Velocità

Secondi per ogni anno simulato, media per decennio e, fra parentesi, l'anno più lento.

| Anni | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| 1–10 | 1,03 (1,37) | 1,05 (1,18) | 1,05 (1,52) |
| 11–20 | 1,26 (1,81) | 1,13 (1,54) | 1,32 (1,52) |
| 21–30 | 1,21 (1,53) | 1,12 (1,31) | 1,28 (1,46) |
| 31–40 | 1,27 (1,63) | 1,41 (1,73) | 1,37 (1,51) |
| 41–50 | 1,27 (1,63) | 1,28 (1,43) | 1,46 (2,26) |

L'obiettivo era restare sotto i 3 secondi. I tempi dipendono anche da che cos'altro fa il computer: in altre prove, con più mondi insieme, singoli anni sono arrivati a 3,6 secondi.

## Limiti noti

- **I risultati dell'investitore a caso oscillano molto** da un mondo all'altro, perché dipendono da pochissimi grandi successi. Ogni modifica futura al motore cambia tutte le storie: va rifatta la prova, e uno scostamento di qualche decimo è normale. Il miglior decimo e il rendimento di chi compra tutto tirano in direzioni opposte: rendere più rari i grandi successi abbassa entrambi.
- **Oltre i 50 anni comprare tutto rende un po' di più**: nel seme 1, seguito per 100 anni, il rendimento annuo sale dal 2,8% al 4,1%.
- **Il primo anno di gioco ha un po' più fallimenti** (415 – 581) della media di tutta la prova (circa 355).
- **Le quotazioni si concentrano all'inizio**: negli ultimi dieci anni sono 30 – 49 in tutto.
- **Fondi e investitori accumulano molta liquidità**, perché nel gioco non pagano tasse né spese. Non altera le misure qui sopra: a frenare gli investimenti è la prudenza, non la mancanza di soldi.
- **Le grandi fortune continuano a crescere**: nel seme 1 la persona più ricca passa da 38 miliardi dopo 50 anni a 75 dopo 70 e 189 dopo 100. In quei 100 anni il numero di aziende resta stabile.
- **Il tasso d'interesse** è simulato ma non influenza ancora nulla.
- La calibrazione vale per il mondo a grandezza piena. In quelli ridotti, usati nelle prove veloci, le fondazioni non si riducono in proporzione.
