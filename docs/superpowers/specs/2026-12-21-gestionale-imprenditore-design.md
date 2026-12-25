# Gestionale dell'imprenditore seriale — documento di progetto

Data: 21 dicembre 2026
Titolo del gioco: da decidere (cartella di lavoro: `venture-game`)

Legenda: **[Deciso]** = detto o approvato dal committente. **[Scelta mia]** = decisione del progettista, modificabile.

---

## 1. Intento

Un videogioco gestionale, simil realistico, che rappresenta la vita di una persona che vuole diventare un imprenditore di successo. Non la storia di una sola grande azienda in cui restare tutta la vita, ma una carriera fatta di molte realtà: aziende fondate, aziende in cui si entra come socio in fasi diverse e con quote più o meno grandi, ruoli ricoperti, uscite, e alla lunga una dinastia. **[Deciso]**

Perché: un gioco così non esiste. Il committente lo costruisce per sé, non per venderlo, e lo vuole di alto livello sotto ogni aspetto: profondità della simulazione, credibilità dei personaggi, cura dell'interfaccia, longevità. **[Deciso]**

Riferimenti di qualità: Crusader Kings 3 (mondo fatto di personaggi, creazione del personaggio, dinastie), Hearts of Iron 4 con la mod Millennium Dawn (economia profonda nel mondo reale di oggi), BitLife (scelta libera di ogni aspetto della vita del personaggio). La logica di gioco è diversa da tutti e tre. **[Deciso]**

Chi costruisce: il codice lo scrive interamente l'assistente. Il committente non è un programmatore: prova e approva. **[Deciso]**

## 2. Obiettivi, non-obiettivi, anti-obiettivi

### Obiettivi (gioco completo)

- Il protagonista è una persona, non un'azienda. Ciò che si accumula nel tempo è il suo patrimonio, le sue quote, i suoi ruoli, la sua reputazione, la sua famiglia. **[Deciso]**
- Un mondo di aziende generate dal gioco, ciascuna con il proprio ciclo di vita, in cui il giocatore può investire come socio nelle varie fasi. **[Deciso]**
- Il giocatore può fare in un'azienda solo ciò che il suo ruolo gli permette (vedi §5). **[Deciso]**
- Il peso nelle decisioni è realistico e proporzionale alla partecipazione. **[Deciso]**
- Due reputazioni distinte per tutti i personaggi: fama nel settore imprenditoriale (rispetto, soggezione) e popolarità pubblica (social, trattamento VIP). **[Deciso]**
- Creazione del personaggio completa (età, sesso, famiglia, istruzione, scuola…) e sviluppo di una dinastia sul modello delle grandi famiglie industriali. **[Deciso]**
- Più partite in parallelo con più salvataggi. **[Deciso]**
- Marchi, loghi e persone reali, per uso esclusivamente privato. **[Deciso]**

### Non-obiettivi

- Commercializzazione o distribuzione. **[Deciso]**
- Multigiocatore. **[Scelta mia]**
- Grafica 3D, mappe animate. **[Scelta mia]**
- Simulazione di dettaglio operativo minuto (singoli dipendenti, singoli prodotti a magazzino). La profondità sta nelle decisioni di capitale, governo societario e persone. **[Scelta mia]**

### Anti-obiettivi (il gioco è fallito anche se funziona)

- Un mondo fermo che aspetta il giocatore: le aziende devono vivere, crescere e morire da sole.
- Un foglio di calcolo senza storie: i numeri devono produrre eventi e personaggi che si ricordano.
- Poteri slegati dal ruolo: un piccolo socio che decide come un padrone.
- Scorciatoie che rendono il denaro infinito o il rischio assente. Nella realtà la maggior parte delle startup fallisce e pochi investimenti fanno la maggior parte del guadagno; qui deve valere lo stesso.
- Dati del mondo reale cuciti dentro il motore.

## 3. Vincoli

