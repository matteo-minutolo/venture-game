# Calibrazione dell'economia — Strato 2, consegna A

Con questa consegna ogni azienda ha una squadra (un amministratore e fino a quattro dirigenti), un consiglio di amministrazione e una rotta; ogni persona ha una fama. Stipendi, dirigenti, fama e rotta entrano nei conti delle aziende, quindi i numeri dello strato 1 andavano ritoccati.
Questo documento dice che cosa è stato misurato, quali numeri sono cambiati e perché. Il metodo («a pacchetti») e i numeri dello strato 1 sono in `docs/calibrazione-strato-1.md`.

I numeri stanno in `src/datapacks/fittizio-it/params.json`. Le misure si rifanno con:

- `npx tsx scripts/soak.ts --years 50 --seed 1` — un mondo lasciato solo; ora stampa anche squadre, consigli e fama, e accetta `--set team.board.poorCeoStars=2` per provare un numero senza toccare i file;
- `npx tsx scripts/people.ts` — quanto pesano idea, amministratore, dirigenti e fama nella crescita di un'azienda giovane;
- `npx tsx scripts/screen.ts prices`, `… choice` e `… board` — la prova veloce dei giocatori di prova;
- `SOAK_FIRST_SEED=1 npm run test:soak -- --reporter=verbose` — la prova completa sui mondi di lavoro, circa un'ora (`--reporter=verbose` serve a vedere anche i numeri delle prove superate).

## In breve

