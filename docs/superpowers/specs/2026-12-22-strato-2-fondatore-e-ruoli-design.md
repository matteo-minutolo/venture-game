# Strato 2 — Fondatore e ruoli: documento di progetto

Data: 22 dicembre 2026
Documento generale: `2026-12-21-gestionale-imprenditore-design.md` (di seguito «progetto generale»). Dove i due documenti divergono sullo strato 2, vale questo.

Legenda: **[Deciso]** = detto o approvato dal committente. **[Scelta mia]** = decisione del progettista, modificabile.

---

## 1. Intento

Nello strato 1 il giocatore è soltanto socio: investe, compra e vende quote, vota. Lo strato 2 gli fa sentire la differenza tra **possedere** un'azienda e **guidarla**: può fondare da zero, gestire in prima persona o assumere un management, sedere nei consigli, presiedere, lavorare come dirigente per altri. **[Deciso]**

Perché: il protagonista del gioco è un imprenditore seriale, non un investitore. Senza questo strato manca metà del mestiere.

## 2. Obiettivi, non-obiettivi, anti-obiettivi

### Obiettivi

- Fondare un'azienda da zero e scegliere se guidarla o farla guidare. **[Deciso]**
- Incarichi ricopribili e cumulabili: socio, consigliere, Presidente, dirigente di primo livello, amministratore delegato. Ognuno dà i soli poteri del ruolo. **[Deciso]**
- Consiglio di amministrazione in ogni azienda con soci esterni. **[Deciso]**
- Il tempo è una risorsa scarsa: troppi incarichi operativi peggiorano i risultati di tutti. **[Deciso]**
- Lo sviluppo delle aziende del giocatore dipende **molto** da tre cose: la sua abilità, la sua fama (clienti e marketing) e l'abilità del management. **[Deciso]**
- Le stesse regole valgono per le aziende del mondo: anch'esse hanno consiglio, dirigenti, rotta. **[Scelta mia]**

### Non-obiettivi

- Gestione minuta: singoli dipendenti, listini, magazzino, prodotti uno per uno. **[Deciso nel progetto generale, confermato]**
- Debito bancario e obbligazioni. Restano fuori anche da questo strato. **[Scelta mia]**
- Creazione completa del personaggio, tratti, rapporti personali: strato 3. Famiglia ed eredi: strato 4. **[Deciso]**
- Popolarità pubblica (media, social): strato 5. Qui esiste solo la fama nel settore, in una prima versione. **[Scelta mia]**

### Anti-obiettivi

- Fondare come macchina da soldi: un'azienda fondata dal giocatore deve poter fallire come le altre, e la cassa aziendale non è il suo portafoglio.
- Poteri slegati dal ruolo: un responsabile finanziario che decide la strategia, un consigliere che gestisce.
- Due mondi con regole diverse: aziende del giocatore con consiglio e dirigenti, aziende del mondo senza.
- Imprevisti come lotteria: l'esito deve dipendere in modo leggibile da scelta, abilità e attenzione.
- Rompere ciò che lo strato 1 garantisce: mondo riproducibile, informazione imperfetta, nessuna scorciatoia, salvataggi vecchi che si aprono.

## 3. Vincoli

Valgono tutti i vincoli del progetto generale (§3) e le scelte tecniche dello strato 1 (§8): motore deterministico separato dall'interfaccia, ogni movimento di denaro registrato, somma del denaro costante, interfaccia che legge solo viste filtrate dall'informazione imperfetta, testi italiani in un file separato, pacchetto di dati separato dal motore.

In più:

- **I salvataggi pubblicati devono aprirsi.** Le partite salvate con le versioni pubblicate dello strato 1 si aprono nello strato 2: le aziende esistenti ricevono consiglio, dirigenti e rotta con valori predefiniti. **[Scelta mia]**
- **L'economia va ritarata.** Le prove lunghe dello strato 1 (statistiche del mondo, giocatori automatici, limiti alle scorciatoie) restano in vigore; i loro numeri bersaglio si confermano o si ridiscutono con il committente, non si allentano in silenzio. **[Scelta mia]**
- **Prestazioni.** I limiti dello strato 1 restano: a scala normale circa un secondo per anno simulato, a 50.000 aziende meno di 90 secondi. **[Scelta mia]**

