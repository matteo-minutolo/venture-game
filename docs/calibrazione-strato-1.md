# Calibrazione dell'economia — Strato 1

Il mondo del gioco vive da solo: aziende che nascono, cercano soldi, crescono, vengono comprate o falliscono.
*Calibrare* significa scegliere i numeri che lo governano perché resti credibile anche dopo 50 anni di gioco.
Questo documento dice che cosa è stato misurato, quali numeri sono stati scelti e perché.

I numeri stanno in `src/datapacks/fittizio-it/params.json` e `sectors.json`.
Le misure si rifanno con `npx tsx scripts/soak.ts --years 50 --seed 1` (circa un minuto e mezzo); la verifica automatica è `npm run test:soak` (circa ventuno minuti, quasi tutti per i giocatori di prova).

## Come si calibra: a pacchetti

Una prova completa dura decine di minuti, quindi non se ne fa una per ogni modifica, e nemmeno una sola per tutto alla fine.

1. **Si raggruppano le modifiche in pacchetti**: più grandi di una sola modifica, più piccoli del totale (per esempio «come si formano i prezzi»).
2. **Dentro un pacchetto basta una prova veloce**, circa mezzo minuto: dice in che direzione si va, non dimostra nulla.
   - `npx tsx scripts/screen.ts prices` prova chi cerca di sfruttare i prezzi: chi cambia l'amministratore per rivendere, chi rivende gli aumenti, chi compra prima della quotazione.
   - `npx tsx scripts/screen.ts choice` prova chi sceglie le aziende: l'attento, l'attento da fuori, chi segue la crescita.
   - `--set model.reputation.perQualityStar=0.8` prova un altro numero senza toccare i file; `--years 20` e `--seeds 1,2,3` allungano o cambiano la prova.
3. **A pacchetto finito, una prova completa** sui semi di lavoro: `SOAK_FIRST_SEED=1 npm run test:soak`.
4. **Alla fine di tutto, una sola prova completa** su semi mai visti: `npm run test:soak`. Se si cambia un numero dopo averla vista, servono semi nuovi (`soakSeeds` in `tests/soak/players.ts`).

## Risultato

> Le tabelle di risultati qui sotto sono di prima delle regole «Il mercato cambia idea piano» e «La fama cambia il prezzo dell'attività, non della cassa». Vengono rifatte con l'ultima prova, sui semi mai visti.

Tre mondi diversi (semi 1, 2 e 3), 50 anni ciascuno, a grandezza piena. Tutti gli obiettivi sono raggiunti e i controlli di coerenza, fatti ogni mese, non hanno trovato errori.

| Misura | Obiettivo | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|---|
| Aziende vive all'inizio | — | 2.151 | 2.127 | 2.262 |
| Aziende vive dopo 50 anni | da metà al doppio dell'inizio | 1.852 | 2.086 | 2.096 |
| Minimo durante la prova | — | 1.852 | 1.789 | 1.836 |
| Nuove aziende ancora vive dopo 5 anni | 25% – 45% | 36,2% | 32,0% | 35,5% |
| Valore in mano al 10% delle startup migliori | più del 60% | 92,9% | 93,0% | 93,8% |
| Nascite nel decennio con meno nascite | almeno 1 | 3.620 | 4.196 | 3.808 |
| Chiusure nel decennio con meno chiusure | almeno 1 | 3.938 | 4.115 | 3.692 |
| Quotazioni in borsa | almeno 1 | 285 | 237 | 301 |
| Acquisizioni | almeno 1 | 3.605 | 3.460 | 3.515 |
| Persona più ricca | meno di 500 miliardi € | 53,7 mld | 47,4 mld | 52,4 mld |
| Investitore a caso: risultato mediano | sotto 1 | 0,55 | 0,66 | 0,45 |
| Investitore a caso: miglior decimo | sopra 3 | 3,2 | 4,2 | 3,3 |
| Comprare tutto: risultato medio dopo 10 anni | sotto 1 | 0,31 | 0,33 | 0,29 |
| Comprare tutto: rendimento annuo a lungo termine | sotto il 4% | 0,5% | 1,2% | 0,8% |

