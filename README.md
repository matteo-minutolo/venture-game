# Venture

Un gioco gestionale nel browser sulla carriera di un imprenditore: un mondo di circa duemila aziende italiane inventate che nascono, raccolgono capitali, si quotano, si comprano e falliscono da sole, e una persona che prova a farsi strada fra loro. È un progetto privato, fatto a strati: ogni strato si gioca e si approva prima di passare al successivo.

È costruito il primo strato, «Mondo vivo e investitore»: si studiano le aziende con informazioni incomplete, si entra negli aumenti di capitale, si comprano e vendono quote, si vota in assemblea, si salvano più partite. Si prova su <https://matteo-minutolo.github.io/venture-game/>; le istruzioni per chi gioca sono in [docs/come-provare.md](docs/come-provare.md).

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