- Il committente prova il gioco aprendo un link nel browser, senza installare nulla. **[Scelta mia, conseguenza del fatto che non programma]**
- Ogni strato (vedi §6) deve essere giocabile e approvato prima di iniziare il successivo. **[Deciso]**
- Mondo reale separato dal motore come pacchetto di dati. Marchi e persone reali sono legittimi solo finché il gioco resta privato; se un giorno venisse condiviso, il pacchetto reale va sostituito con uno fittizio. I file dei loghi li fornisce il committente. **[Deciso]**
- Interfaccia in italiano; i testi stanno in un file separato per consentire altre lingue. **[Scelta mia]**
- Il lavoro va conservato in un deposito GitHub privato del committente: l'ambiente in cui viene scritto è temporaneo. Il committente non ha ancora un account; crearlo e collegarlo è il passo zero. Il link di prova deve avere un indirizzo stabile, perché i salvataggi sono legati all'indirizzo. **[Deciso]**
- Si gioca solo su computer. Nessun adattamento a tablet o telefono. **[Deciso]**
- **Il mondo finale è internazionale** (più paesi, più valute, decine di migliaia di aziende). Lo strato 1 resta sull'Italia, ma disposizione dei dati, formato dei salvataggi e prestazioni del motore vanno progettati fin da ora per quella scala: il motore deve reggere almeno 50.000 aziende e 100.000 persone senza cambi di struttura, e ogni importo porta la propria valuta. **[Deciso]**

## 4. Approcci considerati

1. **Gioco nel browser** — scelto. Il gioco è fatto quasi interamente di pannelli, tabelle, grafici, schede e finestre di decisione, che è ciò che la tecnologia web fa meglio. Il committente apre un link; l'assistente può aprire e verificare il gioco prima di consegnarlo; in futuro si può impacchettare come programma da desktop senza riscriverlo. Limite: inadatto a 3D e mappe animate, che non sono il cuore.
2. **Motore per videogiochi (Godot/Unity)** — scartato. Migliore resa grafica, ma il committente dovrebbe installare e avviare il motore a ogni prova, l'assistente non potrebbe vedere il risultato, e le interfacce dense di dati sono lente da costruire.
3. **Prima solo la simulazione, senza interfaccia** — scartato come strada, tenuto come principio. Lascerebbe il committente per mesi senza nulla da provare.

Il committente ha delegato le scelte tecniche; la scelta è la 1, con il motore di simulazione separato dall'interfaccia (dal punto 3).

## 5. Il gioco completo, a grandi linee

### Tempo
Tempo continuo con pausa e più velocità, come nei riferimenti. **[Scelta mia, dichiarata e non contestata]**

### Ruoli e poteri **[Deciso, salvo dove indicato]**

| Ruolo | Cosa fa | Tempo richiesto | Cumulabile |
|---|---|---|---|
| Socio | Vota in assemblea in proporzione alla quota | Quasi nullo | Sì |
| Consigliere (CdA) | Vota in consiglio su strategia, nomine, operazioni straordinarie | Basso | Sì |
| Presidente | Guida il consiglio, rappresenta la società, pochi compiti quotidiani | Basso | Sì |
| C-level (CFO, COO…) | Decisioni operative del proprio ambito, e solo quelle | Alto | Con forte penalità |
| CEO / fondatore operativo | Gestione complessiva | Molto alto | Con forte penalità |

- Il giocatore può fondare da zero e scegliere se gestire in prima persona o assumere un management. **[Deciso]**
- **Il tempo è una risorsa scarsa**: i ruoli operativi consumano tempo e attenzione; accumularne troppi peggiora i risultati di tutti. **[Scelta mia, approvata]**
- Quota e poltrona sono separate: un posto in CdA si ottiene per quota, per accordo tra soci o per nomina. **[Scelta mia, non contestata]**
- Fama e presidenze si alimentano: un nome rispettato viene chiamato a presiedere anche dove non ha investito. **[Scelta mia, non contestata]**

### Reputazione **[Deciso]**
- Fama nel settore: cambia come gli altri trattano il personaggio in trattative e consigli; crea soggezione e rispetto.
- Popolarità pubblica: notorietà da personaggio, in stile social e VIP.
Valgono per tutti i personaggi del mondo, non solo per il giocatore.

