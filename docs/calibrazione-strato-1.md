# Calibrazione dell'economia — Strato 1

Il mondo del gioco vive da solo: aziende che nascono, cercano soldi, crescono, vengono comprate o falliscono.
*Calibrare* significa scegliere i numeri che lo governano perché resti credibile anche dopo 50 anni di gioco.
Questo documento dice che cosa è stato misurato, quali numeri sono stati scelti e perché.

I numeri stanno in `src/datapacks/fittizio-it/params.json` e `sectors.json`.
Le misure si rifanno con `npx tsx scripts/soak.ts --years 50 --seed 1` (circa un minuto e mezzo); la verifica automatica è `npm run test:soak` (circa ventuno minuti, quasi tutti per i giocatori di prova).

## Risultato

Tre mondi diversi (semi 1, 2 e 3), 50 anni ciascuno, a grandezza piena. Tutti gli obiettivi sono raggiunti e i controlli di coerenza, fatti ogni mese, non hanno trovato errori.

| Misura | Obiettivo | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|---|
| Aziende vive all'inizio | — | 2.215 | 2.124 | 2.168 |
| Aziende vive dopo 50 anni | da metà al doppio dell'inizio | 2.262 | 2.042 | 2.028 |
| Minimo e massimo a fine anno | — | 2.011 – 2.523 | 1.722 – 2.314 | 1.866 – 2.293 |
| Nuove aziende ancora vive dopo 5 anni | 25% – 45% | 36,6% | 32,6% | 36,5% |
| Valore in mano al 10% delle startup migliori | più del 60% | 89,8% | 90,5% | 89,1% |
| Nascite nel decennio con meno nascite | almeno 1 | 4.380 | 3.857 | 3.738 |
| Chiusure nel decennio con meno chiusure | almeno 1 | 4.319 | 3.993 | 3.671 |
| Quotazioni in borsa | almeno 1 | 245 | 159 | 214 |
| Acquisizioni | almeno 1 | 4.818 | 4.543 | 3.872 |
| Persona più ricca | meno di 500 miliardi € | 32,7 mld | 33,5 mld | 25,0 mld |
| Investitore a caso: risultato mediano | sotto 1 | 0,71 | 0,86 | 0,56 |
| Investitore a caso: miglior decimo | sopra 3 | 6,3 | 4,4 | 5,9 |
| Comprare tutto: risultato medio dopo 10 anni | sotto 1 | 0,52 | 0,53 | 0,43 |
| Comprare tutto: rendimento annuo a lungo termine | sotto il 4% | 2,6% | 3,6% | 2,0% |

Anche gli altri cinque semi provati (4–8) raggiungono tutti gli obiettivi: sopravvivenza 34,3% – 37,0%, mediana 0,56 – 0,90, miglior decimo 3,5 – 5,3, rendimento annuo di chi compra tutto 0,9% – 2,5%.
I casi più vicini a un limite sono il seme 8 (miglior decimo 3,5), il seme 6 (mediana 0,90) e il seme 2 (rendimento 3,6%).

## Conviene investire a caso?

**In dieci anni no: in media si perde circa metà dei soldi. In molti decenni, comprando tutto, si ottiene un piccolo rendimento positivo.**

La prova immagina di mettere la stessa cifra in *ogni* aumento di capitale «pre-seed» e «seed», senza guardare l'azienda. «0,52» vuol dire che di 100 € ne restano 52, contando dividendi, vendite e valore delle azioni in quel momento.

| Risultato medio | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| Dopo 5 anni | 0,46 | 0,46 | 0,39 |
| Dopo 10 anni | 0,52 | 0,53 | 0,43 |
| Dopo 20 anni | 0,98 | 1,06 | 0,85 |
| Alla fine dei 50 anni | 1,8 | 2,4 | 1,6 |
| Rendimento annuo a lungo termine | 2,6% | 3,6% | 2,0% |

- Dopo 5, 10 e 20 anni si contano tutti gli aumenti della prova che hanno almeno quell'età. Dopo circa 20 anni si torna più o meno in pari.
- Il risultato alla fine e il rendimento annuo riguardano gli aumenti dei primi 20 anni, tenuti da 30 a 50 anni o fino alla vendita dell'azienda.
- Il rendimento annuo è il tasso che rende uguali i soldi messi e quelli tornati, tenendo conto del giorno di ogni movimento (tasso interno di rendimento). Contando anche gli aumenti più recenti scende a 1,3%, 2,1% e 0,1%.
- Le tasse non sono considerate.

