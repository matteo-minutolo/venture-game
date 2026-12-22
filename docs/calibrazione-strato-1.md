# Calibrazione dell'economia — Strato 1

Il mondo del gioco vive da solo: aziende che nascono, cercano soldi, crescono, vengono comprate o falliscono.
*Calibrare* significa scegliere i numeri che lo governano perché resti credibile anche dopo 50 anni di gioco.
Questo documento dice che cosa è stato misurato, quali numeri sono stati scelti e perché.

I numeri stanno in `src/datapacks/fittizio-it/params.json` e `sectors.json`.
Le misure si rifanno con `npx tsx scripts/soak.ts --years 50 --seed 1` (circa un minuto e mezzo); la verifica automatica è `npm run test:soak` (circa ventitré minuti, quasi tutti per i giocatori di prova).

## Risultato

Tre mondi diversi (semi 1, 2 e 3), 50 anni ciascuno, a grandezza piena. Tutti gli obiettivi sono raggiunti e i controlli di coerenza, fatti ogni mese, non hanno trovato errori.

| Misura | Obiettivo | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|---|
| Aziende vive all'inizio | — | 2.175 | 2.092 | 2.211 |
| Aziende vive dopo 50 anni | da metà al doppio dell'inizio | 2.231 | 1.874 | 2.382 |
| Minimo durante la prova | — | 2.037 | 1.774 | 1.905 |
| Nuove aziende ancora vive dopo 5 anni | 25% – 45% | 35,2% | 31,9% | 35,3% |
| Valore in mano al 10% delle startup migliori | più del 60% | 91,4% | 93,6% | 92,9% |
| Nascite nel decennio con meno nascite | almeno 1 | 3.921 | 3.939 | 4.209 |
| Chiusure nel decennio con meno chiusure | almeno 1 | 3.919 | 4.127 | 4.196 |
| Quotazioni in borsa | almeno 1 | 284 | 251 | 297 |
| Acquisizioni | almeno 1 | 4.154 | 3.644 | 4.109 |
| Persona più ricca | meno di 500 miliardi € | 43,0 mld | 39,1 mld | 70,9 mld |
| Investitore a caso: risultato mediano | sotto 1 | 0,68 | 0,67 | 0,65 |
| Investitore a caso: miglior decimo | sopra 3 | 4,1 | 4,1 | 5,3 |
| Comprare tutto: risultato medio dopo 10 anni | sotto 1 | 0,34 | 0,34 | 0,34 |
| Comprare tutto: rendimento annuo a lungo termine | sotto il 4% | 1,4% | 1,6% | 1,8% |

Provati anche i semi 4 – 8: raggiungono tutti gli obiettivi tranne il seme 4, che manca di poco il miglior decimo (2,96 invece di 3). Sopravvivenza 34% – 37%, mediana 0,49 – 0,81, miglior decimo 3,0 – 5,7, rendimento annuo di chi compra tutto 0,5% – 3,6%.

## Conviene investire a caso?

**In dieci anni no: in media si perdono circa due terzi dei soldi. In molti decenni, comprando tutto, si ottiene un piccolo rendimento positivo.**

La prova immagina di mettere la stessa cifra in *ogni* aumento di capitale «pre-seed» e «seed», senza guardare l'azienda. «0,34» vuol dire che di 100 € ne restano 34, contando dividendi, vendite e valore delle azioni in quel momento.

| Risultato medio | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| Dopo 5 anni | 0,37 | 0,35 | 0,36 |
| Dopo 10 anni | 0,34 | 0,34 | 0,34 |
| Dopo 20 anni | 0,75 | 0,80 | 0,73 |
| Alla fine dei 50 anni | 1,4 | 1,5 | 1,6 |
| Rendimento annuo a lungo termine | 1,4% | 1,6% | 1,8% |

- Dopo 5, 10 e 20 anni si contano tutti gli aumenti della prova che hanno almeno quell'età. Dopo 20 anni manca ancora circa un quarto della cifra.
- Il risultato alla fine e il rendimento annuo riguardano gli aumenti dei primi 20 anni, tenuti da 30 a 50 anni o fino alla vendita dell'azienda.
- Il rendimento annuo è il tasso che rende uguali i soldi messi e quelli tornati, tenendo conto del giorno di ogni movimento (tasso interno di rendimento). Contando anche gli aumenti più recenti scende a −0,8%, −0,6% e 0,5%.
- Le tasse non sono considerate.