### Personaggio e dinastia **[Deciso, salvo dove indicato]**
- Creazione libera: età, sesso, famiglia d'origine, istruzione, scuola, patrimonio. Ogni scelta ha conseguenze (capitale, contatti, competenze).
- Sistema a punti che dichiara la difficoltà della partenza, come in CK3. **[Scelta mia, non contestata]**
- **Fama di partenza.** **[Deciso, 24 dicembre 2026]** La creazione del personaggio stabilisce anche la fama iniziale, secondo la famiglia d'origine: chi nasce in una famiglia famosa parte in vantaggio, chi è sconosciuto parte da una stella. Più avanti la fama potrà venire anche dai social (strato 5). La fama porta clienti con la stessa tabella per tutti (progetto dello strato 2, §10).
- **Famiglie e personaggi.** **[Deciso, 24 dicembre 2026]** Struttura delle famiglie, passaggi generazionali e modo di vedere i personaggi prendono spunto da Crusader Kings 3; alla morte si continua come figlio.
- Matrimonio, figli, loro educazione, successione, passaggio delle quote. Alla morte del personaggio la partita prosegue con l'erede.
- Anche le grandi famiglie del mondo funzionano così: ci si può alleare, imparentare, scontrare.

### Salvataggi
Fino a 10 partite parallele, ciascuna con 1 salvataggio automatico e 5 manuali, più esportazione e importazione di una partita come file. **[Scelta mia su richiesta del committente, approvata]**

## 6. Ordine dei lavori **[Deciso]**

1. **Mondo vivo e investitore** (dettagliato in §7)
2. **Fondatore e ruoli**: fondare da zero, CdA, Presidente, C-level, tempo come risorsa scarsa.
3. **Personaggi**: tratti, rapporti, creazione completa del personaggio, fama nel settore e soggezione.
4. **Dinastia**: famiglia, eredi, successione.
5. **Popolarità pubblica**: media, social, trattamento VIP.
6. **Mondo reale e rifinitura**: pacchetto di aziende, marchi e persone reali; cura grafica.

**Strato 6, indicazioni del committente (22 dicembre 2026) [Deciso]:** reali le aziende quotate con valore di borsa sopra il miliardo (circa 5.500 nel mondo), con nome e logo veri, e i 100 maggiori investitori e proprietari del mondo; inventate tutte le altre aziende e persone, con nomi e loghi che prendono spunto da quelli veri. I dati e i loghi reali li raccoglie l'assistente. Il pacchetto reale non va mai nel deposito pubblico: dove conservarlo si decide all'inizio dello strato 6. Lo strumento per creare il logo delle proprie aziende è anticipato allo strato 2.

**Il mondo si sceglie prima della partita [Deciso, 24 dicembre 2026]:** il file del mondo reale si carica in un passo a parte, prima di creare la partita. Fino allo strato 5 dà solo nomi, loghi e persone; nello strato 6 le società reali nascono alla creazione del mondo con i loro valori reali (ricavi, utile, dipendenti, valore di borsa, anno di fondazione, proprietari). Il file li conserva già da ora, dove si trovano.

**Banche e assicurazioni [Deciso, 24 dicembre 2026]:** nello strato 6 il settore «Fintech e servizi finanziari» si divide in due, Fintech e Banche e assicurazioni, con conti propri (depositi, interessi, premi). Fino ad allora le banche reali del file stanno in Fintech.

Ogni strato successivo avrà il proprio documento di progetto. Fino allo strato 6 il gioco usa un pacchetto di dati fittizio ma verosimile.

### Fondamenta da predisporre fin dallo strato 1
Per non rifare tutto più avanti, già nel primo strato:
- ogni persona ha data di nascita, sesso, famiglia di appartenenza, patrimonio personale; invecchia; i personaggi del mondo possono morire e vengono sostituiti nei loro incarichi in modo semplice;
- il legame persona–azienda è registrato come «incarico» con un tipo (socio, consigliere, presidente, C-level, CEO), anche se nello strato 1 il giocatore usa solo «socio»;
- ogni persona ha due valori di reputazione (settore, pubblico) presenti nei dati ma non ancora usati;
- luogo e valuta sono campi dei dati, anche se si parte con un solo mercato.

## 7. Strato 1 — Mondo vivo e investitore (in dettaglio)

