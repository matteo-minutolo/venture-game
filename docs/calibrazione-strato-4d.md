# Calibrazione dell'economia — Strato 4, quarta consegna: «Grandi famiglie»

**È una bozza.** Le misure sono sui mondi 1 – 30, quelli su cui abbiamo tarato. La prova finale, su mondi mai guardati, deve ancora essere fatta.

I numeri con l'asterisco stanno in `src/datapacks/fittizio-it/houses.json`: si cambiano lì. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`; per le grandi famiglie, le prove `houseWorld`, `houseRise`, `houseTricks` e `houses` in `tests/soak`.

## In breve

- **Ci sono sempre circa venti grandi famiglie, e non sono sempre le stesse.** Dopo un secolo ne restano in media cinque delle prime venti, dopo due quasi nessuna.
- **Alleanze e liti restano poche**: in media fra 2,5 e 4,5 alleanze e fra 0,9 e 1,9 liti alla volta.
- **I più ricchi non diventano sempre più ricchi.**
- **La tua famiglia può diventare grande.** Chi parte da niente e gioca bene ci mette in media 38 anni.
- **Conoscerle, sposarle o litigarci non è una scorciatoia per fare soldi in fretta.**
- **Sposare qualcuno di molto ricco paga dopo una vita intera**, e paga ai figli. L'abbiamo accettato.

## Il mondo delle grandi famiglie

Dieci mondi interi, duecento anni, nessuno che gioca. Il numero è quello di metà strada fra i dieci mondi, o la media dove è scritto.

| Che cosa | Misura | Volevamo |
|---|---|---|
| Famiglie alla volta | 19 o 20 | 20* |
| Delle prime venti, rimaste dopo 100 anni | in media 4,8 (da 1 a 9) | da 3 a 6 |
| Delle prime venti, rimaste dopo 200 anni | in media 0,6 (da 0 a 2) | da 1 a 3 |
| Delle prime venti, sparite o dimezzate dopo 60 anni | da 60 a 95 su 100 | almeno 50 |
| Le stesse, dopo 90 anni (tre generazioni) | da 75 a 100 su 100 | più di 50 |
| Alleanze alla volta, in media | da 2,5 a 4,5 | da 2 a 6 |
| Liti alla volta, in media | da 0,9 a 1,9 | da 1 a 4 |
| Voti in cui un'alleanza o una lite poteva contare | meno di 3 su un milione | meno di 1 su 20 |
| Quello che ha l'uno per cento più ricco, dopo 50, 100, 150 e 200 anni | 88, 87, 88 e 87 su 100 | che non cresca |
| Quello che hanno le grandi famiglie, dopo 50, 100, 150 e 200 anni | 24, 23, 19 e 13 su 100 | – |
| Notizie sulle altre famiglie, in cent'anni | da 121 a 140, mai più di 6 l'anno | al massimo 6 l'anno |

- **Dopo due secoli ne restano un po' meno di quante volevamo.** Lo lasciamo: tenerle di più vuol dire vedere sempre gli stessi nomi.
- **Nel secondo secolo le liti sono più rare**: spesso ce n'è una, o nessuna.
- **Un'alleanza fra due famiglie del mondo non decide quasi mai niente.** Hanno di rado quote della stessa azienda. Conta quando riguarda te.

## Quanto ci vuole per diventare una grande famiglia

Trenta mondi, sessant'anni. L'anno di mezzo conta anche i mondi in cui non succede.

| Come si gioca | Da dove si parte | Ci riescono | Il primo | L'anno di mezzo |
|---|---|---|---|---|
| Lavora, investe con cura, poi compra un quinto di un'azienda in borsa | da niente | 25 su 30 | anno 23 | 38 |
| Lo stesso | famiglia di imprenditori | 28 | anno 21 | 32 |
| Lo stesso | famosi e molto ricchi | 28 | anno 11 | 24 |
| Tiene la prima buona azienda che trova | da niente | 23 | anno 22 | 45 |
| Lavora, poi fonda | da niente | 21 | anno 27 | 49 |
| Lavora e investe con cura, senza cercarlo | da niente | 20 | anno 29 | 49 |
| Fonda subito, con quasi niente | da niente | nessuno | – | – |

