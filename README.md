# Venture

Un gioco gestionale nel browser sulla carriera di un imprenditore: un mondo di circa duemila aziende italiane inventate che nascono, raccolgono capitali, si quotano, si comprano e falliscono da sole, e una persona che prova a farsi strada fra loro. È un progetto privato, fatto a strati: ogni strato si gioca e si approva prima di passare al successivo.

È costruito il primo strato, «Mondo vivo e investitore»: si studiano le aziende con informazioni incomplete, si entra negli aumenti di capitale, si comprano e vendono quote, si vota in assemblea, si salvano più partite.

Del secondo strato, «Fondatore e ruoli», è costruita la prima consegna, «Le aziende hanno una squadra»: ogni azienda ha una rotta, fino a quattro dirigenti con stipendio e un consiglio di amministrazione con un Presidente, e ogni persona ha una fama pubblica; cambio dell'amministratore, dividendi, aumenti di capitale e rotta li decide il consiglio. Con il 20% delle quote, o guidando un aumento di capitale, chi gioca ottiene un posto in consiglio e vota lì. È costruita anche la seconda consegna, in due metà. «Persone e presidenza»: ogni persona ha cinque capacità, con quanto vale oggi e fin dove può arrivare, che crescono con incarichi e successi; chi gioca può farsi eleggere Presidente, vede da dentro le aziende in cui ha un incarico e segue la propria carriera. «Incarichi»: chi gioca riceve offerte di lavoro e si candida, fa il dirigente o l'amministratore delegato, assume, chiede capitale o una nuova rotta, affronta gli imprevisti e può perdere il posto. L'equilibrio di quella consegna è tarato: misure e limiti sono in [docs/calibrazione-strato-2b.md](docs/calibrazione-strato-2b.md). La terza consegna è «Fondatore»: chi gioca fonda un'azienda in quattro passi, ne disegna il logo o lo descrive a parole, la guida o la affida, raccoglie capitale, ci mette altri soldi suoi e può chiuderla.

Del terzo strato, «Personaggi», sono costruite tutte e tre le consegne. «Volti»: ogni persona ha un volto disegnato dal gioco e una scheda con famiglia, quote e vita. «Il tuo personaggio»: chi gioca crea il suo in cinque passi, ogni persona ha un carattere che si scopre frequentandola, e da adulti si possono seguire dei corsi. «Rapporti»: le persone si fanno un'idea di chi gioca e se la ricordano, nascono amici, rivali e maestri, e ogni tanto succede qualcosa che chiede una scelta.

Del quarto strato, «Dinastia», sono costruite due consegne. «Famiglia»: chi gioca conosce qualcuno, si sposa, ha figli o li adotta, sceglie la scuola e gli studi, può dare un lavoro ai parenti e curare chi sta male; una pagina mostra la casa e l'albero di famiglia. «Holding»: chi gioca mette le sue aziende sotto una società sua, e una holding sotto l'altra fino a cinque piani; una mappa dice chi possiede che cosa, chi comanda e quanto è davvero di chi gioca.

Le partite delle versioni pubblicate si aprono e proseguono con i conti con cui sono nate.

Si prova su <https://matteo-minutolo.github.io/venture-game/>; le istruzioni per chi gioca sono in [docs/come-provare.md](docs/come-provare.md).

## Comandi

Serve Node 20.19 o più recente.

| Comando | Che cosa fa |
|---|---|
| `npm ci` | installa le dipendenze |
| `npm run dev` | avvia il gioco in locale |
| `npm test` | prove del motore, dei salvataggi e dell'interfaccia |
| `npm run test:soak` | prove di lunga durata, decine di minuti |
| `npm run e2e` | prove in un browser vero (Chromium, con Playwright) |
| `npx tsx scripts/bench.ts` | velocità del motore, anche a 25 volte la grandezza normale: molti minuti |
| `npm run lint`, `npm run typecheck` | controlli sul codice |
| `npm run build` | versione da pubblicare, in `dist/` |

Ogni invio su `main` viene controllato e pubblicato da GitHub Actions.

## Documenti

- [Documento di progetto](docs/superpowers/specs/2026-12-21-gestionale-imprenditore-design.md)
- [Piano dello strato 1](docs/superpowers/plans/2026-12-21-strato-1-mondo-vivo-investitore.md)
- [Calibrazione dell'economia](docs/calibrazione-strato-1.md)
- [Piano dello strato 2, prima consegna](docs/superpowers/plans/2026-12-22-strato-2a-squadra-e-consiglio.md), [calibrazione](docs/calibrazione-strato-2a.md), [decisioni e difetti minori](docs/decisioni-strato-2a.md)
- [Decisioni di «Holding»](docs/decisioni-strato-4b.md)
- [Decisioni di «Famiglia»](docs/decisioni-strato-4a.md), [calibrazione](docs/calibrazione-strato-4a.md)
- [Decisioni di «Rapporti»](docs/decisioni-strato-3c.md)
- [Decisioni di «Il tuo personaggio»](docs/decisioni-strato-3b.md), [calibrazione](docs/calibrazione-strato-3b.md)
- [Decisioni di «Volti»](docs/decisioni-strato-3a.md)
- [Decisioni di «Fondatore»](docs/decisioni-strato-2c.md)
- [Decisioni di «Persone e presidenza» e «Incarichi»](docs/decisioni-strato-2b.md), [calibrazione](docs/calibrazione-strato-2b.md)
