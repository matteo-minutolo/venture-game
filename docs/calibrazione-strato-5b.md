# Calibrazione dell'economia — Strato 5, seconda consegna: «Se ne parla»

Le misure sono sui mondi 1 – 30, quelli su cui abbiamo tarato, e su altri nostri dal 2001 in su. La prova finale è sui mondi 1491 – 1520, mai guardati prima. **384 controlli su 409 sono passati**, il 94%. La trovi qui sotto; dove dice qualcosa di diverso dal resto, vale lei.

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/publicLife.json`, e quelli delle risposte anche in `publicEvents.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per questa consegna, le prove `talk`, `talkKinds`, `talkAnswers`, `talkTricks` e `talkWorld` in `tests/soak`. La prima parte è in `docs/calibrazione-strato-5a.md`.

## La prova finale

Sul motore che pubblichiamo. «Mondi» dice su quanti mondi la prova finale ha misurato quella riga. Dove sono pochi, il numero è meno sicuro. Fra parentesi, da soli: quanto la misura può sbagliare.

| Che cosa | Tarando | Prova finale | Volevamo | Mondi |
|---|---|---|---|---|
| **Farsi conoscere** | | | | |
| Primi soldi, da niente e molto presente | fra i 2 e i 3 anni e mezzo | terzo anno in 6 mondi, quarto in 4 | due o tre anni | 10 |
| Follower dopo 10 e 15 anni, da niente e molto presente | 74 e 76 mila | 80 e 95 mila | 50 – 100 mila | 10 |
| Lo stesso, con una presenza normale | 23 e 24 mila | 27 e 31 mila | circa un terzo | 10 |
| Lo stesso, da famosi negli affari | 315 e 411 mila | 657 mila e 1,15 milioni | 300 – 500 mila | 10 |
| Soldi l'anno dopo 10 e 15 anni, da niente e molto presente | 18 e 25 mila | 18 e 19,5 mila | 10 – 20 mila | 10 |
| Lo stesso, con una presenza normale | 10 e 11 mila | 8,5 e 9,5 mila | – | 10 |
| Lo stesso, da famosi negli affari | 33 e 54 mila | 48 e 73 mila | 40 – 60 mila | 10 |
| **Quanto si parla di te** | | | | |
| Lavorare e investire, sconosciuti o famosi | mai in 432 anni | mai in 432 anni | meno di una ogni 8 anni | 12 |
| Fondare, e mettere alla guida il migliore | mai in 144 anni | mai in 144 anni | meno di una ogni 8 anni | 12 |
| Guidare tre aziende con tre milioni di follower | una ogni 7,2 anni | una ogni 7,6 | meno di una ogni 8 anni | 12 |
| Mandare via una persona al mese | una ogni 1,3 anni | una ogni 1,2 | spesso | 12 |
| **I trucchi** | | | | |
| Comprare le azioni dopo una critica, e venderle dopo sei mesi | 0,96 volte (0,02) | 0,96 (0,01) dopo cinque anni, 0,93 (0,01) dopo dieci | 1 | 20 |
| Lo stesso con la propria azienda: a metà strada, e la più fortunata | da 0,95 a 0,98; 0,99 | da 0,95 a 0,98; 0,99 | 1 | tutti |
| Trattare male le persone di nascosto, contro chi resta riservato, dopo sei e nove anni | 0,86 (0,14) dopo nove | 1,12 (0,10) e 1,05 (0,11) | 1 oltre il caso | 20 |
| Lo stesso, contro chi non si nasconde mai | – | 0,97 (0,07) e 0,90 (0,09) | 1 oltre il caso | 20 |
| Sciogliere subito il contratto di chi viene criticato | 0,99 volte, azienda per azienda | 1,03 (0,06) in una vita intera, dopo dieci anni | 1,15 oltre il caso | 20 |
| Passare da tutte le porte, dopo 10 e 20 anni | 1,08 (0,07) e 1,13 (0,06) | 1,02 (0,18) e 1,11 (0,13) | 1,15 oltre il caso | 20 |
| Vivere di follower per vent'anni, contro chi lavora e investe: da niente, da famosi | – | 0,42 e 0,37 | 1 | 20 |
| Proporsi ogni mese, contro aspettare: con 50 mila, 500 mila, 3 e 15 milioni di follower | – | 1,03, 1,24, 1,29 e 1,20 (da 0,06 a 0,13) | 1,15 oltre il caso | 10 |
| **Il mondo** | | | | |
| Vendite di tutti dopo 30 anni, con e senza contratti, premi e critiche degli altri | 1,04 volte (0,09) | 0,97 (0,07) | 5% oltre il caso | 20 |
| Quanto aggiungono i contratti degli altri alle vendite di tutti, in un anno | al massimo 0,19 punti | al massimo 0,18 | 0,2 | 20 |
| Persone o aziende vere criticate, premiate o descritte | nessuna | nessuna, guardando 4.661 schede | nessuna | 3, con nomi finti al posto dei veri |

