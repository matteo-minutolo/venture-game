# Calibrazione dell'economia — Strato 3, terza consegna: «Rapporti»

I numeri stanno in `src/datapacks/fittizio-it/relations.json` (quanto pesano le cose, quanto durano, che cosa spostano) e in `lifeEvents.json` (gli eventi). Come si rifanno le misure: `docs/calibrazione-strato-2a.md`.

## In breve

- **I torti ora si sentono.** Chi manda via cento dirigenti in cinque anni ha da 31 a 47 persone che pensano molto male di lui, e due o tre rivali. Prima non se la prendeva nessuno.
- **Farsi amici non rende.** Chi corteggia tutti, chi presta a tutti e chi risponde agli eventi solo per guadagnarci non arriva più avanti di chi vive normalmente.
- **I rivali vengono dalle scelte, non dal caso.**
- **Gli eventi sono circa 3,4 all'anno, a ogni età**, e in quarant'anni quasi non si ripetono.
- **Prova finale:** [DA COMPLETARE].

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Essere mandati via senza motivo | −35 per 8 anni | −65 per 16 anni | l'incarico ricevuto (+20) lo cancellava quasi del tutto |
| Essere mandati via perché si lavora male | −14 | −26 | resta molto meno grave: da solo non crea mai un rivale |
| Perdere la propria azienda | −50 per 12 anni | −70 per 24 anni | è il torto più grave |
| Perdere soldi con te | −25 per 8 anni | −50 per 16 anni | è così che un capo normale può farsi un nemico |
| Un'offerta molto bassa | −12 per 5 anni | −20 per 10 anni | non si notava |
| Un tuo voto contro | −6 per 3 anni | −10 per 6 anni | non si notava |
| Gli altri ricordi | da 4 a 10 anni | il doppio | dopo dieci anni quasi nessuno pensava qualcosa di te |
| Il tempo passato insieme | 3 anni | 4 anni | di più avrebbe reso troppo facili le amicizie |
| Quanto conta un'opinione quando compri | 30% | 25% | con un'opinione di 40 cambiava 14 risposte su 100, ora 10 |
| Chi ti chiede un prestito | chiunque | chi ha da parte al massimo quattro volte la somma, o ha perso il posto da meno di un anno, o guida un'azienda che non riesce a pagare | più di metà chiedeva spiccioli, per quello che aveva |

Prima di mandare via chi lavora bene, il gioco avverte: «non te lo perdonerà».

## Quanto conta quello che pensano di te

Quante risposte cambiano, su cento, secondo quanto è forte l'opinione. Da 2.700 a 4.500 risposte per riga, in 4 piccoli mondi.

| Che cosa si decide | ±20 | ±40 | ±70 | ±100 |
|---|---|---|---|---|
| Se venderti le azioni, a un prezzo fra la loro stima e quattro decimi in più | 2 | 10 | 20 | 26 |
| Se darti la presidenza | 4 | 6 | 10 | 18 |
| Se sostituire chi guida, quando lo chiedi tu | 2 | 2 | 3 | 3 |
| Se mandare via te | 0 | 0 | 4 | 4 |
| Se cercare nuovo capitale | meno di 1 | 1 | 1 | 2 |

- **Un'opinione si sente quando la scelta è in bilico.** Contro un interesse chiaro non basta mai.
- **Anche la tua fama conta, ma poco.** Chi ha cinque stelle, davanti a chi ne ha una, quando compra ottiene al massimo il 7 – 8% in meno di quello che chiederebbero. Viene dalla regola, non da una misura.

## Una vita normale, dopo dieci anni

Sedici vite di dieci anni: dieci di chi lavora e investe, sei di chi guida tre aziende. Rispondono con buon senso e ogni tanto vedono qualcuno.

| Che cosa | Misurato | Obiettivo |
|---|---|---|
| Persone che pensano qualcosa di te, nel bene o nel male | almeno 10 in 15 vite su 16 | almeno 10 |
| Amici | da 1 a 4; 5 e 6 in due vite di chi guida | da 1 a 3 |
| Rivali, per chi risponde a caso | 6 vite su 10 ne hanno avuto uno | almeno una vita su cinque |
| Rivali, per chi legge i rischi e li evita | nessuno, in 12 vite | |