## 4. Approcci considerati

1. **Estendere il modello delle aziende per tutti** — scelto. Rotta, dirigenti, consiglio, attenzione e fama entrano nella formula di crescita che già esiste e valgono per ogni azienda del mondo. Le votazioni del consiglio riusano il meccanismo delle votazioni dei soci. Il giocatore può così prendere un incarico in qualunque azienda con le stesse regole. Costo: il mondo cambia e va ritarato; i salvataggi vanno migrati.
2. **Uno strato solo per il giocatore** — scartato. Consiglio, dirigenti e imprevisti esisterebbero solo nelle aziende del giocatore. Più rapido e senza nuova taratura, ma crea due mondi con regole diverse, rende finti gli incarichi nelle aziende altrui e andrebbe rifatto allo strato 3.
3. **Simulazione operativa di dettaglio** (reparti, prodotti, clienti uno per uno) — scartato: è un non-obiettivo del progetto generale e sposterebbe il gioco lontano da capitale, governo e persone.

Il committente ha delegato la scelta del modo di costruire; la scelta è la 1.

## 5. Che cosa spinge un'azienda

Oggi la crescita di un'azienda dipende da qualità, bravura dell'amministratore, settore, clima e caso. Lo strato 2 aggiunge, per **tutte** le aziende:

| Fattore | Effetto | Per chi vale |
|---|---|---|
| Abilità di chi guida | Come oggi, ma ridotta se la sua attenzione è insufficiente (§9) | Tutte |
| Dirigenti di primo livello | Ognuno sposta la propria area con le sue stelle (§7) | Tutte |
| Rotta | Scambia crescita contro cassa (§6) | Tutte |
| Fama di chi guida e del Presidente | Più clienti, investitori meglio disposti, dirigenti migliori disponibili (§10) | Tutte |
| Caso | Resta: nessuna combinazione dà certezze | Tutte |

**Quanto pesano.** Per un'azienda giovane, abilità di chi guida, squadra e fama insieme devono poter spostare la crescita attesa più della qualità iniziale dell'idea: è ciò che il committente ha chiesto con «influenzato molto». **[Deciso il principio; numeri a chi costruisce, entro i limiti del §13]**

**Abilità del giocatore.** Parte modesta e cresce con l'esperienza: anni passati negli incarichi (di più in quelli operativi), successi e anche fallimenti, che insegnano ma costano fama. Cresce in fretta all'inizio e sempre più piano. Il giocatore vede la propria abilità in stelle esatte. **[Scelta mia, approvata]** Nello strato 3 il valore iniziale verrà dalla creazione del personaggio.

## 6. Che cosa decide l'amministratore delegato **[Proposta mia, approvata]**

Poche decisioni pesanti, ogni trimestre o quando succede qualcosa.

1. **La rotta.** Tre posizioni: *crescita* (brucia cassa, cresce più in fretta, rischia di più), *equilibrio*, *utile* (cresce meno, genera cassa e dividendi). Resta in vigore finché non si cambia. Cambiarla richiede il sì del consiglio, se c'è.
2. **La squadra.** Assume e licenzia i dirigenti di primo livello (§7).
3. **I soldi.** Propone quando aprire un aumento di capitale, di quanto e a quale prezzo, e se distribuire un dividendo. Decide il consiglio; dove la legge del gioco lo prevede, i soci.
4. **Le mosse straordinarie.** Propone di comprare un'altra azienda, di cercare un compratore, di quotarsi.
5. **Gli imprevisti.** Schede con due o tre scelte (§8).

Negli aumenti di capitale il prezzo proposto non è libero: gli investitori lo confrontano con la propria stima, come oggi. Un prezzo troppo alto fa fallire l'aumento; uno basso lo riempie ma diluisce di più.

## 7. I dirigenti di primo livello **[Proposta mia, approvata]**

Quattro posti: **finanza, operazioni, commerciale, prodotto**.

| Posto | Che cosa sposta |
|---|---|
| Finanza | Durata della cassa, prezzo spuntato negli aumenti di capitale |
| Operazioni | Costi e margine |
| Commerciale | Crescita del fatturato |
| Prodotto | Qualità dell'azienda nel tempo |