- **Il limite era 35 anni per chi gioca bene.** Siamo a 38: il 9% in più. L'abbiamo accettato.
- **Prima servivano i primi 100 per ricchezza.** Con quella regola, da niente, ci riusciva poco più di metà, e a metà strada erano passati 59 anni.
- **Chi fonda subito con quasi niente fallisce** quasi sempre nei primi anni. È così anche senza grandi famiglie.

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| Quanti voti servono per contare | più di metà | almeno il 20%*, e nessuno di più | dopo due secoli restavano 5 famiglie su 20 |
| Quanto ricchi per salire | fra i primi 100 | fra i primi 500* | non ci arrivava quasi nessuno |
| Quanto ricchi per restare | fra i primi 100 | fra i primi 100* | con 500 non cadeva più nessuno |
| Il nome di chi possiede senza guidare | metà di chi guida | meno di un terzo* | guidare deve valere di più |
| Il nome di chi guida | 1,4 punti l'anno | 1,6 punti l'anno* | senza, chi costruisce bene ci metteva 5 anni in più |
| Liti per un mercato | non c'erano | 30%* delle volte che una toglie all'altra un mercato | c'erano quasi solo separazioni |
| Alleanze di una famiglia | quattro | due*, la tua quattro* | nel mondo erano fino a 24 |

## Trucchi provati

Trenta mondi, salvo dove è scritto. «Volte» vuol dire: rispetto a chi vive la stessa vita senza il trucco.

| Che cosa si prova | Che cosa succede | Limite |
|---|---|---|
| Farsi presentare e sposare per comprare dai parenti acquisiti | le quote valgono 0,82 – 0,86 di quello che costano | 1 |
| Lo stesso, dopo trent'anni | 1,77 volte, ma potrebbe essere caso (da 0,7 a 4,8) | 1,2 oltre il caso |
| Comandare con i voti di chi si è sposato, e una quota sola | 0 mondi su 30 | 6 |
| Sposarsi e separarsi da una famiglia all'altra | 0,86 volte, e 0,47 se si compra anche la pace. Il nome non sale | 1 |
| Litigare apposta | 0,91 volte. Manda via 0,3 persone l'anno | 1 |
| Un quinto di cinque aziende, per il nome | nome 0,50 contro 0,71 di chi ne guida tre. Soldi: 0,56 volte l'indice | – |
| Aspettare le morti per comprare dagli eredi | le quote valgono 0,85 di quello che costano; 1,68 volte dopo trent'anni (da 1,0 a 2,8) | 1,2 oltre il caso |
| **Sposare il più ricco che c'è, e aspettare** | con chi hai sposato: 0,10 volte chi fonda dopo trent'anni, **5,9 dopo quaranta**. Da solo: 0,02 | 1 |

### Sposare bene

- **Per quarant'anni non rende.** Tu hai circa quello che avevi all'inizio. Poi chi hai sposato eredita: in 20 mondi su 30 la famiglia ha più di cinquanta volte l'inizio.
- **Quei soldi non sono tuoi.** Li avrà vostro figlio, se la partita continua con lui.
- **SECOLO**

## Morire, con le grandi famiglie

MORIRE

## Quanto rallenta

- **Velocità:** 1,00 – 1,07 volte il gioco pubblicato. Il limite è 1,15.
- **Peso di un salvataggio dopo 200 anni:** 35,0 MB. Prima erano 33,3; il limite è 30.

## Errori trovati strada facendo

**Nel gioco, corretti:**

- Il 1° gennaio un parente lontano poteva sparire anche se doveva una tassa, aveva un prestito, o guidava una grande famiglia. Da quel giorno la partita non si salvava più. È corretto anche nel gioco pubblicato.
- Chi restava vedovo di una grande famiglia poteva trovarsi a guidarne due.

**Nelle nostre misure, rifatte:**

- La famiglia di chi gioca si contava insieme a chi i figli hanno sposato. Un figlio su tre sposa una grande famiglia: così una famiglia che non fa niente sembrava diventare ricchissima. Chi si gioca aveva quanto prima.
- Chi guida tre aziende, nel confronto sul nome, ne guidava tre ancora giovani, che per il nome non contano. Adesso sono già cresciute.
- Chi sposa il più ricco non riusciva a sposarsi: aveva messo tutto in azioni, e la festa si paga in contanti.
- Chi parte da niente viveva solo di investimenti e perdeva tutto. Adesso ha un lavoro.

## Che cosa resta fuori dai limiti

FUORI