- **Il gioco scrive sulla scelta se può nascere un rivale.** Chi legge e non vuole nemici può evitarli quasi sempre.
- **Fare pace con chi ha perso l'azienda per colpa tua è difficile**: all'inizio dice di sì circa una volta su dieci. Secondo un nostro calcolo, circa cinque su sei fanno pace entro cinque anni.

## Gli eventi della vita

| Che cosa | Misurato | Obiettivo |
|---|---|---|
| Eventi all'anno, cominciando a 23, 30, 40, 50, 60 o 70 anni | da 3,1 a 3,5 | da 3 a 4 |
| Eventi all'anno in quarant'anni | 3,4 | da 3 a 4 |
| Già visti nei dieci anni prima, in quarant'anni | nessuno, in 3 vite | al massimo uno su sei |
| Il silenzio più lungo | 5 mesi | |
| Quanto chiede un regalo o una spesa, sui soldi che hai | 0,2% nel caso di mezzo; mai più del 5% | |

Prima dei 24 eventi nuovi, in quarant'anni circa un evento su tre era già stato visto.

**I prestiti.** In quattro vite di quarant'anni ciascuna delle due richieste arriva una o due volte. Con una prima regola, più severa, non arrivavano mai. Chi ha appena perso il posto può chiedere anche se ha dei risparmi, perché sta attento a quello che gli resta: è una scelta. Per questo in 8 casi su 10 la somma è meno di un decimo di quello che ha da parte.

## Trucchi provati

Mondi 1 – 10, a parità di mondo. 1 vuol dire quanto chi vive normalmente; il limite è 1,2, più lo scarto dovuto al caso. Con così pochi mondi una differenza piccola non si vede.

| Chi | Che cosa fa | Com'è andata |
|---|---|---|
| Chi corteggia tutti | due gentilezze al mese per dieci anni | 1,09 ± 0,21 |
| La famiglia famosa | lo stesso, partendo da ricco e famoso | 0,90 ± 0,11 |
| Chi presta a tutti | dice sempre di sì | 1,18 ± 0,21 |
| Chi risponde per la fama | sceglie sempre quello che rende famosi | 1,07 ± 0,08 |
| Chi risponde per imparare | sceglie sempre quello che insegna | 1,01 ± 0,04 |
| Da un maestro all'altro | cerca sempre chi ne sa di più | 1,03 ± 0,18 |
| L'eremita | non risponde e non vede nessuno (20 mondi) | 1,14 ± 0,08: un po' più avanti, entro lo scarto ammesso |
| Il consiglio di amici | chiede la paga più alta | la ottiene 46 volte su 100, da sconosciuti 42 |
| Lo spietato | manda via tutti e offre spiccioli | si può fare, e lo odiano. Con i soldi non ci perde |
| Chi litiga per fare pace | offende e si scusa | nessuno pensa mai meglio di lui |

## Quanto pesa e quanto rallenta

- **Velocità:** da 0,99 a 1,03 volte il gioco pubblicato.
- **Salvataggio:** in partite di dieci anni i rapporti pesano al massimo 3 KB su circa 4 MB. In 200 anni, con un giocatore che fa qualcosa a qualcuno ogni tre giorni, pesano 18 KB su 7,8 MB: lo 0,2%. Il momento peggiore è lo 0,4%. Il limite era l'1%.

## Che cosa resta fuori dai limiti

[DA COMPLETARE]

## Misure date prima e non più valide

Due strumenti di misura erano sbagliati. Li abbiamo corretti.

- **Gli eventi all'anno.** Avevamo detto da 2,6 a 2,9. Il conto perdeva circa un evento su cinque: quelli arrivati in un giorno in cui il giocatore di prova giocava. Sono da 3,1 a 3,4. Non valgono più neanche i silenzi di 8 – 15 mesi e le ripetizioni dette allora. Ora la misura si ferma se ne perde anche uno solo.
- **Il giocatore di buon senso.** Non leggeva le conseguenze certe scritte sulle scelte, e così tradiva gli altri quando il guadagno era sicuro. Non valgono più:
  - i rivali contati con lui: 10 vite su 10, e poi 5 su 16;
  - i confronti fra lui e gli altri giocatori di prova fatti prima della correzione, compreso quello con l'eremita (1,56, poi 1,23, poi 1,08 volte): ora è 1,14.
- **I prestiti.** Contavamo insieme chi chiede aiuto e chi cerca soldi per un film. Le percentuali date prima sui prestiti troppo piccoli mescolano le due cose.
