# Calibrazione dell'economia — Strato 4, terza consegna: «Eredità»

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/estate.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per l'eredità, le prove `estates`, `threeDeaths`, `twins` e `dynasties` in `tests/soak`.

## In breve

- **La tassa è quella che hai scelto**: niente fino a 1 milione per ogni erede, il 5% su quello che riceve in più.
- **Chi continua resta quasi sempre al comando**, se chi c'era prima aveva almeno il 70% dell'azienda.
- **Morire non fa guadagnare a chi continua.** Chi si gioca, dopo cent'anni, ha 0,54 – 0,65 volte quello che avrebbe se nessuno fosse mai morto.
- **Nessuno dei 12 trucchi provati rende.**
- **Una famiglia che non fa niente non si rimpicciolisce più.** È il prezzo di una tassa leggera, e l'hai accettato.
- **La prova finale su mondi mai visti è ancora da fare.** I numeri qui sotto vengono dai mondi 1 – 30.

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Tassa | 10, 20 e 30% a scaglioni, su tutta l'eredità | 5%* sopra 1 milione*, per ogni erede | la tua scelta |
| Quanto non paga | al massimo 3 milioni in tutto | 1 milione* per ognuno, senza un massimo | come nella legge italiana |
| Donazioni | si sommavano a tutta l'eredità | si sommano a quello che riceve la stessa persona, per 10 anni* | lo stesso |
| Quello che lasci ritirandoti | contava da solo | si somma a quello che lasci morendo | altrimenti il milione valeva due volte |
| Debiti di chi si è ritirato e poi muore | chiesti quasi tutti a uno solo | chiesti a chi ha ricevuto qualcosa da lui, ognuno per la sua parte | uno pagava per tutti |
| Chi compra quando devi vendere in fretta | anche i parenti, a metà prezzo | solo gli altri | le quote restavano in casa |

**Lasciati come erano**: cinque rate*, l'anno di attesa fra un patto e l'altro, dieci anni di spese* per chi si ritira.

## Chi continua resta al comando?

Chi muore ha quasi tutto in quote, e in cassa solo il 4%. Lascia tutto a un figlio, che fa quello che consiglia la pagina. Trenta mondi: quante volte su 100 comanda ancora dopo 5 e dopo 10 anni.

| Quota che aveva | Azienda da 20 – 100 milioni | Senza tassa | Da 200 milioni a 1,5 miliardi | Senza tassa |
|---|---|---|---|---|
| 55% | 47 e 30 | 53 e 37 | 47 e 23 | 47 e 30 |
| 70% | 100 e 97 | 100 e 93 | 100 e 100 | 100 e 100 |
| 90% | 100 e 100 | 100 e 97 | 100 e 100 | 100 e 100 |

- **Con il 55% il comando si perde quasi sempre per gli aumenti di capitale.** La tassa pesa al massimo per 7 casi su 100.
- **Con le prime regole, dopo 5 anni, chi aveva il 70% di una grande azienda lo perdeva 47 volte su 100.**
- **Vendere in fretta non serve mai, se segui la pagina.** Chi non fa niente vende in fretta qualche quota 47 volte su 100 con un'azienda piccola, 23 con una media, mai con una grande.
- **Con un quarto in contanti** nessuno vende niente.
- **Aziende piccole, da 3 a 10 milioni**: chi segue la pagina perde il comando in un mondo su 30, e in altri due l'azienda fallisce. Abbiamo guardato i tre casi: quelle aziende cominciavano a perdere soldi da sole.
- **Un bambino di dieci anni non fallisce mai**, e resta al comando in tutti i mondi.
- **Se dividi un'azienda a metà, o lasci fare alla regola**, dal primo giorno non comanda nessuno: 30 mondi su 30.

## Morire conviene?

**Tre morti in 66 anni**, contro un fondatore che non muore e lascia la guida a un altro il primo giorno. Tutto a un figlio ogni volta. Trenta mondi: la famiglia ha **0,62** volte quello che avrebbe. Il valore vero sta quasi di sicuro fra 0,43 e 2,05: è sotto uno, ma trenta mondi non bastano a dirlo con certezza. Con le prime regole era 0,15.

**Cent'anni**, dieci mondi. Fra parentesi il mondo peggiore e il migliore. Il confronto è con una vita sola che fa le stesse cose.

| Chi | Chi si gioca | Tutta la famiglia |
|---|---|---|
| Investe, tutto a un figlio | 0,65 (0,34 – 1,35) | 0,65 (0,34 – 1,35) |
| Investe, a tutti in parti uguali | 0,17 (0,10 – 0,66) | 2,67 (0,67 – 7,41) |
| Fonda, tutto a un figlio | 0,54 (0,26 – 1,07) | 0,54 (0,26 – 1,07) |
| Fonda, a tutti in parti uguali | 0,14 (0,08 – 0,27) | 1,63 (0,49 – 17,48) |