- Ogni dirigente è una persona del mondo, con stelle, stipendio a carico dell'azienda e a volte una quota.
- **Le stelle dei candidati sono stime**, con la stessa imprecisione dello strato 1; diventano più precise dopo che la persona ha lavorato nell'azienda.
- **Posto vuoto:** lo copre l'amministratore, con rendimento ridotto e un costo in attenzione. Un'azienda piccola parte con i posti vuoti: riempirli è una scelta, perché costano.
- **Mercato dei dirigenti:** i candidati disponibili dipendono da stadio, cassa e fama dell'azienda e di chi la guida. I migliori rifiutano aziende deboli.
- I dirigenti possono dimettersi, essere soffiati da un concorrente, invecchiare e morire, come le altre persone.
- Le aziende del mondo assumono e licenziano con regole semplici.

## 8. Gli imprevisti **[Proposta mia, approvata]**

Schede di decisione sul modello di Crusader Kings 3, rivolte a chi guida l'azienda.

- **Esempi:** il cliente principale minaccia di andarsene; un concorrente offre il doppio a un dirigente; un prodotto va storto; arriva un'offerta per l'azienda; un socio chiede di uscire; un'occasione di acquisto a sconto.
- **Ogni scheda** ha due o tre scelte, con costi e possibili esiti dichiarati in parole («probabile», «rischioso»), non in percentuali esatte.
- **L'esito** dipende dalla scelta, dall'abilità di chi decide, dal dirigente dell'area e dall'attenzione disponibile.
- **Scadenza:** 14 giorni, con il tempo che si ferma secondo le regole di pausa già esistenti. Senza risposta vale la scelta prudente.
- **Frequenza:** per un'azienda guidata dal giocatore, nell'ordine di due–quattro l'anno. **[Scelta mia]**
- **Nelle aziende del mondo** gli stessi fatti accadono senza scheda: decide chi le guida, e ne esce una notizia.
- **Catalogo iniziale:** almeno 20 imprevisti diversi, scritti nel pacchetto di dati e non nel motore. **[Scelta mia]**

## 9. Il tempo: l'attenzione **[Scelta mia, approvata]**

Ogni persona ha 100 punti di attenzione.

| Incarico | Attenzione |
|---|---|
| Socio | 0 |
| Consigliere | 5 |
| Presidente | 10 |
| Dirigente di primo livello | 50 |
| Amministratore delegato | 60 |
| Ogni posto di dirigente vuoto coperto dall'amministratore | +10 |

- **Guidare da soli:** un amministratore senza dirigenti arriva a 100 esatti (60 + 4 × 10): può guidare una startup senza squadra, ma non gli resta spazio per altro.
- **Oltre 100** tutti gli incarichi operativi di quella persona rendono peggio, in proporzione all'eccesso, e gli imprevisti finiscono male più spesso. Nessun divieto: è una scelta del giocatore.
- **Il gioco lo mostra prima** che il giocatore accetti un incarico: attenzione attuale, attenzione dopo, effetto previsto.
- Vale anche per le persone del mondo, che però non superano mai il limite di propria iniziativa.
- I numeri della tabella sono valori di partenza nel pacchetto di dati.

## 10. La fama nel settore: prima versione **[Scelta mia, approvata]**

Il progetto generale colloca la fama completa negli strati 3 e 5. Il committente vuole che pesi già qui sulle sue aziende, quindi lo strato 2 ne introduce una prima versione, da arricchire e non da rifare.