Il guadagno di lungo periodo viene da pochissime aziende. Per questo conta quante se ne comprano. Il risultato mediano dopo 50 anni è:

| Aumenti comprati a caso | Seme 1 | Seme 2 | Seme 3 |
|---|---|---|---|
| 10 | 0,39 | 0,49 | 0,39 |
| 30 | 0,71 | 0,86 | 0,56 |
| 100 | 1,2 | 1,4 | 1,3 |
| 300 | 1,4 | 1,7 | 1,4 |
| Tutti (circa 9.000 – 10.000) | 1,8 | 2,4 | 1,6 |

Chi compra a caso 30 aziende di solito perde, anche dopo 50 anni. Chi ne compra 100 o più di solito guadagna, ma solo dopo decenni e poco per anno.

### Come si leggono

- **Sopravvivenza a 5 anni**: si contano le aziende nate durante la prova almeno 5 anni prima della fine. È sopravvissuta quella ancora viva 5 anni dopo la nascita, e anche quella venduta o quotata prima di allora. Fallimento e liquidazione contano come morte.
- **Valore del 10% migliore**: tutte le aziende nate durante la prova, in ordine di valore finale. Il valore è quello di mercato se l'azienda è viva, il prezzo pagato se è stata assorbita da un'altra, zero se è fallita.
- **Investitore a caso**: 200 investitori immaginari, che esistono solo nel programma di misura e non toccano il mondo. Ognuno mette la stessa cifra in 30 aumenti di capitale scelti a caso fra quelli «pre-seed» e «seed» chiusi nei primi 20 anni, senza guardare l'azienda. Dopo 50 anni si somma che cosa ha ottenuto:
  - il prezzo della prima vendita dell'intera azienda dopo l'investimento, se c'è stata;
  - altrimenti il valore attuale delle azioni, oppure zero se l'azienda è fallita (anche in una liquidazione, senza contare quanto torna ai soci);
  - più i dividendi incassati, senza tasse e senza reinvestirli.

  «0,71» vuol dire che di 100 € ne tornano 71. «Miglior decimo» è il risultato superato da un investitore su dieci.

Per un singolo aumento di capitale la mediana è zero: circa il 60% dei biglietti perde tutto. Uno su cento, invece, rende almeno 34–41 volte la cifra.

## Quanto rende giocare bene?

**Molto. Chi sceglie con cura e aspetta diventa ricco; chi compra a caso perde. Con lo stipendio, però, chi gioca con cura per 20 anni non ha mai perso in nessuna prova: la parte «ma non in modo garantito» del progetto oggi non è rispettata.**

Cinque giocatori automatici hanno giocato in mondi a grandezza piena. Vedono solo quello che vede una persona (stelle, stime, prezzi) e danno gli stessi comandi. Le loro regole precise sono in `tests/soak/players.ts`.

- **Fermo**: non fa nulla.
- **Borsa**: ogni anno divide i soldi liberi fra le 20 aziende quotate più grandi.
- **A caso**: ogni quattro settimane, se ha soldi liberi, mette 25.000 € in un aumento di capitale scelto a caso fra i primi (pre-seed, seed, A).
- **Attento**: guarda solo i 7 settori in cui un euro di fatturato vale di più. Se le stelle promettono bene compra una sola azione, per vedere l'azienda da socio. Entra se le stelle restano alte (almeno 4 in media) e il prezzo non supera la sua stima. Mette ogni volta il 6% del patrimonio, vota, e vende dopo la quotazione quando la crescita si ferma.
- **Misto**: metà come l'attento, metà in aziende quotate mature che guadagnano molto rispetto al prezzo.

### Partenza media: prima e dopo

Patrimonio mediano in milioni di euro, su cinque mondi (semi 1 – 5). Si parte da 0,50.

| Senza stipendio (prima) | 5 anni | 10 anni | 20 anni | 30 anni | In bancarotta entro 30 anni |
|---|---|---|---|---|---|
| Fermo | 0,26 | 0,02 | 0 | 0 | 5 su 5 |
| Borsa | 0,38 | 0,25 | 0 | 0 | 5 su 5 |
| A caso | 0,11 | 0 | 0 | 0 | 5 su 5 |
| Attento | 0,39 | 0,89 | 4,0 | 12,5 | 2 su 5 |
| Misto | 0,53 | 0,43 | 0,66 | 0,68 | 2 su 5 |