Il guadagno di lungo periodo viene da pochissime aziende. Per questo conta quante se ne comprano. Il risultato mediano dopo 50 anni è:

| Aumenti comprati a caso | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| 10 | 0,39 | 0,37 | 0,38 |
| 30 | 0,68 | 0,67 | 0,65 |
| 100 | 1,0 | 1,0 | 1,3 |
| 300 | 1,3 | 1,3 | 1,5 |
| Tutti (circa 8.500 – 9.900) | 1,4 | 1,5 | 1,6 |

Chi compra a caso 30 aziende di solito perde, anche dopo 50 anni. Chi ne compra 100 torna più o meno in pari; con 300 di solito guadagna, ma solo dopo decenni e poco per anno.

### Come si leggono

- **Sopravvivenza a 5 anni**: si contano le aziende nate durante la prova almeno 5 anni prima della fine. È sopravvissuta quella ancora viva 5 anni dopo la nascita, e anche quella venduta o quotata prima di allora. Fallimento e liquidazione contano come morte.
- **Valore del 10% migliore**: tutte le aziende nate durante la prova, in ordine di valore finale. Il valore è quello di mercato se l'azienda è viva, il prezzo pagato se è stata assorbita da un'altra, zero se è fallita.
- **Investitore a caso**: 200 investitori immaginari, che esistono solo nel programma di misura e non toccano il mondo. Ognuno mette la stessa cifra in 30 aumenti di capitale scelti a caso fra quelli «pre-seed» e «seed» chiusi nei primi 20 anni, senza guardare l'azienda. Dopo 50 anni si somma che cosa ha ottenuto:
  - il prezzo della prima vendita dell'intera azienda dopo l'investimento, se c'è stata;
  - altrimenti il valore attuale delle azioni, oppure zero se l'azienda è fallita (anche in una liquidazione, senza contare quanto torna ai soci);
  - più i dividendi incassati, senza tasse e senza reinvestirli.

  «0,68» vuol dire che di 100 € ne tornano 68. «Miglior decimo» è il risultato superato da un investitore su dieci.

Per un singolo aumento di capitale la mediana è zero: circa due biglietti su tre perdono tutto. Uno su cento, invece, rende almeno 32–39 volte la cifra.

## Quanto rende giocare bene?

**Chi sceglie bene può arricchirsi, ma non è sicuro. Nella prova finale, dieci mondi mai usati per scegliere i numeri, il giocatore attento finisce dopo 20 anni a 3 volte il capitale (risultato mediano): cinque su dieci almeno a 3 volte, tre su dieci sotto il punto di partenza. Chi compra a caso perde quasi due terzi.**

I giocatori automatici vedono solo quello che vede una persona (stelle, stime, prezzi) e danno gli stessi comandi. Le loro regole precise sono in `tests/soak/players.ts`.

- **Fermo**: non fa nulla.
- **Borsa**: ogni anno divide i soldi liberi fra le 20 aziende quotate più grandi.
- **A caso**: ogni quattro settimane, se ha soldi liberi, mette 25.000 € in un aumento di capitale scelto a caso fra i primi (pre-seed, seed, A).
- **Quattro stelle**: mette 25.000 € in ogni aumento di un'azienda il cui prodotto mostra almeno quattro stelle. Non guarda altro.
- **Attento**: guarda i 7 settori in cui un euro di fatturato vale di più. Se le stelle promettono bene compra poco più dell'1% da un socio, per vedere l'azienda da vicino. Entra nell'aumento se le stelle restano alte e il prezzo è giusto per quelle stelle. Mette ogni volta il 6% del patrimonio, vota, e vende dopo la quotazione quando la crescita si ferma.
- **Attento da fuori**: come l'attento, ma decide sulle stelle che vedono tutti, senza comprare prima l'1%.
- **Misto**: metà come l'attento, metà in aziende quotate mature che guadagnano molto rispetto al prezzo.

### Perché ora i prezzi seguono le stelle

Prima un'azienda con cinque stelle raccoglieva soldi allo stesso prezzo di una con una stella. Bastava scegliere le stelle alte e aspettare: dopo 20 anni l'attento aveva circa 20 volte il capitale, e nessuno su dieci perdeva. Era una scorciatoia.