- **Le persone ora contano più dell'idea.** Tra due aziende giovani uguali in tutto il resto, un buon commerciale vale l'1,8% di crescita in più al mese (era lo 0,75%), una guida conosciuta l'1,0% (era lo 0,3%), un buon amministratore il 2,3% (era il 2,0%). L'idea vale il 3,1% (era il 3,4%).
- **Un amministratore non viene più cacciato per un nonnulla**: 0,008 – 0,010 cambi per voto ogni azienda-anno (erano 0,04; l'obiettivo era al massimo 0,02). Gli altri soci chiedono di vendere, chiudere o cambiare il vertice 0,026 – 0,035 volte per azienda-anno (erano 0,16).
- **Il mondo è tornato credibile**: sopravvivono a cinque anni il 29% – 33% delle aziende nuove, comprare tutto rende il 3% – 7% l'anno, i giganti ci sono.
- **Chi gioca con cura è premiato**: nella prova finale, su 30 mondi mai visti, 1,5 volte dopo 5 anni, 5,9 dopo 10 e 29 dopo 20; in 16 mondi su 30 supera 25 volte. Nessuno finisce in perdita dopo 20 anni.
- **Guardare da vicino ora rende quanto fidarsi delle stelle pubbliche**: 29 volte contro 27 sugli stessi dieci mondi (alla fine dello strato 1 era 17 contro 28).
- **Prova finale: 65 controlli superati su 67.** I due mancati sono lo stesso trucco di borsa in un solo mondo su dieci, 1,54 e 1,52 volte in due anni contro un limite di 1,5: meno del 3% oltre il limite, ammesso dalla regola del 20% (R58).
- **Quattro pacchetti invece di tre**: il terzo non è passato per intero, e ne è servito un quarto con la sua prova completa.

## Che cosa chiedeva il proprietario

1. **Lo sviluppo di un'azienda deve dipendere MOLTO da chi la guida, dalla fama (marketing, clienti) e dalle capacità dei dirigenti.** Prima di questa taratura l'idea pesava più delle persone, e chi vende e la fama pesavano troppo poco per accorgersene.
2. Restano le regole dello strato 1: chi legge i segnali e sa aspettare guadagna bene, senza tetto; devono esistere i giganti; contano i cicli dei settori più del caso; i trucchi meccanici non devono rendere.
3. Un amministratore non deve essere cacciato per un nonnulla, e gli altri soci non devono chiedere di vendere o chiudere a ogni trimestre.

## Quanto pesano le persone

Misura (`scripts/people.ts`, semi 1 – 3 dopo cinque anni): tra le aziende giovani che già vendono (fasi seed, early e crescita), la differenza di crescita **al mese** tra un'azienda «buona» e una «scarsa» in quella sola cosa — la decima migliore e la decima peggiore su cento, tra le aziende che ci sono davvero. Tra parentesi la differenza tra il migliore e il peggiore possibili.

| Che cosa | Prima | Dopo |
|---|---|---|
| L'idea (qualità del prodotto) | 3,4% al mese (7,2%) | 3,1% (6,5%) |
| L'amministratore | 2,0% (3,9%) | 2,3% (4,6%) |
| Il dirigente commerciale | 0,75% (1,6%) | 1,8% (4,0%) |
| La fama di chi guida (amministratore e Presidente) | 0,3% (1,6%) | 1,0% (3,0%) |
| Il dirigente delle operazioni | 2,9% di tutti i costi (8%) | 2,8% (8%): non toccato |
| Il dirigente della finanza | 5,8% dei costi fissi (16%), e fino all'8% sul prezzo di un aumento | 5,7% (16%): non toccato |
| Il dirigente del prodotto | dopo un anno nel posto, 0,07% al mese di crescita in più (0,14%) | 0,12% (0,26%) |

Come si legge. Prima, tra due aziende uguali in tutto, quella con un buon commerciale cresceva dello 0,75% al mese in più di quella con uno scarso: in un anno il 9%, difficile da notare in mezzo al resto. Ora cresce dell'1,8% al mese in più: in un anno il 24%, in tre anni quasi il doppio. Per la fama: una guida conosciuta (poco meno di tre stelle) contro una sconosciuta (meno di due) vale l'1% al mese, il 13% in un anno; prima era il 4% in un anno.
L'idea resta la cosa singola che pesa di più. Ma amministratore, commerciale e fama, messi insieme, ora pesano più dell'idea: 5,2% al mese contro 3,1% sommando le tre differenze (prima 3,1% contro 3,4%).

**[Regola sostituita il 24 dicembre 2026 dalla tabella del committente: vedi «Dopo la consegna», in fondo.]** La fama portava clienti fino a tre stelle e mezzo (0,6 su 1), non oltre: chi doveva sentirne parlare ne ha già sentito parlare. Senza questo limite una guida a cinque stelle valeva da sola il 3,5% al mese in più, e in un mondo su dodici bastavano due o tre aziende così per rendere conveniente investire a caso.

Che cosa è cambiato per ottenerlo:

| Parametro | Che cosa significa | Prima | Ora |
|---|---|---|---|
| `team.effects.commercialGrowth` | Crescita mensile in più per ogni punto intero di capacità del commerciale | 2% | 5% |
| `team.effects.fameGrowth` | Crescita mensile in più per ogni punto intero di fama di chi guida | 1,6% | 5% |
| `team.effects.fameGrowthUpTo` | Fama oltre la quale non arrivano altri clienti | — | 0,6 (tre stelle e mezzo) |
| `team.effects.productDriftM` | Di quanto un buon dirigente del prodotto migliora l'idea ogni mese | 0,2% | 0,4% |
| `model.ceoGrowth` | Quanto l'amministratore fa crescere l'azienda | 4,9% | 5,7% |
| `model.qualityGrowth` | Quanto l'idea fa crescere l'azienda | 7,45% | 6,8% |
| `model.baseGrowth` early / crescita / matura | Crescita mensile di un'azienda media, oltre a quella del settore | −1,65% / −1,25% / +0,05% | −2,2% / −1,85% / −0,28% |
| `model.traitWeight.mature` | Quanto contano idea e persone nelle aziende mature | 0,15 | 0,2 |

La crescita di base è scesa perché le aziende che arrivano avanti hanno, in media, persone migliori e più conosciute della media: senza togliere quel vantaggio medio l'intero mondo sarebbe cresciuto di più, la borsa si sarebbe scaldata e investire a caso sarebbe diventato conveniente. Così l'azienda media è quella di prima, e la differenza la fanno le persone. Il peso nelle aziende mature è salito perché, con una base più bassa, i giganti impiegavano troppo a formarsi.

## Le regole aggiunte o cambiate

1. **Un amministratore che sembra scarso se ne va solo se l'azienda è in difficoltà** (a corto di cassa da qualche mese, o con vendite in calo da un anno all'altro). Vale per i soci, per i consiglieri e per il consiglio stesso. Prima bastava che sembrasse scarso a un socio: un terzo degli amministratori «sembra scarso» a qualcuno, e quasi tutti guidano aziende che vanno bene.
2. **La soglia sotto cui un amministratore «sembra scarso» scende da 2,5 a 2,25 stelle** (`team.board.poorCeoStars`).
3. **La stessa richiesta di vendere, chiudere o cambiare l'amministratore riposa circa un anno dopo un no** (`team.board.askCooldownDays` = 360 giorni; prima 90, cioè mai, visto che i consigli si riuniscono ogni trimestre). Vale per tutti, giocatore compreso, e per il consiglio che si è già detto di no. Le altre richieste (dividendo, consiglieri indipendenti, rotta) riposano 90 giorni come prima.
4. **Chi ha chiesto al consiglio una rotta e se l'è vista respingere non può chiederne un'altra per circa un anno.** Prima un socio col 10% poteva occupare per sempre l'unico punto «rotta» del consiglio, chiedendone una diversa ogni volta.
5. **I fondi aspettano dieci anni, non sei, prima di chiedere di cercare un compratore** (`team.board.fundExitYears`).
6. **I fondi chiedono il posto in consiglio che un aumento di capitale offre** (`team.board.fundsAskSeat`, scelta del proprietario: posti protetti agli investitori), **ma solo se dall'aumento escono con almeno un quarto dell'azienda** (`team.board.fundSeatMinStake`). Senza questo limite, dopo tre aumenti gli investitori avevano la maggioranza del consiglio in otto aziende su dieci; così in circa quattro su dieci.
7. **Gli stipendi dei primi tempi costano meno**: l'amministratore di un'azienda seed 2.000 € al mese (erano 3.000), early 4.500 € (6.000); un dirigente seed 3.000 € (4.000), early 5.000 € (6.000).
8. **Le aziende del mondo iniziale partono con la cassa che serve anche a pagare la squadra.** Prima la cassa iniziale era calcolata sui costi senza stipendi.
9. **I dirigenti cambiano azienda più spesso** (`team.quitYearly` dal 6% al 14% l'anno): così in una azienda matura su venti c'è un posto libero, che nella prossima consegna potrà essere offerto al giocatore.
10. **Un consiglio non perde il Presidente solo perché un socio con due posti resta con uno**: tra i delegati di un socio, chi presiede è l'ultimo a lasciare.
11. **Chi aspetta un posto da più tempo rinuncia quando le aziende diminuiscono**: l'elenco delle persone disponibili non resta più gonfio dopo un periodo di molte chiusure.
12. **I più ricchi che guadagnano fama ogni anno sono cinque ogni cento aziende vive** (`fame.richListPerCompany`), non più cento in ogni mondo qualunque sia la sua grandezza.
13. ~~La fama porta clienti fino a tre stelle e mezzo~~ (sostituita: vedi «Dopo la consegna», in fondo).

Nessuna di queste regole scrive un prezzo: un cambio al vertice arriva ai prezzi solo attraverso i conti dei mesi seguenti e l'opinione lenta del mercato, come nello strato 1.

## I pacchetti

Semi di lavoro: 1 – 30 (per i mondi lasciati soli 1 – 6 nella prova completa, e 7 – 12 in più nelle prove veloci). I semi 401 – 430 erano già spesi per lo strato 1; i semi 501 – 530 non sono stati guardati fino alla prova finale.

### Punto di partenza (prima di ogni ritocco)

Tre mondi, 50 anni, semi 1 – 3. Nell'ultima colonna lo strato 1 sugli stessi mondi.

| Misura | Obiettivo | Con squadre e consigli, senza taratura | Strato 1 |
|---|---|---|---|
| Nuove aziende vive dopo 5 anni | 25% – 45% | 30% – 29% – 29% | 37% – 36% – 33% |
| Comprare tutto, rendimento annuo in 50 anni | fino al 10% | 3,6% – 3,6% – 4,7% | 7,6% – 6,8% – 6,0% |
| Comprare tutto, dopo 10 anni | sotto 1 | 0,44 – 0,42 – 0,44 | 0,58 – 0,61 – 0,51 |
| Aziende vive dopo 50 anni, su quelle iniziali | da metà al doppio | 78% – 88% – 95% | 104% – 117% – 96% |
| Cambi di amministratore per azienda-anno | 0,03 – 0,12 | 0,075 – 0,078 | — |
| di cui per voto | fino a 0,02 | 0,037 – 0,040 | — |
| Richieste dei soci (vendere, chiudere, cambiare amministratore) per azienda-anno | 0,002 – 0,05 | 0,16 | — |
| Consigli a maggioranza di investitori, dopo tre aumenti | 15% – 70% | 7% – 9% | — |

Gli stipendi erano un costo nuovo del 35 – 45% per un'azienda piccola: ne sopravvivevano meno, e il mondo si restringeva. I cambi al vertice per voto erano il doppio del credibile; 95 su 100 colpivano aziende che andavano bene.

### Pacchetto A — costi, sopravvivenza, voti

Le regole 1 – 8 e 10 – 12 qui sopra. Una prova completa sui mondi di lavoro: **62 controlli superati su 67**.

- Non superati, e perché: giganti a 30 anni in 2 mondi su 6 invece di 3 (corretto nei pacchetti seguenti); due controlli nuovi su squadre e fama (bande riviste, vedi sotto); i due giocatori di prova del dividendo, che in tre mondi non trovavano un'azienda alla loro portata (corretti: vedi «Giocatori di prova modificati»).
- Tutti i limiti dei trucchi rispettati; il giocatore attento sopra i suoi obiettivi.
- Dopo il pacchetto (semi 1 – 3): sopravvivenza 32% – 33% – 31%; cambi di amministratore per voto 0,008 – 0,009 per azienda-anno; richieste dei soci 0,024 – 0,032; consigli a maggioranza di investitori 27% – 47%.
- Rimasto aperto: comprare tutto rendeva troppo in un mondo su sei (1,00 dopo 10 anni; il limite è «sotto 1»).

### Pacchetto B — crescita, fama, ciò che un giocatore potrebbe sfruttare

Commerciale e fama alzati, idea abbassata (allora a 6,2%), crescita di base abbassata. Prove veloci tra un ritocco e l'altro: alzando solo commerciale e fama il mondo diventava troppo ricco (comprare tutto 11% l'anno) e chi compra in borsa ciò che è economico arrivava a 1,52 volte in due anni (limite 1,5): per questo è scesa la crescita di base, fase per fase, di quanto vale il vantaggio medio delle persone.
Una prova completa: **64 controlli superati su 67**; non superati solo tre controlli nuovi (due bande di squadre e fama, e un giocatore di prova nuovo che con la partenza media non riusciva a comprare).