Anche i semi 4 – 8 raggiungono tutti gli obiettivi: sopravvivenza 34% – 37%, mediana 0,49 – 0,62, miglior decimo 3,2 – 5,6, rendimento annuo di chi compra tutto 1,1% – 2,0%. L'obiettivo più vicino al limite è il miglior decimo.

## Conviene investire a caso?

**In dieci anni no: in media si perdono circa due terzi dei soldi. In molti decenni, comprando tutto, si ottiene un piccolo rendimento positivo.**

La prova immagina di mettere la stessa cifra in *ogni* aumento di capitale «pre-seed» e «seed», senza guardare l'azienda. «0,31» vuol dire che di 100 € ne restano 31, contando dividendi, vendite e valore delle azioni in quel momento.

| Risultato medio | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| Dopo 5 anni | 0,32 | 0,32 | 0,31 |
| Dopo 10 anni | 0,31 | 0,33 | 0,29 |
| Dopo 20 anni | 0,60 | 0,70 | 0,58 |
| Alla fine dei 50 anni | 1,1 | 1,4 | 1,3 |
| Rendimento annuo a lungo termine | 0,5% | 1,2% | 0,8% |

- Dopo 5, 10 e 20 anni si contano tutti gli aumenti della prova che hanno almeno quell'età. Dopo 20 anni manca ancora più di un terzo della cifra.
- Il risultato alla fine e il rendimento annuo riguardano gli aumenti dei primi 20 anni, tenuti da 30 a 50 anni o fino alla vendita dell'azienda.
- Il rendimento annuo è il tasso che rende uguali i soldi messi e quelli tornati, tenendo conto del giorno di ogni movimento (tasso interno di rendimento). Contando anche gli aumenti più recenti scende a −2,3%, −0,9% e −1,1%.
- Le tasse non sono considerate.

Il guadagno di lungo periodo viene da pochissime aziende. Per questo conta quante se ne comprano. Il risultato mediano dopo 50 anni è:

| Aumenti comprati a caso | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| 10 | 0,34 | 0,37 | 0,32 |
| 30 | 0,55 | 0,66 | 0,45 |
| 100 | 0,9 | 1,2 | 0,9 |
| 300 | 1,0 | 1,3 | 1,1 |
| Tutti (circa 8.800 – 9.600) | 1,1 | 1,4 | 1,3 |

Chi compra a caso 30 aziende di solito perde, anche dopo 50 anni. Chi ne compra 100 torna più o meno in pari; con 300 guadagna un po', ma solo dopo decenni e poco per anno.

### Come si leggono

- **Sopravvivenza a 5 anni**: si contano le aziende nate durante la prova almeno 5 anni prima della fine. È sopravvissuta quella ancora viva 5 anni dopo la nascita, e anche quella venduta o quotata prima di allora. Fallimento e liquidazione contano come morte.
- **Valore del 10% migliore**: tutte le aziende nate durante la prova, in ordine di valore finale. Il valore è quello di mercato se l'azienda è viva, il prezzo pagato se è stata assorbita da un'altra, zero se è fallita.
- **Investitore a caso**: 200 investitori immaginari, che esistono solo nel programma di misura e non toccano il mondo. Ognuno mette la stessa cifra in 30 aumenti di capitale scelti a caso fra quelli «pre-seed» e «seed» chiusi nei primi 20 anni, senza guardare l'azienda. Dopo 50 anni si somma che cosa ha ottenuto:
  - il prezzo della prima vendita dell'intera azienda dopo l'investimento, se c'è stata;
  - altrimenti il valore attuale delle azioni, oppure zero se l'azienda è fallita (anche in una liquidazione, senza contare quanto torna ai soci);
  - più i dividendi incassati, senza tasse e senza reinvestirli.

  «0,55» vuol dire che di 100 € ne tornano 55. «Miglior decimo» è il risultato superato da un investitore su dieci.

Per un singolo aumento di capitale la mediana è zero: circa due biglietti su tre perdono tutto. Uno su cento, invece, rende almeno 23–35 volte la cifra.

## Quanto rende giocare bene?