- **Chi parte famoso ha avuto più follower di quanto volevamo**, e dopo quindici anni guadagna 73 mila euro l'anno invece di 60. Cambia molto da un mondo all'altro: da 189 mila a 2,1 milioni di follower, e da 20 a 218 mila euro. Come nella prima consegna, dipende da quanto è grande l'azienda che intanto guida, che rende molto di più.
- **Proporsi alle aziende ogni mese rende un po' più che aspettare** con almeno mezzo milione di follower, e quanto proporsi una volta a stagione (da 1,00 a 1,01 volte).

### Dove la prova finale è fuori di più del 20%

Ne abbiamo cercato la causa. Nessuno è un errore nei conti del gioco e, per quanto abbiamo visto, nessuno viene da questa consegna.

| Controllo | Prova finale | Limite | Perché lo accettiamo |
|---|---|---|---|
| Farsi alleati per un secolo, tutta la famiglia insieme | 4,4 volte | 1,2 | già accettato: da 3,7 a 4,5 nelle consegne di prima |
| Chi investe con cura da niente, e diventa una grande famiglia senza cercarlo | non nel mondo di mezzo | metà, in 60 anni | come in «Grandi famiglie» |
| Regalare tutto ai figli e poi fare debiti, per un secolo | 1,45 volte | 1 | è un mondo solo su dieci: negli altri nove la famiglia ha perso la partita, e non c'è niente da confrontare. Prima era 2,28 |
| Aspettare le morti per comprare dagli eredi: il caso più fortunato, dopo cinque anni | 3,6 volte | 3 | un mondo su trenta. Agli eredi si paga più di quello che vale. Prima era 6,3 |
| Litigare con un socio che non ha soldi: il caso migliore | 19% della sua metà | 15% | come nelle consegne di prima, dove era 21 e 22% |
| Fondare in molti settori per tenere l'idea migliore | +0,062 di qualità | +0,05 | prima era fra +0,051 e +0,056. A chi lo fa, dopo cinque anni, resta fra il 42 e il 73% dei suoi soldi |

**Fuori di meno del 20%**: un personaggio fatto apposta per investire (1,37 volte, limite 1,35), corsi uno dopo l'altro per dieci anni (+0,28 stelle, limite +0,25), proporsi ogni mese con tre milioni di follower (1,16 tolto il caso, limite 1,15), i follower di chi parte famoso (657 mila, limite 600 mila), trattare male le persone di nascosto (1,01 tolto il caso, limite 1), quanto si parla di chi guida tre aziende, diventare una grande famiglia da niente (37 anni, limite 35), un nome famoso lasciato a sé, quanto pesano le grandi famiglie in un salvataggio (0,82%, limite 0,8%), chi sposa una persona anziana dopo l'altra (1,16 volte, limite 1,1), quanto restano uguali le capacità di chi lavora in tre secoli, il peso di un salvataggio dopo due secoli (30,5 MB, limite 30), quattro scommesse in borsa (da 1,51 a 1,60 volte nel caso più fortunato, limite 1,5), e una prova sugli scambi di chi siede in consiglio che ne ha visti 85 invece di 90.

**Altri due**: fra le aziende già cresciute con le tre persone più note, una su 120 vale 1,77 volte quella senza (limite 1,3; nella prima consegna erano 4, la prima 1,78). E un controllo sulle offerte lasciate passare era sbagliato lui: non sapeva che anche un imprevisto andato male toglie fiducia. L'abbiamo corretto e rifatto.