Ora la buona fama si paga. Il prezzo di un aumento, le offerte per comprare tutta l'azienda e gli scambi privati salgono o scendono con le stelle **che vedono tutti**, non con la verità nascosta. Il mercato quindi sbaglia: paga troppo aziende mediocri che sembrano buone, e troppo poco aziende buone che sembrano mediocri. È lì che si può ancora guadagnare.

Il prezzo da solo non bastava, perché chi paga cara la fama la rivende anche cara. Sono servite altre tre correzioni:

1. **Un'azione non basta più per vedere da vicino.** Serve almeno l'1% dell'azienda, e anche così le stelle restano un po' più vaghe di prima.
2. **Un giudizio dura nel tempo.** Prima le stelle cambiavano ogni gennaio senza motivo. Chi se le ricordava poteva ricavarne la verità e, con i prezzi legati alle stelle, avrebbe comprato a gennaio e rivenduto l'anno dopo. Ora cambiano solo quando si diventa soci importanti, dopo tre anni da soci, o quando cambia l'amministratore.
3. **Conta di più la fortuna.** Qualità e guida fanno crescere le aziende circa la metà di prima, e il caso circa il doppio nelle aziende in espansione. I grandi successi restano, ma sono meno prevedibili.

Le aziende con una buona fama ricevono anche più richieste del necessario, quindi a ciascuno, giocatore compreso, tocca meno. A parità di cifra il giocatore riceve quanto un investitore del gioco.

### Partenza media: prima e dopo

Patrimonio mediano in milioni di euro su cinque mondi (semi 1 – 5), con lo stipendio di 4.000 € al mese. Si parte da 0,50. Nessuno va in bancarotta.

| Prima (prezzi ciechi alle stelle) | 5 anni | 10 anni | 20 anni | 30 anni |
|---|---|---|---|---|
| Fermo | 0,50 | 0,50 | 0,50 | 0,50 |
| Borsa | 0,66 | 0,87 | 1,35 | 1,82 |
| A caso | 0,30 | 0,21 | 0,08 | 0,06 |
| Attento | 0,88 | 2,5 | 14,6 | 62,5 |
| Misto | 0,84 | 1,6 | 6,5 | 17,5 |

| Ora | 5 anni | 10 anni | 20 anni | 30 anni |
|---|---|---|---|---|
| Fermo | 0,50 | 0,50 | 0,50 | 0,50 |
| Borsa | 0,70 | 0,94 | 1,43 | 2,57 |
| A caso | 0,29 | 0,17 | 0,06 | 0,07 |
| Quattro stelle | 0,28 | 0,56 | 1,76 | 5,4 |
| Attento | 0,31 | 0,34 | 0,74 | 1,24 |
| Attento da fuori | 0,31 | 0,58 | 2,85 | 13,2 |
| Misto | 0,44 | 0,64 | 1,54 | 3,9 |

Il patrimonio è quello mostrato dal gioco (il centro della stima) e non è denaro in mano. Per le aziende con molte stelle è prudente, perché la stima guarda i conti e non la fama: subito dopo un acquisto ben pagato il patrimonio scende. Per questo i primi dieci anni sembrano sempre brutti.

Questi cinque mondi sono sfortunati per l'attento. Su venti (semi 1 – 20) la sua mediana dopo 20 anni è 1,2 milioni, con otto partite sotto il capitale iniziale.

### La prova su mondi mai visti

I numeri sono stati scelti guardando i semi 1 – 20 e 101 – 110. I test usano i semi 201 – 220, mai visti prima. Dopo 20 anni, in volte il capitale:

| | Obiettivo | Risultato |
|---|---|---|
| Attento, mediana | da 1,5 a 8 | 3,0 |
| Attento, almeno 3 volte | almeno 2 su 10 | 5 su 10 |
| Attento, sotto il capitale | almeno 1 su 10 | 3 su 10 |
| Attento, in bancarotta | al massimo 2 su 10 | 0 su 10 |
| A caso, mediana | sotto 1 | 0,36 |
| A caso, il migliore di 20 | sopra 1 | 1,45 |
| Quattro stelle, mediana | al massimo 8 | 2,4 |
| Attento da fuori, mediana | al massimo 8 | 6,0 |