- **Che cos'è:** un valore per persona, già presente nei dati dallo strato 1 e finora inutilizzato.
- **Da che cosa nasce:** dai risultati. La alzano aziende portate a crescere, vendute bene o quotate, anni alla guida di aziende sane, patrimonio visibile in classifica. La abbassano fallimenti, cacciate, dimissioni in mezzo a una crisi. Con il tempo tende lentamente verso il centro.
- **Che cosa fa:** a un'azienda guidata o presieduta da una persona famosa porta più crescita del fatturato (clienti, marketing), investitori più disposti negli aumenti di capitale e candidati dirigenti migliori. A una persona famosa arrivano più offerte di incarico.
- **Quanto porta in clienti.** **[Deciso dal committente, 24 dicembre 2026]** Vendite in più in un anno per la fama di chi guida, rispetto a chi ha una stella: 1 stella 0%, 2 stelle +10%, 3 stelle +20%, 4 stelle +30%, 5 stelle +50%; in mezzo si sale con continuità. Vale per un'azienda giovane; per le grandi e mature pesa meno, come ogni altra qualità. Arrivare a cinque stelle deve essere molto difficile. Sostituisce il tetto a tre stelle e mezzo.
- **Come si vede:** in stelle, pubblica e uguale per tutti, sulla scheda di ogni persona e in una nuova classifica.
- **Limite dichiarato:** in questa versione la fama non cambia il comportamento degli altri in trattative e votazioni (soggezione): è lo strato 3.

## 11. Fondare un'azienda **[Proposta mia, approvata]**

1. Il giocatore sceglie **settore e nome** e versa il **capitale iniziale**, con un minimo per settore scritto nel pacchetto di dati.
2. L'azienda nasce allo stadio di **idea**. La qualità è nascosta: dipende dall'abilità del fondatore, dalla sua esperienza nel settore e dal caso. Il fondatore la vede in stelle con la precisione di chi sta dentro.
3. Il giocatore sceglie **chi la guida**: lui stesso, oppure uno tra alcuni candidati amministratori con stelle stimate e pretese diverse (stipendio, quota).
4. Il fondatore parte con il **100%**; può riservare una parte delle quote per i dirigenti. Poi raccoglie soldi come ogni azienda: gli investitori valutano con le regole esistenti.
5. **Dall'azienda al fondatore** passano solo stipendio (deciso dal consiglio, o dal fondatore finché è socio unico, entro un tetto legato alle dimensioni dell'azienda) e dividendi. Nessun prelievo libero di cassa.
6. **Chiudere:** il socio unico può liquidare; con altri soci serve il voto.

Non c'è limite al numero di aziende fondate: il limite è l'attenzione e il capitale.

## 11 bis. Loghi **[Deciso]**

- **Ogni azienda ha un logo.** Per le aziende inventate il gioco lo genera da solo, in modo riproducibile, a partire da nome e settore: forma, colori, iniziali o simbolo, con uno stile che prende spunto dai marchi veri del settore senza copiarne nessuno.
- **Maniere di settore.** Ogni settore ha da 2 a 4 maniere, cioè ricette tipiche dei loghi veri di quel mestiere: scudo con animale per le auto sportive, iniziali intrecciate per la moda, nome spesso e colorato per i supermercati, segno piatto sfumato per i programmi, nome sobrio o piccolo segno per la finanza, e così via. Una maniera indica stile, disposizione, forma, carattere, colori e genere di figura, e usa solo disegni già presenti: ricorda un mestiere, non un marchio preciso. Circa 7 aziende su 10 seguono una maniera del proprio settore, le altre scelgono liberamente, così gli elenchi restano vari; la stessa azienda ha sempre lo stesso logo. Nella descrizione a parole basta dire «da auto sportiva», «come una casa di moda» o «da supermercato». I filtri restano solo dove il risultato potrebbe essere scambiato per un marchio preciso.
- **Strumento di creazione** per le aziende fondate dal giocatore: sceglie forma di fondo, simbolo da un catalogo, iniziali o testo, carattere, due colori e disposizione, con anteprima; può anche partire da una proposta casuale e modificarla. Il logo si può cambiare in seguito dalla scheda dell'azienda.
- **Proposte da una descrizione.** **[Deciso, 24 dicembre 2026]** Il giocatore descrive il logo che vuole (settore, attività, nome, immagini, colori, stile) e il gioco gli propone più opzioni diverse, da scegliere, rifare o modificare con lo strumento. Funziona nel browser, senza servizi esterni: compone dal catalogo di simboli e dice quali parole non ha saputo usare. Da un'immagine caricata può prendere i colori.
- **Rifacimento chiesto dal committente. [Deciso, 24 dicembre 2026]** I primi loghi non piacciono: troppo uguali. Servono stili di disegno davvero diversi, più forme secondo lo stile, più elementi nello stesso logo e il colore di ogni singolo elemento modificabile. Prima si approvano gli stili su una tavola di esempi, poi si costruisce lo strumento.
- I loghi compaiono in elenco, scheda, portafoglio, notizie e classifiche.
- I loghi sono descritti da pochi dati (forma, simbolo, colori, testo), non da immagini: entrano nel salvataggio senza appesantirlo.
- I marchi reali arrivano con lo strato 6 e restano fuori da questo.