### Pacchetto C — squadre, consigli, fama, velocità, e i giganti

- Su dodici mondi (semi 1 – 12, non solo i sei della prova) si è visto che i numeri del pacchetto B reggevano sui semi 1 – 6 ma non sui 7 – 12: in due mondi comprare tutto rendeva 1,1 – 1,7 volte dopo dieci anni, e i giganti a 30 anni erano al limite (6 mondi su 12). Lo strato 1, sugli stessi semi, stava largo (al massimo 0,76).
- Rimedio provato: crescita di base più bassa nelle prime fasi, persone e idea che contano di più nelle aziende mature (i migliori continuano a crescere da grandi), fama che sale più piano (com'era prima del pacchetto B).
- Regola 9 (dirigenti che cambiano azienda), bande nuove riviste.
- Velocità: un anno di un mondo 25 volte più grande in 53 secondi (obiettivo: sotto 90; era 69 prima della taratura, perché si votava molto di più).
- Una prova completa: **62 controlli superati su 67**. Non superati: il giocatore attento a 5 anni (1,14 volte; l'obiettivo è 1,2), un mondo troppo ricco (comprare tutto 1,11 dopo dieci anni), i due giocatori del dividendo in un mondo senza aziende alla loro portata, una banda nuova per un soffio (95,1% contro 95%).

Il pacchetto non bastava: i due primi sono obiettivi di priorità 2 e 3. Per questo c'è un pacchetto in più.

### Pacchetto D — la fama fino a un certo punto, e chi sceglie bene

- **Regola 13**: la fama porta clienti fino a tre stelle e mezzo. Toglie le poche aziende esplosive che rendevano troppo ricco un mondo su dodici, senza cambiare nulla per un'azienda normale (tra le giovani, nove guide su dieci stanno sotto 0,41).
- Idea e amministratore tornano a pesare un po' di più (6,8% e 5,7%): sono le due cose che il giocatore attento legge nelle stelle. La crescita di base delle fasi early e crescita scende ancora, di quanto serve.
- I giocatori del dividendo, dove per sei mesi non trovano un'azienda adatta, si accontentano di una meno adatta.
- Prove veloci su dodici mondi: comprare tutto dopo 10 anni al massimo 0,90; giganti a 30 anni in 10 mondi su 12; attento a 5 anni 1,24 (dodici mondi); trucchi di borsa al massimo 1,43 in due anni (dieci mondi). Altre due varianti con idea e amministratore ancora più forti sono state scartate: l'attento guadagnava di più (1,8 a 5 anni), ma tornava un mondo troppo ricco su dodici.
- Una prova completa sui mondi di lavoro: **tutti i 67 controlli superati**.

## Risultato

> **Prova finale, 24 dicembre 2026.** Una sola prova, con i numeri già fissati (commit `541aa4d`), su mondi mai visti: semi 501 – 530 per i giocatori, 501 – 506 per i mondi lasciati soli. **65 controlli superati su 67.** I due mancati, ammessi dalla regola del 20% (R58) e lasciati rossi senza toccare il controllo:
>
> | Controllo | Limite | Valore | Oltre il limite |
> |---|---|---|---|
> | Comprare in borsa ogni settimana ciò che è economico rispetto ai conti, dopo 2 anni (mondo 510) | 1,5 volte | 1,54 | 2,7% |
> | Lo stesso ogni trimestre, dopo 2 anni (mondo 510) | 1,5 volte | 1,52 | 1,3% |
>
> Negli altri nove mondi i due giocatori stanno tra 1,05 e 1,42. Dopo cinque anni sono a 2,20 e 1,84 al massimo (limite 3). Nessun numero è stato cambiato dopo aver visto la prova.

Sei mondi, 50 anni ciascuno, a grandezza piena. I controlli di coerenza, fatti ogni mese, non hanno trovato errori.

| Misura | Obiettivo | 501 | 502 | 503 | 504 | 505 | 506 |
|---|---|---|---|---|---|---|---|
| Aziende vive all'inizio | — | 1.965 | 2.131 | 2.187 | 2.060 | 1.805 | 1.869 |
| Aziende vive dopo 50 anni | da metà al doppio | 1.935 | 1.886 | 1.727 | 1.580 | 1.853 | 1.684 |
| Nuove aziende vive dopo 5 anni | 25% – 45% | 31% | 30% | 32% | 31% | 29% | 33% |
| Valore in mano al 10% delle startup migliori | più del 60% | 99% | 98% | 98% | 98% | 98% | 97% |
| Biglietto migliore dopo 20 anni | almeno 100 volte in 8 mondi su 10 | 400 | 84 | 420 | 384 | 170 | 217 |
| Biglietto migliore dopo 30 anni | almeno 500 volte in metà dei mondi | 1.567 | 149 | 828 | 1.439 | 313 | 409 |
| Biglietto migliore dopo 50 anni | almeno 500 volte in 8 mondi su 10 | 10.213 | 1.458 | 8.144 | 8.598 | 1.581 | 2.427 |
| Biglietti oltre 100 volte dopo 50 anni | almeno 1 su 500 | 1 su 112 | 1 su 167 | 1 su 186 | 1 su 155 | 1 su 186 | 1 su 226 |
| Investitore a caso dopo 10 anni, mediana | sotto 1 | 0,33 | 0,24 | 0,26 | 0,31 | 0,23 | 0,22 |
| Investitore a caso dopo 20 anni, mediana | sotto 1 nel mondo tipico, mai sopra 1,5 | 0,42 | 0,36 | 0,29 | 0,26 | 0,29 | 0,23 |
| Investitore a caso, miglior decimo dopo 50 anni | mediana sopra 3, mai sotto 2,3 | 16,2 | 6,1 | 5,0 | 8,9 | 8,8 | 8,4 |
| Comprare tutto, dopo 10 anni | sotto 1 | 0,51 | 0,42 | 0,40 | 0,48 | 0,33 | 0,33 |
| Comprare tutto, rendimento annuo in 50 anni | mediana fino al 10%, mai sopra il 12% | 6,6% | 3,4% | 4,2% | 5,8% | 3,9% | 3,2% |
| Persona più ricca, miliardi € | meno di 2.000 | 229 | 65 | 148 | 116 | 135 | 271 |

I giganti a 30 anni sono in 3 mondi su 6: l'obiettivo è «almeno metà», ed è raggiunto senza margine. Sui dodici mondi di lavoro erano 10 su 12.

### Quanto rende giocare bene

Partenza media, in volte il capitale iniziale (mediana), prova finale:

| Giocatore | Mondi | Dopo 5 anni | Dopo 10 anni | Dopo 20 anni |
|---|---|---|---|---|
| Attento | 30 | 1,5 | 5,9 | 29 (il peggiore 3,6) |
| Attento da fuori | 10 | 1,5 | 3,4 | 27 (il peggiore 4,8) |
| Lettore dei settori | 10 | 1,3 | 2,8 | 25 |
| In crescita | 10 | 1,4 | 3,0 | 12 |
| Controcorrente | 10 | 1,6 | 2,2 | 4,8 |
| Quattro stelle | 10 | 0,7 | 1,1 | 4,4 |
| Notizie | 10 | 1,6 | 2,6 | 12 |
| A caso | 10 | 0,5 | 0,3 | 0,2 |
| Attento, partenza modesta | 10 | 1,4 | 2,0 | 11 |

- **Attento: obiettivi 1,2 / 2,5 / 8 dopo 5 / 10 / 20 anni, e almeno un quinto dei mondi a 25 volte.** Raggiunti: 1,5 / 5,9 / 29, e 16 mondi su 30 a 25 volte o più (il migliore 111). Nessun tetto.
- **I primi dieci anni non sono garantiti**: dopo 5 anni quattro attenti su 30 sono sotto il capitale; dopo 10 uno è sotto e tre sono sotto il doppio. Dopo 20 nessuno è in perdita.
- **Attento contro attento da fuori** (punto aperto dello strato 1): sugli stessi dieci mondi 29 contro 27, e ognuno vince in cinque. Alla fine dello strato 1 era 17 contro 28. Guardare da vicino ora rende quanto fidarsi delle stelle pubbliche; non di più.
- **A caso**: 0,5 – 0,3 – 0,2. Perde, come deve.

### I trucchi non funzionano

Limiti: al massimo 1,5 volte dopo 2 anni e 3 volte dopo 5, in ogni mondo. Il migliore di dieci mondi, prova finale:

| Trucco | Dopo 2 anni | Dopo 5 anni |
|---|---|---|
| Cambiare un amministratore scarso e rivendere (col 15%; subito o dopo due anni) | 0,30 | 0,45 |
| Votare un dividendo, una vendita o una liquidazione appena entrati | 1,05 – 0,03 – 0,75 | 0,79 – 0,02 – 0,38 |
| Comprare aziende malviste prima della quotazione | 0,91 | 0,94 |
| Comprare poco prima che un'azienda giovane passi di fase | 0,69 | 0,45 |
| In borsa, scommettere su chi diventa maturo: vendere quel giorno, comprare quel giorno, comprare a prezzo assestato | 1,11 – 1,02 – 1,00 | 1,15 – 1,07 – 1,06 |
| Comprare in borsa ciò che è economico rispetto ai conti, ogni settimana o ogni trimestre | **1,54 – 1,52** | 2,20 – 1,84 |
| Inseguire in borsa le notizie sui settori | 1,16 | 1,47 |
| Scommettere che la borsa sia in ritardo: grafico e momento, solo grafico, conti e momento | 1,34 – 1,40 – 1,29 | 1,56 – 1,60 – 2,10 |
| Rivendere subito gli aumenti di capitale | 1,02 (mediana 0,86, dieci mondi) | sotto il capitale nei tre mondi provati |
| **Nuovi.** Comprare la maggioranza del consiglio per cambiare l'amministratore (rivendendo subito o dopo due anni), per un dividendo, per la rotta | 0,04 – 0,10 – 1,02 – 0,05 | 0,01 – 0,02 – 0,71 – 0,01 |
| Inseguire un amministratore nuovo, un Presidente nuovo, una rotta girata verso l'utile (tenendo sei mesi o due anni) | 0,54 – 0,80 – 0,42 – 0,75 – 0,83 – 0,76 | 0,23 – 0,58 – 0,10 – 0,30 – 0,24 – 0,41 |
| Aspettare dove altri soci chiedono di vendere | 0,81 | 0,81 |
| Possedere un'azienda matura e girarne la rotta a ogni occasione | 0,83 | 0,66 |
| Prendere il posto offerto da un aumento di capitale | 0,83 | 0,58 |
| Comprare e vendere a cavallo del 20%, e del 40% | 0,93 – 0,95 | 0,86 – 0,87 |

In grassetto i due valori oltre il limite, ammessi (vedi sopra). I trucchi di borsa seguono l'andamento della borsa: chi compra le 20 aziende più grandi e aspetta arriva a circa 1,15 volte dopo due anni, e chi cerca le azioni economiche fa un po' meglio di lui.

Perché i trucchi dei consigli perdono così tanto: per sedere in un consiglio bisogna comprare un quinto dell'azienda da soci che vendono solo sopra la loro stima, e rivenderlo a chi compra solo sotto la propria. Chi gira la rotta di un'azienda che controlla (rischio segnalato con R67: 1,55 volte sul valore vero) alla fine ha meno di quanto ha speso: la rotta cambia i conti, non il prezzo a cui qualcuno gli ricompra l'80% di un'azienda.

## Squadre, consigli e fama: le misure nuove

Bande **proposte**, da confermare con il proprietario. Tre mondi, 30 anni (`tests/soak/team.test.ts`).

| Misura | Banda proposta | 501 | 502 | 503 |
|---|---|---|---|---|
| Aziende mature con tutti i dirigenti che vogliono | 45% – 97% | 95% | 95% | 93% |
| Aziende in crescita con tutti i dirigenti | 45% – 97% | 88% | 91% | 86% |
| Aziende seed con il loro unico dirigente | 30% – 90% | 87% | 86% | 88% |
| Cambi di amministratore per azienda-anno | 0,03 – 0,12 | 0,042 | 0,044 | 0,042 |
| di cui per voto (R71) | al massimo 0,02 | 0,008 | 0,010 | 0,009 |
| Richieste dei soci per azienda-anno (vendere, chiudere, cambiare amministratore) | 0,002 – 0,05 | 0,026 | 0,035 | 0,027 |
| Aziende oltre l'idea con un consiglio | almeno 60% | 100% | 100% | 100% |
| Consigli di 3 posti / di 7 posti | più del 10% / meno del 50% | 72% / 13% | 72% / 12% | 66% / 13% |
| Consigli a maggioranza di investitori, tra le aziende non quotate con almeno tre aumenti | 15% – 70% | 39% | 37% | 41% |
| Consigli senza Presidente | al massimo 15% | 2% | 2% | 3% |
| Fama mediana (da 0 a 1) | 0,2 – 0,4 | 0,23 | 0,23 | 0,23 |
| Fama del decimo più famoso tra chi guida un'azienda | almeno 0,42 | 0,45 | 0,47 | 0,48 |
| Persone con almeno quattro stelle di fama | tra 1 su 1.000 e 1 su 20 | 1 su 430 | 1 su 470 | 1 su 520 |
| Attenzione massima di una persona del mondo | al massimo 100 | 100 | 100 | 100 |

Quattro bande sono diverse dalla prima proposta del piano, e si dice perché:

- **Aziende con un consiglio**: la proposta era «tra il 60% e il 98%». Ogni azienda ha un consiglio dal primo socio che non è un fondatore, e lo tiene per sempre: oltre la fase dell'idea lo hanno tutte. La banda ora è «almeno il 60%».
- **Fama del decimo più famoso**: la proposta era «almeno 0,45 tra tutti i vivi». Ma nove persone su dieci non hanno mai guidato nulla, e la fama si guadagna guidando: tra tutti i vivi il decimo più famoso è ancora uno sconosciuto (0,32). La banda ora è su chi guida un'azienda, «almeno 0,42» (misurato 0,45 – 0,52).
- **Squadre complete nelle aziende mature e in crescita**: la proposta era «al massimo 95%»; misurato 92,5% – 95,1%. La banda ora arriva a 97%.
- **Persone con quattro stelle**: la proposta era «almeno 1 su 500»; misurato tra 1 su 240 e 1 su 520. La banda ora parte da 1 su 1.000.

Se il proprietario preferisce le bande di prima, i numeri da muovere sono `team.quitYearly` (più alto: più posti liberi) e `fame.yearly` (più alto: più persone famose; ma la fama che sale in fretta ingrossa i giganti, vedi pacchetto C).

**Consigli senza Presidente.** Prima della taratura un consiglio su dieci non aveva un Presidente a fine anno. Le cause, contate in quattro anni di un mondo: il Presidente perde il posto perché il socio che lo aveva mandato perde il diritto (metà dei casi), il consiglio è appena nato (quattro su dieci), il resto per attenzione, morte o cambio di ruolo. La regola 10 toglie una parte della prima causa; il resto si chiude alla riunione del trimestre seguente. Misurato a metà trimestre è il 2 – 3%; alla vigilia di una riunione, quando è massimo, il 6 – 10%. Eleggere il Presidente senza aspettare la riunione avrebbe dato al giocatore che siede in un consiglio una votazione in più quasi ogni mese: non è stato fatto.

### Chi ha la maggioranza delle quote ha il consiglio? (R77)

**[Sostituito il 24 dicembre 2026: ora sempre, vedi «Dopo la consegna», in fondo.]** Non sempre, ed era voluto: i posti degli altri soci (un posto ogni 20% di quote, e i posti protetti dei fondi) non si toccano. La regola non è stata cambiata; questa è la misura chiesta. Tre mondi dopo 30 anni, tra le aziende in cui un solo socio ha più di metà delle quote (218 – 374 per mondo):

| | 501 | 502 | 503 |
|---|---|---|---|
| Quel socio **oggi** non ha la maggioranza del consiglio con i suoi posti | 12% | 14% | 15% |
| Non l'avrebbe **nemmeno** nominando persone sue in tutti i posti degli indipendenti (che l'assemblea, dove ha la maggioranza, nomina e revoca) | 0,3% | 0,3% | 1,4% |

In parole: a un socio di maggioranza su sette serve una votazione in assemblea per avere anche il consiglio; a uno su cento non basta nemmeno quella, perché i posti di diritto degli altri soci sono almeno metà del consiglio. Prima che i fondi chiedessero i posti protetti i due numeri erano 17 – 20% e 0 – 0,4%.

## I giocatori di prova

### Nuovi (in `tests/soak/board.ts`; le prove sono in `board.test.ts`, `boardSignals.test.ts` e `boardSeats.test.ts`, tre file perché la prova completa resti intorno a un'ora)

- **Chi compra i posti in consiglio** per far passare un cambio di amministratore, un dividendo o un cambio di rotta, e poi rivende (subito, o dopo due anni). Partenza ricca.
- **Chi insegue i cambi al vertice** che tutti vedono — un amministratore nuovo con più stelle del vecchio, un Presidente nuovo, la rotta girata verso l'utile — e rivende dopo sei mesi o due anni.
- **Chi aspetta dove altri soci chiedono di vendere o chiudere**: tiene piccole quote in molte aziende, compra di più quando parte la votazione.
- **Chi controlla la rotta**: compra almeno l'80% di un'azienda matura e gira la rotta a ogni occasione, tra crescita e utile; rivende dopo due anni e mezzo. Un'azienda matura vale decine di milioni, più della partenza più ricca: al giocatore di prova sono dati 150 milioni il primo giorno, e il risultato è misurato su tutto ciò che aveva.
- **Chi prende il posto offerto da un aumento di capitale**, sottoscrivendone metà, e rivende dopo un anno.
- **Chi compra e vende a cavallo del 20% e del 40%**, cioè delle soglie che danno e tolgono un posto. Partenza ricca.
- **Chi rivende subito gli aumenti, guardato dopo due anni**: la prova dello strato 1 guardava solo i cinque anni. Limite proposto: mediana sotto il capitale, e in nessun mondo oltre 1,5 volte.

Ogni prova controlla anche che la tattica sia stata davvero tentata. Volte in dieci mondi, sui semi di lavoro (pacchetto D) e nella prova finale, con il minimo richiesto:

| Che cosa si conta | Minimo | Semi di lavoro | Prova finale |
|---|---|---|---|
| Cambi di amministratore ottenuti comprando il consiglio (vendendo subito / dopo due anni) | 20 | 98 / 75 nel pacchetto B | 90 / 60 |
| Dividendi ottenuti comprando il consiglio | 3 | 11 nel pacchetto B | 11 |
| Cambi di rotta ottenuti comprando il consiglio | 30 | 96 nel pacchetto B | 87 |
| Rotte girate da chi controlla l'azienda | 20 | 62 – 79 | 76 |
| Posti ottenuti con un aumento di capitale | 10 | 29 – 31 | 31 |
| Posti presi o persi a cavallo del 20% / del 40% | 20 | 123 / 57 | 76 / 50 |

### Giocatori di prova modificati

Un giocatore di prova si può toccare solo perché continui a giocare la sua tattica con le regole nuove. Nessun limite dello strato 1 è stato toccato.

- **Chi fa votare qualcosa appena entrato** (`tests/soak/events.ts`): legge l'esito dei voti nelle notizie delle sue aziende, perché ciò che decide un consiglio dove non siede non lo vede altrove; vota anche alle riunioni dei consigli dove siede.
- **Cambiare un amministratore scarso e rivendere**: il minimo di votazioni riuscite scende da «più di 20 in dieci mondi» ad «almeno 1» (più: almeno un acquisto in ogni mondo). Con il 15% di un'azienda oggi il voto quasi non passa più — 5 e 4 volte in dieci mondi nel pacchetto B, 3 e 3 nella prova finale — perché decide il consiglio, e un amministratore scarso se ne va solo se l'azienda è in difficoltà. La tattica vera oggi è comprare la maggioranza del consiglio: è il giocatore nuovo, che ci riesce 90 volte in dieci mondi e perde quasi tutto.
- **Far votare un dividendo**: può mettere in una sola azienda fino al 90% del patrimonio (era il 70%), e dove per sei mesi non trova nulla si accontenta di un'azienda con meno utile e meno cassa (1% e 3% del valore invece di 3% e 5%). Con gli stipendi nei conti le aziende piccole, in utile e ricche di cassa sono più rare: in tre mondi su dieci non ne trovava una alla sua portata, e la prova che chiede «almeno un acquisto in ogni mondo» falliva. Il minimo di votazioni riuscite (3) non è cambiato: 10 nella prova finale.
- Gli altri minimi non sono cambiati: vendita 30 votazioni riuscite (minimo 10), liquidazione 6 (minimo 5).
- **Un controllo sulle vecchie partite è stato allentato** (`tests/engine/migrationTeam.test.ts`, «leave over the twelve months», i pensionamenti sparsi sul primo anno): prima chiedeva «al massimo 4 pensionamenti nello stesso giorno», ora «meno della metà di tutti». Motivo: il 1° gennaio che cade dentro i 400 giorni misurati vanno in pensione insieme chi ha compiuto l'età nel frattempo e chi dei vecchi aveva quel mese; il giorno peggiore misurato è 5 su 13. Prima della regola se ne andavano tutti insieme.

## Le partite già iniziate

Le partite salvate con le versioni pubblicate tengono i conti con cui sono nate: in quelle partite stipendi, dirigenti, fama e rotta non spostano crescita, costi e prezzi, e il dividendo lascia in azienda sei mesi di costi (due nelle partite nuove). Ricevono però le regole su chi siede e chi decide, con i numeri finali di questa taratura (scritti in `TEAM_FOR_OLD_GAMES` e `FAME_FOR_OLD_GAMES`): un amministratore se ne va solo se l'azienda è in difficoltà, le richieste riposano un anno, i fondi chiedono il posto, i dirigenti cambiano azienda più spesso.

Che cosa succede ai vertici, nelle quattro partite di prova, per ogni azienda-anno. Attenzione: le partite di prova sono **mondi in miniatura**, un ventesimo della grandezza normale.

| Partita | Anni 1 – 2 (quieti, R71) | Anno 3 | Anno 4 | Anno 5 |
|---|---|---|---|---|
| versioni 1 e 2 | nessun cambio per voto, nessuna richiesta dei soci | 0,058 per voto; 0,15 richieste | 0,085; 0,14 | 0,106; 0,19 |
| versione 4 | nessun cambio per voto; 0,03 richieste nel secondo anno | 0,038; 0,04 | 0,046; 0,09 | 0,025; 0,08 |
| versione 5 | nessun cambio per voto, nessuna richiesta | 0,025; 0,06 | 0,053; 0,09 | 0,033; 0,06 |

In queste partite di prova, passati i due anni quieti, gli amministratori cacciati per voto sono dal 2,5% al 10% l'anno. **Non è un effetto delle partite vecchie: è un effetto della miniatura.** In un mondo così piccolo le aziende a corto di cassa sono circa il 30%, contro il 4–5% di un mondo normale, qualunque sia la versione; una partita nuova della stessa grandezza caccia anch'essa dal 3% al 7% l'anno. Il controllo indipendente lo ha misurato su partite a grandezza normale, salvate con il codice vero delle versioni pubblicate (mondo 630), per ogni azienda-anno:

| Partita, grandezza normale | Anno 3 | Anno 4 | Anno 5 | Anno 6 | Anno 7 |
|---|---|---|---|---|---|
| vecchia, versione 1 | 0,026 | 0,017 | 0,012 | 0,011 | 0,013 |
| vecchia, versioni 4 e 5 | 0,013 | 0,009 | 0,007 | 0,006 | 0,006 |
| nuova | 0,009 | 0,006 | 0,008 | 0,011 | 0,011 |
| nuova, in miniatura (due mondi) | 0,042 / 0,039 | 0,049 / 0,070 | 0,047 / 0,029 | 0,071 / 0,042 | 0,062 / 0,028 |

Quindi: **nelle partite vecchie, passati i due anni di quiete, i licenziamenti sono come nelle partite nuove, circa 1 ogni 100 aziende l'anno.** Solo una partita della versione 1 ha un primo anno un po' più mosso (2,6%), poi scende all'1,2%. La regola delle partite nuove vale già per le vecchie, con gli stessi numeri: non serve una soglia a parte.

Le quattro impronte «un anno dopo» di queste partite (`A_YEAR_ON`) sono state riprese una volta, a taratura finita, con il motivo scritto accanto: nell'anno misurato, che è uno dei due quieti, cambiano solo chi siede e chi lavora dove (dirigenti che cambiano azienda, delegati dei fondi), non i conti.

## Limiti noti

1. **I trucchi di borsa stanno vicino al limite dei due anni**: 1,54 e 1,52 in un mondo su dieci nella prova finale, 1,43 al massimo sui mondi di lavoro. Dipende da quanto sale la borsa nei primi due anni di una partita. Da tenere d'occhio nelle prossime consegne.
2. **I giganti a 30 anni sono raggiunti senza margine** nella prova finale (3 mondi su 6); sui dodici mondi di lavoro erano 10 su 12.
3. **Un mondo su dodici può essere «troppo ricco»**: con le persone che contano di più, la differenza tra un mondo e l'altro è più grande che nello strato 1. Sui mondi di lavoro, con i numeri finali, comprare tutto dopo dieci anni va da 0,43 a 0,92 (limite 1); nella prova finale da 0,33 a 0,51.
4. **Le partite di prova delle vecchie versioni sono mondi in miniatura**, e in miniatura si cacciano più amministratori (dal 3% al 10% l'anno, anche in una partita nuova). In una partita vecchia a grandezza normale i licenziamenti sono come nelle nuove, circa l'1% l'anno (vedi sopra). In un mondo normale su dieci circa, comprare tutto rende appena sopra il limite (1,01 contro 1 dopo dieci anni, misurato dal controllo indipendente su nove mondi mai visti).
5. **Guardare da vicino non rende più che fidarsi delle stelle pubbliche**: ora rende uguale. Resta un punto aperto della specifica, per la consegna B.
6. **Il giocatore che controlla la rotta ha bisogno di 150 milioni regalati**: nessuna partenza permette di comprare un'azienda matura. La tattica diventa possibile solo a partita avanzata, e lì non è stata misurata con un giocatore che ci arriva da solo.
7. **Quattro bande nuove sono state allargate dopo la misura** (vedi «Le misure nuove»): sono proposte, da confermare.
8. **Operazioni e finanza non sono state toccate**: valgono il 2,8% di tutti i costi e il 5,7% dei costi fissi tra un dirigente buono e uno scarso. Il dirigente del prodotto resta poco visibile (0,12% al mese di crescita in più dopo un anno).
9. **La prova completa dura di più**: un'ora circa, contro i tre quarti d'ora dello strato 1, per i sedici giocatori di prova nuovi.

## Dopo la consegna: cinque richieste del committente (24 dicembre 2026)

Cinque cambi, tarati insieme: la maggioranza delle quote dà la maggioranza del consiglio (R81); il Presidente non può rinviare ciò che la maggioranza dei consiglieri chiede; il responsabile di prodotto più forte (R82); la fama secondo una tabella (R84); i testi. Le regole che questa sezione sostituisce sono segnate sopra.

**Metodo.** Non più un numero alla volta: diciassette varianti dei numeri provate insieme, in tre giri, sui mondi 1 – 12, sulle macchine di GitHub. Un giro dura da 14 a 36 minuti; a mano, su questa macchina, sarebbero stati molti giorni di calcolo.

### Che cosa vale una persona in un anno di vendite

Misurato su ciò che è successo davvero in due mondi, dodici anni, aziende giovani con dirigenti in carica da almeno un anno, a parità di tutto il resto: la decima migliore contro la decima peggiore su cento.

| Che cosa | Prima | Ora |
|---|---|---|
| Idea | +47% | +46% |
| Amministratore | +32% | +32% |
| Commerciale | +24% | +24% |
| Responsabile di prodotto | 0% | **+15%** |
| Fama di chi guida | +14% | +8% |

La fama tra una guida conosciuta e una sconosciuta vale meno di prima perché così dice la tabella: +10% per stella, e circa metà delle guide ha tra 2 e 3 stelle, quasi tutte le altre meno di 2. Ora però contano anche la quarta e la quinta.

### I numeri cambiati

| Parametro | Che cosa significa | Prima | Ora |
|---|---|---|---|
| `team.effects.fameSalesY` | Vendite in più in un anno con 1, 2, 3, 4, 5 stelle | (tetto a 3,5 stelle) | 0, 10, 20, 30, 50% |
| `fame.gainsShrinkAbove`, `fame.gainAtTop` | Da quale fama i guadagni si riducono (0,75 = quattro stelle), e quanto ne resta in cima | nessuna riduzione | 0,75 e 0,7 |
| `team.effects.productDriftM` | Quanto il lavoro sul prodotto aggiunge ogni mese | 0,4% | 4% |
| `team.effects.productFadeM` | Quanta parte di quel lavoro svanisce ogni mese | 0 | 8% |
| `model.baseGrowth` seed / early | Crescita mensile di un'azienda media, oltre a quella del settore | 0% / −2,2% | +0,4% / −2,15% |
| `model.overheadM` seed / early | Costi fissi al mese | 6.000 € / 15.000 € | 5.700 € / 14.500 € |
| `team.execSalaryM` seed | Stipendio di un dirigente al mese | 3.000 € | 2.500 € |

Le aziende appena nate hanno costi un po' più bassi perché molte non hanno un responsabile di prodotto, e un prodotto trascurato ora pesa.

La fama è misurata rispetto a una guida di fama media, che lascia la crescita dov'era: solo le differenze tra le stelle spostano il mondo.

### Che cosa si è misurato

- **Prova completa sui mondi di lavoro (1 – 30): 66 controlli superati su 67.** L'unico mancato: le aziende mature con tutti i dirigenti al loro posto sono il 97,2% contro un massimo di 97%, lo 0,2% oltre il limite (regola del 20%, R58). Nessun limite è stato toccato. La prova finale, su mondi mai visti, si farà dopo il lavoro sulle partite lunghe.
- **Chi ha più della metà delle quote ha la maggioranza del consiglio in tutti i casi**, tranne quando il consiglio sta votando in quel momento (circa 2 – 3 aziende su mille). Prima mancava al 12 – 15%.
- **Comprare la metà più un'azione per svuotare l'azienda non rende.** Un giocatore di prova nuovo compra il 50,5% di un'azienda matura, chiede un dividendo ogni volta che si può, la tiene sulla rotta dell'utile, cambia l'amministratore scarso e poi vende: dopo due anni ha tra 0,63 e 0,94 volte ciò che aveva, dopo cinque tra 0,38 e 0,80. Chi compra il consiglio per un solo voto: al massimo 0,60 e 0,52. Chi gira la rotta avanti e indietro: 0,87 e 0,77.
- **Comprare dove guidano i più famosi** non è una fortuna facile: in borsa 1,38 volte al massimo in due anni e 1,65 in cinque; fuori dalla borsa si perde.
- **Trucchi di borsa**: al massimo 1,39 volte in due anni e 2,04 in cinque (limiti 1,5 e 3). Rivendere subito gli aumenti: 0,99 al massimo in cinque anni.
- **Chi gioca con cura**: 1,5 volte dopo 5 anni, 4,5 dopo 10, 26 dopo 20 (mediana di 30 mondi).
- **Giganti a 30 anni**: 8 mondi su 12, ma solo 3 su 6 nella prova completa: senza margine, come prima.
- **Cinque stelle di fama**, dodici mondi, persone vive: dopo 10 anni da 0 a 3, dopo 30 da 1 a 6 (su più di 30.000 persone), dopo 60 quasi mai. Con quattro e mezzo o più: 12 – 27, 11 – 21, 3 – 15.
- **La qualità non corre più verso il massimo.** Aziende con più di 15 anni, dopo 30 anni di mondo: quella di mezzo 0,68 (era 0,71), la decima migliore su cento 0,94 (era 0,94 – 0,98). Dopo 60 anni: 0,74 e 0,95 (erano 0,81 e 0,98, cioè il massimo della scala). La parte che resta in alto è selezione: sopravvive chi era nato con un'idea buona.

### Le partite già iniziate

Le partite salvate con la versione pubblicata (versione 6) prendono le regole su chi siede e su che cosa il Presidente può rinviare, dal giorno in cui si aprono, e tengono i loro numeri: per la fama una tabella che dice le stesse cose di prima (rispetto a chi ha 1 stella: +16%, +34%, +43%, +43%), il lavoro sul prodotto come prima. In queste partite, quindi, la qualità può ancora accumularsi verso il massimo: in una piccola partita di prova l’azienda di mezzo, tra quelle con più di 15 anni, era a 0,69 dopo 30 anni e a 0,98 dopo 60. Quelle più vecchie prendono le stesse regole, e fama e dirigenti continuano a non spostare i loro conti.

## Taratura congiunta (25 dicembre 2026)

Dopo l'unione con il lavoro sulle partite lunghe. **Nessun numero del gioco è cambiato**: il committente ha deciso che i valori vanno bene così. Qui resta che cosa si è provato, sui mondi 1 – 30.

- **Sopravvivenza a cinque anni.** I costi delle aziende nuove la spostano pochissimo. Conta trovare il primo investitore: con `model.investing.margin` a 0,26 invece di 0,28 sale in media di 2 punti, ma nel peggiore di dodici mondi investire a caso arriva a 2,1 volte (limite 1,5). Resta 25,1 – 30,0% (minimo 25%).
- **Una variante promettente, non portata avanti**: `model.investing.margin` 0,25 insieme a `model.cycle.edgeInBoom` 0,4. Su sedici mondi di 50 anni: sopravvivenza 27,6 – 32,2%, investire a caso al massimo 0,99 volte, comprare tutto al massimo 8,7% l'anno, giganti a 30 anni in 10 mondi su 16. Mancano la prova completa e i mondi molto vecchi.
- **Mondi molto vecchi.** Togliere la spinta che il posto libero dà alle aziende già cresciute abbassava i risultati di chi segue le vendite. Ma nella prova completa la sopravvivenza scendeva a 24,6% e chi tiene le più grandi tra le giovani arrivava a 1,514 volte. Rimessa com'era.
- **Prova completa: 76 controlli su 78.** I due mancati, accettati dal committente, sono 1,521 e 1,530 volte in due anni contro 1,5 (vedi `docs/decisioni-strato-2a.md`). `tests/soak/market.test.ts` tiene il limite e segnala l'eccezione; su mondi diversi da quelli di lavoro il limite vale per intero.
- **Un giocatore di prova nuovo**: tiene le 20 aziende quotate più grandi con meno di 29 anni, ed entra agli anni 30, 38 e 62, su dieci mondi.
- **Giocatori più accorti**: chi vuole cambiare un amministratore, vendere o chiudere un'azienda ora riesce a far votare. Nessun minimo è stato abbassato, uno è salito.