**Chi sceglie bene può arricchirsi, ma non è sicuro. Nella prova finale, dieci mondi mai usati per scegliere i numeri, il giocatore attento finisce dopo 20 anni a 2,9 volte il capitale (risultato mediano): quattro su dieci almeno a 3 volte, uno su dieci sotto il punto di partenza. Chi compra a caso perde circa due terzi.**

I giocatori automatici vedono solo quello che vede una persona (stelle, stime, prezzi, notizie) e danno gli stessi comandi. Le loro regole precise sono in `tests/soak/players.ts`, `doublings.ts` e `prelisting.ts`.

- **Borsa**: ogni anno divide i soldi liberi fra le 20 aziende quotate più grandi.
- **A caso**: ogni quattro settimane, se ha soldi liberi, mette 25.000 € in un aumento di capitale scelto a caso fra i primi (pre-seed, seed, A).
- **Attento**: guarda i 7 settori in cui un euro di fatturato vale di più. Se le stelle promettono bene compra poco più dell'1% da un socio, per vedere l'azienda da vicino. Entra nell'aumento se le stelle restano alte e il prezzo non supera la sua stima. Mette ogni volta il 6% del patrimonio, vota, e vende dopo la quotazione quando la crescita si ferma.
- **Attento da fuori**: come l'attento, ma decide sulle stelle che vedono tutti, senza comprare prima l'1%, e accetta di pagare fino al 30% più della sua stima.
- **In crescita**: come l'attento da fuori, ma solo dove il fatturato risulta in crescita.
- **Quattro stelle**: mette 25.000 € in ogni aumento di un'azienda il cui prodotto mostra almeno quattro stelle. Non guarda altro.
- **Notizie**: compra le aziende di cui si legge che hanno raddoppiato il fatturato.
- **Prima della quotazione**: compra aziende grandi e malviste, vicine a entrare in borsa, per rivenderle subito dopo.
- **Misto**: metà come l'attento, metà in aziende quotate mature che guadagnano molto rispetto al prezzo.

### La prova su mondi mai visti

I numeri sono stati scelti guardando i semi 1 – 20; versioni precedenti erano state provate sui semi 101 – 110 e 201 – 220. Questi risultati vengono dai semi 301 – 310 (301 – 320 per chi compra a caso), usati per la prima volta con i numeri già fissati.

Partenza media, in volte il capitale iniziale: mediana e, fra parentesi, dal peggiore al migliore. Nessuno va in bancarotta.

| Giocatore | Dopo 5 anni | Dopo 10 anni | Dopo 20 anni | Sotto il capitale dopo 20 anni |
|---|---|---|---|---|
| A caso | 0,53 (0,38 – 0,67) | 0,33 (0,19 – 0,73) | 0,34 (0,11 – 1,24) | 16 su 20 |
| Attento | 0,97 (0,67 – 1,12) | 1,29 (0,65 – 2,11) | 2,9 (0,84 – 12,0) | 1 su 10 |
| Attento da fuori | 1,14 (0,71 – 1,59) | 2,01 (1,43 – 3,58) | 6,5 (3,8 – 9,0) | 0 su 10 |
| In crescita | 1,27 (0,95 – 1,63) | 2,13 (1,38 – 4,02) | 7,8 (4,5 – 19,3) | 0 su 10 |
| Quattro stelle | 0,98 (0,56 – 1,77) | 1,39 (0,89 – 2,82) | 4,2 (1,7 – 7,7) | 0 su 10 |
| Notizie | 0,82 (0,59 – 1,28) | 1,12 (0,85 – 2,10) | 4,2 (2,4 – 5,6) | 0 su 10 |
| Prima della quotazione | 0,88 (0,75 – 0,98) | 0,95 (0,81 – 1,10) | 1,0 (0,8 – 1,5) | 3 su 10 |
| Borsa | 1,44 (1,29 – 1,59) | 1,85 (1,65 – 2,28) | 2,9 (2,3 – 4,9) | 0 su 10 |
| Misto | 1,21 (0,91 – 2,25) | 1,69 (1,32 – 3,25) | 5,0 (2,9 – 13,4) | 0 su 10 |

Obiettivi, tutti raggiunti:

| | Obiettivo | Risultato |
|---|---|---|
| Attento, mediana dopo 20 anni | da 1,5 a 8 volte | 2,9 |
| Attento, almeno 3 volte | almeno 2 su 10 | 4 su 10 |
| Attento, sotto il capitale | almeno 1 su 10 | 1 su 10 |
| Attento, in bancarotta | al massimo 2 su 10 | 0 su 10 |
| A caso | mediana sotto 1, il migliore sopra 1 | 0,34 e 1,24 |
| Attento da fuori, in crescita, quattro stelle, notizie | mediana al massimo 8 | 6,5 – 7,8 – 4,2 – 4,2 |
| Prima della quotazione | al massimo 3 volte dopo 5 anni in ogni mondo | il migliore 0,98 |

**Che cosa resta da sapere:**

- **«Non è sicuro» vale per l'attento, non per tutti.** Chi compra molte aziende con buone stelle, guardando solo da fuori, dopo 20 anni non è mai finito sotto il capitale. In media guadagna il 10% l'anno o poco più: tanti piccoli investimenti si compensano a vicenda.
- **Guardare da vicino oggi costa più di quanto rende.** Comprare prima l'1% serve a capire, ma porta via soldi e fa comprare meno aziende: l'attento guadagna meno dell'attento da fuori.
- **La borsa, da sola, rende quanto l'attento e con meno rischio**: circa il 5% l'anno.
- **Chi sceglie solo aziende in crescita è vicino al limite** di 8 volte.

### Perché i prezzi seguono le stelle

Prima un'azienda con cinque stelle raccoglieva soldi allo stesso prezzo di una con una stella. Bastava scegliere le stelle alte e aspettare: dopo 20 anni l'attento aveva circa 20 volte il capitale, e nessuno su dieci perdeva.

Ora la buona fama si paga. I prezzi delle quote non quotate salgono o scendono con le stelle **che vedono tutti**, non con la verità nascosta. Il mercato quindi sbaglia: paga troppo aziende mediocri che sembrano buone, e troppo poco aziende buone che sembrano mediocri. Altre correzioni vanno insieme a questa:

1. **La fama conta sempre meno mentre l'azienda cresce.** Pesa del tutto fino a 1 milione di fatturato e più nulla a 30 milioni, quando l'azienda può andare in borsa: a quel punto parlano i conti. Senza questo passaggio bastava comprare aziende malviste poco prima della quotazione per avere da 3 a 5 volte i soldi in 5 anni.
2. **Il mercato cambia idea piano.** Il prezzo si avvicina a quello che meritano le stelle di oggi al massimo del 2,3% al mese: da malvista a normale servono circa due anni e mezzo. Prima cambiava in un giorno, e bastava comprare un'azienda, sostituire un amministratore scarso e rivendere per moltiplicare i soldi per 4 – 7 in 5 anni.
3. **La fama cambia il prezzo dell'attività, non della cassa.** Un euro in cassa vale un euro in ogni azienda. Prima la fama moltiplicava anche i soldi appena raccolti con un aumento.
4. **Un'azione non basta per vedere da vicino.** Serve almeno l'1% dell'azienda. I tre anni che rendono le stelle ancora più precise si contano da quando si ha quell'1%.
5. **Un giudizio dura nel tempo.** Prima le stelle cambiavano ogni gennaio senza motivo, e chi se le ricordava poteva ricavarne la verità.
6. **Conta di più la fortuna.** Qualità e guida fanno crescere le aziende meno della metà di prima, e il caso circa il doppio nelle aziende in espansione.

**Tutte le stime mostrate nel gioco tengono conto della fama**: valutazione, confronto degli aumenti, offerte, portafoglio, patrimonio, classifiche. Un prezzo normale per un'azienda ben vista non risulta caro, e uno per un'azienda malvista non sembra un affare. Anche i risultati di questa pagina sono misurati così, cioè con quello che un compratore pagherebbe, prima dello sconto di circa il 20% per chi vuole vendere subito e delle imposte. Le tabelle pubblicate in precedenza contavano le aziende ben viste meno di così: non si possono confrontare con queste.

### Lo stipendio della partenza media

`starts.medium.salary` è 4.000 € netti al mese, quanto costa il tenore di vita di quella partenza. Senza, le spese porterebbero via 48.000 € l'anno, quasi il 10% del capitale: nelle prove fatte prima delle nuove regole andavano in bancarotta quattro attenti su dieci.

