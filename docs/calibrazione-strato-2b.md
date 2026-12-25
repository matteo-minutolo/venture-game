# Calibrazione dell'economia — Strato 2, consegna B

## Equilibrio provvisorio

**I numeri di questa pagina non sono definitivi.** Con «Persone e presidenza» ogni persona ha cinque capacità al posto di una, e questo tocca la crescita di tutte le aziende. Qui il mondo è stato rimesso in piedi in fretta: tre soli numeri ritoccati, pochi mondi, nessuna prova su mondi mai visti. La taratura completa arriva con la seconda metà della consegna, «Incarichi», perché anche gli incarichi e gli imprevisti sposteranno i conti.

- **Che cosa abbiamo guardato**: che il mondo resti credibile, che i trucchi non rendano, che giocare con cura paghi, che le persone brave siano rare quanto volevi.
- **Su quanti mondi**: da 1 a 30 secondo la prova, tra i mondi di lavoro da 1 a 30 (e il 702 per i 200 anni). In più, 21 mondi (da 700 a 720) solo per capire se sapere le cose da dentro, o studiare da vicino, serve.
- **Che cosa può ancora cambiare**: guadagni di chi investe a caso e di chi investe con cura, velocità con cui si impara, stipendi, quante aziende sopravvivono, peso dei salvataggi molto lunghi.

I numeri stanno in `src/datapacks/fittizio-it/params.json`. Come si rifanno le misure: `docs/calibrazione-strato-2a.md`.

## In breve

- **La prova lunga completa sui mondi 1 – 30 passa 82 controlli su 89.** I sette mancati sono elencati sotto: nessun limite è stato allargato.
- **Le persone sono come le avevi chieste, al limite**: può arrivare a cinque stelle una su 146, ci è arrivata una su 999, e il 20% dei giovani ha davanti almeno una stella e mezza.
- **Sapere le cose da dentro ora sembra servire**, ma la prova è debole. Il giocatore di prova la usava male, e l'abbiamo corretto.
- **Investire a caso non è più una perdita sicura in vent'anni**: in un mondo su due si finisce sopra la pari. È il punto da correggere per primo.

## Che cosa abbiamo cambiato

| Che cosa | Prima | Ora | Perché |
|---|---|---|---|
| L'idea di «persona nella media» quando si giudica chi guida | 3 stelle fisse | la stessa che muove la crescita (2,76 stelle) | erano due idee diverse: gli altri trovavano scarsi amministratori del tutto normali, cioè meno aziende all'inizio e più del doppio dei licenziamenti |
| Talento medio alla nascita | 0,47 | 0,475 | un po' più di persone eccezionali |
| Quanto sa già un giovane rispetto al suo massimo | di più | di meno prima dei 35 anni | più strada davanti ai giovani |
| Vantaggio della scuola migliore da giovani | 0,45 | 0,40 | lo stesso |
| Quanto si accorcia lo spazio dopo i 45 anni | 5% l'anno | 2,5% l'anno | qualcuno deve anche arrivarci, a cinque stelle |
| Stelle sotto cui il consiglio pensa di cambiare amministratore | 2,25 | 2 | licenziamenti troppo frequenti |

La tua tabella della fama (+10, +20, +30, +50% di vendite) e il responsabile di prodotto (circa +15%) non sono stati toccati.

## Le persone

Misura su 300 anni, tre mondi ridotti a un ventesimo.

| Che cosa | Volevamo | Prima | Ora |
|---|---|---|---|
| Può arrivare a cinque stelle | una su 100 (tra 70 e 150) | una su 188 | una su 146 |
| Ci è arrivata | una su 500 (tra 350 e 1.000) | una su 1.035 | una su 999 |
| Sotto i 30 anni, con almeno una stella e mezza davanti | almeno 20% | 7,8% | 20,3% |
| Due o più capacità a cinque stelle | eccezionale (meno di una su 5.000) | una su circa 13.900 | una su 29.173 |