## 12. Il consiglio di amministrazione **[Proposta mia, approvata]**

- **Chi ce l'ha:** ogni azienda con almeno un socio esterno ai fondatori. Da 3 a 7 posti, in crescita con lo stadio.
- **Come si ottiene un posto:**
  - per quota: diritto a un posto ogni 15–20% posseduto;
  - come condizione di un investimento: chi guida un aumento di capitale può chiederlo, e anche il giocatore può chiederlo quando investe;
  - su nomina dei soci, come consigliere indipendente.
- **Posti protetti.** **[Deciso]** Il posto ottenuto come condizione di un investimento è legato a quell'investitore: gli altri soci non possono toglierglielo finché tiene almeno metà delle quote comprate in quell'aumento. Lo stesso vale per i posti di diritto per quota. Solo i posti rimanenti (indipendenti) sono nominati e revocati dall'assemblea a maggioranza. Se i diritti superano i posti, il consiglio si allarga fino a 7; oltre, hanno precedenza le quote maggiori. ~~Conseguenza voluta: dopo più aumenti di capitale gli investitori possono avere la maggioranza del consiglio anche se il fondatore ha ancora la maggioranza delle quote.~~ **Sostituita dal committente il 24 dicembre 2026: chi possiede più della metà delle quote deve poter controllare il consiglio.** Ha quindi diritto alla maggioranza dei posti (2 su 3, 3 su 4 o 5, 4 su 6 o 7); i posti protetti degli investitori restano, nella parte che avanza, con precedenza alle quote maggiori. Un fondatore con più della metà delle quote non può quindi essere sostituito contro la sua volontà. Può esserlo quando scende alla metà o sotto: per decisione degli investitori, se nessuno supera la metà, o di chi la supera al posto suo.
- **Prima di accettare un investimento** con richiesta di posto, il gioco mostra come cambierebbe il consiglio e chi ne avrebbe la maggioranza.
- **Come vota:** una testa, un voto.
- **Il Presidente** **[Deciso]** è eletto dal consiglio. Sceglie l'ordine dei punti, può rinviare un punto una sola volta, di una riunione (tre mesi), e in caso di parità il suo voto vale doppio. Non può rinviare un punto chiesto dalla maggioranza dei consiglieri, né la revoca dell'amministratore, né la propria.
- **Chi decide che cosa:**

| Chi | Decide |
|---|---|
| Soci in assemblea | Vendita dell'azienda, quotazione, chiusura, nomina e revoca dei consiglieri |
| Consiglio | Nomina e revoca dell'amministratore e suo compenso, rotta, apertura di un aumento di capitale, dividendi, acquisizioni |
| Amministratore | La gestione, dentro la rotta approvata |

  Rispetto allo strato 1 passano quindi dall'assemblea al consiglio: cambio dell'amministratore, dividendi, apertura degli aumenti di capitale. Il diritto dei soci con almeno il 10% di proporre una votazione resta, e vale per le materie dell'assemblea e per chiedere al consiglio di discutere un punto. **[Scelta mia]**
- **Per il giocatore:** le riunioni arrivano come schede di decisione, di norma una a trimestre per azienda più quelle straordinarie, con le regole di attesa e di pausa già in uso per le votazioni.
- **Il fondatore può essere cacciato:** quando gli investitori hanno la maggioranza del consiglio possono sostituire l'amministratore, anche se è il fondatore. Il giocatore resta socio.

## 13. Lavorare per gli altri **[Proposta mia, approvata]**