Tutto ciò che segue è **[Scelta mia]** entro i confini approvati, salvo diversa indicazione. Informazione imperfetta (§7.5 bis), poteri dei soci rilevanti (§7.5) e modo di vivere del giocatore (§7.5 ter) sono stati approvati espressamente dal committente.

### 7.1 Che cosa si gioca
Il giocatore è un investitore privato con un capitale iniziale in un mondo di aziende che vive da solo. Studia le aziende, entra nei loro aumenti di capitale, compra e vende quote, vota in assemblea con il peso della sua quota, incassa dividendi e uscite, e vede crescere o sparire il suo patrimonio. È una partita libera, senza condizione di vittoria: la misura è la classifica dei patrimoni.

Limiti dichiarati dello strato 1: il giocatore non fonda aziende, non siede in consiglio, non ricopre incarichi operativi, non invecchia fino a morire, non può indebitarsi. Può però arrivare a qualunque quota, anche di controllo, e farla pesare in assemblea (§7.5).

### 7.2 Il mondo
- **Un solo mercato all'inizio**: Italia, in euro.
- **Data di inizio**: 1 gennaio 2027, configurabile.
- **Settori** (circa 12, definiti nel pacchetto dati): per ciascuno dimensione del mercato, crescita, ciclicità, intensità di capitale, margini tipici, frequenza di nuove aziende.
- **Ciclo economico**: crescita generale, tassi d'interesse e umore degli investitori cambiano nel tempo e influenzano ricavi, valutazioni e disponibilità di capitali.
- **Scala**: alla partenza circa 2.000 aziende attive, 5.000 persone, 150 investitori. Un anno di gioco alla velocità massima deve richiedere pochi secondi.

### 7.3 Le aziende
Ogni azienda ha: settore, fase, data di fondazione, dipendenti, ricavi, costi, cassa, debito, qualità del prodotto, quota di mercato, libro soci, amministratore delegato.

- **Fasi**: idea, avvio, prima crescita, espansione, maturità, declino.
- **Ogni mese**: i ricavi evolvono in base a fase, settore, qualità, capacità di chi guida, ciclo economico e caso; i costi seguono; la cassa sale o scende.
- **Valutazione**: multiplo dei ricavi per le aziende in crescita, multiplo dei margini per le mature, corretti dall'umore del mercato.
- **Eventi del ciclo di vita**:
  - nascita di nuove aziende, con uno o più fondatori;
  - aumenti di capitale (dal primissimo ai successivi) con nuove quote, valutazione, investitore principale e diluizione dei soci esistenti;
  - acquisizione da parte di un'azienda più grande o di un fondo: i soci vengono liquidati in denaro;
  - quotazione in borsa: da quel momento le azioni hanno un prezzo giornaliero e si comprano e vendono liberamente;
  - dividendi per le aziende mature e in utile;
  - fallimento quando la cassa finisce e nessuno rifinanzia: le quote valgono zero.
- **Calibrazione**: la maggioranza delle nuove aziende fallisce entro pochi anni; poche crescono molto, e pochissime diventano enormi. I rendimenti devono risultare molto concentrati. *(Decisione del 22 dicembre 2026: scegliere bene e aspettare deve rendere molto, senza un tetto; restano vietati i trucchi meccanici.)*
- **Cicli dei settori** *(aggiunti il 22 dicembre 2026)*: ogni settore attraversa momenti che durano anni (boom, buon momento, normale, rallentamento, crisi), pubblici ma di durata incerta. Colpiscono molto le aziende piccole e poco le grandi, e spiegano buona parte di ciò che prima era caso.
- **Semplificazione dichiarata**: un solo tipo di quota (ordinaria). Quote privilegiate, patti parasociali e clausole di liquidazione sono rimandati.

### 7.4 Gli altri attori
Investitori gestiti dal gioco: privati facoltosi, fondi di venture capital, fondi di private equity, holding di famiglia, grandi aziende. Ognuno ha una disponibilità di capitale, fasi e settori preferiti, e decide se entrare, rilanciare, vendere e come votare in base al proprio interesse economico.