- **Una famiglia numerosa insieme può avere più di uno solo**, ma non è roba di chi si gioca. I parenti non vendono mai quello che ricevono, e le aziende giovani tenute per sempre valgono molto di più.
- **Chi si ritira a 60 anni ogni volta, e fonda da capo**, ha una famiglia che insieme arriva a 2,43 volte una vita sola che fonda e poi tiene tutto. Chi si gioca ne ha 0,04. L'abbiamo accettato, e adesso si giudica chi si gioca.
- **Comprare aziende giovani e non venderle mai** rende come vendere dopo 20 anni, tre volte tanto dopo 40, ventisette dopo cento. Vale anche per chi non muore. Ci torneremo con il mondo reale.

### Una famiglia che non fa niente

Due figli, un po' di ogni azienda in borsa e basta. Quanto pesa nel mondo, contro quello che pesava dopo dieci anni:

| Dopo | La famiglia | Le stesse mani, senza mai morire |
|---|---|---|
| 50 anni | 1,21 | 1,21 |
| 70 anni | 1,21 | 1,50 |
| 100 anni | 1,37 | 2,44 |

- **Con le prime regole scendeva a 0,74.** Con il 5% cresce poco invece di calare. Morire le costa ancora il 42% di quello che avrebbe, mondo per mondo.

## Trucchi provati

Lo stesso mondo e lo stesso giorno, vissuti due volte: con il trucco e senza. Trenta mondi. Conta il caso migliore: 1 vuol dire che non cambia niente.

| Che cosa si prova | Il caso migliore | Limite |
|---|---|---|
| Donare tutto il giorno prima di morire | 1,000 | 1,001 |
| Donare tutto e morire con una tassa ancora da pagare | 1,000 | 1,001 |
| Tutto a uno, che poi ne dà metà all'altro | 0,98 | 1 |
| Passare da chi hai sposato, e poi ai figli | 0,95 | 1 |
| Vivere da ricchi le ultime settimane e poi ritirarsi | 1,002 | 1,01 |
| Mettere tutto sotto cinque holding | la tassa cambia dello 0,1% | 1% |
| Un figlio di dieci anni che promette i suoi soldi ogni fine mese | nessun vantaggio | 1% |
| Ritirarsi per far vendere all'erede quello che tu non puoi vendere | mai riuscito | |
| Far vendere tutto all'erede | 0,99 | 1,001 |
| Ereditare e separarsi lo stesso mese | 1,000 | 1,001 |
| Prendersi il ramo migliore di un gruppo | 1,000 | 1,02 |
| Dare briciole a sei parenti per avere più posti in consiglio | nessun posto in più | |

- **Adottare per dividere la tassa non rende**: ogni erede in più fa risparmiare al massimo € 50.000, e a lui deve andare un milione. I figli sono al massimo sei*. È un conto, non una prova.
- **Lo stesso denaro che passa da due persone ha il milione due volte.** Lo lasciamo: è così anche nella realtà, e vale € 50.000.
- **Ricaricare la partita prima della morte non cambia niente**: stesso giorno, stesse cifre.

### Chi sposa sempre persone molto anziane

- **Sembrava guadagnarci**: dopo 50 anni aveva 1,22 volte una famiglia normale. Abbiamo guardato mondo per mondo.
- **Non sono i matrimoni.** Dopo 40 anni, prima che muoia chiunque, ha quanto chi si sposa una volta sola e non ha figli.
- **È il lavoro dato ai figli.** Chi li mette nelle proprie aziende, dopo 40 anni, ha circa un quarto in meno. Se non dà loro un lavoro, ha lo stesso patrimonio di chi non ha figli. Lo sapevamo da «Famiglia»: riempire un'azienda di parenti non conviene.

## Quanto rallenta

- **Velocità:** 1,01 volte il gioco pubblicato, su sei mondi. Il limite è 1,15.
- **Con la pagina Eredità aperta** il tempo correva fino a venti volte più piano. Adesso resta almeno all'86% della velocità normale.

## Errori trovati strada facendo

**Nel gioco, corretti:**

- Chi moriva con più debiti che beni faceva sparire anche le aziende, o i debiti. Adesso gli eredi ricevono tutt'e due, e devono al massimo quello che hanno ricevuto.
- Un bambino poteva promettere i suoi soldi a fine mese e non pagare mai la tassa.
- Quello che il testamento non diceva restava a chi era morto, e il salvataggio si rovinava.
- Con lo stesso testamento comandava una persona se morivi, e un'altra se ti ritiravi.
- Nel libro della famiglia la vita di chi c'era prima continuava in quella dell'erede.
- Chi si ritirava con troppi posti in consiglio rovinava il salvataggio. E i genitori di chi non ha figli non ereditavano l'uno dall'altra.

**Nelle nostre misure, rifatte:**

- Chi non muore restava a guidare l'azienda per 66 anni, mentre chi muore la lascia a un altro. Il confronto diceva quanto è bravo a guidare, non quanto costa morire.
- La famiglia che non fa niente si confrontava con quello che aveva all'inizio. Ma le aziende più grandi crescono più di tutto il resto: adesso si confronta con chi non muore mai.
- Chi dona e si ritira presto sembrava guadagnare molto. Erano i parenti, che non vendono mai: contro chi non vende mai ha 0,20.

## Che cosa resta fuori dai limiti

Da scrivere con la prova finale, sui mondi 1251 – 1280.