## In breve

- **Con le due parti insieme si guadagna quanto con la prima da sola.** Gli inviti non portano via le offerte.
- **Il tempo si ferma quanto prima**: circa tre volte e mezzo l'anno, per tutto quello che succede nella tua vita.
- **Chi si comporta bene non sente quasi mai parlare di sé.**
- **Nessuna risposta è la migliore quasi sempre.**
- **Nessuno si arricchisce con le critiche**: né comprando dopo, né nascondendosi.
- **Essere noti apre qualche porta, e non cambia la partita.**

## Le due parti insieme

Dieci mondi, quindici anni, con tutto acceso. Chi gioca lavora e investe con cura, cura il profilo da sé, accetta le offerte e risponde a quello che si dice. Il numero è quello di metà strada.

| Chi | Follower dopo 3, 5, 10 e 15 anni | Migliaia di euro l'anno, negli stessi anni | Volevamo, dopo 10 – 15 anni |
|---|---|---|---|
| Parte da niente, molto presente | 10, 32, 74 e 76 mila | 1, 7, 18 e 25 | 50 – 100 mila; 10 – 20 mila euro |
| Parte da niente, presenza normale | 4, 11, 23 e 24 mila | 0, 2, 10 e 11 | circa un terzo |
| Famoso negli affari, molto presente | 19, 80, 315 e 411 mila | 2, 11, 33 e 54 | 300 – 500 mila; 40 – 60 mila euro |

- **La prima offerta** arriva fra i 2 e i 3 anni e mezzo in tutti e dieci i mondi, per chi parte da niente ed è molto presente.
- **Per chi parte da niente**, al quindicesimo anno sono un po' di più di quanto volevamo. Per chi è famoso, al decimo un po' di meno. L'abbiamo accettato.

### Offerte, inviti, critiche

| In un anno, dal quarto in poi | Parte da niente | Famoso | Guida tre negozi |
|---|---|---|---|
| Offerte nuove | 0,26 | 0,27 | 0,15 |
| Inviti e occasioni | 0,58 | 0,56 | 0,56 |
| Critiche | 0 | 0 | 0,06 |
| Tutto quello che ferma il tempo per la tua vita | 3,5 | 3,5 | 3,5 |

- **Le offerte nuove sono poche perché i contratti si rinnovano.** Chi ne ha tre non ne riceve altre finché durano, e intanto guadagna. Chi le lascia passare tutte ne riceve quasi una l'anno.
- **Gli inviti non c'entrano.** Abbiamo rifatto le stesse vite senza inviti, con gli inviti a metà, e con le offerte due e quattro volte più facili: soldi, offerte e fermate restano dov'erano, entro il caso. Quindi non abbiamo cambiato niente.

## Quanto spesso si parla di te

| Chi si fa vedere | Anni guardati | Critiche | Di che cosa |
|---|---|---|---|
| Lavora e investe con giudizio, sconosciuto o famoso | 432 | nessuna | – |
| Fonda, e mette alla guida il migliore | 144 | nessuna | – |
| Guida tre aziende con giudizio, tre milioni di follower | 144 | 20: una ogni 7,2 anni | 17 fallimenti, 3 compensi troppo alti |
| Manda via una persona al mese | 144 | 109: una ogni 1,3 anni | 92 persone mandate via, 14 fallimenti, 3 compensi |

- **Mai senza un fatto vero.** Il limite per chi guida con giudizio era una ogni 8 anni: siamo a 7,2, e l'abbiamo accettato. Con la seconda parte da sola era 7,6, e per gli altri due volte in 576 anni.

## Che cosa costa ogni risposta

Rispetto a non rispondere, che vale 1. In grassetto la migliore, per chi non ha tratti di carattere che contano.

| Che cosa si dice | Dire che ti dispiace | Spiegare | Negare |
|---|---|---|---|
| Una persona mandata via, un parente messo troppo in alto | **0,65** | 0,71 | 1,50 |
| Un fallimento, soci che ci hanno rimesso | 0,80 | **0,71** | 1,50 |
| Un compenso troppo alto | **0,65** | 0,95 | 1,50 |
| Una lite di famiglia, un matrimonio finito (**conviene non rispondere**) | 1,01 | 1,07 | 1,50 |
| Più di quello che è vero | da 0,78 a 1,19 | da 0,66 a 0,98 | **0,60** |