**Resta un punto debole.** L'«attento da fuori» rende più dell'attento, e nelle prove con i numeri finali non è mai finito sotto il capitale: nella prova finale va da 2 a 10 volte. Compra molte più aziende, quindi il caso si compensa, e non spende per guardare da vicino. Guardare da vicino oggi costa più di quanto rende. Il guadagno è circa il 9% l'anno: buono, non una scorciatoia, ma quasi sicuro per chi ha pazienza e distribuisce i soldi su molte aziende.

### Come sono davvero le tre partenze

Dopo 20 anni, mediana e, fra parentesi, dal peggiore al migliore. Nessuna bancarotta. Modesta e grande: semi 1 – 10 (l'attento da fuori nella grande: semi 1 – 6). Media: semi 201 – 210.

| Partenza | Si comincia con | Attento | Attento da fuori |
|---|---|---|---|
| Modesta | 50.000 € | 0,17 mln (non investe mai) | 0,50 mln (0,28 – 0,82) |
| Media | 500.000 € | 1,5 mln (0,24 – 6,9) | 3,0 mln (1,0 – 5,2) |
| Grande | 5 milioni € | 29,9 mln (12,1 – 43,6) | 29,5 mln (12,1 – 40,1) |

- **Modesta**: difficile, ma si gioca. L'1% di un'azienda costa più di quanto un giocatore prudente può rischiare: chi vuole guardare da vicino non comincia mai e mette solo da parte lo stipendio. Chi si fida delle stelle pubbliche ci riesce, partendo da pochi biglietti da 5.000 €. Se la si volesse più facile, il cambiamento più piccolo sarebbe partire con 100.000 €; non è stato provato.
- **Media**: lo stipendio (`starts.medium.salary`, 4.000 € netti al mese) paga le spese, quindi stando fermi non si perde nulla. Senza, le spese mangerebbero quasi il 10% del capitale ogni anno.
- **Grande**: la più facile. Nessuno dei dieci è finito sotto il capitale dopo 20 anni, ma dopo 5 anni erano tutti sotto.

### Rivendere in fretta non conviene

Chi compra aumenti di capitale convenienti per rivenderli subito finisce dopo 5 anni con 0,18 – 0,43 milioni partendo da 0,50. Con le vecchie regole di vendita, giocando con prudenza, finirebbe con 1,05 – 1,28 milioni. Il test controlla entrambe le cose: che oggi si perda, e che sia proprio quella regola a impedirlo.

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
| `baseGrowth` seed / early / growth | Crescita mensile di un'azienda media, oltre a quella del settore | 3% / 2% / 1% | 1% / 0,1% / 0,9% |
| `qualityGrowth` e `ceoGrowth` | Quanto qualità e amministratore fanno crescere un'azienda | 8% e 5% | 4,3% e 2,7% |
| `noiseSd` early / growth | Quanto conta il caso nella crescita di ogni mese | 6% / 4% | 9% / 9% |
| `reputation.perQualityStar` e `perCeoStar` | Di quanto sale il prezzo per ogni stella sopra la terza, dell'azienda e dell'amministratore | — | 60% e 50% |
| `reputation.band` | Quanto può scendere o salire al massimo il prezzo per la fama | — | da 0,35 a 3,5 volte |
| `reputation.crowding` | Quante richieste in più attira la buona fama | — | 1 |
| `holderStarsMinStake` | Quota minima per vedere le stelle da vicino | un'azione | 1% |
| `holderStarsHalfWidth` | Quanto possono sbagliare le stelle viste da un socio, in più o in meno | 1 stella | 1,25 stelle |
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

7. **La buona fama si paga.** I prezzi delle quote non quotate seguono le stelle pubbliche (vedi «Perché ora i prezzi seguono le stelle»). Gli investitori del gioco considerano questo il prezzo normale, e investono se l'azienda piace anche a loro.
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
| 28 | Qualità 4,3%, guida 2,7%, crescita 0,9%, caso 9% | Valori finali, provati poi una volta sola sui semi 201 – 220 |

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
- **Distribuire i soldi su molte aziende con buone stelle è ancora quasi sicuro** su 20 anni (vedi «La prova su mondi mai visti»).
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