| Con 4.000 € al mese (ora) | 5 anni | 10 anni | 20 anni | 30 anni | In bancarotta entro 30 anni |
|---|---|---|---|---|---|
| Fermo | 0,50 | 0,50 | 0,50 | 0,50 | 0 su 5 |
| Borsa | 0,66 | 0,87 | 1,35 | 1,82 | 0 su 5 |
| A caso | 0,30 | 0,21 | 0,08 | 0,06 | 0 su 5 |
| Attento | 0,88 | 2,5 | 14,6 | 62,5 | 0 su 5 |
| Misto | 0,84 | 1,6 | 6,5 | 17,5 | 0 su 5 |

Il patrimonio è quello mostrato dal gioco (il centro della stima) e non è denaro in mano: l'attento tiene quasi tutto investito, spesso con 20.000 – 200.000 € di liquidità dopo 20 anni. Le quote non quotate si vendono poco per volta, con uno sconto del 20%, e sul guadagno si paga il 26%.

### Che cosa è cambiato

Un solo numero: `starts.medium.salary`, lo stipendio della partenza media, da 0 a 4.000 € netti al mese, quanto costa il suo tenore di vita. Senza stipendio le spese mangiano 48.000 € l'anno, quasi il 10% del capitale. Le regole del mondo sono rimaste com'erano.

Le altre due leve proposte non servono:

- **Spese più basse**: per chi parte con il capitale medio 1.000 € di spese in meno valgono quanto 1.000 € di stipendio in più. La partenza grande va già bene così.
- **Dividendi più alti**: portandoli dal 40% all'80% degli utili, dopo 10 anni la «Borsa» passa da 0,87 a 0,96. Poca differenza, e cambierebbe il mondo.

### La prova su mondi mai visti

Le regole dei giocatori sono state scritte guardando i semi 1 – 10. I test usano altri mondi (semi 101 – 120), fissati prima di vederne i risultati. Dopo 20 anni:

| | Obiettivo | Risultato |
|---|---|---|
| Attento, mediana | almeno 1,5 volte il capitale | 20,7 volte |
| Attento, almeno 3 volte il capitale | almeno 2 su 10 | 10 su 10 |
| Attento, in bancarotta | al massimo 2 su 10 | 0 su 10 |
| **Attento, sotto il capitale iniziale** | **almeno 1 su 10** | **0 su 10: non raggiunto** |
| A caso, mediana | sotto 1 | 0,47 volte |
| A caso, il migliore di 20 | sopra 1 | 2,1 volte (3 su 20 sopra 1) |

Il peggiore dei dieci attenti finisce a 13,8 volte il capitale. Il rischio si sente solo nei primi anni: dopo 5 anni uno su dieci è ancora sotto il capitale iniziale.

L'obiettivo mancato non è stato forzato: nei test è segnato come «da fare». Cambiando solo lo stipendio non si raggiungono tutti gli obiettivi insieme (partenza media, 20 anni, semi 1 – 10):

| Stipendio | Mediana | Sotto il capitale iniziale | In bancarotta |
|---|---|---|---|
| 0 € | 1,8 mln | 5 su 10 | 4 su 10 |
| 1.000 € | 4,3 mln | 0 su 10 (il peggiore a 0,52 mln) | 0 su 10 |
| 2.000 € | 6,3 mln | 0 su 10 | 0 su 10 |

Il motivo sta nel mondo: il prezzo di un'azienda giovane non tiene conto della sua qualità, e le stelle la rivelano abbastanza bene. Chi investe senza comprare prima quell'unica azione guadagna meno: 6,1 milioni di mediana invece di 14. Se si accontenta anche di 3,5 stelle scende a 1,8 milioni, con il peggiore a 0,83 (semi 1 – 8). Per rendere incerto anche il gioco attento bisognerebbe quindi intervenire sul mondo: aziende promettenti più care, stelle meno precise, o un investimento minimo per vedere i conti da socio. È una scelta da fare insieme, perché richiede una nuova calibrazione.

### Come sono davvero le tre partenze

Giocatore attento, 20 anni, dieci mondi (la media: semi 101 – 110; le altre: semi 1 – 10). Nessuna bancarotta.