### Come sono davvero le tre partenze

Dopo 20 anni, in milioni di euro, semi 301 – 310: mediana e, fra parentesi, dal peggiore al migliore. Nessuna bancarotta.

| Partenza | Si comincia con | Attento | Attento da fuori |
|---|---|---|---|
| Modesta | 50.000 € | 0,17 (non investe mai) | 0,68 (0,22 – 1,02) |
| Media | 500.000 € | 1,4 (0,42 – 6,0) | 3,3 (1,9 – 4,5) |
| Grande | 5 milioni € | 20,9 (13,9 – 34,8) | 28,5 (10,7 – 34,9) |

- **Modesta**: si gioca, ma l'1% di un'azienda costa più di quanto un giocatore prudente può rischiare. Chi vuole prima guardare da vicino mette solo da parte lo stipendio. Chi si fida delle stelle pubbliche parte da pochi biglietti da 5.000 €.
- **Media**: stando fermi non si perde nulla. I primi dieci anni sono lenti.
- **Grande**: la più facile. Nessuno dei venti è finito sotto il capitale dopo 20 anni.

### Rivendere in fretta non conviene

Chi compra aumenti di capitale convenienti per rivenderli subito, e accetta ogni offerta che riceve, finisce dopo 5 anni con 0,23 – 0,34 milioni partendo da 0,50. Con le vecchie regole di vendita finirebbe con 1,3 – 2,0 milioni. Il test controlla entrambe le cose: che oggi si perda, e che sia proprio quella regola a impedirlo.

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
| `baseGrowth` seed / early / growth | Crescita mensile di un'azienda media, oltre a quella del settore | 3% / 2% / 1% | 1% / 0,1% / 1,1% |
| `qualityGrowth` e `ceoGrowth` | Quanto qualità e amministratore fanno crescere un'azienda | 8% e 5% | 4% e 2,5% |
| `noiseSd` early / growth | Quanto conta il caso nella crescita di ogni mese | 6% / 4% | 9% / 9% |
| `reputation.perQualityStar` e `perCeoStar` | Di quanto sale il prezzo per ogni stella sopra la terza, dell'azienda e dell'amministratore | — | 110% e 90% |
| `reputation.band` | Quanto può scendere o salire al massimo il prezzo per la fama | — | da 0,5 a 6 volte |
| `reputation.fadesFromRevenueY` | Fatturato annuo da cui la fama comincia a contare meno; a `ipoMinRevenueY` non conta più | — | 1 mln € |
| `reputation.monthlyStep` | Di quanto può muoversi al massimo, ogni mese, il prezzo dovuto alla fama | — | 2,3% |
| `trend.outsiderError` | Quanto può sbagliare chi giudica da fuori come va il fatturato | — | 50% |
| `growthNews.minRevenueY` e `sizeSpread` | Fatturato annuo, dopo il raddoppio, da cui la notizia viene data; cambia da azienda ad azienda fino a 1,5 volte in più o in meno | — | 600.000 € e 1,5 |
| `reputation.crowding` | Quante richieste in più attira la buona fama | — | 1 |
| `holderStarsMinStake` | Quota minima per vedere le stelle da vicino | un'azione | 1% |
| `holderStarsHalfWidth` | Quanto possono sbagliare le stelle viste da un socio, in più o in meno | 1 stella | 0,75 stelle |
| `traitWeight.growth` | Quanto contano qualità e amministratore nelle aziende in crescita | 0,6 | 0,95 |
| `traitWeight.mature` | Lo stesso per le aziende mature | 0,1 | 0,15 |
| `edgeHalvedAtRevenueY` | Fatturato annuo a cui la concorrenza dimezza il vantaggio di qualità e guida | — | 50 mln € |
| `valuationFloor` idea / seed / early | Valore minimo riconosciuto a un'azienda giovane | 300 / 800 / 1.500 mila € | 1.000 / 1.000 / 1.200 mila € |
| `offerProbabilityM` seed / early / growth | Probabilità mensile di ricevere un'offerta d'acquisto | 0,2% / 0,4% / 0,5% | 0,4% / 0,8% / 0,8% |
| `ipoMinRevenueY` | Fatturato annuo minimo per andare in borsa | 50 mln € | 30 mln € |
| `foundingRate` (somma dei settori) | Aziende fondate in un anno normale | 340 | 441 |
| `market.longRunGrowth` | Crescita annua a cui tendono, col tempo, tutti i settori | — | 1,5% |
| `market.reversion` | Quanta della distanza da quella crescita si percorre ogni mese | — | 0,6% |
| `worldgen.stageMix` | Composizione del mondo iniziale | molte aziende in crescita | vicina a quella che il mondo mantiene da solo |