### 7.5 Che cosa può fare il giocatore
- **Studiare**: elenco delle aziende con filtri e ordinamenti; scheda di ogni azienda con andamento, conti, storia, libro soci, notizie.
- **Entrare in un aumento di capitale** aperto: indica la cifra; quanto gli viene assegnato dipende da quanta richiesta c'è. Esiste un taglio minimo.
- **Diritto di opzione**: se è già socio, può sottoscrivere la sua parte dei nuovi aumenti per non diluirsi.
- **Comprare e vendere quote di aziende non quotate**: fa un'offerta a un socio o mette in vendita le proprie; la controparte accetta o rifiuta in base al prezzo rispetto al valore che attribuisce.
- **Comprare e vendere azioni quotate** al prezzo del giorno.
- **Votare in assemblea**: quando un'azienda di cui è socio deve decidere su offerta di acquisizione, nuovo aumento di capitale, dividendo, cambio dell'amministratore delegato, liquidazione, riceve una richiesta con scadenza. Il voto pesa quanto la quota. Maggioranza semplice per le decisioni ordinarie, due terzi per le straordinarie. Se non vota, risulta astenuto.
- **Finanze personali**: liquidità, valore del portafoglio, patrimonio netto; spese di vita mensili; entrate da dividendi e vendite; imposta fissa su plusvalenze e dividendi (percentuale configurabile, 26% in partenza).