- Le aziende del mondo **offrono** al giocatore posti da dirigente, amministratore, consigliere o Presidente, in base ad abilità e fama. Ogni offerta dice stipendio, eventuale quota, attenzione richiesta.
- Il giocatore può **candidarsi** a un posto aperto; l'azienda risponde.
- Lo stipendio da incarichi si somma al reddito del personaggio e sostituisce lo stipendio generico dello strato 1 quando il giocatore ha un incarico operativo. **[Scelta mia]**
- **Poteri per ruolo:** il dirigente decide solo nella propria area (per esempio il responsabile finanziario propone gli aumenti di capitale e i dividendi, il commerciale risponde agli imprevisti sui clienti); il consigliere vota; il Presidente guida il consiglio.
- **Uscita:** dimissioni in qualunque momento, cacciata per voto del consiglio. Entrambe incidono sulla fama, in misura diversa secondo il momento.
- **Informazione:** chi ha un incarico in un'azienda la vede con la precisione di chi sta dentro, anche senza quote.

## 14. Che cosa non deve rompersi

- **Nessuna scorciatoia.** Si aggiungono alle prove lunghe giocatori automatici che: fondano aziende in serie; si pagano lo stipendio massimo e lasciano fallire; accumulano presidenze e posti in consiglio; fondano e rivendono subito; sfruttano un posto in consiglio o un cambio al vertice per muovere un prezzo. Valgono i limiti fissati alla fine dello strato 1 (decisioni R46–R58, elencate in `docs/decisioni-strato-1.md`), che sostituiscono il vecchio tetto di «8 volte il capitale»:
  - **Trucchi meccanici vietati.** Chi compra per rivendere subito non deve guadagnare: al massimo 1 volta il capitale. Chi sfrutta un evento o una formula (un voto, una nomina, uno stipendio, una fondazione ripetuta) resta entro 1,5 volte nei primi 2 anni ed entro 3 volte a 5 anni, **in ogni mondo provato**, non in mediana.
  - **Giocare con cura non ha tetto.** Leggere i segnali e aspettare deve rendere bene, e nessun limite superiore vale per chi sceglie e aspetta. Un fondatore attento deve poter fare meglio di un investitore attento (che a 20 anni ha in mediana almeno 8 volte il capitale), ma con più varianza: nei primi dieci anni alcune partite devono finire sotto il capitale di partenza. I numeri definitivi del fondatore si fissano con il committente dopo la prima taratura.
  - **Come si tara.** A pacchetti medi: una prova veloce tra una modifica e l'altra, una prova lunga completa per pacchetto sui mondi di lavoro, e alla fine una sola prova lunga su mondi mai visti. I mondi 401–430 sono già stati usati per lo strato 1: allo strato 2 servono mondi nuovi.
  - **Tolleranza del committente.** Nella prova finale un limite mancato per meno del 20% del suo valore è accettato e riferito al committente; da 20% in su si corregge. Errori di coerenza, blocchi, salvataggi che non si aprono e fughe di informazione non sono «limiti»: non sono mai accettati.
- **Informazione imperfetta.** Stelle dei candidati, qualità della propria azienda ed esiti degli imprevisti passano dallo stesso filtro dello strato 1. L'abilità altrui resta nascosta.
- **Mondo riproducibile.** Stesso numero del mondo, stesse scelte, stesso risultato.
- **Statistiche del mondo.** Mortalità delle aziende giovani, concentrazione dei guadagni e rendimenti degli investimenti a caso restano nei limiti dello strato 1.

### Le partite lunghissime **[Deciso dal committente, 24 dicembre 2026]**

Le regole entrano poco alla volta tra il trentesimo e il sessantesimo anno di gioco; prima non cambia nulla.

- **Limiti alla crescita.** La crescita di fondo dei mercati si spegne tra l'anno 50 e l'anno 100. Le aziende di un settore si dividono il posto che c'è, e i prodotti maturi invecchiano.
- **I giganti cadono.** Un'azienda matura con almeno 30 anni può essere superata, il giocatore compreso: segni pubblici, poi la caduta dopo 12–24 mesi. Chi la guiderà potrà reagire (consegna successiva).
- **Il denaro gira.** I molto ricchi spendono il 4% l'anno del denaro fermo oltre il milione, mai il giocatore. Le aziende mature con troppa cassa la distribuiscono.
- **Vecchie partite.** Sotto i trent'anni valgono come nuove; oltre, le regole entrano in trent'anni dal giorno dell'apertura.
- **Azioni divise.** Ogni 1° gennaio un'azione quotata sopra i 1.000 € si divide in dieci, quante volte serve; nessuno guadagna né perde.
- **Memoria.** Persone e aziende finite che non hanno contato vengono dimenticate; delle altre resta una scheda breve.