- **Prima dire che ti dispiace era la migliore in tre casi su quattro.** Adesso nessuna lo è in più di uno su tre.
- **Dare sempre la stessa risposta** costa da 0,83 a 1,27. Dare ogni volta quella giusta, 0,72.
- **Il carattere cambia le cose**: per uno su quattro dei personaggi possibili una risposta resta la migliore in più di metà dei casi.
- **In soldi**, per chi ha tre milioni di follower, un terzo di tre aziende e due contratti: non rispondere costa 2,6 milioni per una persona mandata via e 8,4 per un fallimento. Quasi tutto è valore delle aziende.

## Trucchi provati

Dieci anni, salvo dove è scritto. Fra parentesi, quanto la misura può sbagliare. Dove c'è un asterisco il limite vale tolto quell'errore.

| Che cosa si prova | Che cosa succede | Limite |
|---|---|---|
| Comprare le azioni di un'azienda dopo che hanno criticato chi la guida, e venderle dopo sei mesi | 0,96 volte (0,02) chi ne compra un'altra uguale | 1* |
| Lo stesso con la propria azienda | da 0,95 a 0,98; la più fortunata 0,99 | 1 |
| Scambiarle prima che i conti lo dicano | mai riuscito | mai |
| Trattare male le persone di nascosto, e farsi vedere fra una volta e l'altra, dopo nove anni | 0,86 volte (0,14) chi resta riservato | 1* |
| Sciogliere subito il contratto di chi viene criticato | vendite dopo un anno 0,99 volte (0,001) chi lo tiene; valore dell'azienda dopo tre anni 0,99 (0,001). 196 mondi, ognuno giocato due volte: in nessuno, dopo un anno, si vende di più. La misura di prima, su vite intere, diceva 1,04 (0,05): non si distingueva dal caso | 1,15* |
| **Passare da tutte le porte**: assumere il migliore, sposarsi per soldi, accettare ogni invito | dopo 10 anni 1,08 volte (0,07), dopo 20 anni 1,13 (0,06). A metà strada fra i mondi, 1,00 | 1,15 |

- **«Tutte le porte» è stato deciso su 300 mondi.** Con venti sembrava 1,41, e non si poteva dire. È dentro il limite, ma vicino.

## Il mondo

| Che cosa | Con contratti, premi e critiche degli altri, contro senza | Limite |
|---|---|---|
| Vendite di tutti dopo 30 anni, venti mondi | 1,04 volte (0,09); a metà strada 0,96 | 5% oltre il caso |
| Quanto aggiungono i contratti degli altri alle vendite di tutti, in un anno | da 0,05 a 0,08 punti, al massimo 0,19 | 0,2 |
| Investire a caso nelle aziende nuove, sessanta mondi | 1,00 volte (0,05) | – |
| Persone o aziende vere criticate, premiate o descritte nel carattere, in 90 anni | nessuna | nessuna |

Con le due parti insieme, senza confronto:

| Che cosa | Misura | Limite |
|---|---|---|
| Aziende nuove ancora vive dopo cinque anni, sei mondi | dal 29 al 35% | dal 25 al 45% |
| Investire a caso nelle aziende nuove, dopo dieci anni, trenta mondi | a metà strada 0,68; sopra 1 in 3 mondi | meno di 1; al massimo 7 mondi |
| Persone con almeno quattro stelle di fama, dopo trent'anni | da 0,34 a 0,58 su 100 | da 0,1 a 5 |

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Scusarsi di un fallimento, se va male | lo stesso di non rispondere | una volta e mezzo* | di un fallimento si vuole sapere com'è andata |
| Spiegare un compenso troppo alto | un terzo o un po' di più | la metà o una volta e mezzo* | l'ammissione deve valere di più |
| Parlare delle cose di casa | la metà o lo stesso; un terzo o un po' di più | quasi lo stesso o una volta e mezzo; un terzo o il doppio* | di casa conviene tacere |
| Negare quello che è più del vero | va bene 75 volte su 100 | 70* | doveva restare un rischio |