- **Mettere un punto all'ordine del giorno**: un socio con almeno il 10% può chiedere all'assemblea di votare su cambio dell'amministratore delegato, distribuzione di un dividendo, vendita o liquidazione dell'azienda. Così chi arriva a una quota rilevante o di controllo può farla pesare già nello strato 1, senza attendere i ruoli dello strato 2. Vale anche per gli investitori gestiti dal gioco. *(Nota del 22 dicembre 2026: per gli investitori gestiti dal gioco le proposte di cambio dell'amministratore, vendita e liquidazione sono rimandate allo strato 2, dove la nomina passa al consiglio.)*

### 7.5 bis Informazione imperfetta
Il giocatore non vede i numeri veri che determinano il destino di un'azienda.
- **Aziende non quotate**: sono pubblici settore, fase, età, fondatori, soci noti e notizie. Ricavi, cassa e margini sono visibili con precisione solo a chi è socio; per gli altri sono stime con un margine d'errore dichiarato.
- **Qualità del prodotto e capacità di chi guida** non sono mai mostrate come numero esatto: appaiono come giudizio approssimativo (per esempio da una a cinque stelle, con incertezza) che si affina col tempo e quando si diventa soci.
- **Aziende quotate**: conti pubblici ed esatti a ogni trimestre.
- Il motore tiene quindi separati i valori veri da ciò che ogni osservatore conosce. Anche gli investitori del gioco decidono su stime, non sulla verità.
- Approfondimenti a pagamento prima di investire (due diligence) sono rimandati a uno strato successivo.

### 7.5 ter Come vive il giocatore
- Ha un **tenore di vita** che fissa le spese mensili.
- Nelle partenze modesta e media ha anche un **reddito da lavoro** che copre le spese, così la partita non è un lento prosciugamento: nella media 4.000 € netti al mese, quanto costa il suo tenore di vita. Nella partenza grande vive del proprio capitale.
- Se la liquidità finisce deve vendere partecipazioni. Se non ha più nulla da vendere e non copre le spese, è **bancarotta personale** e la partita termina. È l'unica condizione di sconfitta dello strato 1.

### 7.6 Il personaggio nello strato 1
Nome, sesso, età, e una scelta fra tre partenze (capitale modesto, medio, grande) che fissa la difficoltà. La creazione completa arriva con lo strato 3.

### 7.7 Schermate

```
┌──────────────────────────────────────────────────────────────────────────┐
│ 14 mar 2029   ⏸ ▶ ▶▶ ▶▶▶    Liquidità € 412.000   Patrimonio € 3,1 mln  🔔3 │
├────────────┬─────────────────────────────────────────────────────────────┤
│ Panoramica │  PORTAFOGLIO                                                │
│ Portafoglio│  Azienda        Settore   Fase        Quota   Valore   +/-  │
│ Mercato    │  Lumen Srl      Energia   Espansione  4,2%    € 1,1M  +180% │
│ Operazioni │  Forno Zero     Alimentare Avvio      12,0%   € 240k   -20% │
│ Decisioni 2│  Kiro SpA ●     Software  Quotata     0,3%    € 610k   +35% │
│ Notizie    │  …                                                          │
│ Classifiche│─────────────────────────────────────────────────────────────│
│ Personaggio│  DA DECIDERE                                                │
│ Partite    │  Lumen Srl — offerta di acquisto da Enerfin: voto entro 9gg │
└────────────┴─────────────────────────────────────────────────────────────┘
```

- **Panoramica**: andamento del patrimonio, decisioni in attesa, ultime notizie rilevanti.
- **Portafoglio**: partecipazioni con valore e rendimento.
- **Mercato**: tutte le aziende, con filtri; da qui si apre la scheda azienda.
- **Operazioni**: aumenti di capitale aperti, offerte fatte e ricevute.
- **Decisioni**: votazioni in attesa.
- **Notizie**: cronaca del mondo (nascite, aumenti, acquisizioni, quotazioni, fallimenti).
- **Classifiche**: persone più ricche, aziende più grandi.
- **Personaggio**: dati e conti personali.
- **Partite**: nuova partita, carica, salva, esporta, importa.

Il gioco va in pausa da solo quando arriva una decisione che richiede il giocatore (impostazione disattivabile).

### 7.8 Salvataggi
Come in §5. Ogni salvataggio porta il numero di versione; quando il gioco viene aggiornato, i salvataggi precedenti vengono convertiti. I salvataggi devono sopravvivere alla chiusura del browser e agli aggiornamenti del gioco sullo stesso link.

### 7.9 Quando lo strato 1 è finito
- Si può creare una partita, giocare almeno 30 anni di gioco, salvare, chiudere, riaprire e continuare.
- Lasciato andare da solo per 50 anni, il mondo resta credibile: il numero di aziende non esplode e non si azzera, nascono e muoiono aziende in ogni periodo, i patrimoni non diventano assurdi, i libri soci sommano sempre al 100%, il denaro non compare né scompare senza causa.
- Un giocatore che investe a caso in aziende giovani in media perde; chi sceglie bene può arricchirsi, ma non in modo garantito.
- Tutte le azioni di §7.5 funzionano e hanno effetti visibili.
- Il committente lo ha provato e approvato.

## 8. Scelte tecniche **[Scelta mia, su delega]**

- Linguaggio TypeScript; interfaccia con React, costruita con Vite.
- **Motore di simulazione** come modulo a sé, senza alcuna dipendenza dall'interfaccia, eseguibile anche senza schermo.
- **Casualità riproducibile**: a parità di seme iniziale e di azioni, il mondo evolve in modo identico. Serve per le prove automatiche e per riprodurre i difetti.
- La simulazione gira in un processo separato dall'interfaccia (Web Worker), così lo schermo non si blocca.
- Passo di simulazione: un giorno. Conti aziendali aggiornati ogni mese; prezzi di borsa ogni giorno.
- **Pacchetto dati** in file separati (settori, nomi, parametri, aziende e persone iniziali), con controllo di validità al caricamento.
- Salvataggi nella memoria locale del browser (IndexedDB), compressi, con versione e conversione.
- Prove automatiche: prove del motore; prove di lunga durata che fanno scorrere decenni e controllano le condizioni di §7.9; prove dell'interfaccia in un browser reale.
- Impacchettamento come programma da desktop: rimandato, senza ostacoli previsti.

## 9. Lasciato a chi costruisce

- Le formule precise di crescita, costi, valutazione e la loro taratura, purché rispettino §7.3 e §7.9.
- La logica con cui gli investitori del gioco decidono e votano, purché guidata dal loro interesse economico.
- L'elenco definitivo dei settori e i contenuti del pacchetto fittizio (nomi di aziende e persone verosimili, italiani).
- L'aspetto grafico dello strato 1: pulito, leggibile, denso di informazioni; la rifinitura estetica è dello strato 6.
- Dove pubblicare il link di prova, a condizione che i salvataggi persistano tra una visita e l'altra.
- Quanto spazio occupa un salvataggio, e se il limite di 10 partite × 6 salvataggi regge; in caso contrario segnalarlo.