| Partenza | Si comincia con | Dopo 5 anni | Dopo 20 anni (mediana) | Dal peggiore al migliore |
|---|---|---|---|---|
| Modesta | 50.000 € | 0,10 mln | 1,6 mln | 1,0 – 4,1 mln |
| Media | 500.000 € | 0,64 mln | 10,3 mln | 6,9 – 18,1 mln |
| Grande | 5 milioni € | 5,8 mln | 59,7 mln | 29,9 – 185,9 mln |

- **Modesta**: si può giocare così com'è. L'investimento minimo di 5.000 € è un decimo del capitale: all'inizio bastano i soldi per circa sette biglietti, e nei primi dieci anni si va piano.
- **Media**: lo stipendio paga le spese, quindi stando fermi non si perde nulla. I primi cinque anni sono lenti, poi la crescita accelera.
- **Grande**: 120.000 € di spese l'anno pesano poco su 5 milioni. In proporzione cresce meno delle altre, perché le aziende giovani sono troppo piccole per assorbire tutti quei soldi.

### Rivendere in fretta non conviene

Chi compra aumenti di capitale scontati per rivenderli subito finisce dopo 5 anni con 0,23 – 0,32 milioni partendo da 0,50. Con le vecchie regole di vendita finirebbe con 1,7 – 4,6 milioni. Il test ora controlla entrambe le cose: che oggi si perda, e che sia proprio quella regola a impedirlo.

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
| `baseGrowth` seed / early / growth | Crescita mensile di un'azienda media, oltre a quella del settore | 3% / 2% / 1% | 1% / −0,5% / −1,3% |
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

Un'azienda media in crescita ora tende a rimpicciolire: arrivano lontano quelle con qualità e guida sopra la media. È questo che rende rari i grandi successi e utile saper scegliere.

## Regole aggiunte

1. **Gli investitori guardano l'azienda, non solo il prezzo.** Prima metteva soldi chiunque stimasse il valore appena sopra il prezzo, buona o cattiva che fosse l'azienda. Ora contano le stelle che l'investitore vede, imprecise come quelle del giocatore, e l'umore del mercato.
2. **Gli investitori diventano più esigenti quando le richieste sono troppe**, e meno quando sono poche. È il freno che tiene stabile il numero di aziende, senza tetti artificiali.
3. **Un aumento di capitale già coperto non accetta nuovi investitori simulati**; chi è già socio può ancora seguirlo. I soci per azienda scendono da circa 55 a circa 13.
4. **I mercati dei settori crescono nel tempo**, ognuno al suo ritmo, che rallenta verso l'1,5% l'anno. Senza rallentamento il fintech, al 10% annuo, in 50 anni diventerebbe 117 volte più grande.
5. **Il successo attira concorrenti.** Più un'azienda è grande, meno conta essere migliore delle altre: a 50 milioni di fatturato il vantaggio è dimezzato, a 450 milioni è un decimo. Restano i grandi successi, ma non i colossi che crescono per decenni e da soli rendevano conveniente comprare tutto.
6. **Il prezzo di un aumento di capitale è trattato.** Prima era esattamente il valore vero dell'azienda: bastava guardarlo per conoscere un dato che il gioco tiene nascosto. Ora può essere fino al 15% più caro o più conveniente, e sale un po' quando il mercato è euforico. Chi investe deve quindi giudicare se il prezzo è buono.

In due mondi seguiti per 30 anni, con mercato depresso si chiudono circa 77 aumenti di capitale al mese, con mercato euforico 94. La quota di quelli che falliscono è però quasi uguale (44 e 43 su 100): con mercato euforico gli investitori sono più generosi, ma anche i prezzi sono più alti e le richieste più numerose.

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

## Velocità

Secondi per ogni anno simulato, media per decennio e, fra parentesi, l'anno più lento.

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
- **Oltre i 50 anni comprare tutto rende un po' di più**: nel seme 1, seguito per 100 anni, il rendimento annuo sale dal 2,6% al 3,6%.
- **Il primo anno di gioco ha un po' più fallimenti** (398 – 471) della media di tutta la prova (334 – 395).
- **Le quotazioni si concentrano all'inizio**: negli ultimi dieci anni sono 17 – 35 in tutto.
- **Fondi e investitori accumulano molta liquidità**, perché nel gioco non pagano tasse né spese. Non altera le misure qui sopra: a frenare gli investimenti è la prudenza, non la mancanza di soldi.
- **Le grandi fortune continuano a crescere**: nel seme 1 la persona più ricca passa da 33 miliardi dopo 50 anni a 66 dopo 70 e 105 dopo 100. In quei 100 anni il numero di aziende resta stabile.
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