## 15. Schermate

- **Nuova: «Carriera».** Gli incarichi del giocatore, l'attenzione usata e libera, lo stipendio totale, abilità e fama con la loro storia, le offerte di incarico ricevute.
- **Nuova: «Fonda un'azienda».** Percorso in quattro passi (§11).
- **Scheda dell'azienda, parte nuova «Governo»:** consiglio e Presidente, amministratore e dirigenti con le stelle, rotta in vigore. Chi ha un ruolo operativo vi trova i propri comandi; chi non lo ha vede e basta.
- **Scheda della persona:** incarichi, fama, e per chi ha lavorato con il giocatore stelle più precise.
- **Decisioni:** alle votazioni dei soci si aggiungono riunioni del consiglio e imprevisti, distinti a colpo d'occhio.
- **Classifiche:** una nuova per fama.
- **Avvisi e pause:** offerte di incarico, imprevisti, riunioni, dimissioni di un dirigente, attenzione oltre il limite.

L'aspetto segue quello dello strato 1. I dettagli di disposizione sono lasciati a chi costruisce; il committente li giudica sulle consegne.

## 16. Consegne

Tre consegne giocabili, ognuna pubblicata sul link di prova. **[Scelta mia]**

- **A — Le aziende hanno una squadra.** Rotta, dirigenti, attenzione e fama per tutte le aziende del mondo; consiglio di amministrazione con le materie spostate; parte «Governo» nella scheda; nuova taratura. Il giocatore è ancora solo socio, ma può ottenere un posto in consiglio e votare lì.
- **B — Incarichi.** Schermata «Carriera», offerte e candidature, poteri per ruolo, presidenza, imprevisti, crescita dell'abilità.
- **C — Fondatore.** Loghi generati per tutte le aziende e strumento di creazione del logo; fondare da zero, scegliere chi guida, quote per i dirigenti, stipendio del fondatore, cacciata del fondatore, giocatori automatici contro le scorciatoie, taratura finale, istruzioni per il committente.

### Quando lo strato 2 è finito

1. Il giocatore fonda un'azienda, la guida, assume almeno un dirigente, raccoglie un aumento di capitale e ne perde o ne mantiene il controllo secondo i voti.
2. Il giocatore ricopre nello stesso momento un posto da amministratore, una presidenza e un posto in consiglio in tre aziende diverse, e il gioco mostra l'effetto sull'attenzione.
3. In ogni ruolo il giocatore può fare solo ciò che il ruolo permette, e l'interfaccia lo spiega.
4. Un fondatore in minoranza nel consiglio può essere sostituito.
5. Le prove lunghe passano: statistiche del mondo, giocatori automatici, limiti alle scorciatoie, prestazioni.
6. Una partita salvata con lo strato 1 si apre e prosegue.

## 17. Lasciato a chi costruisce

- Le formule e i numeri (pesi di abilità, squadra, fama e rotta; crescita dell'abilità; stipendi; frequenze), entro i principi dei §5 e §14.
- Come le aziende del mondo scelgono rotta, dirigenti e consiglieri.
- Il testo e gli effetti dei singoli imprevisti.
- La disposizione delle schermate.
- La forma dei dati e la migrazione dei salvataggi.
- L'ordine dei compiti dentro ogni consegna.

## 18. Punti aperti

- **Guardare da vicino non rende più delle stelle pubbliche.** Oggi comprare una piccola quota per vedere meglio un'azienda non ripaga: nella prova finale dello strato 1 l'investitore attento che guarda da vicino ha reso circa 17 volte, quello che usa solo le stelle pubbliche circa 28. Gli incarichi dello strato 2 (consigliere, dirigente) devono rendere prezioso ciò che si sa stando dentro; la regola si decide durante la consegna B.