I primi tre valori sono dentro per un soffio. Su altri quattro mondi: una su 141, una su 816, 21,8%; ma due capacità a cinque stelle le aveva una persona su circa 4.260, un po' più del voluto. Sono nove persone in tutto: troppo poche per dirlo.
Per trovare questi valori abbiamo fatto una dozzina di tentativi veloci sullo stesso piccolo modello: è un altro motivo per rifare la misura su mondi mai visti.

In trecento anni la capacità media non sale e non scende: si sposta al massimo di 0,017 (limite 0,03).

## Il mondo

Sei mondi, 50 anni; valore di mezzo, tra parentesi il più basso e il più alto.

| Che cosa | Misurato | Limite |
|---|---|---|
| Aziende nuove vive dopo cinque anni | 28% (27 – 30%) | 24 – 45% |
| Comprare tutto, resa annua | 7,5% (5,9 – 9,6%) | come nella consegna A |
| Amministratori cacciati, ogni 100 aziende l'anno | 1,2 (1,1 – 1,3) | al massimo 2 |
| Aziende vive all'inizio | 1.905 (1.545 – 2.052) | — |
| Primo investimento a caso, dopo 20 anni (valore di mezzo) | 0,83 volte (0,46 – 0,97) | sotto 1 |

Quanto pesano le persone nella crescita di un'azienda giovane, «buona» contro «scarsa», in un mese: idea 3,1%, amministratore 2,3%, commerciale 2,0%, fama 0,6%. Quasi come nella consegna A.

## Le varianti provate

Due giri, dei tre che ci eravamo dati; quattro varianti fianco a fianco ogni volta.

