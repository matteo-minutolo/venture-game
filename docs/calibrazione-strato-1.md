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
| Aziende vive all'inizio | — | 2.266 | 1.837 | 2.020 |
| Aziende vive dopo 50 anni | da metà al doppio dell'inizio | 1.872 | 2.350 | 1.911 |
| Minimo e massimo a fine anno | — | 1.475 – 2.597 | 1.350 – 2.533 | 1.637 – 2.536 |
| Nuove aziende ancora vive dopo 5 anni | 25% – 45% | 33,6% | 30,1% | 32,9% |
| Valore in mano al 10% delle startup migliori | più del 60% | 94,3% | 91,6% | 93,1% |
| Nascite nel decennio con meno nascite | almeno 1 | 4.183 | 4.256 | 3.946 |
| Chiusure nel decennio con meno chiusure | almeno 1 | 4.329 | 3.581 | 4.046 |
| Quotazioni in borsa | almeno 1 | 165 | 220 | 174 |
| Acquisizioni | almeno 1 | 4.227 | 4.065 | 4.315 |
| Persona più ricca | meno di 500 miliardi € | 91,7 mld | 85,4 mld | 163,8 mld |
| Investitore a caso: risultato mediano | sotto 1 | 0,61 | 0,60 | 0,79 |
| Investitore a caso: miglior decimo | sopra 3 | 6,7 | 5,3 | 11,2 |

Cinque semi in più (4–8) rispettano gli stessi obiettivi (il 4 era già stato usato durante le prove, gli altri no): sopravvivenza 31,5% – 33,2%, mediana 0,56 – 0,82, miglior decimo 3,5 – 9,1.
Il seme 5, con 3,5, è il più vicino al limite.

### Come si leggono

- **Sopravvivenza a 5 anni**: si contano le aziende nate durante la prova almeno 5 anni prima della fine. È sopravvissuta quella ancora viva 5 anni dopo la nascita, e anche quella venduta o quotata prima di allora. Fallimento e liquidazione contano come morte.
- **Valore del 10% migliore**: tutte le aziende nate durante la prova, in ordine di valore finale. Il valore è quello di mercato se l'azienda è viva, il prezzo pagato se è stata assorbita da un'altra, zero se è fallita.
- **Investitore a caso**: 200 investitori immaginari, che esistono solo nel programma di misura e non toccano il mondo. Ognuno mette la stessa cifra in 30 aumenti di capitale scelti a caso fra quelli «pre-seed» e «seed» chiusi nei primi 20 anni, senza guardare l'azienda. Dopo 50 anni si somma che cosa ha ottenuto:
  - il prezzo della prima vendita dell'intera azienda, se c'è stata;
  - altrimenti il valore attuale delle azioni, oppure zero se l'azienda è fallita (anche in una liquidazione, senza contare quanto torna ai soci);
  - più i dividendi incassati, senza tasse e senza reinvestirli.

  «0,61» vuol dire che di 100 € ne tornano 61. «Miglior decimo» è il risultato superato da un investitore su dieci.

Per un singolo aumento di capitale la mediana è zero: circa il 60% dei biglietti perde tutto. Uno su cento, invece, rende almeno 20–42 volte la cifra. Quei pochi casi tengono la *media* sopra 1 (2,9 – 4,6): chi sceglie bene, o compra moltissime quote, può guadagnare.

## I numeri che contano

| Parametro | Che cosa significa | Prima | Ora |
|---|---|---|---|
| `investing.margin` | Quanto un investitore deve ritenere conveniente il prezzo prima di mettere soldi | 5% | 32% |
| `investing.perStar` | Quanto pesa ogni stella (azienda e amministratore) sopra o sotto la media | — | 30% |
| `investing.sentimentOnAppraisal` | Quanto l'umore del mercato rende generosi o prudenti | — | 10% |
| `investing.roundsPerInvestor` | Quanti aumenti di capitale aperti segue di solito ogni investitore | — | 1,2 |
| `investing.choosiness` | Di quanto si riduce o si allarga il margine quando le richieste sono poche o troppe | — | da 0,4 a 2 volte |
| `baseGrowth` seed / early / growth | Crescita mensile di un'azienda media, oltre a quella del settore | 3% / 2% / 1% | 1% / −0,5% / −1,5% |
| `traitWeight.growth` | Quanto contano qualità e amministratore nelle aziende in crescita | 0,6 | 0,8 |
| `traitWeight.mature` | Lo stesso per le aziende mature | 0,1 | 0,15 |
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

In due mondi seguiti per 30 anni, con mercato depresso si chiudono circa 63 aumenti di capitale al mese e ne falliscono 52 su 100; con mercato euforico se ne chiudono 99 e ne falliscono 37 su 100.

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
| 10 | Crescita da −1,3% a −1,5%, margine da 33% a 32% | Obiettivi raggiunti su tutti gli otto semi: valori finali |

## Velocità

Secondi per ogni anno simulato, media per decennio e, fra parentesi, l'anno più lento.

| Anni | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| 1–10 | 1,21 (1,53) | 1,06 (1,27) | 1,19 (1,47) |
| 11–20 | 1,63 (2,21) | 1,29 (1,74) | 1,39 (1,72) |
| 21–30 | 1,55 (2,00) | 1,49 (1,85) | 1,44 (1,81) |
| 31–40 | 1,43 (1,62) | 1,55 (2,06) | 1,39 (1,76) |
| 41–50 | 2,01 (2,98) | 1,70 (2,04) | 1,46 (1,61) |

L'obiettivo era restare sotto i 3 secondi. I tempi dipendono anche da che cos'altro fa il computer: in una prima misura del seme 2 un solo anno ha richiesto 3,57 secondi; ripetendo la stessa identica storia ne ha richiesti 1,74. La tabella riporta la seconda misura.

## Limiti noti

- **I risultati dell'investitore a caso oscillano molto** da un mondo all'altro, perché dipendono da pochissimi grandi successi. Ogni modifica futura al motore cambia tutte le storie: va rifatta la prova, e uno scostamento di qualche decimo è normale.
- **Il primo anno di gioco ha un po' più fallimenti** (409 – 553) della media degli anni successivi (circa 380).
- **Le quotazioni si concentrano all'inizio**: negli ultimi dieci anni sono 19 – 33 in tutto.
- **Fondi e investitori accumulano molta liquidità**, perché nel gioco non pagano tasse né spese. Non altera le misure qui sopra: a frenare gli investimenti è la prudenza, non la mancanza di soldi.
- **Le grandi fortune continuano a crescere**: nel seme 1 la persona più ricca passa da 92 miliardi dopo 50 anni a 201 dopo 70 e 365 dopo 100. In quei 100 anni il numero di aziende resta stabile e nessun anno supera i 2,84 secondi.
- **Il tasso d'interesse** è simulato ma non influenza ancora nulla.
- La calibrazione vale per il mondo a grandezza piena. In quelli ridotti, usati nelle prove veloci, le fondazioni non si riducono in proporzione.