Qualità e guida aiutano ad arrivare lontano, ma da sole non bastano: il caso pesa molto. È questo che rende rari i grandi successi e utile, ma non infallibile, saper scegliere.

## Regole aggiunte

1. **Gli investitori guardano l'azienda, non solo il prezzo.** Prima metteva soldi chiunque stimasse il valore appena sopra il prezzo, buona o cattiva che fosse l'azienda. Ora contano le stelle che l'investitore vede, imprecise come quelle del giocatore, e l'umore del mercato.
2. **Gli investitori diventano più esigenti quando le richieste sono troppe**, e meno quando sono poche. È il freno che tiene stabile il numero di aziende, senza tetti artificiali.
3. **Un aumento di capitale già coperto non accetta nuovi investitori simulati**; chi è già socio può ancora seguirlo. I soci per azienda scendono da circa 55 a circa 13.
4. **I mercati dei settori crescono nel tempo**, ognuno al suo ritmo, che rallenta verso l'1,5% l'anno. Senza rallentamento il fintech, al 10% annuo, in 50 anni diventerebbe 117 volte più grande.
5. **Il successo attira concorrenti.** Più un'azienda è grande, meno conta essere migliore delle altre: a 50 milioni di fatturato il vantaggio è dimezzato, a 450 milioni è un decimo. Restano i grandi successi, ma non i colossi che crescono per decenni e da soli rendevano conveniente comprare tutto.
6. **Il prezzo di un aumento di capitale è trattato.** Prima era esattamente il valore vero dell'azienda: bastava guardarlo per conoscere un dato che il gioco tiene nascosto. Ora può essere fino al 15% più caro o più conveniente, e sale un po' quando il mercato è euforico. Chi investe deve quindi giudicare se il prezzo è buono.

7. **La buona fama si paga.** I prezzi delle quote non quotate seguono le stelle pubbliche (vedi «Perché i prezzi seguono le stelle»), sempre meno man mano che l'azienda si avvicina alla quotazione. Gli investitori del gioco considerano questo il prezzo normale, e investono se l'azienda piace anche a loro.
8. **Le stelle sono un giudizio stabile**, uguale per tutti quelli che guardano da fuori, e si vedono meglio solo con almeno l'1% dell'azienda.

Le partite salvate prima delle regole 7 e 8 tengono i loro vecchi numeri, quindi i prezzi non seguono le stelle; anche lì, però, le stelle ora non cambiano più ogni anno.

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

- **I risultati dell'investitore a caso oscillano molto** da un mondo all'altro, perché dipendono da pochissimi grandi successi. Ogni modifica futura al motore cambia tutte le storie: va rifatta la prova, e uno scostamento di qualche decimo è normale. Il miglior decimo e il rendimento di chi compra tutto tirano in direzioni opposte: rendere più rari i grandi successi abbassa entrambi.
- **Oltre i 50 anni comprare tutto rende un po' di più**: prima delle regole 7 e 8, nel seme 1 seguito per 100 anni, il rendimento annuo saliva dal 2,6% al 3,6%.
- **Il primo anno di gioco ha un po' più fallimenti** (misura precedente alle regole 7 e 8: 398 – 471) della media di tutta la prova (334 – 395).
- **Le quotazioni si concentrano all'inizio**: prima delle regole 7 e 8, negli ultimi dieci anni erano 17 – 35 in tutto.
- **Distribuire i soldi su molte aziende con buone stelle, o in borsa, è quasi sicuro** su 20 anni (vedi «La prova su mondi mai visti»).
- **Le notizie di raddoppio** sono circa 10 – 14 l'anno.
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