1. **La capacità considerata «media»** (0,44, 0,455, 0,47) **e la soglia dei licenziamenti.** Alzare la media non dà nulla di chiaro, e fa nascere meno aziende. È rimasto 0,44, quello che corrisponde alla media vera degli adulti.
2. **Contro il guadagno di chi investe a caso.** Nessuna è stata adottata:
   - far pesare un po' meno l'amministratore lo abbassa (0,58 volte dopo vent'anni invece di 1,09), ma chi gioca con cura dopo cinque anni non guadagna più (0,99);
   - abbassare la crescita di base delle aziende giovani lo peggiora (1,48);
   - far chiedere meno margine agli investitori e smorzare le espansioni lo abbassa (0,58) e fa sopravvivere più aziende (32%), ma un primo investimento a caso dopo vent'anni rende 1,26 volte, oltre il limite di 1. **È la strada da riprovare per prima, con più mondi.**

Il terzo giro non è stato usato: con così pochi mondi le differenze tra varianti sono grandi quanto il caso, e un altro giro avrebbe scelto la fortuna.

## Sapere le cose da dentro

Prima di toccare un numero abbiamo seguito alcune partite acquisto per acquisto.

- **L'informazione è buona.** In tre mondi, tra le aziende non quotate, quelle viste da dentro come ottime e in forte crescita, e non ancora apprezzate dagli altri, dopo tre anni valevano 2,5 volte; quelle viste in calo circa la metà, anche con una buona idea. Le stelle pubbliche separano molto meno.
- **Il giocatore di prova la sprecava.** Spendeva tutto nei primi due – quattro anni per quattro posti in consiglio, pagati dal 35% al 45% più del loro valore. Poi perdeva i posti, perché le nuove azioni riducevano la sua quota, e da lì non toccava più quelle aziende. Teneva le aziende in calo, e votava sì a chi voleva comprargli la migliore.
- **L'abbiamo corretto apertamente**: vende ciò che vede calare, aggiunge dove vede crescere, tiene un quarto del patrimonio in denaro, vota no quando l'azienda gli piace. Il gemello, che non guarda il quadro riservato, segue le stesse regole.

Risultato dopo dieci anni, rispetto al gemello:

| Mondi | Media delle partite | In quante fa meglio |
|---|---|---|
| 1 – 20, quelli della prova lunga | 1,40 volte (tra 0,70 e 2,78) | 10 su 20 |
| 21 – 30 e 700 – 720 | 1,70 volte (tra 0,99 e 2,92) | 21 su 31 |
| tutti e 51 | 1,58 volte (tra 1,03 e 2,40) | 31 su 51 |

La prova lunga guarda la partita di mezzo dei primi 20 mondi: 0,96, contro un obiettivo di 1,25. Una o due aziende giganti decidono ogni partita, quindi venti mondi non bastano. **Non abbiamo cambiato la funzione**: per la taratura completa proponiamo di misurare ogni singola decisione, oppure almeno cinquanta mondi.

**Studiare le aziende da vicino** contro fidarsi delle stelle pubbliche, dopo vent'anni: in media 1,40 volte (tra 1,08 e 1,81) su 51 mondi. Dopo cinque anni non c'è vantaggio.

## I sette controlli mancati

| Controllo | Misurato | Limite |
|---|---|---|
| Investire a caso per vent'anni, valore di mezzo | 1,09 volte | sotto 1 |
| Peso di un salvataggio in un mondo di 200 anni | 31,0 MB nel momento peggiore | 30 MB |
| Comprare ogni settimana in borsa i titoli «a buon prezzo», dopo due anni, nel mondo peggiore | 1,516 volte | 1,5 |
| Salto di valore quando un'azienda cambia fase | 0,7406 | 0,7407 |
| Sapere le cose da dentro contro il gemello | 0,96, e meglio in 10 mondi su 20 | 1,25, e 12 su 20 |
| Studiare da vicino contro le stelle pubbliche | 34,8 contro 33,5 volte | almeno il 10% in più |
| Operazioni del giocatore che tratta le azioni della propria azienda | 21 | almeno 30 |

- I primi quattro sono fuori di meno del 20%, la tolleranza che hai già dato per casi simili. Quelli su chi sa le cose da dentro non sono un obiettivo di questa metà.
- L'ultimo non è un guadagno di troppo: quel giocatore trova poche occasioni, quindi la prova dice poco. Il suo risultato migliore è 1,11 volte dopo due anni.
- Le due eccezioni nei mondi molto vecchi, che avevi accettato, ci sono ancora: 1,516 (accettato 1,522) e 1,507 (accettato 1,531). Restano scritte come eccezioni.
- **Chi gioca con cura arriva a 1,23 volte dopo cinque anni** (limite 1,2) sui mondi 1 – 30, ma a 1,11 sui mondi 700 – 720. Anche questo passa per un soffio.

## Il peso dei salvataggi

Ci eravamo dati al massimo il 3% in più, in un mondo di 160 anni. **Non ci siamo.** Nel mondo della prova lunga sono 25,3 MB contro 21,0: il 20% in più. In tre mondi ridotti il 9% in più, quasi tutto perché ci sono il 12% di aziende in più; il resto sono le capacità scritte per ogni persona (da 117 a 165 caratteri a testa). Si può scriverle in modo più corto: da fare prima della taratura completa.

## La velocità

Rispetto alla versione pubblicata, sulla stessa macchina: dieci anni di gioco 1,06 volte il tempo di prima, un anno di un mondo 25 volte più grande 1,09. Creare un mondo nuovo 1,12 volte (2,4 secondi invece di 2,1): poco oltre l'1,10 che ci eravamo dati. È una misura sola, e due giri uguali differiscono fino all'11%.

## Per la taratura completa

1. Investire a caso: ripartire dal margine degli investitori e dalla spinta delle espansioni.
2. Peso dei salvataggi: accorciare la scrittura delle capacità.
3. Sapere le cose da dentro: più mondi, o una misura per decisione.
4. Le persone: rifare la misura su mondi mai usati.
5. Riprendere le impronte dei mondi di prova, che oggi sono segnate come provvisorie.
