# Calibrazione dell'economia — Strato 1

Il mondo del gioco vive da solo: aziende che nascono, cercano soldi, crescono, vengono comprate o falliscono.
*Calibrare* significa scegliere i numeri che lo governano perché resti credibile anche dopo 50 anni di gioco.
Questo documento dice che cosa è stato misurato, quali numeri sono stati scelti e perché.

I numeri stanno in `src/datapacks/fittizio-it/params.json` e `sectors.json`.
Le misure si rifanno con `npx tsx scripts/soak.ts --years 50 --seed 1` (circa un minuto e mezzo); la verifica automatica è `npm run test:soak` (circa tre quarti d'ora, quasi tutti per i giocatori di prova).

## Come si calibra: a pacchetti

Una prova completa dura decine di minuti, quindi non se ne fa una per ogni modifica, e nemmeno una sola per tutto alla fine.

1. **Si raggruppano le modifiche in pacchetti**: più grandi di una sola modifica, più piccoli del totale (per esempio «come si formano i prezzi»).
2. **Dentro un pacchetto basta una prova veloce**, circa mezzo minuto: dice in che direzione si va, non dimostra nulla.
   - `npx tsx scripts/screen.ts prices` prova chi cerca di sfruttare i prezzi: chi cambia l'amministratore per rivendere, chi rivende gli aumenti, chi compra prima della quotazione.
   - `npx tsx scripts/screen.ts choice` prova chi sceglie le aziende: l'attento, l'attento da fuori, chi segue la crescita.
   - `--set model.reputation.perQualityStar=0.8` prova un altro numero senza toccare i file; `--years 20` e `--seeds 1,2,3` allungano o cambiano la prova.
3. **A pacchetto finito, una prova completa** sui semi di lavoro: `SOAK_FIRST_SEED=1 npm run test:soak`.
4. **Alla fine di tutto, una sola prova completa** su semi mai visti: `npm run test:soak`. Se si cambia un numero dopo averla vista, servono semi nuovi (`soakSeeds` in `tests/soak/players.ts`).

## L'idea

Decisione del proprietario del 22 dicembre 2026: **chi legge i segnali e sa aspettare deve guadagnare bene, senza un tetto.** Il gioco non deve essere una ricerca continua di piccoli guadagni in un mare di perdite. Restano vietati solo i trucchi: guadagni rapidi, meccanici e quasi senza rischio.

Per questo il caso conta molto meno di prima. Al suo posto ci sono i **cicli dei settori**, che tutti possono vedere.

## Risultato

> **Prova finale, 23 dicembre 2026.** Una sola prova, con i numeri già fissati, su mondi mai visti: semi 401 – 430 per i giocatori, 401 – 406 per i mondi lasciati soli. **Tutti i 46 controlli sono superati.** Era ammesso mancare un limite di meno del 20%: non è servito.

Sei mondi, 50 anni ciascuno, a grandezza piena. I controlli di coerenza, fatti ogni mese, non hanno trovato errori.

| Misura | Obiettivo | 401 | 402 | 403 | 404 | 405 | 406 |
|---|---|---|---|---|---|---|---|
| Aziende vive all'inizio | — | 1.917 | 2.047 | 2.243 | 2.003 | 2.223 | 2.311 |
| Aziende vive dopo 50 anni | da metà al doppio | 1.988 | 2.119 | 2.455 | 1.914 | 2.201 | 1.887 |
| Nuove aziende vive dopo 5 anni | 25% – 45% | 37% | 38% | 39% | 37% | 36% | 35% |
| Valore in mano al 10% delle startup migliori | più del 60% | 97% | 97% | 99% | 96% | 98% | 98% |
| Biglietto migliore dopo 20 anni | almeno 100 volte in 8 mondi su 10 | 136 | 312 | 381 | 167 | 110 | 272 |
| Biglietto migliore dopo 30 anni | almeno 500 volte in metà dei mondi | 740 | 973 | 1.639 | 412 | 446 | 1.047 |
| Biglietto migliore dopo 50 anni | almeno 500 volte in 8 mondi su 10 | 11.244 | 9.294 | 12.287 | 3.811 | 5.143 | 7.358 |
| Biglietti oltre 100 volte dopo 50 anni | almeno 1 su 500 | 1 su 129 | 1 su 151 | 1 su 83 | 1 su 152 | 1 su 72 | 1 su 102 |
| Investitore a caso dopo 10 anni, mediana | sotto 1 | 0,48 | 0,43 | 0,64 | 0,34 | 0,55 | 0,49 |
| Investitore a caso dopo 20 anni, mediana | sotto 1 nel mondo tipico, mai sopra 1,5 | 0,88 | 0,52 | 0,87 | 0,42 | 0,94 | 0,56 |
| Investitore a caso, miglior decimo dopo 50 anni | mediana sopra 3, mai sotto 2,3 | 7,6 | 11,1 | 41,9 | 9,5 | 41,8 | 14,0 |
| Comprare tutto, rendimento annuo in 50 anni | mediana fino al 10%, mai sopra il 12% | 6,1% | 6,7% | 10,0% | 4,7% | 7,9% | 7,3% |
| Persona più ricca, miliardi € | meno di 2.000 | 78 | 114 | 183 | 80 | 152 | 95 |

Un «biglietto» è la stessa cifra messa in un aumento «pre-seed» o «seed» dei primi 20 anni, tenuta fino alla data indicata.

### Che cosa è cambiato negli obiettivi

I vecchi obiettivi valevano per un mondo senza giganti e governato dal caso.

| Obiettivo | Prima | Ora | Perché |
|---|---|---|---|
| Investitore a caso, mediana | sotto 1 dopo 50 anni | sotto 1 dopo 10 anni in ogni mondo, e dopo 20 nel mondo tipico; in nessun mondo sopra 1,5 | pochi giganti, dopo decenni, trascinano anche un portafoglio a caso |
| Comprare tutto | sotto il 4% l'anno | mediana fino al 10%, in nessun mondo sopra il 12% | è quanto rende un indice in un mondo con dei giganti; comunque il giocatore non può comprare tutto |
| Persona più ricca | 500 miliardi | 2.000 miliardi | sono i proprietari dei giganti |
| Miglior decimo | sopra 3 in ogni mondo | mediana sopra 3, mai sotto 2,3 | un mondo solo è un dato troppo ballerino |

## Conviene investire a caso?

**No, per i tempi di una partita.** Circa due biglietti su tre perdono tutto. Comprando tutto, dopo 10 anni si recupera tra il 53% e il 90% dei soldi. Dopo 20 anni la media va da 1,1 a 2,4 volte, ma il guadagno viene da pochissime aziende: chi ne compra 30 a caso di solito non le trova e resta sotto.

### Come si leggono

- **Sopravvivenza a 5 anni**: si contano le aziende nate durante la prova almeno 5 anni prima della fine. È sopravvissuta quella ancora viva 5 anni dopo la nascita, e anche quella venduta o quotata prima di allora. Fallimento e liquidazione contano come morte.
- **Valore del 10% migliore**: tutte le aziende nate durante la prova, in ordine di valore finale. Il valore è quello di mercato se l'azienda è viva, il prezzo pagato se è stata assorbita da un'altra, zero se è fallita.
- **Investitore a caso**: 200 investitori immaginari, che esistono solo nel programma di misura e non toccano il mondo. Ognuno mette la stessa cifra in 30 aumenti di capitale scelti a caso fra quelli «pre-seed» e «seed» chiusi nei primi 20 anni, senza guardare l'azienda. Dopo 50 anni si somma che cosa ha ottenuto:
  - il prezzo della prima vendita dell'intera azienda dopo l'investimento, se c'è stata;
  - altrimenti il valore attuale delle azioni, oppure zero se l'azienda è fallita (anche in una liquidazione, senza contare quanto torna ai soci);
  - più i dividendi incassati, senza tasse e senza reinvestirli.

  «0,55» vuol dire che di 100 € ne tornano 55. «Miglior decimo» è il risultato superato da un investitore su dieci.

Per un singolo aumento di capitale la mediana è zero: circa due biglietti su tre perdono tutto. Uno su cento, invece, rende almeno 37–194 volte la cifra.

## Quanto rende giocare bene?

**Molto, se si ha pazienza. In 30 mondi mai visti il giocatore attento finisce dopo 20 anni a 16 volte il capitale (risultato mediano), e in 10 mondi supera 25 volte. I primi anni però sono lenti: dopo 2 anni di solito è un po' sotto il punto di partenza (0,96), dopo 5 è a 1,4 volte, e in 10 mondi su 30 è ancora sotto.**

I giocatori automatici vedono solo quello che vede una persona (stelle, stime, prezzi, notizie, momento dei settori) e danno gli stessi comandi. Le loro regole sono in `tests/soak/`.

- **Attento**: guarda i 7 settori in cui un euro di fatturato vale di più, se non sono in rallentamento o in crisi. Se le stelle promettono bene compra poco più dello 0,25% per vedere l'azienda da vicino. Entra nell'aumento se le stelle restano alte e il prezzo non è troppo sopra la sua stima. Mette ogni volta il 6% del patrimonio, vota, e vende dopo la quotazione quando la crescita si ferma.
- **Attento da fuori**: decide sulle stelle che vedono tutti e non guarda il momento dei settori.
- **Lettore dei settori**: come l'attento da fuori, ma entra solo in settori in boom o in un buon momento.
- **In crescita**: come l'attento da fuori, ma solo dove il fatturato risulta in crescita.
- **Controcorrente**: compra grandi aziende quotate e ben viste nei settori in crisi, e vende quando arriva il boom.
- **Quattro stelle** e **Notizie**: comprano tutto ciò che mostra quattro stelle, o chi è nelle notizie per aver raddoppiato il fatturato. Non guardano altro.
- **A caso**: ogni quattro settimane mette 25.000 € in un aumento qualunque.

Partenza media, in volte il capitale iniziale (mediana):

| Giocatore | Mondi | Dopo 5 anni | Dopo 10 anni | Dopo 20 anni |
|---|---|---|---|---|
| Attento | 30 | 1,4 | 2,7 | 16 (il peggiore 2,2) |
| Attento da fuori | 10 | 1,4 | 3,5 | 28 (il peggiore 3,8) |
| Lettore dei settori | 10 | 1,0 | 1,8 | 21 |
| In crescita | 10 | 1,5 | 4,2 | 17 |
| Controcorrente | 10 | 1,6 | 2,5 | 5,3 |
| Quattro stelle | 10 | 1,0 | 1,3 | 4,0 |
| Notizie | 10 | 0,7 | 1,4 | 3,7 |
| A caso | 20 | 0,6 | 0,4 | 0,5 |
| Attento, partenza modesta | 10 | 1,4 | 2,2 | 18 |

**Che cosa resta da sapere:**

- **Dopo 20 anni nessun attento è finito in perdita.** L'incertezza riguarda i primi dieci anni: dopo 10, tre su 30 sono sotto il capitale e undici sotto il doppio.
- **Guardare da vicino non rende più che fidarsi delle stelle pubbliche.** Nella prova finale, sugli stessi dieci mondi, l'attento arriva a 17 volte e l'attento da fuori a 28; ognuno dei due vince in circa metà dei mondi (4 e 6). Nelle prove di lavoro, su trenta mondi, erano quasi pari: 22 e 25. Vedere meglio aiuta, ma il primo sguardo costa: i soci vendono solo sopra la stima. Abbiamo provato a renderlo più preciso, senza vantaggi.
- **Leggere i settori aiuta a evitare quelli sbagliati, più che ad arricchirsi di più.** In una prova precedente, con le stesse scelte, entrare solo in settori in rallentamento o in crisi rendeva 5 volte, e solo in settori che vanno bene 31. Nella prova finale però chi entra solo nei settori che vanno bene (21) non ha fatto meglio di chi non li guarda (28).

### I trucchi non funzionano

Limiti: al massimo 1,5 volte dopo 2 anni e 3 volte dopo 5, in ogni mondo. Chi rivende subito deve perdere.

| Trucco | Dopo 5 anni, il migliore di 10 mondi |
|---|---|
| Cambiare un amministratore scarso e rivendere | 0,56 |
| Votare un dividendo, una vendita o una liquidazione appena entrati | 0,67 – 0,09 – 0,62 |
| Comprare aziende malviste prima della quotazione | 0,98 |
| Comprare poco prima che un'azienda giovane passi di fase | 0,41 |
| In borsa, scommettere su chi diventa maturo: vendere quel giorno, comprare quel giorno, comprare a prezzo assestato | 1,23 – 1,10 – 1,03 |
| Comprare in borsa ciò che è economico rispetto ai conti, ogni settimana o ogni trimestre | 2,10 – 2,16 |
| Inseguire in borsa le notizie sui settori | 1,85 |
| Scommettere che la borsa sia in ritardo: guardando il grafico e il momento, il solo grafico, i conti e il momento | 1,55 – 1,70 – 2,20 |

Nelle prove di lavoro chi compra le 20 aziende più grandi e aspetta arrivava a circa 1,5 volte dopo 5 anni: il risultato tipico dei trucchi di borsa è simile o inferiore, tranne quello di chi cerca le azioni economiche (circa 1,7). Il più vicino al limite dei 2 anni è chi scommette sui conti e sul momento: 1,49 contro 1,5, in un mondo su dieci. Rivendere subito gli aumenti di capitale lascia tra 0,18 e 0,43 milioni partendo da 0,50; con le vecchie regole di vendita ne renderebbe da 1,8 a 2,9.

### Perché i prezzi seguono le stelle

La buona fama si paga: i prezzi delle quote non quotate seguono le stelle **che vedono tutti**, non la verità nascosta. Il mercato quindi sbaglia, e chi capisce prima degli altri ci guadagna.

1. **La fama conta sempre meno mentre l'azienda cresce**: del tutto fino a 1 milione di fatturato, più nulla a 30 milioni.
2. **Il mercato cambia idea piano**, al massimo dell'1,8% al mese: da malvista a normale servono più di due anni. Prima cambiava in un giorno, e bastava sostituire un amministratore scarso e rivendere per moltiplicare i soldi per 4 – 7.
3. **La fama cambia il prezzo dell'attività, non della cassa.** Un euro in cassa vale un euro in ogni azienda.
4. **Per vedere da vicino serve lo 0,25% dell'azienda.** Era l'1%, troppo per chi parte con poco.

### Lo stipendio della partenza media

`starts.medium.salary` è 4.000 € netti al mese, quanto costa il tenore di vita di quella partenza. Senza, le spese porterebbero via 48.000 € l'anno, quasi il 10% del capitale.

## I numeri che contano

| Parametro | Che cosa significa | Prima | Ora |
|---|---|---|---|
| `investing.margin` | Quanto un investitore deve ritenere conveniente il prezzo prima di mettere soldi | 5% | 28% |
| `investing.perStar` | Quanto pesa ogni stella (azienda e amministratore) sopra o sotto la media | — | 30% |
| `investing.sentimentOnAppraisal` | Quanto l'umore del mercato rende generosi o prudenti | — | 10% |
| `investing.roundsPerInvestor` | Quanti aumenti di capitale aperti segue di solito ogni investitore | — | 1,2 |
| `roundPriceNoise` | Di quanto il prezzo di un aumento di capitale, trattato tra le parti, può scostarsi dal valore vero (in su o in giù) | 0 | 15% |
| `roundPriceSentiment` | Di quanto l'umore del mercato alza o abbassa quel prezzo | 0 | 5% |
| `investing.choosiness` | Di quanto si riduce o si allarga il margine quando le richieste sono poche o troppe | — | da 0,4 a 2 volte |
| `baseGrowth` seed / early / growth | Crescita mensile di un'azienda media, oltre a quella del settore | 3% / 2% / 1% | 0% / −1,65% / −1,25% |
| `qualityGrowth` e `ceoGrowth` | Quanto qualità e amministratore fanno crescere un'azienda | 8% e 5% | 7,45% e 4,9% |
| `noiseSd` seed / early / growth | Quanto conta il caso nella crescita di ogni mese | 8% / 6% / 4% | 5% / 3,5% / 3% |
| `cycle.phases` | Durata media di boom, buon momento, normale, rallentamento, crisi | — | 24, 30, 36, 18 e 18 mesi, mai meno di 9 |
| `cycle.growth` | Crescita mensile in più in pieno boom e in meno in piena crisi, per le aziende giovani e per quelle mature | — | +4,5% e −4% / +0,8% e −0,4% |
| `cycle.moodReversion` | Quanto in fretta gli investitori seguono il momento del settore | — | 8% della distanza al mese |
| `cycle.multiple` e `listedMultiple` | Di quanto il momento alza o abbassa i prezzi: fuori borsa, piano, e in borsa, il giorno stesso | — | 35% e 12% |
| `stockMarket.halfLifeDays` | In quanti giorni un prezzo di borsa copre metà della distanza da quello giusto | 60 | 5 |
| `cycle.crisisOffers`, `crisisPremium` | In crisi: quante offerte d'acquisto in più, e quanto meno generose | — | il doppio, premio dimezzato |
| `stockMarket.dealingCost` | Commissione di borsa, per chi compra e per chi vende | — | 0,5% |
| `stockMarket.view` | Quanto la borsa può valutare un'azienda più o meno dei suoi conti | — | circa 20%, cambia in anni |
| `priceDailyVol` | Oscillazione casuale di un prezzo in un giorno | 1,2% | 0,4% |
| `reputation.perQualityStar` e `perCeoStar` | Di quanto sale il prezzo per ogni stella sopra la terza, dell'azienda e dell'amministratore | — | 50% e 40% |
| `reputation.band` | Quanto può scendere o salire al massimo il prezzo per la fama | — | da 0,6 a 3 volte |
| `reputation.fadesFromRevenueY` | Fatturato annuo da cui la fama comincia a contare meno; a `ipoMinRevenueY` non conta più | — | 1 mln € |
| `reputation.monthlyStep` | Di quanto può muoversi al massimo, ogni mese, il prezzo dovuto alla fama | — | 1,8% |
| `trend.outsiderError` | Quanto può sbagliare chi giudica da fuori come va il fatturato | — | 50% |
| `growthNews.minRevenueY` e `sizeSpread` | Fatturato annuo, dopo il raddoppio, da cui la notizia viene data; cambia da azienda ad azienda fino a 1,5 volte in più o in meno | — | 600.000 € e 1,5 |
| `reputation.crowding` | Quante richieste in più attira la buona fama | — | 1 |
| `holderStarsMinStake` | Quota minima per vedere le stelle da vicino | un'azione | 0,25% |
| `holderStarsHalfWidth` | Quanto possono sbagliare le stelle viste da un socio, in più o in meno | 1 stella | 0,75 stelle |
| `traitWeight.growth` | Quanto contano qualità e amministratore nelle aziende in crescita | 0,6 | 0,95 |
| `traitWeight.mature` | Lo stesso per le aziende mature | 0,1 | 0,15 |
| `edgeHalvedAtRevenueY` | Fatturato annuo a cui la concorrenza dimezzava il vantaggio di qualità e guida | — | tolto: l'unico limite è la dimensione del settore |
| `matureFloor` | Valore minimo di un'azienda matura che va in pari, rispetto a quanto varrebbe il suo fatturato in crescita | — | 15% |
| `maturingMonths` | Mesi in cui il prezzo di un'azienda diventata matura passa dalle vendite agli utili | un giorno | 30 |
| `valuationFloor` idea / seed / early | Valore minimo riconosciuto a un'azienda giovane | 300 / 800 / 1.500 mila € | 1.000 / 1.000 / 1.200 mila € |
| `offerProbabilityM` seed / early / growth | Probabilità mensile di ricevere un'offerta d'acquisto | 0,2% / 0,4% / 0,5% | 0,4% / 0,8% / 0,8% |
| `ipoMinRevenueY` | Fatturato annuo minimo per andare in borsa | 50 mln € | 30 mln € |
| `foundingRate` (somma dei settori) | Aziende fondate in un anno normale | 340 | 441 |
| `market.longRunGrowth` | Crescita annua a cui tendono, col tempo, tutti i settori | — | 1,5% |
| `market.reversion` | Quanta della distanza da quella crescita si percorre ogni mese | — | 0,6% |
| `worldgen.stageMix` | Composizione del mondo iniziale | molte aziende in crescita | vicina a quella che il mondo mantiene da solo |

Un'azienda media, senza aiuti, si restringe. Crescono quelle con qualità e guida sopra la media, soprattutto quando il loro settore va bene.

## Regole aggiunte

1. **Gli investitori guardano l'azienda, non solo il prezzo.** Prima metteva soldi chiunque stimasse il valore appena sopra il prezzo, buona o cattiva che fosse l'azienda. Ora contano le stelle che l'investitore vede, imprecise come quelle del giocatore, e l'umore del mercato.
2. **Gli investitori diventano più esigenti quando le richieste sono troppe**, e meno quando sono poche. È il freno che tiene stabile il numero di aziende, senza tetti artificiali.
3. **Un aumento di capitale già coperto non accetta nuovi investitori simulati**; chi è già socio può ancora seguirlo. I soci per azienda scendono da circa 55 a circa 13.
4. **I mercati dei settori crescono nel tempo**, ognuno al suo ritmo, che rallenta verso l'1,5% l'anno. Senza rallentamento il fintech, al 10% annuo, in 50 anni diventerebbe 117 volte più grande.
5. **(Tolta)** Il successo attirava concorrenti: a 50 milioni di fatturato il vantaggio di un'azienda migliore era dimezzato. Impediva i giganti, che ora sono voluti. Resta il limite naturale: più grande è la quota di mercato, più è difficile crescere ancora.
6. **Il prezzo di un aumento di capitale è trattato.** Prima era esattamente il valore vero dell'azienda: bastava guardarlo per conoscere un dato che il gioco tiene nascosto. Ora può essere fino al 15% più caro o più conveniente, e sale un po' quando il mercato è euforico. Chi investe deve quindi giudicare se il prezzo è buono.

7. **La buona fama si paga.** I prezzi delle quote non quotate seguono le stelle pubbliche (vedi «Perché i prezzi seguono le stelle»), sempre meno man mano che l'azienda si avvicina alla quotazione. Gli investitori del gioco considerano questo il prezzo normale, e investono se l'azienda piace anche a loro.
8. **Le stelle sono un giudizio stabile**, uguale per tutti quelli che guardano da fuori, e si vedono meglio solo con almeno lo 0,25% dell'azienda.
9. **I settori hanno cicli che durano anni.** Il momento è pubblico; quando finirà non è deciso in anticipo da nessuna parte. Le aziende piccole ne sentono molto l'effetto, le grandi poco. Gli investitori seguono con circa un anno di ritardo: in crisi gli aumenti falliscono, in boom arrivano soldi per tutti.
10. **La borsa ha un'opinione.** Ogni azienda quotata vale un po' più o un po' meno dei suoi conti, per anni, e il gioco non lo mostra. Prima bastava una formula: comprare l'8% sotto il valore dei conti e rivendere rendeva da 5 a 9 volte in 5 anni.
11. **La borsa sa subito quello che sanno tutti.** Quando un settore cambia momento, i prezzi delle quotate cambiano il giorno stesso. Prima ci mettevano mesi, e il grafico mostrava, riscalato, il valore nascosto dell'azienda: seguendolo si arrivava fino a 1,9 volte in 2 anni. Ora il grafico di una quotata mostra solo i prezzi a cui è stata scambiata, da quando è in borsa. Fanno eccezione le aziende già quotate quando nasce il mondo: i loro mesi più vecchi sono inventati insieme al resto del loro passato, e non dicono nulla del futuro.
12. **Un'azienda matura in pari vale comunque qualcosa.** Prima valeva quasi zero, e un piccolo utile il mese dopo moltiplicava il suo prezzo in un giorno.
13. **Diventare grandi non fa crollare il prezzo.** A 50 milioni di fatturato un'azienda comincia a essere valutata per gli utili e non più per le vendite. Prima succedeva in un giorno, e il suo valore scendeva di colpo a circa il 40%: la settimana del successo poteva costare metà del patrimonio. Ora il passaggio dura 30 mesi. Anche gli altri cambi di fase non spostano più il valore di oltre un terzo in un giorno.

Le partite salvate con le versioni già pubblicate tengono i loro vecchi numeri: niente cicli, niente commissioni, e i prezzi non seguono le stelle; anche lì, però, le stelle ora non cambiano più ogni anno.

Prima delle regole 7 e 8, in due mondi seguiti per 30 anni, con mercato depresso si chiudono circa 77 aumenti di capitale al mese, con mercato euforico 94. La quota di quelli che falliscono è però quasi uguale (44 e 43 su 100): con mercato euforico gli investitori sono più generosi, ma anche i prezzi sono più alti e le richieste più numerose.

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
| 16 | Come la 15, dimezzato a 100 milioni | Rendimento 1,6% – 3,7% su otto semi, miglior decimo sopra 3 in sette |
| 17 | Regola 6, con prezzi fino al 25% lontani dal valore vero e umore al 15% | Gli aumenti troppo cari non trovano investitori: circa un quinto di aziende in meno, miglior decimo 3,0 – 4,6 – 2,3 sui primi tre semi, sotto l'obiettivo in due |
| 18 | Scostamento al 12%, umore al 5% (quattro semi) | Meglio, ma il seme 3 resta a 2,1 |
| 19 | Scostamento al 15%, umore al 5%, margine da 32% a 28% (quattro semi) | Più aziende finanziate, miglior decimo 3,7 – 9,0; il rendimento arriva però al 4,3% |
| 20 | Come la 19, con vantaggio dimezzato già a 50 o 30 milioni e più peso alle doti (otto semi ciascuna) | Più successi, ma meno giganteschi. A 50 milioni tutto rientra, con il seme 2 a una mediana di 0,98; a 30 milioni due mediane superano 1 |
| 21 | Come la 20 a 50 milioni, crescita −1,3% e margine 28%, oppure −1,25% e margine 29% (otto semi ciascuna) | Con il margine al 28% tutti gli otto semi raggiungono gli obiettivi: valori finali. Con il 29% il miglior decimo scende sotto 3 in due semi |
| 22 | Regola 7, con gli investitori che la confrontano con il valore dei conti | Le aziende migliori sembrano troppo care e nessuno le finanzia: miglior decimo 0,3 |
| 23 | Regola 7, con gli investitori che la considerano il prezzo normale | Il mondo torna come prima; l'attento da fuori scende a circa 10 volte il capitale |
| 24 | Prezzi ancora più sensibili alle stelle (fino a 70% e 60% per stella) | Cambia poco: la fama pagata all'acquisto torna alla vendita |
| 25 | Qualità e guida meno importanti, più caso | L'attento scende fra 2 e 5 volte, ma chi rivende in fretta torna a guadagnare: le stelle cambiano ogni gennaio e i prezzi con loro |
| 26 | Regola 8 | Chi rivende in fretta perde di nuovo |
| 27 | Qualità 5%, guida 3,1% | Buono sui semi 1 – 20, ma sui semi 101 – 110 nessun attento perde: scartato |
| 28 | Qualità 4,3%, guida 2,7%, crescita 0,9%, caso 9% | Obiettivi raggiunti sui semi 201 – 220, ma contando la fama le aziende possedute valevano di più: l'attento da fuori arrivava a 11 volte |
| 29 | La fama svanisce verso la quotazione; patrimonio contato con la fama | Comprare prima della quotazione non rende più; l'attento da fuori scende a 6 – 9 volte |
| 30 | Prezzi più sensibili alle stelle (80% e 65%), fama che svanisce da 0,5 milioni, anche con meno qualità e più crescita | Il miglior decimo scende sotto 3 in alcuni mondi e chi rivende in fretta va quasi in pari: scartato |
| 31 | Stelle al 110% e 90%, da 0,2 a 6 volte, fama che svanisce da 1 milione, crescita all'1% | Tutto rientra sui semi 1 – 10: valori finali, provati poi sui semi 301 – 320 |
| 32 | Il mercato cambia idea piano e la cassa vale quello che è; stelle al 60% e 50%, poi 85% e 70% | Chi cambia gli amministratori non guadagna più, ma il miglior decimo scende sotto 3 in alcuni mondi |
| 33 | Stelle di nuovo al 110% e 90%, da 0,5 a 6 volte; un socio vede le stelle con meno errore | I mondi vanno bene, ma chi sceglie da fuori arriva a circa 8 volte |
| 34 | Crescita all'1,25%, qualità 3,7%, guida 2,3%, aziende mature allo 0,05% (prova completa sui semi 1 – 30) | Tutti i giocatori rientrano, ma il miglior decimo è 2,4 e 2,8 in due mondi su tre: scartato |
| 35 | Crescita all'1,1%, qualità 4%, guida 2,5%, aziende mature allo 0,05% | Mondi 3,6 – 3,9 – 4,1; dopo 20 anni attento 3,4 volte, da fuori 6,4, in crescita 6,6 (semi 1 – 20): valori scelti |
| 36 | Regole 9 e 10, senza la regola 5; caso ridotto a un terzo, qualità 5%, guida 3,2% (4 mondi) | Giganti in ogni mondo, ma troppo generoso: comprare tutto rende fino all'8,8% l'anno e chi compra a caso spesso guadagna |
| 37 | Crescita media più bassa, qualità 6,5%, guida 4,3% | 100 volte entro 20 anni e 500 entro 30 in quattro mondi su quattro; a caso, però, dopo 20 anni la mediana è 1,8 |
| 38 | Crescita media ancora più bassa, qualità 7%, guida 4,6% | A caso 0,2 – 0,35 dopo 20 anni, giganti confermati |
| 39 | Regole 11 e 12 (prova completa sui semi di lavoro, tutta superata) | Chi scommette sui ritardi della borsa resta tra 1,0 e 1,8 dopo 5 anni; il resto cambia poco |
| 40 | Stelle più precise per chi ha lo 0,25% | L'attento passa da 24 a 18 volte: scartato |
| 41 | Regola 13, con i numeri della prova 39 | Obiettivi mancati di pochissimo: attento 1,195 dopo 5 anni invece di 1,2, a caso 1,54 in un mondo invece di 1,5 |
| 42 | Più peso a qualità e guida, crescita media un po' più bassa: altre cinque combinazioni vicine | Quattro mancano di poco un obiettivo, ogni volta diverso; una li raggiunge tutti, ma con un mondo quasi al limite. Piccole differenze nei numeri cambiano molto i singoli mondi |
| 43 | Qualità 7,45%, guida 4,9%, crescita −1,25% (prova completa sui semi di lavoro, tutta superata) | Valori scelti |
| 44 | Prova finale con i numeri della 43, semi 401 – 430 | Tutti i 46 controlli superati al primo tentativo |

## Velocità

Misure fatte prima delle regole 7 e 8. Secondi per ogni anno simulato, media per decennio e, fra parentesi, l'anno più lento.

| Anni | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| 1–10 | 1,31 (1,57) | 0,98 (1,11) | 1,05 (1,24) |
| 11–20 | 1,62 (1,92) | 1,32 (1,51) | 1,34 (1,51) |
| 21–30 | 1,45 (1,74) | 1,61 (1,85) | 1,40 (1,81) |
| 31–40 | 1,81 (2,44) | 1,80 (2,15) | 1,39 (1,56) |
| 41–50 | 2,01 (2,37) | 1,61 (1,81) | 1,65 (2,18) |

L'obiettivo era restare sotto i 3 secondi. I tempi, misurati con un mondo alla volta, dipendono anche da che cos'altro fa il computer: con quattro mondi insieme singoli anni sono arrivati a 3,7 secondi.

## Limiti noti

- **I risultati dell'investitore a caso oscillano molto** da un mondo all'altro, perché dipendono da pochissimi grandi successi. Ogni modifica futura al motore cambia tutte le storie: va rifatta la prova, e uno scostamento di qualche decimo è normale.
- **I singoli mondi sono molto diversi fra loro.** Durante le prove di lavoro più di una combinazione buona ha mancato un obiettivo per caso. La prova finale è andata bene, ma dopo una modifica futura un controllo mancato di poco non è per forza un errore.
- **I giganti hanno un limite**: i settori italiani del gioco sono grandi quanto sono, e l'azienda quotata più grande arriva a 100 – 280 miliardi. I colossi da migliaia di miliardi arriveranno con il mondo internazionale.
- **Il primo anno di gioco ha un po' più fallimenti** (misura precedente alle regole 7 e 8: 398 – 471) della media di tutta la prova (334 – 395).
- **Le quotazioni si concentrano all'inizio**: prima delle regole 7 e 8, negli ultimi dieci anni erano 17 – 35 in tutto.
- **Investire con giudizio per 20 anni è quasi sicuro**, anche se nei primi dieci anni no: è voluto.
- **Fondi e investitori accumulano molta liquidità**, perché nel gioco non pagano tasse né spese. Non altera le misure qui sopra: a frenare gli investimenti è la prudenza, non la mancanza di soldi.
- **Le grandi fortune continuano a crescere**: prima delle regole 7 e 8, nel seme 1 la persona più ricca passava da 33 miliardi dopo 50 anni a 66 dopo 70 e 105 dopo 100. In quei 100 anni il numero di aziende resta stabile.
- **Il tasso d'interesse** è simulato ma non influenza ancora nulla.
- La calibrazione vale per il mondo a grandezza piena. In quelli ridotti, usati nelle prove veloci, le fondazioni non si riducono in proporzione.

## Dimensione dei salvataggi

Mondo a grandezza piena (seme 1), salvato compresso come fa il gioco. 1 MB = un milione di byte.

| Partita | Non compresso | Compresso | 10 partite × 6 salvataggi |
|---|---|---|---|
| Dopo 30 anni, senza giocatore | 30,7 MB | 6,58 MB | 395 MB |
| Dopo 30 anni, con giocatore | 30,8 MB | 6,54 MB | 392 MB |
| Dopo 60 anni, con giocatore | 44,3 MB | 8,87 MB | 532 MB |

A 30 anni i 60 salvataggi stanno sotto i 500 MB. Il salvataggio però cresce con la durata della partita: con 60 partite salvate tutte dopo 60 anni di gioco la soglia sarebbe superata. I limiti (10 partite, 1 salvataggio automatico e 5 manuali) non sono stati cambiati.

Comprimere richiede fra mezzo secondo e un secondo (misurato con Node, non nel browser).
