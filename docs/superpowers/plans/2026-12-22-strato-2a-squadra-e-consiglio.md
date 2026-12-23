# Strato 2, consegna A — Le aziende hanno una squadra — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every company of the world gets a course, first-level executives, a board of directors with protected seats and a Chair, and every person gets attention and fame; the player, still only a shareholder, can obtain a board seat and vote there, and sees all of it in a new "Governo" section, on person cards and in a fame ranking.

**Architecture:** The engine keeps one rule set for all companies (spec §4, approach 1). The authoritative structures live on `Company` (`course`, `execs`, `board`, CEO pay) with a per-person index `World.roles`; four new engine modules (`roles.ts`, `fame.ts`, `team.ts`, `board.ts`) feed the existing growth, cost, round-price and investor formulas. Board decisions are ordinary `Motion`s with `body: 'board'`, counted by heads instead of shares, so waiting for the player (R31 as narrowed by R44: `awaitsPlayer` + `asksPlayer`), freezing during exit votes (R32), cooldowns and the Decisions screen keep working. Nothing a board decides writes a price: a new CEO, a new Chair, a new course or a new executive reach prices only through the slow beliefs that layer 1 ended with (`Company.nameFactor`, `Company.marketView`) and through the accounts of the following months (R42, R53, R57). Views stay the only thing the UI reads; skill of persons goes through the knowledge layer, fame is public.

**Tech Stack:** unchanged — TypeScript 5 strict, Vite, React 18, Zustand, zod, idb, Vitest, Playwright (pre-installed), ESLint. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-22-strato-2-fondatore-e-ruoli-design.md` (Italian; this plan builds §16 "A" only: §5, §6.1, §7, §9, §10, §12, the "Governo"/person/ranking/Decisions parts of §15, and the constraints of §3 and §14). General design: `docs/superpowers/specs/2026-12-21-gestionale-imprenditore-design.md` (§3, §5, §7.5 bis, §8). Standing rulings: every line "Ruling R…" (R1–R59) of `.superpowers/sdd/2026-12-21-strato-1-mondo-vivo-investitore/progress.md`; the owner-facing list is `docs/decisioni-strato-1.md`. How layer 1 was calibrated, and the commands for it: `docs/calibrazione-strato-1.md` ("Come si calibra: a pacchetti").

## Sintesi per il committente (in italiano)

Quindici compiti, una consegna giocabile. Alla fine ogni azienda del mondo ha una rotta (crescita, equilibrio, utile), fino a quattro dirigenti (finanza, operazioni, commerciale, prodotto) con stipendio, un consiglio di amministrazione da 3 a 7 posti con un Presidente, e ogni persona ha una fama pubblica in stelle. Cambio dell'amministratore, dividendi, aumenti di capitale e rotta passano dall'assemblea al consiglio. Tu resti socio, ma con il 20% hai diritto a un posto in consiglio, e puoi chiederne uno quando investi in un aumento di capitale: prima di confermare vedi il consiglio com'è e come diventerebbe. Le partite salvate con le versioni pubblicate si aprono e proseguono: ricevono consiglio, dirigenti, rotta e fama, ma tengono i conti con cui sono nate (in quelle partite squadra e rotta non spostano crescita, costi e prezzi, e la scheda lo dice). Nessuna nomina fa saltare un prezzo: un amministratore nuovo cambia l'opinione del mercato poco a poco, come già oggi. Anche gli altri soci ora propongono di cambiare l'amministratore, cercare un compratore o chiudere (rimandato dallo strato 1). La taratura segue il metodo deciso alla fine dello strato 1: a pacchetti, con una sola prova finale su mondi mai visti. Non ci sono ancora: schermata Carriera, offerte di lavoro, tu come amministratore o dirigente o Presidente, imprevisti, fondazione, loghi (consegne B e C).

## Global Constraints

- Same rules for every company. No player-only code path in the engine beyond what views and commands need.
- Code identifiers and comments in English. Every string the player sees is Italian, plain words, and lives in `src/i18n/it.ts`; components hold no literals.
- `src/engine/**` stays free of UI/worker/storage imports and of `Math.random`, `Date.now`, clocks, DOM (ESLint enforces it). `World` stays plain JSON: no `Map`, `Set`, `Date`, class instances, `undefined`-valued keys, `NaN`, `Infinity`. Caches beside the world are `WeakMap`s that can be rebuilt (pattern of `rounds.ts`, `lifecycle.ts`).
- Money: integer cents; every salary and payment through `transfer()` (`src/engine/ledger.ts`, reasons `'salary'`, `'living'`); `totalCash(w) === 0` always.
- Determinism: only `world.rng` (`rand`, `randInt`, `chance`, `pick`, `randNormal`) and the stateless `hash01`; same seed + same commands ⇒ byte-identical `JSON.stringify(world)`. A world without a player stays reproducible. **The no-player fingerprints WILL change in this delivery**, because every company of the world gets a team and a board. They are pinned in two places: the four hashes of `BEFORE` in `tests/engine/sameWorld.test.ts` (seed 7 scale 0.3 for 1,200 days and seed 1 scale 1 for 400 days, each `created` and `later`) and the two hashes of `'lives the same life until its rules change on purpose'` in `tests/engine/player.test.ts` (seeds 1 and 7, scale 0.1). Task 1 suspends those six, and only those; Task 14 takes them again, once, on the calibrated engine. The self-relative tests of `sameWorld.test.ts` (`'goes on the same from a copy that has lost what is kept beside it'`, `'goes back in time on the spot without remembering the future'`) are never suspended and must pass at the end of every task: every new cache beside the world must be rebuildable from the world alone.
- Information (spec §7.5 bis, R11, R13, R19, R21): true skill, true quality, true valuation and exact private figures never reach a view of an outsider. New estimates use `hash01`, never `world.rng`; one public draw with observer `WORLD` whenever the player looks from outside; an independent draw per access level. Fame is public, exact, the same for everyone, shown in half stars.
- Attention (spec §9), values in the pack: 100 points per person; shareholder 0, director 5, Chair 10, first-level executive 50, CEO 60, +10 to the CEO for each empty executive post; above 100 every operative role of that person performs in proportion `100 / attention`. People of the world never exceed 100 on their own initiative.
- Board (spec §12): 3–7 seats; one head one vote; matters — assembly: sale, listing, liquidation, appointing/revoking independent directors; board: CEO appointment/removal and pay, course, opening a capital increase, dividends, acquisitions.
- Motions keep R31 **as R44 narrowed it** (a motion does not resolve before its deadline, `motionDays` = 14, while `awaitsPlayer(w, m) && asksPlayer(w, m)`: the player can still vote, has not, and is *asked* — for a shareholders' vote by a stake of at least `settings.pauseThreshold` or by an extraordinary kind; for a board vote by sitting there, see Task 8), R28 (dividend cooldowns), R32 (private dealings frozen during exit votes).
- Prices (R42, R48, R53, R57): no discrete event may move the price of a company at once. `Company.nameFactor`, `Company.marketView`, `Company.maturity` and `Company.price` are written only where they are written at the baseline (`stepNameFactor`, `stepMarketView`, the maturity step of `stepCompanyMonth`, `listed.ts`, `cycles.ts`, foundation and worldgen). No function of `team.ts`, `board.ts`, `fame.ts` or `roles.ts` writes them. Fame never enters `nameTarget` or `marketViewTarget`: those read the public *stars* only, as today. The soak test `tests/soak/passages.test.ts` (no one-day move of a business beyond a third at a stage passage) stays as it is.
- Sector cycles (R47): `cycles.ts` is not changed. What the team adds to growth goes inside the `traits` term of `revenueGrowth`, so it is amplified in a boom (`cycle.edgeInBoom`) and fades for giants (`edgeHalvedAtRevenueY`) exactly like quality and the CEO's skill; the course is a plain term of its own (Task 6). A game without cycles (`cycle.on === false`, the old saves) needs no special case.
- Layer-1 soak assertions stay as they are at the baseline (R46–R58), in every file of `tests/soak/`: `world.test.ts` (credible worlds, random loses, giants), `player.test.ts`, `careful.test.ts` (careful play: median at least 1.2× / 2.5× / 8× after 5 / 10 / 20 years, a fifth of the games at 25× or more, **no upper cap**), `patience.test.ts`, `signals.test.ts`, and the banned mechanical tricks: `flipper.test.ts` (reselling ends below the start, i.e. at most 1×), `events.test.ts`, `prelisting.test.ts`, `market.test.ts` (event and formula players: at most 1.5× within 2 years and at most 3× at 5 years **on every seed**), `passages.test.ts`. They are re-reached by tuning pack parameters, never by loosening them; a scripted player may be edited only so that it still plays its tactic under the new rules (e.g. a vote that moved to the board), and the edit is written in the calibration document.
- Calibration method (owner's instruction of 2026-12-22, R46, R58): in medium packages — a quick screen (`npx tsx scripts/screen.ts …`, a minute or two, tuning seeds only) between single changes; one full soak per package on the tuning seeds (`SOAK_FIRST_SEED=1 npm run test:soak`, about three quarters of an hour); one final run, once, on seeds never seen. Seeds 401–430 are **spent** (layer-1 final run); this delivery's final run uses 501–530 (Task 14). Until that final run nobody runs the suite without `SOAK_FIRST_SEED=1`.
- Performance: `npx tsx scripts/bench.ts` keeps its targets (average year under 3 s at full scale, measured about 1 s; a year under 90 s at scale 25).
- Saves: `SAVE_VERSION` goes up by one — **the next `SAVE_VERSION`**, whatever the number is when Task 2 starts (4 at `5e6d0ba`; 5 once R59 has landed) — with exactly one migration. Saves made by the real code of every published version must load and go on: version 1 (`tests/fixtures/v1-eaf46b6.vgsave`), version 2 (`tests/fixtures/v2-7c29552.vgsave`), the layer-1 final version 4 (`tests/fixtures/v4-5237c85.vgsave`, delivery C) and, if R59 raised the version and was published, that one too. Version 3 and the unpublished states of version 4 were never in players' hands and need not load (comment of `migrations[3]`). Old games get the new *structures* (boards, executives, course, fame, attention) and economically **neutral** numbers for them, as every layer-1 migration did (Task 2).
- Desktop only, minimum viewport 1280×720. Playwright is installed: never run `playwright install`; run e2e with `npm run e2e` (the script already passes `--trace off`).
- TDD. Each task ends with `npm run lint && npm run typecheck` and the tests it names, then one commit with an Italian message in the style of `git log --oneline -15` (a sentence, verb in the third person: "Dà a ogni azienda…"). Soak tests and the bench run only where a task says so; the quick screen (`npx tsx scripts/screen.ts prices`, `… choice`) may be run at any time and proves nothing.

## Baseline and drift

**Baseline.** Every existing name, signature, file and test quoted in this plan was checked against commit `5e6d0ba` (main; `SAVE_VERSION = 4`; delivery C of layer 1, pushed at `5237c85`, plus documents), **with R59 in progress** in the working tree by another agent. The first draft was written against `b0ce9e5`; this section replaces its list of substitutions. Before Task 1 the controller checks `git status` and `git log 5e6d0ba..HEAD`: R59 must be committed, reviewed and pushed (there is one editor of the code at a time).

**What R59 is known to add** (read from its uncommitted tree on 2026-12-23; it may still change, so Task 1 re-reads it): `SAVE_VERSION = 5` with `migrations[4]` (it reads `raw.roles` as the array it is at that version — it runs before this delivery's migration, so that is fine); `World.stories` and `src/engine/story.ts` (`recordStory(w, companyId, kind, { ref })`, called for a new CEO in `appointNewCeo`); `PlayerState.costDay`; `src/engine/profile.ts` and a profile in the data pack; `checkStories` in `invariants.ts`; `stories` left out of the fingerprint of `sameWorld.test.ts`, whose hashes it does not change; the fixture `tests/fixtures/v4-5237c85.vgsave`; the company page, the offer card and their texts. Consequences here: this delivery's migration is `migrations[5]` and `SAVE_VERSION` 6 **if** that stands — the tasks say "the next `SAVE_VERSION`" and "N" throughout; the files where the two works overlap are listed under "File Structure" and named again in Tasks 2, 5, 10, 11, 12 and 13.

**What changed in the code between `b0ce9e5` and `5e6d0ba`, and what this plan does about it.**

1. *The price of a name is a stored, slow belief* (R42): `Company.nameFactor`, `nameTarget`, `stepNameFactor` (`knowledge.ts`), on the business only, cash at face value; `reputationFactor`, `aiMarketValue`, `Appraised` are gone (`aiEstimateValue(w, holderId, companyId, known?)`). → New global constraint "Prices"; Tasks 3–7 and 9 each say that nothing they add writes `nameFactor`, `marketView`, `maturity` or `price`, with a test per task that a change at the top moves no price that day; a CEO appointed by a board reaches the price only through `stepNameFactor` (Task 5, Task 9); the redraw of CEO stars (Task 4) moves targets, not prices; `openAcquisitionVote` no longer multiplies by a reputation (Task 9).
2. *Motions wait for the player only when the game would stop for them* (R44): `asksPlayer`, `EXTRAORDINARY`, `settledOutcome` in `governance.ts`; `alertsOf` and `MotionView.waitsForMe` use `asksPlayer`. → Task 8 defines both functions for the two bodies (a seat always asks; a small shareholder still is not waited for), moves the attention list there, and routes `outcomeWithout`, `decisiveVote`, `countVotes` through the new voters; Task 10 rewrites the `alertsOf` rule on the code as it is.
3. *Sector cycles* (R47): `cycles.ts`, `SectorMarket.phase/heat/mood/index`, `sectorPush`, `cycle.edgeInBoom` inside `revenueGrowth`, `cycleOnPrice`. → Task 6's formulas are rewritten on today's `revenueGrowth`: team effects inside `traits` (amplified in booms, halved for giants), the course outside; no rule reads the phase; `cycles.ts` is untouched.
4. *Listed prices* (R48, R53): hidden `Company.marketView`, `stepMarketView`, real price history, 0.5% dealing cost; *stage passages* (R57): `Company.maturity`, a gradual blend, `matureFloor`. → Nothing to change; named in the "Prices" constraint; `passages.test.ts` kept; Task 6 notes that a mature company is valued on twelve months of profit, so cost changes arrive gradually.
5. *Team pay must be in the accounts* — not a drift but an error of the first draft that today's code makes worse: salaries were paid beside `costsM`, so `history.profit`, `runwayMonths`, `annualProfit` and the value of a mature company would have ignored them. → Task 5: pay is part of `c.costsM`, paid inside `stepCompanyMonth`; `staffIn` (`valuation.ts`, behind the new `employeesSeen`) mirrors the new cost formula (Tasks 5 and 6).
6. *Bids received, growth trend, doubling news, `employeesSeen`*: `bids.ts` reads the public CEO stars (`publicStarsAbove`); `growthTrend(w, WORLD, c)` is what Task 9 already used. → Named where they are read (Tasks 4, 9, 10).
7. *Saves*: `migrations[1..3]` live in `save.ts`; versions 1, 2 and (now) 4 are published; fixtures are `tests/fixtures/v1-eaf46b6.vgsave` and `v2-7c29552.vgsave` (the draft's `7d551c3` and `tests/engine/fixtures/*.json.gz` never existed), tested by `tests/engine/publishedSaves.test.ts`; old games get neutral values for everything layer 1 added. → Task 2 rewritten: next version, `migrations/team.ts` with `toTeamShape`, **neutral** `TEAM_FOR_OLD_GAMES`, existing fixtures reused, a fixture for every published version, `publishedSaves.test.ts` amended (two documented exceptions), "no price moves on the day an old game is opened".
8. *Pinned fingerprints*: besides `sameWorld.test.ts` (four hashes) there are two in `tests/engine/player.test.ts`. → Task 1 suspends the six, Task 14 takes them again once; the self-relative tests of `sameWorld.test.ts` stay on.
9. *Soak suite and targets* (R45–R58): `tests/soak/` is now `world`, `player`, `careful`, `patience`, `signals`, `events`, `flipper`, `prelisting`, `market`, `passages` (`shortcuts.test.ts` and `growthShortcuts.test.ts` are gone); seeds come from `soakSeeds` (`tests/soak/players.ts`, default base 401, **spent**; `SOAK_FIRST_SEED=1` for tuning); `scripts/screen.ts` is the quick screen. → Global constraints and Task 14 rewritten: priorities of R46, packages A/B/C with one tuning soak each, quick screens after Tasks 6 and 9, one final run on 501–530, R58's 20% tolerance, three new scripted players under the event limits, the raider of `events.ts` brought up to date. The draft's "seeds 301–320", "caps of shortcuts", and the order of R41 are gone.
10. *R43* (deferred from layer 1): shareholders run by the game never propose. → Task 9 delivers it: the board's quarterly item (d) for a poor CEO was already there; added, in `stepBoardsQuarter`, the largest holder run by the game proposing `liquidation`, `seekSale` or `replaceCeo`, with tests and a statistic.
11. *Numbers of the pack moved*: `qualityGrowth` 0.0745, `ceoGrowth` 0.049, `holderStarsHalfWidth` 0.75, `roundPriceNoise` 0.15. → Task 6's principle test would have failed by equality with the draft's starting values: `effects.commercialGrowth` starts at 0.020 and `effects.fameGrowth` at 0.016; course cost factors start at 1.05 / 0.97 instead of 1.12 / 0.92; tests are written from the pack's values, not literals; Task 4's width test uses the pack's half-width.
12. *Small things*: `personName`, `eyesOn`, `motionView`, `roundView` are private to `views.ts` (Task 11 exports them); `isInFavour` takes an `isFund` argument (Task 9's `holderFavours` works it out); `canAfford` is private to `mna.ts` (exported); the `ceoChanged` news is written in `tick.ts` (moved into `appointCeo`); `it.ts` has four records keyed by kind (Task 1 fills all); `npm run e2e` already passes `--trace off`; `views.ts` is 925 lines; `WORLDS`, `firstDay`, `give`, `isSolid` are private to `e2e/worlds.ts`; `PATHS` in `store.ts` needs the new screen.

Task numbering, the order of the tasks, the data model of Task 1 and the list "Scelte del pianificatore" are kept; amended entries of that list are marked. The choices that the new code forced, taken the conservative way, are under "Scelte da confermare" at the end.

## Review Focus

1. **A director, the Chair, an executive or the CEO dies, or the company ends, while a board vote waits for the player** → the seat is vacated, the count is taken over the directors still seated, the motion still closes (or is voided with the company), the card shows the final state. (Tests in Task 8.)
2. **The player loses the right to a seat (sells, or is diluted by a round) while a board motion awaits their vote** → the seat goes at once, the motion no longer waits for them, a notice says why. (Test in Task 10.)
3. **An old save, or a tiny or huge world, has companies whose cap table gives nobody a seat by right** (listed giant with no 20% holder, only funds, founders dead) → a valid board of independents with a Chair, no invariant failure. (Tests in Tasks 2 and 7.)
4. **The player asks for a seat in a round and then cancels, or the round fails, or is oversubscribed so that they do not lead it** → no seat, money back as before, and the preview had said "if" in plain words. (Tests in Tasks 10 and 13.)
5. **Nobody is free to take a post** (pool empty, everyone at 100 points, world at scale 0.05 or 25) → posts stay empty or new people are created; never a loop, never a person of the world above 100. (Tests in Tasks 5 and 7.)
6. **A board, a death or a shareholders' vote changes the CEO; a Chair is elected; the course changes; an executive is hired; an old game is opened** → no price and no stored belief (`nameFactor`, `marketView`, `maturity`, `price`) changes on that day; the market's opinion follows by its monthly step (R42). (Tests in Tasks 2, 3, 4, 5, 6 and 9.)
7. **A player with a seat and a stake below the pause threshold; a player with a large stake and no seat** → the first is waited for and time stops for the board item, the second is neither waited for nor stopped by it; shareholders' votes behave as R44 left them. (Tests in Tasks 8 and 10.)

---

## File Structure

```
src/engine/
  types.ts        + ExecArea, Course, Exec, Seat, SeatKind, InvestorRight, Board, MotionBody; fields on Role,
                    Company, Motion, Round, PlayerState, World; new MotionKind, NewsKind, Command members
  datapack.ts     + TeamParams, FameParams (Params.team, Params.fame) with zod schemas
  roles.ts        NEW  the person -> posts index (World.roles) and attention
  fame.ts         NEW  fame value, stars, events, yearly step
  team.ts         NEW  executives, CEO appointment, talent pool, salaries, hire/fire/quit, area skills, course
  board.ts        NEW  seat rights, seats, Chair, blocs, preview, quarterly agenda, AI directors, AI holders' proposals
  knowledge.ts    + skillStars (stars of a person); stars(…, 'ceo') delegates to it; nameTarget, marketViewTarget,
                    stepNameFactor, stepMarketView are NOT changed
  governance.ts   motions of two bodies: voters, head count, casting vote, deferral, agenda; awaitsPlayer / asksPlayer
  proposals.ts    shareholders' proposals routed to assembly or board agenda; independents
  financials.ts   growth and costs read team, fame, course, focus; team pay is part of the month's costs
  valuation.ts    staffIn mirrors the new cost formula (nothing else: no price formula changes)
  rounds.ts       finance in the price; seat requests; investor seat at closing
  investors.ts    fame in the conviction of investors
  mna.ts          the acquirer's board approves before the target's assembly votes
  cycles.ts, macro.ts, listed.ts (prices)   NOT changed
  lifecycle.ts, people.ts, tick.ts, worldgen.ts, invariants.ts, player.ts, bids.ts, listed.ts, captable.ts   wiring
  migrations/team.ts NEW  the frozen migration to the next SAVE_VERSION and its literal neutral defaults
  upgrade.ts      NEW  what the current engine does once to a world just migrated
  teamViews.ts    NEW  governanceView, personView, fameRankingView, boardPreviewView (views.ts is 925 lines)
  viewTypes.ts, views.ts   + fields; re-export of the new views
src/datapacks/fittizio-it/params.json   + team, fame; retuned model values (Task 14)
src/worker/       protocol.ts (+ seat notice), handler.ts (+ queries person, fameRanking, boardPreview), alerts.ts
src/ui/
  components/Governance.tsx  NEW   components/PersonLink.tsx  NEW   components/BoardPreview.tsx  NEW
  screens/PersonPage.tsx     NEW   screens/CompanyPage.tsx, Rankings.tsx, Decisions.tsx
  components/MotionCard.tsx, ProposeVote.tsx, Notices.tsx, actions/RoundAction.tsx, PrivateActions.tsx, BidActions.tsx
  store.ts (+ screen 'person')
src/i18n/it.ts    + governance, person, course, execArea, seatKind, board motion texts, notices
scripts/          soak.ts (+ team statistics), screen.ts (+ the new scripted players), make-old-save.ts NEW
tests/engine/     roles, fame, peopleStars, team, effects, board, boardMotions, matters, playerBoard, teamViews,
                  migrationTeam (.test.ts); publishedSaves.test.ts, sameWorld.test.ts, player.test.ts (pinned hashes)
tests/fixtures/   v1-eaf46b6.vgsave, v2-7c29552.vgsave (exist), v4-5237c85.vgsave (R59 adds it; else Task 2),
                  one more for R59's version if it was published (Task 2)
tests/ui/         governance, person, boardDecisions, seatPreview (.test.tsx)
tests/soak/       team.test.ts NEW, board.ts + board.test.ts NEW (scripted players of this delivery),
                  events.ts (the raider follows votes to the board), players.ts (seed base of the final run)
e2e/              board.spec.ts NEW, seat.spec.ts NEW, worlds.ts (+ director, seatRound), saves.spec.ts (+ old save)
docs/             calibrazione-strato-2a.md NEW, come-provare.md (+ section)
```

**Files that R59 is editing now** (company "Profilo", cost basis per holding, richer offer card — see "Baseline and drift"): `src/engine/types.ts` (`World.stories`, `StoryEvent`, `PlayerState.costDay`), a new `src/engine/story.ts`, `views.ts`, `viewTypes.ts` (`CompanyView`, `BidView`), `save.ts` (`SAVE_VERSION`, `migrations[4]`, `SHAPE`), `worldgen.ts` (`WORLD_VERSION`), `invariants.ts` (`checkStories`), `tick.ts`/`people.ts`/`rounds.ts`/`listed.ts`/`lifecycle.ts` (story events), `datapack.ts` + the pack (business lines), `src/i18n/it.ts`, `src/ui/screens/CompanyPage.tsx`, `src/ui/screens/Deals.tsx`, `src/ui/components/actions/BidActions.tsx`, `tests/engine/helpers.ts`, `tests/ui/helpers.ts`, `tests/engine/publishedSaves.test.ts`, `tests/fixtures/`. Tasks 1, 2, 5, 10, 11, 12 and 13 touch the same files: each of them starts by reading those files as they are then, and keeps what R59 put there.

Conventions used below: "test" files run with `npx vitest run <file>`; `mid(r)` is `(r.low + r.high) / 2`; `AVERAGE` is 0.5; all new pack values are **proposed** starting values that Task 14 may change, except those marked *fixed by the spec*; "the fixtures" are all the files of `tests/fixtures/*.vgsave`; "the tuning soak" is `SOAK_FIRST_SEED=1 npm run test:soak`.

---

### Task 1: The shape — types, pack parameters, roles index, attention

**Files:** Modify `src/engine/types.ts`, `datapack.ts`, `lifecycle.ts`, `people.ts`, `proposals.ts`, `worldgen.ts`, `invariants.ts`, `save.ts` (only `SHAPE`/`damageIn` for the new shape; the migration is Task 2), `governance.ts`, `rounds.ts`, `player.ts`, `views.ts`, `tick.ts`, `index.ts`, `src/i18n/it.ts`, `src/datapacks/fittizio-it/params.json`, `tests/engine/helpers.ts`, `tests/engine/sameWorld.test.ts`, `tests/engine/player.test.ts` (the pinned hashes), `tests/engine/datapack.test.ts`, and the layer-1 tests that touch `w.roles` (`lifecycle.test.ts`, `people.test.ts`, `tick.test.ts`, `save.test.ts`). Create `src/engine/roles.ts`, `tests/engine/roles.test.ts`.

**Interfaces — Consumes:** existing `Role`, `RoleKind`, `Company`, `Motion`, `Round`, `PlayerState`, `World` (`types.ts`); `Params` (`datapack.ts`); `appointNewCeo`, `settleDeath` (`people.ts`); `foundCompany`, `endCompany` (`lifecycle.ts`).

**Interfaces — Produces** (the whole data model of this delivery; later tasks add behaviour, not fields):

```ts
// types.ts
export type ExecArea = 'finance' | 'operations' | 'commercial' | 'product';
export type Course = 'growth' | 'balance' | 'profit';
export const COURSES: readonly Course[] = ['growth', 'balance', 'profit'];   // payloads carry the index
export type SeatKind = 'stake' | 'investor' | 'independent';
export type MotionBody = 'assembly' | 'board';

export interface Role { personId: Id; companyId: Id; kind: RoleKind; area: ExecArea | null; sinceDay: Day }
//   kind 'shareholder' is never stored (R38/D12: the cap table says it); area is non-null only for 'cLevel'.

export interface Exec { personId: Id; sinceDay: Day; salaryM: Cents }
/** holderId: whose right the seat is (the holder itself may sit, or a delegate); null for an independent. */
export interface Seat { personId: Id; kind: SeatKind; holderId: Id | null; sinceDay: Day }
/** A seat won as a condition of a round; it stands while the holder keeps at least half of `shares`. */
export interface InvestorRight { holderId: Id; roundId: Id; shares: number; sinceDay: Day }
export interface Board { size: number; seats: Seat[]; chairId: Id | null; investorRights: InvestorRight[] }

// added to Company
  course: Course;
  ceoSinceDay: Day;
  /** Monthly, paid by the company; decided by the board where there is one. */
  ceoPayM: Cents;
  execs: Record<ExecArea, Exec | null>;
  /** Null until the company has a shareholder who is not a founder; then for life. */
  board: Board | null;
// added to Motion
  body: MotionBody;
  /** Nobody votes before this day; equal to openedDay unless the item waits for a meeting or was deferred. */
  votingFromDay: Day;
  deferredOnce: boolean;
  /** Directors who asked for the item, ascending. */
  backers: Id[];
  /** Position among the board items of the same company applied on the same day; 0 for the assembly. */
  order: number;
// added to Round
  seatOffered: boolean;
  /** Subscribers who ask for a board seat if they lead the round, ascending. */
  seatRequests: Id[];
// added to PlayerState
  /** One point each 1 January, the last 100: for the Carriera screen of delivery B. */
  careerHistory: { day: Day; fame: number; skill: number }[];
// changed in World
  roles: Record<Id, Role[]>;     // by person; each list by ascending companyId, then kind; no empty lists
  talent: Id[];                  // living people of the world open to a post, ascending
// MotionKind gains: 'course' | 'ceoPay' | 'electChair' | 'acquire' | 'appointIndependent' | 'revokeIndependent'
// (ProposableKind gains its two new members in Task 9, with the rules that use them.)
// NewsKind gains: 'execHired' | 'execLeft' | 'courseChanged' | 'chairElected' | 'seatChanged'
// Person.repIndustry: comment becomes "0..1: fame in the business world, public (see fame.ts)". Not renamed.
```

```ts
// datapack.ts — Params gains `team: TeamParams; fame: FameParams` (strict zod objects, every key required)
export interface TeamParams {
  attention: Record<RoleKind, number>;      // {shareholder:0, director:5, chair:10, cLevel:50, ceo:60}  fixed by the spec
  attentionPerVacantPost: number;           // 10   fixed by the spec
  attentionLimit: number;                   // 100  fixed by the spec
  vacantEffect: number;                     // 0.6  an empty post is covered at this part of the CEO's skill
  postsByStage: Record<Stage, number>;      // {idea:0, seed:1, early:2, growth:4, mature:4, decline:2}
  fillOrder: ExecArea[];                    // ['commercial','product','operations','finance']
  hireMinRunwayMonths: number;              // 9
  candidatesPerSearch: number;              // 5
  appeal: { byStage: Record<Stage, number>; perRunwayYear: number; perFame: number; slack: number };
            // byStage {idea:.25, seed:.35, early:.45, growth:.6, mature:.7, decline:.3}; .05; .5; .25
  execSalaryM: Record<Stage, Cents>;        // {idea:300000, seed:400000, early:600000, growth:1000000, mature:1800000, decline:800000}
  ceoPayM: Record<Stage, Cents>;            // {idea:0, seed:300000, early:600000, growth:1200000, mature:2500000, decline:1000000}
  salaryPerStar: number;                    // 0.15  per public star above 3
  livingShare: number;                      // 0.7   part of a salary spent at once (person -> WORLD)
  grantProbability: number;                 // 0.25  an executive hired by a private company gets shares
  grantPart: [number, number];              // [0.002, 0.01] of the company after the issue
  fireBelowStars: number;                   // 2
  fireAfterMonths: number;                  // 12
  layoffRunwayMonths: number;               // 3
  quitYearly: number;                       // 0.06  per executive
  poachShare: number;                       // 0.5   of those who leave, taken by another company
  ceoQuitYearly: number;                    // 0.02
  retireAge: number;                        // 72
  talentPerCompany: number;                 // 0.5   size of the pool, per live company
  worldgenFilled: number;                   // 0.7   chance that a post wanted at creation is filled
  effects: {
    commercialGrowth: number;               // 0.020 monthly growth per point of commercial skill
    fameGrowth: number;                     // 0.016 monthly growth per point of lead fame above fame.centre
    operationsCosts: number;                // 0.10  part of costs saved per point of operations skill
    financeOverhead: number;                // 0.20  part of overhead saved per point of finance skill
    financeRoundPrice: number;              // 0.10  of the negotiated valuation per point of finance skill
    productDriftM: number;                  // 0.002 quality gained a month per point of product skill
    fameConviction: number;                 // 0.3   added to an investor's conviction per point of lead fame
    chairFameWeight: number;                // 0.3   weight of the Chair in lead fame, the rest is the CEO
  };
  course: Record<Course, { growthM: number; costs: number; noise: number }>;
            // growth {0.006, 1.05, 1.25}; balance {0, 1, 1}; profit {-0.004, 0.97, 0.8}
            // (costs were 1.12 / 0.92 in the first draft: on all costs that is more than most sectors' margin, and a
            //  public change of course would have told everybody a year ahead that profits, hence the price, would jump)
  courseByStage: Record<Stage, Course>;     // idea, seed, early: 'growth'; growth: 'balance'; mature, decline: 'profit'
  courseCashMonths: number;                 // 6
  board: {
    sizeByStage: Record<Stage, number>;     // {idea:3, seed:3, early:3, growth:5, mature:7, decline:5}
    maxSize: number;                        // 7    fixed by the spec
    stakePerSeat: number;                   // 0.20 one number chosen in the spec's 15–20%
    seatRoundMinPart: number;               // 0.25 of the shares issued by the round, to win its seat
    independentMinFame: number;             // 0.35
    poorCeoStars: number;                   // 2.5  (the POOR_CEO_STARS of governance.ts moves here in Task 9)
  };
}
export interface FameParams {
  initial: [number, number];                // [0.10, 0.35]
  centre: number;                           // 0.3
  driftY: number;                           // 0.03 of the distance from the centre, a year
  worldgenByStage: Record<Stage, number>;   // {idea:0, seed:.02, early:.08, growth:.2, mature:.3, decline:.1}  CEO of a company created with a past
  worldgenListed: number;                   // 0.15
  events: { ipo: number; soldWell: number; bankrupt: number; liquidated: number;
            dismissedCeo: number; dismissedExec: number; resignedInCrisis: number };
            // .10, .06, -.15, -.08, -.08, -.03, -.05
  yearly: { healthyCeo: number; doubled: number; richList: number };   // .02, .04, .02
  richListSize: number;                     // 100
  chairShare: number;                       // 0.5  of an event's change, to the Chair
  execShare: number;                        // 0.25 to each executive
}
```

```ts
// roles.ts — the only module that writes World.roles
export function rolesOf(w: World, personId: Id): readonly Role[];                    // [] when none
export function addRole(w: World, role: Role): void;                                  // throws on a duplicate (person, company, kind, area)
export function removeRole(w: World, personId: Id, companyId: Id, kind: RoleKind, area?: ExecArea | null): void;
/** Drops every post held in the company by the people it names (CEO, executives, directors). */
export function clearCompanyRoles(w: World, c: Company): void;
/** Points a post costs that person: the table, +attentionPerVacantPost for each empty post of a CEO's
 *  company, and 0 for a plain director's seat in the company the person leads (see Scelte 5). */
export function attentionCost(w: World, role: Pick<Role, 'personId' | 'companyId' | 'kind'>): number;
export function attentionOf(w: World, personId: Id): number;                          // sum over rolesOf
/** min(1, attentionLimit / attentionOf): what operative roles of the person are worth. */
export function focusOf(w: World, personId: Id): number;
/** Whether taking the post keeps the person within the limit; always true for the player. */
export function canTake(w: World, personId: Id, kind: RoleKind, companyId: Id): boolean;
```

Behaviour in this task: `foundCompany` sets `course: w.pack.params.team.courseByStage.idea`, `ceoSinceDay: w.day`, `ceoPayM: 0`, four `null` execs, `board: null`, and calls `addRole`; `appointNewCeo` uses `removeRole`/`addRole` and sets `ceoSinceDay`; `settleDeath` and `endCompany` use `rolesOf`/`clearCompanyRoles`; `hasNewCeo` in `proposals.ts` reads `c.ceoSinceDay`; `openMotion` fills `body: 'assembly'`, `votingFromDay: w.day`, `deferredOnce: false`, `backers: []`, `order: 0`; `openRound` fills `seatOffered: false`, `seatRequests: []`; `addPlayer` fills `careerHistory: []`; `emptyWorld`/`mkWorld` have `roles: {}`, `talent: []`; `mkCompany` gets the five new fields with the same defaults as `foundCompany` (`course: 'balance'`); `mkPerson` unchanged. `WORLD_VERSION` in `worldgen.ts` and `version` in `mkWorld` stay what they are until Task 2. In `save.ts`: `SHAPE.roles` becomes `'record'`, `SHAPE.talent` is `'array'`, and the loop of `damageIn` over `w.roles` walks the record. The fields that layer 1 added since the first draft of this plan (`nameFactor`, `marketView`, `maturity` on `Company`; `stories`, `costDay` if R59 has landed) are left exactly as they are. Wherever a `Record<MotionKind, …>`, a `Record<NewsKind, …>` or an exhaustive `switch` needs the new members, add them now with neutral content: `THRESHOLDS` → `'simple'` for the six new kinds; `isInFavour` → `false` and `applyMotion` → nothing (both until Task 9); the six new kinds are not added to `EXTRAORDINARY` (`governance.ts`); `NEWS_KEYS` in `views.ts` → `{ open: [], money: [] }`; in `it.ts` the records keyed by kind — `motion` (names), `motionText` (`title`, `what`, `then`), `newsTag`, `newsText` (`plain`) — get an entry for every new member: the names of the six kinds (`course: 'cambio di rotta'`, `ceoPay: 'compenso dell’amministratore'`, `electChair: 'elezione del Presidente'`, `acquire: 'acquisto di un’altra azienda'`, `appointIndependent: 'nomina di un consigliere indipendente'`, `revokeIndependent: 'revoca di un consigliere indipendente'`) and one plain sentence for each new kind of news and each new decision card (final wording in Tasks 12 and 13).

- [ ] **Step 1: Write the failing tests** in `tests/engine/roles.test.ts`:
  - `'keeps a person\'s posts sorted and forgets people without posts'`: after `addRole` for companies 30 then 20, `rolesOf(w, p).map(r => r.companyId)` is `[20, 30]`; after removing both, `Object.hasOwn(w.roles, p)` is `false`.
  - `'costs what the table says'`: director → `attentionOf === 5`; Chair → `10`; executive → `50`; CEO of a company with four empty posts → `100`; the same CEO after two posts are filled (set `c.execs.finance`, `c.execs.product`) → `80`.
  - `'does not charge a CEO for sitting on the board they lead'`: CEO (4 empty posts) + `director` role in the same company → `100`; + `director` in another company → `105`, `focusOf` → `100 / 105`.
  - `'says whether a post fits'`: `canTake(w, ceoWith100, 'director', other)` is `false`; `canTake(w, playerId, 'ceo', any)` is `true` even at 200 points.
  - `'a new company has a course, no executives and no board'`: after `foundCompany`, `c.course === 'growth'`, `Object.values(c.execs)` all `null`, `c.board === null`, `rolesOf(w, c.ceoId)` equals `[{ personId, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day }]`.
  - in `tests/engine/datapack.test.ts`: `'refuses a pack without team or fame parameters'` (delete each → `DataPackError`), and `'reads the attention table of the spec'`: `pack.params.team.attention` equals `{ shareholder: 0, director: 5, chair: 10, cLevel: 50, ceo: 60 }`, `attentionPerVacantPost === 10`, `attentionLimit === 100`, `board.maxSize === 7`, `board.stakePerSeat === 0.2`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/roles.test.ts tests/engine/datapack.test.ts` → FAIL (`roles.ts` missing).
- [ ] **Step 3: Implement** the types, the two pack interfaces with their zod schemas and the values above in `params.json`, `roles.ts`, and the wiring listed under "Behaviour in this task". Update the layer-1 tests that build `w.roles` as an array to the record form (same assertions).
- [ ] **Step 4: Invariants.** In `invariants.ts` add `checkRoles`: every key of `w.roles` is a living person; lists non-empty and sorted; every `ceo` role matches `company.ceoId` and vice versa; every non-null `c.execs[area]` and every `c.board.seats[i]` has its role (`cLevel` with that area, `director`, or `chair` for `chairId`) and vice versa; `w.talent` ascending, living, not the player; `c.course` is one of `COURSES`; `ceoPayM` and `salaryM` non-negative integers. Test `'reports a post that the index does not know'` in `tests/engine/tick.test.ts`: set `c.execs.finance = { personId, sinceDay: 0, salaryM: 1 }` without `addRole` → `checkInvariants(w)` has one problem containing `'execs.finance'`.
- [ ] **Step 5: Suspend the pinned fingerprints, and only those.** In `tests/engine/sameWorld.test.ts` turn the loop over `BEFORE` into `it.skip`, and in `tests/engine/player.test.ts` turn `'lives the same life until its rules change on purpose (seed %i)'` into `it.skip.each`, both with the comment `// Taken again once at the end of delivery 2A (plan Task 14).`; add to `sameWorld.test.ts` `'is the same world twice'`: two `createWorld(pack(), { seed: 7, scale: 0.3 })` advanced 400 days have equal `fingerprint`. The other tests of `sameWorld.test.ts` stay on and pass.
- [ ] **Step 6: Run** `npm run lint && npm run typecheck && npm test` → all PASS (4 skipped: the two worlds of `BEFORE` and the two seeds of `player.test.ts`).
- [ ] **Step 7: Commit** — `Dà alle aziende e alle persone la forma dello strato 2: rotta, dirigenti, consiglio, incarichi per persona, attenzione`.

---

### Task 2: Saves — the next version, the migration, real old saves

"N" below is `SAVE_VERSION` as it is when this task starts (4 at `5e6d0ba`, 5 if R59 has landed and raised it); this task makes it N + 1 and adds `migrations[N]`. Nothing in this task hard-codes the number except the two constants.

**Files:** Create `src/engine/migrations/team.ts`, `src/engine/upgrade.ts`, `scripts/make-old-save.ts`, `tests/engine/migrationTeam.test.ts`, and the fixtures that are missing (Step 1). Modify `src/engine/save.ts`, `worldgen.ts` (`WORLD_VERSION`), `tests/engine/helpers.ts` (`version` in `mkWorld`), `tests/engine/save.test.ts`, `tests/engine/publishedSaves.test.ts`.

**Interfaces — Consumes:** Task 1 shapes; `migrations`, `SAVE_VERSION`, `deserialize`, `problemsOf` (`save.ts`); `hash01` (`rng.ts`); the fixtures `tests/fixtures/v1-eaf46b6.vgsave`, `v2-7c29552.vgsave`, `v4-5237c85.vgsave`.

**Interfaces — Produces:**

```ts
// migrations/team.ts — frozen once released: it imports nothing from the engine but hash01 and types
/** The team numbers of a game begun before teams existed: the structures work, the accounts do not move. */
export const TEAM_FOR_OLD_GAMES: TeamParams;
/** The fame numbers of such a game: a literal copy of params.fame as shipped with this version. */
export const FAME_FOR_OLD_GAMES: FameParams;
/** eslint-disable-next-line @typescript-eslint/no-explicit-any */
export function toTeamShape(raw: any): any;
// upgrade.ts
/** What the engine of today does once to a world that `migrate` has just brought up from `fromVersion`.
 *  Empty in this task; Tasks 5 and 7 add the talent pool and the boards. It may draw from w.rng. */
export function upgradeLoaded(w: World, fromVersion: number): void;
/** The first version whose worlds were born with teams: the one this task introduces. */
export const TEAM_VERSION: number;
// save.ts
export const SAVE_VERSION = /* N + 1 */;   // migrations[N] = toTeamShape
```

`deserialize` remembers the version the save had; `problemsOf` calls `upgradeLoaded(w, thatVersion)` after the shape, the pack and `damageIn` have been checked and before `checkInvariants` (the invariants of Tasks 5 and 7 expect what the upgrade builds). A save already at the current version is not upgraded.

**Neutral values (R42's precedent, `migrations[2]` and `migrations[3]`: "a game begun before keeps the numbers it began with").** `TEAM_FOR_OLD_GAMES` has every key of `TeamParams`. The keys that say *who sits where* are the shipped ones (attention table, `postsByStage`, `fillOrder`, `candidatesPerSearch`, `appeal`, firing and leaving rates, `talentPerCompany`, `courseByStage`, `courseCashMonths`, the whole `board` block). The keys that move money or growth are neutral: `execSalaryM` and `ceoPayM` all 0, `salaryPerStar: 0`, `grantProbability: 0`, `vacantEffect: 1`, every number of `effects` 0 except `chairFameWeight` (a weight), and `course` equal to `{ growthM: 0, costs: 1, noise: 1 }` for all three courses. So an old game shows boards, executives, a course and fame, its board decides what boards decide, and its growth, costs, round prices and investors are computed exactly as before. `FAME_FOR_OLD_GAMES` is not neutralised: fame is information, and what it does to money is in `effects`.

`toTeamShape` rules (all deterministic from the save itself): `roles` array → record by person, each role gains `area: null`; every company gains `course: 'balance'`, `ceoSinceDay` = the `sinceDay` of its `ceo` role, else `foundedDay`, `ceoPayM: 0`, four `null` execs, `board: null`; every motion gains `body: 'assembly'`, `votingFromDay: openedDay`, `deferredOnce: false`, `backers: []`, `order: 0`; every round gains `seatOffered: false`, `seatRequests: []`; `talent: []`; player (if any) gains `careerHistory: []`; `pack.params` becomes `{ team: TEAM_FOR_OLD_GAMES, fame: FAME_FOR_OLD_GAMES, ...params }` (existing keys untouched); every living person's `repIndustry` becomes `min(1, lo + (hi - lo) * hash01(seed, id, 8) + bonus)` with `[lo, hi] = FAME_FOR_OLD_GAMES.initial` and `bonus` = `FAME_FOR_OLD_GAMES.worldgenByStage[stage] + (listed ? FAME_FOR_OLD_GAMES.worldgenListed : 0)` of the company they lead (0 for the others, and `lo` exactly for the player). `nameFactor`, `marketView`, `maturity`, `price`, `history`, `markets` and everything R59 added are not touched: no price moves on the day an old game is opened.

- [ ] **Step 1: Have a real save of every published version.** `tests/fixtures/v1-eaf46b6.vgsave` and `v2-7c29552.vgsave` exist and are never rebuilt. `v4-5237c85.vgsave` (delivery C, the layer-1 final version) is being added by the R59 work; if it is not in the tree, build it. If R59 raised `SAVE_VERSION` and its commit was pushed, build one for that commit too, named `v<its version>-<short hash>.vgsave`. To build one: write `scripts/make-old-save.ts` — `npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.vgsave>` imports `<checkout>/src/engine/index.ts` and `<checkout>/src/datapacks/fittizio-it/index.ts` dynamically, then `createWorld(loadDataPack(rawFittizioIt), { seed: 77, scale: 0.05 })`, `addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' })`, buys 100 shares of the first listed company with `applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares: 100 })`, `advanceDays(w, 400)`, and writes `gzipSync(serialize(w))` (the format of `src/storage/file.ts`). Run it against a worktree of the published commit:

  ```bash
  git worktree add /tmp/vg-old <commit> && ln -s "$PWD/node_modules" /tmp/vg-old/node_modules
  npx tsx scripts/make-old-save.ts /tmp/vg-old tests/fixtures/v<version>-<commit>.vgsave
  git worktree remove --force /tmp/vg-old
  ```
  Expected: each file under 1 MB; `JSON.parse(gunzip(file)).version` is the version of that commit. If an old checkout lacks one of the calls, stop and report BLOCKED: fixtures are never edited by hand (economy review, progress.md).
- [ ] **Step 2: Write the failing tests** in `tests/engine/migrationTeam.test.ts`, each `it.each` over all the fixtures:
  - `'opens a real save of %s'`: `const w = deserialize(read(name))` → `w.version === SAVE_VERSION`, `checkInvariants(w)` is `[]`, `w.pack.params.team` equals `TEAM_FOR_OLD_GAMES`, and every key of `params.model`, `params.knowledge` and the other layer-1 parameters deep-equals what `migrate` gave before this task (take them from a `deserialize` of the same file with `migrations[N]` and `upgradeLoaded` stubbed out, or compare with the raw save where the key existed).
  - `'keeps the player\'s money and shares'`: `w.cash[w.playerId!]` and every `c.shares[w.playerId!]` equal those of the raw JSON.
  - `'moves no price on the day it is opened'`: for every company of the raw save, `nameFactor`, `marketView`, `maturity` and `price` are the same after `deserialize` (for versions 1 and 2, `nameFactor` and `marketView` are 1, `maturity` 0 or 1 as `migrations[3]` gives them).
  - `'gives everybody a fame and every company a course'`: every living person has `0 <= repIndustry <= 1`, at least two different values exist, the player's is `FAME_FOR_OLD_GAMES.initial[0]`; every company has `course === 'balance'` and a `ceoSinceDay <= w.day`.
  - `'opens the same way twice'`: `JSON.stringify(deserialize(read(name)))` twice is equal.
  - `'goes on for two years'`: 24 × `advanceDays(w, 30)` with `checkInvariants(w)` `[]` each time; `totalCash(w) === 0`; `w.pack.params` deep-equals what it was on loading.
  - and once: `'the neutral defaults have the shape of the pack of today'`: `loadDataPack` accepts the shipped pack with `team` and `fame` replaced by the two literals; the keys listed above as neutral have exactly the neutral values; every other key of `TEAM_FOR_OLD_GAMES`, and all of `FAME_FOR_OLD_GAMES`, deep-equal `loadDataPack(rawFittizioIt).params` (this last half holds until the pack changes after release; then that half is deleted, not the literals).
- [ ] **Step 3: Run** `npx vitest run tests/engine/migrationTeam.test.ts` → FAIL (no migration from version N).
- [ ] **Step 4: Implement** `toTeamShape`, the literals, `upgradeLoaded` (empty body), the wiring in `save.ts`, the new version in `worldgen.ts` and `helpers.ts`. In `tests/engine/save.test.ts` extend the hand-made cases (`it.each([1, 2, 3])` at `5e6d0ba`) only as far as needed to keep them passing (they strip the new fields before setting the old version). In `tests/engine/publishedSaves.test.ts`: the list of `describe.each` holds every fixture; `'opens with all that was in it'` keeps comparing with `keeps(raw, w)` after two more documented exceptions, next to the one for listed charts — `roles` (compared as the same roles, flattened and sorted, each with `area: null`) and every person's `repIndustry` (it was 0 and unused) — and `'goes on with the economy it began with, where names cost nothing'` stays as it is for versions 1 and 2 (`nameFactor === 1` after 400 days: boards and new CEOs must not break it, since `reputation` is neutral there).
- [ ] **Step 5: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 6: Commit** — `Apre nello strato 2 le partite salvate con le versioni pubblicate, provate su salvataggi veri, con i conti con cui sono nate`.

---

### Task 3: Fame

**Files:** Create `src/engine/fame.ts`, `tests/engine/fame.test.ts`. Modify `people.ts` (`createPerson`), `player.ts` (`addPlayer`, `stepPlayerMonth` untouched), `lifecycle.ts` (`endCompany`), `listed.ts` (`executeIpo`), `mna.ts` (`executeAcquisition`), `worldgen.ts`, `tick.ts`, `invariants.ts`, `index.ts`.

**Interfaces — Consumes:** `FameParams` (Task 1); `Company.board`, `Company.execs` (empty until Tasks 5 and 7, read already); `richestPersons(w, n)` (`rankings.ts`); `revenueByYear`, `annualProfit` (`valuation.ts`); `trueValuePerShare`.

**Interfaces — Produces:**

```ts
export function fameOf(w: World, personId: Id | null | undefined): number;      // repIndustry; fame.centre for nobody
export function fameStars(fame: number): number;                                 // Math.round((1 + 4 * fame) * 2) / 2
export function initialFame(w: World, personId: Id): number;                     // lo + (hi - lo) * hash01(w.seed, personId, 8)
export function bumpFame(w: World, personId: Id, delta: number): void;           // clamps to 0..1; nothing for the dead
/** Lead fame of a company, 0..1: (1 - chairFameWeight) × CEO + chairFameWeight × Chair (the CEO again without a Chair). */
export function leadFame(w: World, c: Company): number;
export type FameEvent = 'ipo' | 'soldWell' | 'bankrupt' | 'liquidated';
/** The CEO gets fame.events[event]; the Chair chairShare of it; each executive execShare of it. */
export function onCompanyEvent(w: World, c: Company, event: FameEvent): void;
/** Each 1 January: the yearly gains, then the drift of everybody towards the centre; the player's career point. */
export function stepFameYear(w: World): void;
```

Rules. `createPerson` sets `repIndustry = initialFame(w, id)` (no draw from `world.rng`); `addPlayer` sets it to `fame.initial[0]`. `executeIpo` → `'ipo'`. `executeAcquisition` → `'soldWell'` when `pricePerShare >= trueValuePerShare(w, target)` before the transfer, nothing otherwise. `endCompany` with fate `'bankrupt'` → `'bankrupt'`, `'liquidated'` → `'liquidated'`, before roles are cleared. `stepFameYear` (called in `stepYear` after deaths are settled): for each live company, its CEO gains `yearly.healthyCeo` if in post for at least 365 days, `c.distressMonths === 0` and (`annualProfit(c) > 0` or `revenueByYear(c.history)` shows `last > before`), and `yearly.doubled` if `last >= 2 * before`; the persons among `richestPersons(w, fame.richListSize)` gain `yearly.richList`; then every living person: `fame += driftY * (centre - fame)`; then, with a player, push `{ day, fame, skill }` to `careerHistory` (keep the last 100). Worldgen: after `createCompanies`, the CEO of each company gains `worldgenByStage[stage] + (listed ? worldgenListed : 0)` once. **No price reads fame** (Global Constraints, "Prices"): `nameTarget`, `marketViewTarget`, `publicStarsAbove` (`bids.ts`) and `trueValuation` are untouched by this task; fame reaches a company only through growth, the conviction of investors and who accepts a post (Tasks 5 and 6).

- [ ] **Step 1: Write the failing tests** (`tests/engine/fame.test.ts`):
  - `'shows fame in half stars'`: `fameStars(0) === 1`, `fameStars(0.3) === 2`, `fameStars(0.55) === 3`, `fameStars(1) === 5`.
  - `'starts everybody between the two ends, without touching the generator'`: `const before = { ...w.rng }`; `initialFame` of 200 ids all within `[0.10, 0.35]`, `w.rng` equals `before`; `createPerson(w).repIndustry === initialFame(w, id)`.
  - `'a listing makes the CEO famous, and the Chair half as much'`: CEO at 0.3, Chair at 0.3 (hand-built `board`) → after `onCompanyEvent(w, c, 'ipo')` `0.4` and `0.35`; an executive `0.325`.
  - `'a bankruptcy costs fame'`: `endCompany(w, c.id, 'bankrupt')` → former CEO `0.3 - 0.15`.
  - `'never leaves 0..1'`: `bumpFame(w, p, 5)` → `1`; `bumpFame(w, p, -5)` → `0`.
  - `'drifts slowly to the centre'`: persons at 0.9 and 0.1 leading nothing, `fame.yearly.richList` set to 0 in the test, `stepFameYear` → `0.9 - 0.03 * 0.6` and `0.1 + 0.03 * 0.2` (to 10 decimals).
  - `'rewards a year at the head of a healthy company'`: CEO since 400 days, history of 24 profitable months → `+0.02` before the drift; not when `distressMonths = 1`.
  - `'counts the Chair in the fame a company is led with'`: CEO 0.2, Chair 0.8 → `leadFame === 0.7 * 0.2 + 0.3 * 0.8`; no board → `0.2`.
  - `'moves no price'`: `trueValuation(w, c)` and `nameTarget(w, c)` are the same before and after `bumpFame(w, c.ceoId, 0.5)` and after `onCompanyEvent(w, c, 'ipo')`.
  - `'writes the player\'s career once a year'`: after `stepFameYear`, `w.player!.careerHistory.at(-1)` equals `{ day: w.day, fame: fameOf(w, playerId), skill: 0.5 }`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/fame.test.ts` → FAIL (`fame.ts` missing).
- [ ] **Step 3: Implement** `fame.ts` and the wiring. Add to `invariants.ts`: `repIndustry` finite and within 0..1 for every person.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Dà a ogni persona una fama che nasce dai risultati: quotazioni, vendite, fallimenti, anni alla guida di aziende sane`.

---

### Task 4: The stars of a person

**Files:** Modify `src/engine/knowledge.ts`; Create `tests/engine/peopleStars.test.ts`; adjust `tests/engine/knowledge.test.ts` where it pins the old CEO draw.

**Interfaces — Consumes:** `rolesOf` (Task 1); existing `seesFromWithin`, `insiderSince`, `starsSight` internals, `LEVEL`, `STARS_MARGIN`, `MIN_STARS_HALF_WIDTH`, `SENIORITY_YEARS`, `SENIORITY_GAIN`, `AVERAGE_SKILL`, `hash01` (all in `knowledge.ts`).

**Interfaces — Produces:**

```ts
/** A person's skill as a range of 1 to 5 stars, at least one star wide, as far as the observer can tell. */
export function skillStars(w: World, observerId: Id, personId: Id): { low: number; high: number };
// stars(w, observerId, c, 'ceo') now returns skillStars(w, observerId, c.ceoId); 'quality' is unchanged.
```

Rules (R13, R21). Sight: `outsider` (half-width `outsiderStarsHalfWidth`) unless the person holds an operative post (`ceo` or `cLevel`) in a company the observer sees from within (`seesFromWithin`), then `holder` (`holderStarsHalfWidth`); `seniorHolder` (half-width − 0.5, floor 0.5) once both the observer's `insiderSince` and the person's `sinceDay` in that company are at least 3 years old — "they get sharper after the person has worked in the company". Take the sharpest over the person's posts. Eyes: `WORLD` when the level is `outsider` and the observer is the player; the observer otherwise. Draw: `hash01(w.seed, eyes, personId, 2, level)` — it does not depend on the company, so a person who changes company, or holds two posts, is never drawn twice at the same level. A person without posts is seen from outside by everyone. The player's own skill: exact (`low === high`, rounded to half stars) when `observerId === personId`. An id that is nobody's (a company whose `ceoId` names no person) is seen as `AVERAGE_SKILL`, as today.

**What reads these stars, and what follows for prices (R42).** `stars(w, WORLD, c, 'ceo')` feeds `nameTarget` and `marketViewTarget` (`knowledge.ts`), `publicStarsAbove` (`bids.ts`), `appraiseShare` (`investors.ts`), `isInFavour` (`governance.ts`) and the views. The old draw was `hash01(w.seed, eyes, c.id, 1, c.ceoId, level)`; the new one differs, so the public stars of every CEO change once, in new games and on loading an old one. That changes the *targets* of the market's beliefs, never the beliefs: `nameFactor` and `marketView` are stored, `stepNameFactor` moves the first by at most `reputation.monthlyStep` a month and `stepMarketView` the second by its reversion. In games of versions 1 and 2 `reputation.perCeoStar` and `stockMarket.view.perStar` are 0 and nothing moves at all. This task changes neither function, nor `foundCompany` and `worldgen.ts`, which set `nameFactor` to `nameTarget` at birth.

- [ ] **Step 1: Write the failing tests:**
  - `'always contains the truth and is at least a star wide'`: for 300 persons with random skills, `low <= 1 + 4 * skill <= high` and `high - low >= 1`.
  - `'is the same from outside whichever company the person leads'`: the same person as CEO of A, then (roles moved) of B → identical `skillStars(w, playerId, p)`; and equal to `stars(w, playerId, B, 'ceo')`.
  - `'is one public opinion for the player outside'`: `skillStars(w, playerId, p)` equals `skillStars(w, WORLD, p)`; a fund's differs for at least one of 50 persons.
  - `'draws again from within, so that two views cannot be crossed'`: with 2% of the company, the range comes from a different draw (statistically: over 200 persons the two centres differ in more than 150).
  - `'sharpens after three years together'`: holder since 4 years, executive since 4 years → width `<= 2 × max(0.5, holderStarsHalfWidth − 0.5) + 0.5` (the pack has 0.75: at most 1.5 stars); executive since 1 year → the plain holder width (at most `2 × holderStarsHalfWidth + 0.5`).
  - `'a new opinion of a CEO moves no price at once'` (R42): on a company with `reputation` on, `trueValuation(w, c)` is computed from the stored `nameFactor`; after replacing `c.ceoId` by a person whose public stars are 2 higher, `trueValuation` is unchanged that day, and after one `stepNameFactor(w, c)` `nameFactor` has moved by a factor of at most `exp(monthlyStep)`. And on the fixture `v4-5237c85`: `deserialize` leaves every `nameFactor` as saved.
  - `'tells the player their own skill exactly'`: `skillStars(w, playerId, playerId)` is `{ low: 3, high: 3 }` for skill 0.5.
- [ ] **Step 2: Run** `npx vitest run tests/engine/peopleStars.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS (update the pinned CEO-star expectations of `knowledge.test.ts` to the new draw).
- [ ] **Step 5: Commit** — `Stima l'abilità di una persona una volta sola per chi la guarda da fuori, qualunque azienda guidi`.

---

### Task 5: Executives and the market of talent

**Files:** Create `src/engine/team.ts`, `tests/engine/team.test.ts`. Modify `people.ts` (`appointNewCeo` moves to `team.ts` as `appointCeo`; `settleDeath` stops touching roles and CEOs), `lifecycle.ts` (`possibleFounders`), `financials.ts` (`stepCompanyMonth` pays the team inside the month's costs), `valuation.ts` (`staffIn`), `tick.ts`, `worldgen.ts`, `upgrade.ts`, `invariants.ts`, `views.ts` (`NEWS_KEYS.ceoChanged`), `index.ts`; with R59 in, the `recordStory(w, company.id, 'ceo', { ref: ceo.id })` of `appointNewCeo` moves into `appointCeo`.

**Interfaces — Consumes:** `rolesOf`, `addRole`, `removeRole`, `canTake`, `attentionOf` (Task 1); `fameOf`, `leadFame`, `bumpFame` (Task 3); `skillStars` (Task 4); `stars(w, WORLD, …)`; `runwayMonths` (`financials.ts`); `issueShares`; `transfer`; `createPerson`; `age`.

**Interfaces — Produces:**

```ts
export const EXEC_AREAS: readonly ExecArea[] = ['finance', 'operations', 'commercial', 'product'];
export type LeaveHow = 'dismissed' | 'laidOff' | 'resigned' | 'poached' | 'retired' | 'died';
/** How attractive the company is to a candidate, 0..1: stage, up to two years of runway, lead fame above the centre. */
export function appeal(w: World, c: Company): number;
/** What the post pays a month: the stage's figure × (1 + salaryPerStar × (public stars of the person − 3)). */
export function salaryFor(w: World, c: Company, personId: Id, post: ExecArea | 'ceo'): Cents;
/** Up to candidatesPerSearch people of w.talent, drawn with w.rng, who would come (skill <= appeal + slack,
 *  canTake) — for 'ceo' also the company's own executives; ascending ids. May be empty. */
export function findCandidates(w: World, c: Company, post: ExecArea | 'ceo'): Id[];
export function hireExec(w: World, c: Company, area: ExecArea, personId: Id): Exec;   // leaves w.talent; maybe a grant of shares
export function vacate(w: World, c: Company, area: ExecArea, how: LeaveHow): void;     // fame, news, back to w.talent if alive and under retireAge
/** Puts `personId` (or, if null, the best candidate by the chooser's stars; a new person if none) at the head. */
export function appointCeo(w: World, c: Company, personId: Id | null, how: LeaveHow | 'founded'): Person;
/** Takes the person out of every post, in every company: CEO replaced, executive posts emptied, seats left to board.ts. */
export function leaveAllPosts(w: World, personId: Id, how: LeaveHow): void;
/** Makes a person of the world above the limit give up posts until within it (seats elsewhere, newest first). */
export function shedOverload(w: World, personId: Id): void;
/** What the CEO and the executives cost the company this month. */
export function teamPayM(w: World, c: Company): Cents;
/** Pays them; called by stepCompanyMonth, which has counted teamPayM in the month's costs. */
export function payTeamMonth(w: World, c: Company): void;
export function stepTeamMonth(w: World, c: Company): void;
export function refillTalent(w: World): void;
/** Skill a company gets in an area, 0..1: the executive's skill × focusOf, or vacantEffect × the CEO's skill × focusOf. */
export function areaSkill(w: World, c: Company, area: ExecArea): number;
export function leadSkill(w: World, c: Company): number;                               // CEO skill × focusOf; 0.5 without a CEO
```

Rules.
- **Pool.** `refillTalent` (monthly, before the companies' steps): drops the dead, those of `retireAge` or more and those with an operative post; while shorter than `ceil(talentPerCompany × live companies)`, adds `createPerson(w)`. People leaving a post rejoin it unless it already holds twice the target.
- **Pay.** Team pay is a cost like the others: it must be in `c.costsM`, in the month's `profit` in `c.history`, hence in `monthlyBurn`, `runwayMonths`, `annualProfit` and the value of a mature company — otherwise a company would run out of cash that its accounts say it has. In `stepCompanyMonth`: `const pay = teamPayM(w, c)`; `c.costsM = monthlyCosts(w, c, sector) + pay`; `transfer(w, c.id, WORLD, c.costsM - pay, 'costs')`; `payTeamMonth(w, c)`. `monthlyCosts` itself stays without the pay (worldgen's `addPast` uses it for the years before there was a team). `payTeamMonth`: for the CEO (`c.ceoPayM`) and each executive (`salaryM`): `transfer(w, c.id, person, pay, 'salary')` then `transfer(w, person, WORLD, round(livingShare × pay), 'living')`. Where the company has no board, `c.ceoPayM` is set to `salaryFor(w, c, c.ceoId, 'ceo')` at the start of `stepCompanyMonth` (the CEO decides alone); with a board it changes only by a board decision (Task 9). `staffIn` (`valuation.ts`), which works the staff back from a month's costs for an outsider's count (`employeesSeen`), subtracts the team pay of today as well: the pay of that past month is not kept, and the count is rough by design.
- **Hire** (`stepTeamMonth`, at most one a month): if filled posts < `postsByStage[stage]` and (`runwayMonths >= hireMinRunwayMonths` or `annualProfit(c) > 0`), for the first empty area of `fillOrder`: `findCandidates`; the CEO picks the highest `mid(skillStars(w, c.ceoId, id))` (ties: lowest id). Salary = `salaryFor` at hiring. Grant: private companies below `mature`, with `chance(w, grantProbability)`: `issueShares` so that the grant is a part of the company drawn evenly in `grantPart`.
- **Fire.** In post ≥ `fireAfterMonths` and `mid(skillStars(w, c.ceoId, exec)) < fireBelowStars` → `vacate(…, 'dismissed')` (fame `events.dismissedExec`). `runwayMonths < layoffRunwayMonths` → the best paid goes, `'laidOff'`, no fame change.
- **Leave.** Each executive, each month: `chance(w, quitYearly / 12)` → with `chance(w, poachShare)` look at three companies drawn with `randInt` over `w.companyIds`; the first with that area empty and wanted and a higher `appeal` hires them (`'poached'`); otherwise `'resigned'`, with fame `events.resignedInCrisis` when the company has `distressMonths > 0` or under 3 months of runway. A CEO: `chance(w, ceoQuitYearly / 12)` → `appointCeo(w, c, null, 'resigned')` (same crisis rule). Age ≥ `retireAge` on 1 January → `'retired'`.
- **CEO.** `appointCeo` candidates: `findCandidates(w, c, 'ceo')`; chooser's eyes: the Chair if any, else the largest holder that is a person, else `WORLD`. The outgoing CEO loses the role, gets fame `events.dismissedCeo` when `how === 'dismissed'`, and rejoins the pool; shares stay theirs. News `ceoChanged` with `data: { name, how }`, written here for every way a CEO changes (today `tick.ts` writes it for `replaceCeo` only, with `{ name }`: that call goes; `NEWS_KEYS.ceoChanged.open` gains `'how'`); and so is R59's `recordStory(…, 'ceo', …)`, once for every change.
- **Prices (R42).** `appointCeo`, `hireExec`, `vacate`, `leaveAllPosts` write neither `nameFactor`, `marketView`, `maturity` nor `price`. A new CEO has other public stars, so `nameTarget` and `marketViewTarget` change, and the stored beliefs follow them month by month through the unchanged `stepNameFactor` and `stepMarketView`; the CEO's skill moves revenue from the next month on. That is the only way a change at the top reaches a price, whoever decided it (a board, a death, a resignation).
- **Death.** `tick.ts` calls `leaveAllPosts(w, id, 'died')` right after `settleDeath(w, id)`.
- **Founders.** `possibleFounders` excludes anyone with an operative post.
- **News.** `execHired` / `execLeft` (`data: { name, area, how }`) are written only when `concernsPlayer(w, c.id, null)` (like `roundOpened`, R15).
- **Worldgen.** After the companies: `refillTalent`; then for each company by ascending id, each wanted post is filled with probability `worldgenFilled` through `findCandidates`/`hireExec` (no grant). `upgradeLoaded` for `fromVersion < TEAM_VERSION` calls `refillTalent(w)`.
- **Limit.** Whenever a post empties, `shedOverload(w, c.ceoId)`. `invariants.ts`: no person other than the player has `attentionOf > attentionLimit`.

- [ ] **Step 1: Write the failing tests** (`tests/engine/team.test.ts`):
  - `'pays salaries through the ledger, and counts them in the accounts'`: executive at `salaryM: 400_000`, CEO at `ceoPayM: 300_000` → after `stepCompanyMonth` the company's cash moved by `revenueM − costsM` with `c.costsM === monthlyCosts(w, c, sector) + 700_000`, the last point of `c.history` has `profit === revenueM − costsM`, the executive has `+120_000` (30% of the pay, `livingShare` 0.7), `totalCash(w) === 0`.
  - `'a new CEO moves no price that day'` (R42): `trueValuation(w, c)`, `c.nameFactor`, `c.marketView` and, for a listed company, `c.price` are the same right after `appointCeo(w, c, null, 'dismissed')` as right before, whatever the stars of the newcomer; after `stepCompanyMonth` `nameFactor` has moved by a factor of at most `exp(reputation.monthlyStep)`.
  - `'an outsider still counts the staff roughly right'`: for a company with a paid team, `staffIn(w, c, c.history.at(-1)!)` equals `c.employees` (±1).
  - `'prices a post by the public stars, not by the truth'`: two persons with the same public stars and skills 0.2/0.9 → equal `salaryFor`.
  - `'fills one empty post a month when there is cash for it'`: seed company, 12 months of runway, pool of 5 → after `stepTeamMonth`, `c.execs.commercial !== null`, the others `null`; with 2 months of runway and a loss → all `null`.
  - `'the best refuse a weak company'`: `appeal` 0.35, slack 0.25: a pool of persons all with skill 0.9 → `findCandidates` is `[]`; with lead fame 0.9 (`perFame` 0.5) → not empty.
  - `'an empty post is covered by the CEO at 60%'`: CEO skill 0.8, no executive → `areaSkill(w, c, 'finance') === 0.48`; with an executive of skill 0.7 → `0.7`.
  - `'an overloaded person is worth less in every operative post'`: the player as hand-made CEO of two companies with full teams (120 points) → `leadSkill` of both is `skill × 100 / 120`.
  - `'dismisses who looks poor after a year, and it costs them fame'`: executive seen by the CEO at `mid < 2` since 13 months → post `null`, fame `-0.03`, person in `w.talent`.
  - `'an executive may be taken by a more attractive company'`: force the draws (`quitYearly: 12`, `poachShare: 1`) → the person is the commercial executive of the other company, one role only.
  - `'a death empties every post and the company finds another CEO'`: `leaveAllPosts(w, ceo, 'died')` → `c.ceoId` changed, `rolesOf(w, ceo)` is `[]`, `c.ceoSinceDay === w.day`.
  - `'a person of the world never goes above 100'` (Review Focus 5): a CEO with four executives and three seats elsewhere (75 points) loses all four executives (115) → after `shedOverload`, `attentionOf === 100` and the three seats elsewhere are gone, newest first; a CEO with four empty posts and no other post stays at exactly `100` and keeps the post.
  - `'an empty pool leaves posts empty or makes new people, and ends'` (Review Focus 5): `w.talent = []`, `talentPerCompany: 0` → `stepTeamMonth` returns, posts stay `null`; `appointCeo(w, c, null, 'resigned')` returns a new living person.
  - `'worlds are born with teams'`: `createWorld(pack, { seed: 3, scale: 0.1 })` → some growth-stage company has 4 executives, no idea-stage company has any, `checkInvariants(w)` is `[]`, every executive is alive and has exactly one operative post.
- [ ] **Step 2: Run** `npx vitest run tests/engine/team.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement `team.ts` and the wiring (`applyMotion` for `replaceCeo` calls `appointCeo(w, company, null, 'dismissed')`; in `stepMonth`: `refillTalent(w)` once after `stepMarkets`, then for each company `stepCompanyMonth` (which pays the team), `stepDistressMonth`, and, if the company is still there, `maybeProposeRound` and `stepTeamMonth`); update the `settleDeath` tests of `people.test.ts` (the CEO is replaced by `leaveAllPosts`, asserted in `team.test.ts`).
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Dà alle aziende dirigenti di finanza, operazioni, commerciale e prodotto, che il mondo assume, paga, licenzia e si contende`.

---

### Task 6: What moves a company — team, fame, course, attention in the formulas

**Files:** Modify `src/engine/financials.ts`, `valuation.ts` (`staffIn` only), `rounds.ts`, `investors.ts`, `team.ts` (course), `tick.ts`; Create `tests/engine/effects.test.ts`. Not modified: `cycles.ts`, `knowledge.ts`, the price formulas of `valuation.ts`.

**Interfaces — Consumes:** `areaSkill`, `leadSkill` (Task 5); `leadFame` (Task 3); `TeamParams.effects`, `.course` (Task 1).

**Interfaces — Produces:**

```ts
// financials.ts
/** The parts of this month's expected growth that come from the company and its people (before the halving for giants, the boom edge, traitWeight, sector, cycle and damping). */
export function growthParts(w: World, c: Company): { quality: number; ceo: number; commercial: number; fame: number; course: number };
// team.ts
/** What a CEO run by the game wants: courseByStage[stage], or one step towards 'profit' from the course in
 *  force when runwayMonths < courseCashMonths and the company is not raising. */
export function wantedCourse(w: World, c: Company): Course;
export function setCourse(w: World, c: Company, course: Course): void;        // news 'courseChanged' if the player holds shares
```

Formulas. In `revenueGrowth` (as it stands at the baseline, with sector cycles) only the `skill` line, the `traits` line, one added term and the noise change; the halving for giants, the boom edge, `sectorPush`, the macro term, the share damping and the band stay where they are:

```
quality    = qualityGrowth × (c.quality − 0.5)
ceo        = ceoGrowth × (leadSkill(c) − 0.5)                       // was the raw skill
commercial = effects.commercialGrowth × (areaSkill(c,'commercial') − 0.5)
fame       = effects.fameGrowth × (leadFame(c) − fame.centre)
traits     = quality + ceo + commercial + fame
             // then, unchanged: if traits > 0, ÷ (1 + annualRevenue / edgeHalvedAtRevenueY) when that is set,
             // and × (1 + cycle.edgeInBoom × max(0, heat)): people count most when there is much to win
course     = course[c.course].growthM where traitWeight[stage] > 0 and c.revenueM > 0, else 0
expected   = baseGrowth[stage] + market growth / 12 + sectorPush(w, sector, stage, heat)
             + traitWeight[stage] × traits + macro.growth × cyclicality + course
             // then, unchanged: if expected > 0, × (1 − marketShare) ^ shareDamping; the monthly band
noise sd   = noiseSd[stage] × course[c.course].noise
monthlyCosts = round( (overhead × (1 − effects.financeOverhead × (areaSkill(c,'finance') − 0.5)) + staff + variable)
                      × course[c.course].costs × (1 − effects.operationsCosts × (areaSkill(c,'operations') − 0.5)) )
               // overhead is overheadM[stage] × (1 + capitalOverhead × capitalIntensity), as today; team pay is added
               // by stepCompanyMonth (Task 5), not here
quality   += effects.productDriftM × (areaSkill(c,'product') − 0.5)  each month in stepCompanyMonth, clamped to 0.02..0.98
negotiatedValuation ×= 1 + effects.financeRoundPrice × (areaSkill(c,'finance') − 0.5)          (rounds.ts)
conviction (appraiseShare) = max(0, 1 + perStar × (average − 3) + effects.fameConviction × (leadFame(c) − fame.centre))   (investors.ts)
```
`growthParts` returns the five parts before the halving, the boom edge and `traitWeight`. `monthlyCosts` and `wantedStaff` are also used by worldgen's `addPast`: there the company has no team yet, which is the intended baseline. `staffIn` (`valuation.ts`) divides the month's costs by the same two factors before working the staff back, with the course and the skills of today. Course without a board: at each quarter start a company with `board === null` does `setCourse(w, c, wantedCourse(w, c))`.

**Sector cycles.** `cycles.ts`, `sectorPush`, `cycleOnPrice` and the phases are not touched, and no rule of this delivery reads `SectorMarket.phase`, `heat` or `mood`: a CEO run by the game chooses the course by stage and cash alone (`wantedCourse`), not by the phase. The team's contribution sits inside `traits`, so a boom multiplies it and a giant halves it, as for quality; the course does not.

**Prices (R42, R57).** Nothing here writes a price or a belief. Of the lines above, only the finance factor acts at once, and on the price of *new* shares in a round alone, within what `roundPriceNoise` (0.15 in the pack) already allows: `trueValuation` does not read it. Growth and costs change the accounts from the next month; a mature company is valued on twelve months of profit, so a change of course or of executive moves its value by a twelfth a month at most. Product quality drifts by thousandths a month and reaches the price through the public stars and `nameFactor`, slowly.

**Old games.** With `TEAM_FOR_OLD_GAMES` (Task 2) `commercial`, `fame` and `course` are 0, the two cost factors and the finance factor are 1, the noise is unchanged, quality does not drift, and `leadSkill` is the CEO's raw skill (people of the world never go above 100 points): the month of a company is computed as at the baseline.

- [ ] **Step 1: Write the failing tests** (`tests/engine/effects.test.ts`, each on a hand-built seed-stage company in `mkWorld` — where cycles are off and the heat of every sector is 0 — with `ignoreReputation(w)`, `traitWeight.seed = 1` and noise set to 0 by `noiseSd.seed = 0`; expected numbers are written from the pack's values, never as literals):
  - `'a better commercial executive sells more'`: skill 0.9 vs 0.1 → `growthParts.commercial` differs by `effects.commercialGrowth × 0.8`, and next month's `revenueM` by that much growth (±1 cent).
  - `'a famous CEO or Chair brings customers'`: lead fame 0.8 vs 0.3 → `growthParts.fame` differs by `effects.fameGrowth × 0.5`.
  - `'the course trades growth for cash'`: `'growth'` vs `'profit'` → monthly growth higher by `course.growth.growthM − course.profit.growthM` and costs higher by `course.growth.costs / course.profit.costs`.
  - `'a boom multiplies what good people add, a giant halves it, the course is untouched'`: with `heat = 1` in the company's sector and positive traits, the growth that comes from `commercial` is `1 + cycle.edgeInBoom` times that at `heat = 0`; with `edgeHalvedAtRevenueY` set to the company's yearly revenue it is half; `course` adds the same in all three cases.
  - `'in an old game the team moves nothing'`: with `w.pack.params.team = TEAM_FOR_OLD_GAMES`, two twin companies, one with four executives of skill 0.9, a famous Chair and course `'growth'`, the other with none, average fame and `'balance'` → equal `revenueM` and `costsM` after `stepCompanyMonth`, equal `pricePerShare` of a round, equal `quality`.
  - `'nothing here moves a price at once'` (R42): `trueValuation(w, c)` is the same before and after `hireExec` in each area, `setCourse` and a change of Chair, on the same day.
  - `'operations and finance cut costs'`: operations 0.9 vs 0.5 → costs × `(1 − effects.operationsCosts × 0.4)`; finance 0.9 vs 0.5 → only the overhead part × `(1 − effects.financeOverhead × 0.4)`.
  - `'product raises quality over time'`: product 1.0 for 12 months → `quality` up by `12 × effects.productDriftM × 0.5`; never above 0.98.
  - `'a good finance executive gets a better price in a round'`: `openRound` twice on twin worlds → `pricePerShare` ratio `1 + effects.financeRoundPrice × 0.4` (±1 cent), and `trueValuation` equal in both.
  - `'investors lean towards famous leaders'`: a round priced so that an investor's appraisal is just below the hurdle with lead fame 0.3 → `chooseTicket` is `null`; with 0.9 → a ticket.
  - `'attention above 100 weakens the CEO'`: same CEO at 100 and at 125 points → `growthParts.ceo` uses `skill` and `skill × 0.8`.
  - `'for a young company people can count more than the idea'` (spec §5): with the shipped pack, for stage `seed`: `(ceoGrowth + effects.commercialGrowth) × 0.8 + effects.fameGrowth × 0.7 > qualityGrowth × 0.8`. With the pack of `5e6d0ba` (`qualityGrowth` 0.0745, `ceoGrowth` 0.049) and the starting values above it is 0.0664 against 0.0596 (the first draft's 0.015 and 0.012 gave exactly 0.0596 and would have failed); it must keep holding after Task 14.
  - `'a company without a board changes course by itself when cash is short'`: runway 4 months, course `'growth'` → after a quarter start, `'balance'`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/effects.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS; then, without asserting anything, `npx tsx scripts/screen.ts prices` and `npx tsx scripts/screen.ts choice`, and note the numbers in the task report: they are the first sight of what the team does to the scripted players (the calibration itself is Task 14). (Layer-1 tests that pin exact revenue or cost figures use `mkCompany` companies with `course: 'balance'`, an average CEO and full focus; where a pinned figure moves because of `vacantEffect`, give the test company four executives of skill 0.5 with a new helper `mkTeam(w, c, skill = 0.5)` in `tests/engine/helpers.ts`.)
- [ ] **Step 5: Commit** — `Fa dipendere crescita, costi, qualità e prezzo degli aumenti da squadra, fama, rotta e attenzione di chi guida`.

---

### Task 7: The board — rights, seats, Chair

**Files:** Create `src/engine/board.ts`, `tests/engine/board.test.ts`. Modify `team.ts` (`leaveAllPosts` vacates seats), `rounds.ts` (`closeRound` calls `syncBoard`), `mna.ts` (`takeOver` calls `syncBoard`), `tick.ts`, `worldgen.ts`, `upgrade.ts`, `invariants.ts`, `index.ts`, `tests/engine/migrationTeam.test.ts`.

**Interfaces — Consumes:** `isFounder(w, c, holderId)` (`player.ts`; move it to `captable.ts` unchanged and re-export from `player.ts`); `holdersOf`, `stake`; `addRole`, `removeRole`, `canTake` (Task 1); `fameOf` (Task 3); `w.talent`, `shedOverload` (Task 5); `PUBLIC`.

**Interfaces — Produces:**

```ts
export interface SeatClaim { holderId: Id; kind: 'stake' | 'investor'; priority: number }
/** Whether some holder (the public included) is not a founder. */
export function hasOutsideHolder(w: World, c: Company): boolean;
/** Rights to a seat, strongest first. A holder (never PUBLIC) has max(floor(stake / stakePerSeat), 1 if it has a
 *  standing investor right) claims; the k-th has priority stake / k; ties by ascending holder id.
 *  `shares`/`outstanding` let a preview ask "what if". */
export function seatClaims(w: World, c: Company, shares?: Record<Id, number>, outstanding?: number,
                           rights?: InvestorRight[]): SeatClaim[];
/** clamp(max(sizeByStage[stage], claims), 3, maxSize). */
export function boardSize(w: World, c: Company, claims: number): number;
/** Brings the board in line with the cap table. `direct`: fill independents and Chair without a vote
 *  (worldgen, a world just migrated). Returns true if any seat changed. */
export function syncBoard(w: World, c: Company, o?: { direct?: boolean }): boolean;
export function syncBoards(w: World, o?: { direct?: boolean }): void;                 // every company, ascending id
export function grantInvestorRight(w: World, c: Company, holderId: Id, roundId: Id, shares: number): void;
export function directorsOf(c: Company): Id[];                                        // seat order; [] without a board
export function seatOf(c: Company, personId: Id): Seat | null;
/** Somebody for a seat: the most famous of candidatesPerSearch people drawn from w.talent who canTake it and
 *  do not sit there already; a new person if none. */
export function recruitDirector(w: World, c: Company): Id;
export function seatIndependent(w: World, c: Company, personId: Id): boolean;         // false if no vacancy or cannot take
export function removeIndependent(w: World, c: Company, personId: Id): boolean;
export function setChair(w: World, c: Company, personId: Id): boolean;                // must be a director who canTake 'chair'
export function vacateSeats(w: World, personId: Id): void;                            // every board; Chair too
// Bloc and BoardBlocs are declared in types.ts (viewTypes.ts may import types from there only)
export type Bloc = 'founders' | 'investors' | 'independent';
export interface BoardBlocs { size: number; founders: number; investors: number; independent: number; vacant: number;
                              majority: 'founders' | 'investors' | 'none' }
/** Seats by whose right they are: a founder's, another holder's, nobody's. Majority: more than half of `size`. */
export function boardBlocs(w: World, c: Company, seats?: Seat[], size?: number): BoardBlocs;
```

`syncBoard` algorithm, in this order: (1) no board and no outside holder → return false; no board otherwise → create `{ size: 0, seats: [], chairId: null, investorRights: [] }`. (2) Drop investor rights whose holder has fewer than `ceil(shares / 2)` shares now. (3) `claims = seatClaims(…)`, `size = boardSize(…)`, keep the first `size` claims. (4) Right seats: a seat of kind `stake`/`investor` stays while its holder still has a kept claim for it; the others go (role removed). For each kept claim without a seat: the holder itself sits if it is a living person not yet on this board who `canTake` it (the player always sits for their first claim); otherwise `recruitDirector`. The seat's `kind` is `'investor'` if the holder's only ground is the investor right, else `'stake'`. (5) Independents: at most `size − right seats`; beyond that the newest go. With `direct`, vacancies are filled by `recruitDirector`. (6) Chair: if `chairId` is not a director → `null`; with `direct` and no Chair → the most famous director who `canTake` it (ties: lowest id). (7) For the player: a `seatChanged` news entry (`data: { change: 'gained' | 'lost', seats }`, `concernsPlayer` true) whenever the number of seats held in their right changes. Called: for each company at month start (last in the per-company sequence), after `closeRound`, after `takeOver`; `syncBoards(w, { direct: true })` at the end of world creation (before the warm-up) and in `upgradeLoaded` for `fromVersion < TEAM_VERSION`. `syncBoard` writes seats and roles only: no price, no belief (Global Constraints, "Prices").

- [ ] **Step 1: Write the failing tests** (`tests/engine/board.test.ts`):
  - `'a company of founders alone has no board'`; `'the first outside shareholder brings one, for life'`: after `issueShares(w, c.id, fund, …)` + `syncBoard` → `c.board !== null`; after the fund sells everything back → still not null.
  - `'gives a seat for every 20%'`: stakes 55/25/12/8 → `seatClaims` is 2 for the first, 1 for the second, none for the others.
  - `'an investor seat is protected while half the shares are kept'`: right for 1,000 shares; holder at 600 → claim; at 499 → none, and `board.investorRights` is `[]` after `syncBoard`.
  - `'investors can outnumber a founder who still has most of the shares'` (spec §12): founder 55%, three funds 15% each with investor rights (seed stage, size 3) → size 5, blocs `{ founders: 2, investors: 3, majority: 'investors' }`.
  - `'grows to seven and no further: larger stakes first'`: founder 40% and eight holders at 7.5% each with investor rights → `size === 7`, the founder has 2 seats, five holders with the lowest ids have one, three have none.
  - `'a fund sits through a delegate, a person sits themself'`: seat of the fund has `holderId === fund.id` and a `personId` that is a person; the founder's seat has `personId === holderId`.
  - `'a founder CEO with no team keeps their seat'`: CEO at 100 points sits (cost 0) — `attentionOf === 100`.
  - `'who is at the limit sends a delegate'`: a holder-person with 100 points elsewhere → the seat's `personId !== holderId`, and nobody of the world is above 100.
  - `'fills the rest with independents, directly at creation'`: listed company, no holder at 20% (Review Focus 3) → `syncBoard(w, c, { direct: true })` gives `size` seats all `'independent'` and a Chair among them.
  - `'without direct appointment the seats stay vacant'`: `seats.length < size`, `boardBlocs.vacant === size − seats.length`.
  - `'a director who dies leaves the seat, the Chair too'`: `leaveAllPosts(w, chair, 'died')` → not in `directorsOf(c)`, `c.board.chairId === null`.
  - `'tells the player when a seat is won or lost'`: player from 19% to 21% then `syncBoard` → one `seatChanged` news with `change: 'gained'`; back to 19% → `'lost'`.
  - `'tiny and old worlds get valid boards'` (Review Focus 3): `createWorld(pack, { seed: 5, scale: 0.05 })` and each of the fixtures through `deserialize`: every company with an outside holder has `3 <= board.size <= 7`, `seats.length === size`, a Chair who is a director; `checkInvariants` is `[]`. Add the same assertion to `migrationTeam.test.ts`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/board.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement; add to `invariants.ts`: board size within 3..`maxSize`, `seats.length <= size`, no person twice on a board, `chairId` null or a director, right seats backed by a claim.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Dà un consiglio di amministrazione a ogni azienda con soci esterni: posti per quota, posti protetti degli investitori, indipendenti, Presidente`.

---

### Task 8: Board votes in the motion machinery

**Files:** Modify `src/engine/governance.ts`, `calendar.ts` (`nextQuarterStart`), `tick.ts` (`applyMotions` order), `board.ts` (`vacateSeats` drops votes), `invariants.ts` (`checkAttention`), `tests/engine/helpers.ts`; Create `tests/engine/boardMotions.test.ts`. `tests/engine/governance.test.ts` and `tests/engine/playerGovernance.test.ts` (the R44 cases) are not edited.

**Interfaces — Consumes:** `directorsOf`, `seatOf` (Task 7); `rolesOf` (Task 1); `Motion.body`, `votingFromDay`, `deferredOnce`, `backers`, `order` (Task 1); `addMonths`, `quarterStart` (`calendar.ts`); the existing `asksPlayer`, `awaitsPlayer`, `settledOutcome`, `earlyOutcome`, `finalOutcome`, `tally`, `countVotes`, `outcomeWithout`, `decisiveVote`, `mayVote`, `EXTRAORDINARY`, `refreshAttention` (`governance.ts`).

**Interfaces — Produces:**

```ts
// calendar.ts
export function nextQuarterStart(d: Day): Day;                 // the first quarter start after d
// governance.ts
export const BOARD_KINDS: readonly MotionKind[] =              // decided by the board where there is one
  ['replaceCeo', 'capitalIncrease', 'dividend', 'course', 'ceoPay', 'electChair', 'acquire'];
/** 'board' for a BOARD_KIND in a company with a board, else 'assembly'. */
export function bodyOf(w: World, companyId: Id, kind: MotionKind): MotionBody;
/** openMotion gains an options argument; body is bodyOf(...) unless the kind is board-only and there is no board (throws). */
export function openMotion(w: World, companyId: Id, kind: MotionKind, proposerId: Id | null,
  payload?: Record<string, number>, o?: { atNextMeeting?: boolean }): Motion;
/** Who may vote now and with what weight: shares for the assembly, 1 for each director. */
export function votersOf(w: World, m: Motion): { voterId: Id; weight: number }[];
export function weightOf(w: World, m: Motion, voterId: Id): number;
export function castVote(w: World, motionId: Id, voterId: Id, vote: 'yes' | 'no'): void;   // also throws before votingFromDay
/** Unchanged signatures, now for both bodies (see Rules): */
export function awaitsPlayer(w: World, m: Motion): boolean;
export function asksPlayer(w: World, m: Motion): boolean;
export function addBacker(w: World, motionId: Id, directorId: Id): void;
/** The Chair puts an item off to the next meeting. */
export function deferItem(w: World, motionId: Id, byPersonId: Id): 'ok' | 'notChair' | 'alreadyDeferred' | 'protected';
// stepMotionsDay(w, voteOf): same signature; voteOf is asked for each voter of votersOf on votingFromDay + 1.
```

Rules. Board motions always have `threshold: 'simple'` and count heads over the directors seated when counting (votes of people no longer seated are ignored and deleted). Early outcome: passed when `2 × yes > seats`; rejected when `2 × no > seats`; with all seats voted and `yes === no`, the Chair's vote decides. At the deadline: `yes > no` passes, `no > yes` fails, a tie goes the way the Chair voted, and fails if the Chair did not vote or there is none. A board without directors rejects at the deadline. `MotionResult` for a board motion: `yes`/`no` heads, `outstanding` seats, `playerShares` the seats voting in the player's right. `atNextMeeting`: `votingFromDay = nextQuarterStart(w.day)`, `deadlineDay = votingFromDay + motionDays`. `deferItem`: only the Chair; only on `votingFromDay` or before; `'protected'` when the kind is `replaceCeo` or `electChair`, or when `backers.length × 2 > seats`; on `'ok'`: votes cleared, `votingFromDay = nextQuarterStart(w.day)`, deadline moved accordingly, `deferredOnce = true`. `order` at opening: `replaceCeo` 0, `electChair` 1, `capitalIncrease` 2, `acquire` 3, `course` 4, `ceoPay` 5, `dividend` 6. In `tick.ts`, resolved motions are applied by ascending id, except that the board motions of one company resolved on the same day take, among the positions they occupy, the order of ascending `order` (then id).

**Waiting for the player (R31 as narrowed by R44).** At the baseline `settledOutcome` keeps a motion open only while `awaitsPlayer(w, m) && asksPlayer(w, m)`; that rule stays, and the two functions become aware of the body:
- `awaitsPlayer(w, m)`: the motion is open, `w.day >= m.votingFromDay`, the player is still in the game, has `weightOf(w, m, player) > 0` and has not voted. For a shareholders' vote this is today's definition.
- `asksPlayer(w, m)`: for a shareholders' vote exactly as today (a stake, and either a kind of `EXTRAORDINARY` or at least `settings.pauseThreshold`; the six new kinds are not extraordinary). For a board vote: true whenever the player has `weightOf > 0` on it, whatever their stake — a seat is one head among seven at most, and a director who is not asked would find the items decided before they looked (Scelte 29). A shareholder without a seat is never asked about a board item.
- So a small shareholder is still not waited for (R44), a director always is, up to the deadline. Delegates of the player have no vote until the player has cast theirs (Task 10): the board waits for them with the player.
- `refreshAttention` lists the motions for which `awaitsPlayer` is true in the companies the player holds **or sits in** (their own seats from `rolesOf(w, player)`, plus the boards where a delegate sits in their right); `checkAttention` (`invariants.ts`) checks the same; `openMotion` adds to `w.attention.motionIds` as today.
- `earlyOutcome`, `finalOutcome`, `tally`, `countVotes`, `outcomeWithout`, `decisiveVote` and `mayVote` go through `votersOf` / `weightOf`, so `MotionView.myVoteDecides`, `decidedWithoutMe` and `waitsForMe` (`views.ts`) come out right for both bodies.

- [ ] **Step 1: Write the failing tests** (`tests/engine/boardMotions.test.ts`; helper `mkBoard(w, c, persons: Id[], chair?: Id)` added to `tests/engine/helpers.ts` builds seats of kind `'independent'` with roles):
  - `'the board decides what moved to it, the assembly the rest'`: with a board, `bodyOf` is `'board'` for `replaceCeo`, `dividend`, `capitalIncrease`, and `'assembly'` for `acquisition`, `ipo`, `liquidation`, `seekSale`, `appointIndependent`; without a board all seven old kinds are `'assembly'`; `openMotion(w, c.id, 'course', null, { course: 0 })` without a board throws.
  - `'one head, one vote'`: five directors, one of them holding 90% of the shares votes no, three vote yes → `'passed'`.
  - `'the Chair breaks a tie'`: four directors, 2–2, Chair among the yes → passed; Chair among the no → rejected; no Chair → rejected at the deadline.
  - `'waits for the meeting'`: opened on 10 February with `atNextMeeting` → `castVote` throws before 1 April; `voteOf` is first asked on 2 April; deadline 15 April.
  - `'the Chair may put an item off once, by one meeting'`: a `dividend` item waiting for the meeting of 1 April, `deferItem` by the Chair on 1 April → `'ok'`, `votingFromDay` is 1 July, deadline 15 July, votes `{}`; again → `'alreadyDeferred'`; by a plain director → `'notChair'`.
  - `'cannot put off what most directors asked for, nor a change of CEO or of Chair'`: 3 backers of 5 → `'protected'`; `replaceCeo` → `'protected'`; `electChair` → `'protected'`.
  - `'waits for the player who sits there, up to the deadline'` (R31, R44): player director with a stake **below** `settings.pauseThreshold` (an investor seat), the other four vote yes on day 1 → `asksPlayer` is `true`, the motion is still `'open'` on day 13, `'passed'` on day 14; the player's vote closes it at once; it is in `w.attention.motionIds` meanwhile and `checkInvariants` is `[]`.
  - `'does not wait for a shareholder who has no seat'` (R44): the player holds 30% and no seat; a board `course` item → `awaitsPlayer` and `asksPlayer` are `false`, it closes as soon as the directors settle it. And the existing R44 cases of `playerGovernance.test.ts` (a holder below the threshold is not waited for in the assembly; an `acquisition` always waits) pass unchanged.
  - `'a director who leaves mid-vote no longer counts'` (Review Focus 1): five directors, 2 yes 2 no, the fifth awaited (the player); a yes-voter dies (`leaveAllPosts`) → the count is 1–2 over four seats; the motion closes rejected at the deadline; `checkInvariants` is `[]`.
  - `'ends with the company'` (Review Focus 1): `endCompany` while a board motion awaits the player → status `'void'`, not in `w.attention.motionIds`.
  - `'applies the items of one meeting in the Chair\'s order'`: a `dividend` (id 10) and a `replaceCeo` (id 11) of the same board resolved the same day → the CEO changes before the dividend is paid (spy through news order).
  - `'old motions still work'`: the whole of `tests/engine/governance.test.ts` passes unchanged.
- [ ] **Step 2: Run** `npx vitest run tests/engine/boardMotions.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Fa votare il consiglio per teste, con il voto del Presidente che decide le parità e il rinvio di un punto alla riunione seguente`.

---

### Task 9: Who decides what — matters, meetings, directors run by the game

**Files:** Modify `src/engine/board.ts`, `governance.ts`, `proposals.ts`, `mna.ts`, `lifecycle.ts`, `rounds.ts`, `tick.ts`, `team.ts`, `views.ts` (`NEWS_KEYS.motionResolved`); Create `tests/engine/matters.test.ts`.

This task also delivers what R43 deferred from layer 1 (general design §7.5): shareholders and boards run by the game propose a change of CEO, the search for a buyer and the liquidation.

**Interfaces — Consumes:** Task 8 machinery; `appointCeo`, `wantedCourse`, `setCourse`, `salaryFor` (Tasks 5–6); `setChair`, `seatIndependent`, `removeIndependent`, `recruitDirector`, `seatOf` (Task 7); `skillStars` (Task 4); `fameOf`.

**Interfaces — Produces:**

```ts
// governance.ts
/** The old isInFavour, exported: how a holder run by the game judges a motion out of its own interest.
 *  Whether the holder is a fund is worked out inside (the old fifth argument); only `kind` and `payload` are read. */
export function holderFavours(w: World, c: Company, m: Pick<Motion, 'kind' | 'payload'>, holderId: Id): boolean;
// board.ts
/** The vote of a director run by the game; null for the player and for a delegate of the player who has not voted. */
export function aiBoardVote(w: World, m: Motion, directorId: Id): 'yes' | 'no' | null;
/** What `stepMotionsDay` is given in tick.ts: aiVote for the assembly, aiBoardVote for the board. */
export function voteOfAnyone(w: World, m: Motion, voterId: Id): 'yes' | 'no' | null;
/** Each quarter start, for every company by ascending id: the items a board must discuss, the Chair's deferrals,
 *  and what its largest shareholder run by the game asks for (R43). It draws nothing from w.rng. */
export function stepBoardsQuarter(w: World): void;
// mna.ts
/** The target's assembly is asked, at the price of today, worked out as stepAcquisitionsMonth does:
 *  round(trueValuePerShare(w, target) × (1 + premiumPermille / 1000)) — the name is already inside the true value. */
export function openAcquisitionVote(w: World, acquirerId: Id, targetId: Id, premiumPermille: number): Motion | null;
// mna.ts: `canAfford` is exported (aiBoardVote uses it)
// types.ts: ProposableKind gains 'appointIndependent' | 'revokeIndependent' (CompanyView.proposals and the Italian texts follow)
// proposals.ts: proposeMotion(w, player, companyId, kind, personId?) — personId for the two independent kinds
```

Rules.
- **Routing.** `maybeProposeRound`, `maybeProposeDividend` and shareholders' `replaceCeo`/`dividend` proposals go through `openMotion`, hence to the board where there is one. A shareholder's proposal (≥ `agendaThreshold`, spec §12) of a board matter is opened with `atNextMeeting: true` and the holder as `proposerId` ("asks the board to discuss an item"); company proposals of `capitalIncrease`, `dividend`, `replaceCeo`, `acquire` are voted at once. The existing blocks (`alreadyOpen`, `cooldown`, `noProfit`, `dealPending`) apply whatever the body.
- **Quarterly** (`stepBoardsQuarter`, called on quarter starts before `maybeProposeIpo`), for a company with a board and no open motion of that kind: (a) no Chair and at least one director → `electChair` `{ personId }` for the most famous director who `canTake` `'chair'`; (b) `wantedCourse(w, c) !== c.course` → `course` `{ course: index }`; (c) `salaryFor(w, c, c.ceoId, 'ceo') !== c.ceoPayM` → `ceoPay` `{ payM }`; (d) CEO in post ≥ 365 days, `mid(skillStars(w, chair ?? WORLD, c.ceoId)) < board.poorCeoStars` and (`c.distressMonths > 0` or `growthTrend(w, WORLD, c) === 'shrinking'`) → `replaceCeo`; (e) `seats.length < size` and no pending `appointIndependent` → assembly motion `appointIndependent` `{ personId: recruitDirector(w, c) }`. Then, for each board item whose `votingFromDay` is today and that the Chair run by the game would vote against: `deferItem` (it answers `'protected'` where it must).
- **Shareholders run by the game propose too (R43).** Last in `stepBoardsQuarter`, for every company (with or without a board) whose shareholders are not deciding an exit: take its holder run by the game — a person or a fund; never `PUBLIC`, the player, another company or the CEO — with the largest stake of at least `agendaThreshold` (ties: lowest id). For `kind` in the order `liquidation`, `seekSale`, `replaceCeo`: if `holderFavours(w, c, { kind, payload: {} }, holder)` and `proposalBlock(w, c.id, holder, kind) === null` (the same blocks as for the player: stake, one already open, 90 days after a rejection, a CEO in post for less than a year), open it with the holder as `proposerId` — `liquidation` and `seekSale` in the assembly at once, `replaceCeo` as an item for the board's next meeting where there is a board (`atNextMeeting: true`) and in the assembly where there is none — and stop: at most one proposal per company per quarter. `replaceCeo` is skipped for a holder who has a seat (item (d) is that board's own way). The judgement is the existing one of `isInFavour`: a CEO who looks worse than `board.poorCeoStars` to that holder; a company in decline, or a fund in for `FUND_EXIT_YEARS`; a company in decline that loses money. Votes on these motions wait for the player by the ordinary rule (Task 8).
- **Prices (R42).** A `replaceCeo` that passes, in either body and whoever asked for it, ends in `appointCeo` (Task 5) and nowhere else: the market's belief in the company moves towards the new CEO's public stars by its monthly step. A `seekSale` only sets `seekingSaleUntil` as today; a `liquidation` ends the company as today.
- **Acquisitions.** In `stepAcquisitionsMonth`, when the chosen acquirer is a company with a board: `openMotion(w, acquirer.id, 'acquire', null, { targetId, premiumPermille })` instead of the target's motion (skip if it already has one open); the same draws from `world.rng` as today. A fund or a company without a board goes on as today.
- **Outcomes** (`applyMotion` in `tick.ts`): `replaceCeo` → `appointCeo(w, c, null, 'dismissed')`; `course` → `setCourse`; `ceoPay` → `c.ceoPayM = payload.payM`; `electChair` → `setChair` + news `chairElected`; `acquire` → `openAcquisitionVote` (null, and nothing happens, if the target is gone, raising, deciding an exit, or no longer affordable) followed by `cancelPendingOn(target)`; `appointIndependent` → `seatIndependent`; `revokeIndependent` → `removeIndependent`. `reportMotion` adds `body` to the news data (`NEWS_KEYS.motionResolved.open` gains `'body'`) and tells the player of a vote in a company they hold **or sit in**. The fall of a listed price by the dividend per share, in the `dividend` branch, stays as it is.
- **Assembly votes of holders run by the game** on the new kinds: `appointIndependent` → yes when the company proposes it or `fameOf(candidate) >= board.independentMinFame`; `revokeIndependent` → yes when `fameOf(person) < board.independentMinFame`.
- **Directors run by the game** (`aiBoardVote`): the CEO, and every seat held in the CEO's right, votes no on `replaceCeo` and yes on `ceoPay`; `holderFavours` reads `team.board.poorCeoStars` in place of the constant `POOR_CEO_STARS`. A seat held in a holder's right (the holder or its delegate) votes `holderFavours(w, c, m, holderId)` on `replaceCeo`, `capitalIncrease`, `dividend`; a delegate of the player copies the player's vote (null until there is one). An independent: `replaceCeo` → own `mid(skillStars(w, self, ceo)) < board.poorCeoStars`; `capitalIncrease` → `runwayMonths < roundRunwayTriggerMonths`; `dividend` → yes. Everyone: `course` → yes iff it is `wantedCourse(w, c)`; `ceoPay` → yes; `electChair` → yes iff `fameOf(candidate) >= fameOf(current Chair ?? candidate)`; `acquire` → yes iff the offer is still affordable (the `canAfford` of `mna.ts`).
- **Proposals of the player** (`proposals.ts`): `appointIndependent` names the player themself only (`personId` omitted or equal to the player; refused `notAllowed` if they already sit or there is no vacancy); `revokeIndependent` needs the `personId` of a seated independent. `PROPOSABLE_KINDS` gains both; `proposalBlock` returns `'ended' | 'belowThreshold' | 'alreadyOpen' | 'cooldown'` for them as for the others.

- [ ] **Step 1: Write the failing tests** (`tests/engine/matters.test.ts`):
  - `'a dividend is decided by the board, and paid as before'`: mature company with a board of 5 → `maybeProposeDividend` opens a motion with `body === 'board'`; `advanceDays(w, 2)` → holders' cash rose by `shares × perShare`; R28: a shareholder's dividend proposal within 365 days is blocked with `'cooldown'`.
  - `'a capital increase is opened by the board'`: runway 2 months → board motion; next day a round is open.
  - `'a board whose investors are the majority replaces a founder'` (spec §12): founder-CEO with 55% and 2 seats, three investor seats, CEO seen at 1.5 stars by the funds → `replaceCeo` passes 3–2; `c.ceoId` changes; the founder keeps all their shares; fame `-0.08`.
  - `'a shareholder with 10% asks the board, and waits for the meeting'`: `proposeMotion(w, player, c.id, 'replaceCeo')` on 10 February → `{ ok: true }`, the motion has `body: 'board'`, `proposerId === player`, `votingFromDay` = 1 April.
  - `'the Chair run by the game puts off what it is against, when it may'`: a shareholder's `dividend` item the Chair's principal opposes → on the meeting day `deferredOnce === true`; a shareholder's `replaceCeo` item → not deferred.
  - `'each quarter the board fixes pay, course and Chair'`: a board with no Chair, a CEO paid 0 at stage `early`, course `'growth'` with 3 months of runway → after `stepBoardsQuarter` and 2 days: a Chair, `ceoPayM === salaryFor(…)`, course `'balance'`.
  - `'the assembly appoints and revokes independents'`: vacancy → after a quarter start and 2 days the seat is filled; a `revokeIndependent` proposed by a 60% holder run by hand passes and the seat is vacant.
  - `'an acquirer with a board decides first, then the target\'s shareholders vote at the price of that day'`: forced offer → `acquire` motion on the acquirer; next day an `acquisition` motion on the target with `pricePerShare` computed from the target's value of that day; if the target went bankrupt in between → no motion, no throw.
  - `'a fund that has been in for years asks to look for a buyer'` (R43): a fund with 30% since 7 years, no player → after a quarter start a `seekSale` motion with `proposerId === fund.id` is open in the assembly; with 5% → none; after a rejection → none for 90 days.
  - `'the largest shareholder asks the board to change a poor CEO, and the assembly where there is no board'` (R43): a person with 15% and no seat who sees the CEO at 1.5 stars → a `replaceCeo` item with `body: 'board'`, `votingFromDay` at the next quarter start; in a company without a board (two founders, the second holds 40% and sees the first, the CEO, at 1.5 stars) → an assembly motion; a CEO appointed 100 days ago → none.
  - `'a company in decline that loses money is put to the vote for liquidation, once'` (R43): → one `liquidation` motion, and no `seekSale` in the same quarter.
  - `'a CEO changed by a vote moves no price that day'` (R42): the `replaceCeo` of the test above passes → `trueValuation(w, c)` and `c.nameFactor` on the day it is applied equal those of the day before but for the month's accounts (assert on a day that is not a month start: equal exactly).
  - `'the world still lives'`: `createWorld(pack, { seed: 2, scale: 0.2 })` advanced 3 years: `checkInvariants` `[]` every 30 days; at least one `ceoChanged` with `how: 'dismissed'`, one dividend paid, one round closed, one acquisition, and at least one motion of each of `seekSale` and `replaceCeo` whose `proposerId` is a holder run by the game.
- [ ] **Step 2: Run** `npx vitest run tests/engine/matters.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS; then, without asserting, `npx tsx scripts/screen.ts prices` (note the numbers, and how many votes of the raider of `tests/soak/events.ts` still pass now that `replaceCeo` and `dividend` go to the board: the raider itself is brought up to date in Task 14, when the views it needs exist) and `npx tsx scripts/soak.ts --years 20 --seed 1` (note acquisitions, liquidations and CEO changes per year next to the layer-1 figures of `docs/calibrazione-strato-1.md`).
- [ ] **Step 5: Commit** — `Sposta al consiglio il cambio dell'amministratore, il suo compenso, la rotta, i dividendi, gli aumenti di capitale e gli acquisti; all'assemblea restano vendita, quotazione, chiusura e consiglieri indipendenti; anche i soci del mondo ora propongono di cambiare l'amministratore, vendere o chiudere`.

---

### Task 10: The player on the board

**Files:** Modify `src/engine/rounds.ts`, `player.ts`, `proposals.ts`, `bids.ts`, `listed.ts`, `board.ts`, `governance.ts` (`refreshAttention`), `types.ts` (commands), `src/worker/alerts.ts`, `src/worker/protocol.ts`; Create `tests/engine/playerBoard.test.ts`; extend `tests/engine/playerAlerts.test.ts`.

**Interfaces — Consumes:** `syncBoard`, `seatClaims`, `boardSize`, `boardBlocs`, `grantInvestorRight`, `seatOf` (Task 7); `awaitsPlayer`, `castVote`, `weightOf` (Task 8); `aiBoardVote` (Task 9); `cancelPendingOn`, `isDecidingExit`; `commit`, `withdraw`, `closeRound` (`rounds.ts`); `acceptBid` (`bids.ts`); `voteOnMotion` (`proposals.ts`); `asksPlayer` (Task 8).

R59 is changing the offer card and what a holding cost (`PlayerState.costDay`, `BidView`, `BidActions.tsx`, `Deals.tsx`): this task adds to `acceptBid` and to the purchase paths, and removes nothing R59 put there.

**Interfaces — Produces:**

```ts
// types.ts
//   | { c: 'subscribeRound'; roundId: Id; amount: Cents; wantsSeat?: boolean }     (wantsSeat defaults to false)
//   | { c: 'proposeMotion'; companyId: Id; kind: ProposableKind; personId?: Id }
// rounds.ts
export function askSeat(w: World, roundId: Id, holderId: Id, on: boolean): void;      // only an open round that offers one
// types.ts (so that viewTypes.ts can use them)
export interface SeatSketch { name: string | null; kind: SeatKind | 'vacant'; bloc: Bloc; mine: boolean }   // name null: a delegate to be named
export interface BoardSketch { size: number; seats: SeatSketch[]; blocs: BoardBlocs; mine: number }
// board.ts
export interface BoardChange { holderId: Id; sharesDelta: number; issued: number; investorSeat: boolean }
/** The board as it is and as it would be if `holderId` held sharesDelta more (or fewer) shares, `issued` new
 *  shares existed in all (the rest going to newcomers without a right), and, with investorSeat, the holder
 *  had won the seat of the round. A side is null where the company has, or would have, no board. */
export function previewBoard(w: World, c: Company, change: BoardChange):
  { before: BoardSketch | null; after: BoardSketch | null; changed: boolean };
/** Whether the player sits (or has a delegate) on a board that is deciding to buy this company. */
export function knowsOfBidFor(w: World, companyId: Id): boolean;
// protocol.ts — TickNotice gains
//   | { kind: 'seat'; changes: { companyId: Id; companyName: string; change: 'gained' | 'lost' }[] }
```

Rules.
- **Rounds.** `openRound` sets `seatOffered = !company.listed`. Funds (`vc`, `pe`, `familyHolding`) ask whenever they commit; angels do not; the player asks with `wantsSeat`. `withdraw` removes the request. At `closeRound`, after the shares are issued: the lead is the subscriber with the most shares won (ties: lowest id); if `seatOffered`, the lead asked, and `won >= ceil(seatRoundMinPart × shares issued)` → `grantInvestorRight(w, c, lead, round.id, won)`; then `syncBoard(w, c)`.
- **Seats by stake.** `syncBoard(w, c)` also runs after every trade of the player in that company settles (`acceptBid`, private purchase or sale, `tradeListed`), so a seat follows the stake at once. The player sits themself for their first claim and gets delegates for the others; delegates copy the player's vote the moment it is cast (`voteOnMotion`).
- **Voting.** `castVote` command (`voteOnMotion` in `proposals.ts`, which today refuses whoever holds no shares): allowed when `weightOf(w, m, player) > 0` (shares, or a seat) and `w.day >= m.votingFromDay`; errors unchanged (`notFound`, `notAllowed`).
- **Attention list.** As Task 8 made it: `refreshAttention` lists every motion for which `awaitsPlayer` is true, of companies the player holds *or* sits in. When the player's seat goes (Review Focus 2), `weightOf` is 0, so `awaitsPlayer` and `asksPlayer` are false and the motion stops waiting in the same call.
- **Insider freeze** (R32 by analogy). While `knowsOfBidFor(w, companyId)`: `offerBuyPrivate`, `listForSale`, `subscribeRound`, `acceptBid` on that company are refused with `notAllowed`, and what the player had pending there is closed by `cancelPendingOn` when the `acquire` motion opens.
- **Alerts** (`alertsOf`). Today `hasDecision` is: some motion of `w.attention.motionIds` with `m.openedDay === w.day && autoPauseOnDecision && asksPlayer(w, m)`. The day test becomes `m.votingFromDay === w.day` (equal to `openedDay` for everything but items that wait for a meeting or were deferred); `asksPlayer` already answers for board motions (Task 8), so a board item that starts waiting for the player today is a `decision` and stops time whenever `autoPauseOnDecision` is on, whatever the stake, and a shareholders' vote stops it by the R44 rule as today. `seatChanged` news of today become one `seat` notice; it does not stop time. Rounds and bids are told as today.

- [ ] **Step 1: Write the failing tests** (`tests/engine/playerBoard.test.ts`):
  - `'twenty per cent gives the player a seat, and the vote'`: player buys to 21% → `seatOf(c, player)` has `kind: 'stake'`; a board `course` motion → `applyCommand({ c: 'castVote', … })` is `{ ok: true }` and `m.votes[player] === 'yes'`.
  - `'forty per cent gives two votes: the player and a delegate who follows them'`: after the player votes no, the delegate's vote is `'no'` too.
  - `'a seat asked for in a round is won by leading it'`: a round that issues 10% of the company; the player commits 60% of the target with `wantsSeat: true` (6% of the company afterwards, below a seat by stake) → after `closeNow`, `c.board.investorRights` has the player, `seatOf(c, player).kind === 'investor'`.
  - `'no seat without leading, nor if the round fails, nor after cancelling'` (Review Focus 4): (a) a fund wins more shares → no right for the player, cash refunded as in `rounds.test.ts`; (b) round below `roundMinFill` → `status 'failed'`, no right, full refund; (c) `cancelSubscription` → `round.seatRequests` no longer has the player.
  - `'the investor seat is lost by selling more than half'`: sells 51% of the shares won → no seat, one `seatChanged` news `'lost'`.
  - `'losing the seat frees the vote that waited'` (Review Focus 2): a board motion awaits the player; they sell down to 5% → the same command leaves `w.attention.motionIds` without it and the motion closes on the next `stepMotionsDay` instead of at the deadline.
  - `'shows the board before and after'`: seed company, founder 45% (two seats), a fund 15% with an investor right (one seat), the rest spread below 20%; the player would buy, alone, a round that leaves them 25% (`issued` = a third of the shares outstanding, `sharesDelta` the same, `investorSeat: true`) → `before.blocs` is `{ size: 3, founders: 2, investors: 1, majority: 'founders' }`; after it the founder has 33.75% (one seat), the fund 11.25% (its right), the player 25%: `after.blocs` is `{ size: 3, founders: 1, investors: 2, majority: 'investors' }`, `after.mine === 1`, `changed === true`; and with `sharesDelta: 0, issued: 0, investorSeat: false` → `changed === false`.
  - `'a preview changes nothing'`: `JSON.stringify(w)` equal before and after `previewBoard`.
  - `'who knows of a bid cannot trade the target'`: player director of the acquirer, `acquire` motion open → `offerBuyPrivate` on the target is `{ ok: false, error: 'notAllowed' }`; an existing listing there is cancelled with a `pendingCancelled` news.
  - in `playerAlerts.test.ts`: `'a board meeting stops time even with a small stake'` (stake below `pauseThreshold`, seat by investor right → `stops === true`, notices contain `{ kind: 'decision' }`); `'a seat won or lost is told without stopping time'`.
  - `'a world without a player is the same with these rules'`: two no-player worlds, seed 9 scale 0.1, 400 days → equal fingerprints (the player rules draw nothing there).
- [ ] **Step 2: Run** `npx vitest run tests/engine/playerBoard.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Dà al giocatore un posto in consiglio per quota o come condizione di un aumento di capitale, e il voto che ne viene`.

---

### Task 11: Views and protocol

**Files:** Create `src/engine/teamViews.ts`, `tests/engine/teamViews.test.ts`. Modify `viewTypes.ts`, `views.ts`, `index.ts`, `src/worker/handler.ts`, `tests/engine/protocol.test.ts`, `tests/ui/helpers.ts` (defaults for the new fields).

**Interfaces — Consumes:** everything above; `accessOf` (`knowledge.ts`); `eyesOn`, `personName`, `motionView`, `roundView` (`views.ts`: private to the module at the baseline — export them, unchanged), `decisionsView`, `headerView`, `rankingsView`; `skillStars`; `fameStars`; `attentionOf`; `previewBoard`.

R59 is adding fields to `CompanyView` (the profile) and to `BidView`, in `viewTypes.ts`, `views.ts` (`liveView` and the literal of an ended company in `companyView`) and `tests/ui/helpers.ts`: add beside them. `CompanyView.ceo` stays as it is (`Judgement` reads it); `governance.ceo` is the fuller one.

**Interfaces — Produces:**

```ts
// viewTypes.ts
export interface PersonRef { id: Id; name: string; fameStars: number }
export interface ExecView { person: PersonRef; age: number; stars: { low: number; high: number }; sinceIso: string;
                            salaryM: Cents | null }                       // salary: shareholders and listed companies only
export interface SeatView { person: PersonRef; kind: SeatKind; principal: { id: Id; name: string } | null;
                            bloc: Bloc; isChair: boolean; isMe: boolean; mine: boolean; sinceIso: string }
export interface GovernanceView {
  course: Course;
  ceo: (ExecView & { emptyPosts: number }) | null;
  execs: Record<ExecArea, ExecView | null>;
  board: { size: number; seats: SeatView[]; blocs: BoardBlocs; mine: number } | null;
}
export interface PersonView {
  id: Id; name: string; age: number; alive: boolean; isPlayer: boolean;
  fameStars: number; skillStars: { low: number; high: number };
  attention: number; attentionLimit: number;
  roles: { companyId: Id; companyName: string; kind: RoleKind; area: ExecArea | null; sinceIso: string }[];
}
export interface FameRow { rank: number; id: Id; name: string; fameStars: number;
                           post: { kind: RoleKind; companyId: Id; companyName: string } | null; isPlayer: boolean }
export interface FameRankingView { rows: FameRow[]; me: FameRow | null; total: number }
export interface BoardPreviewView { before: BoardSketch | null; after: BoardSketch | null; changed: boolean }
// CompanyView gains   governance: GovernanceView | null          (null for an ended company)
// MotionView gains    body: MotionBody; votingFromIso: string; deferred: boolean; seats: number | null;
//                     myVotes: number;                            // seats voting in the player's right; 0 in the assembly
//                     boardVotes: { person: PersonRef; vote: 'yes' | 'no' | null; isChair: boolean; mine: boolean }[] | null
//                                                                  // only for an observer who sits on that board
// DecisionsView gains board: MotionView[]                          // open board items of the player's boards; `open` keeps the assembly's
// RoundView gains     seat: { offered: boolean; asked: boolean; minPart: number }
// RulesView gains     stakePerSeat: number; attentionLimit: number;
//                     teamCounts: boolean   // false in a game whose team numbers are the neutral ones (begun before teams)
// teamViews.ts
export function governanceView(w: World, obs: Id, c: Company): GovernanceView;
export function personView(w: World, obs: Id, personId: Id): PersonView | null;          // null for an unknown id
export function fameRankingView(w: World, obs: Id, n: number): FameRankingView;
/** viaRoundId: the amount buys floor(amount / price) of floor(target / price) new shares. */
export function boardPreviewView(w: World, obs: Id, companyId: Id,
  change: { sharesDelta: number; viaRoundId: Id | null; amount: Cents; wantsSeat: boolean }): BoardPreviewView | null;   // null: no such company
// handler.ts QUERIES gain: person: (w, obs, [id]) ; fameRanking: (w, obs, [n]) ; boardPreview: (w, obs, [companyId, change])
```

Rules. Stars of the CEO and executives: `skillStars(w, eyesOn(w, obs, c), personId)`. Board composition, course, names of executives and posts are public. Salaries and CEO pay: `null` for an outsider of a private company, and for everybody in a game that pays none (`teamCounts === false`). `teamCounts` is true when any number of `team.effects` but `chairFameWeight` is not 0, or a course differs from `{ 0, 1, 1 }`, or a pay table is not all 0. `companyView.openMotions` and `decisionsView.board` show board motions only to an observer with `weightOf > 0`; `decisionsView.recent` keeps both bodies. `yesShare`/`noShare` of a board motion are heads over seats; `myStake` stays the observer's part of the shares. `headerView.pendingDecisions` counts both bodies. The fame ranking lists the living by fame, then ascending id; `post` is the person's first operative post, else their first seat. In a board preview for a round `investorSeat` is assumed whenever `wantsSeat` and the shares bought reach `seatRoundMinPart` of the round — the view never looks at what others have committed (R22: demand from others is not shown).

- [ ] **Step 1: Write the failing tests** (`tests/engine/teamViews.test.ts`):
  - `'shows who governs'`: company with CEO, two executives, a board of 5 → `governance.execs.finance.person.name`, `governance.ceo.emptyPosts === 2`, `governance.board.seats.length === 5`, exactly one `isChair`.
  - `'never shows a skill, only stars at least one wide'`: for every company of a small world and observers player/`WORLD`, every `stars` in `governance` has `high - low >= 1`; `JSON.stringify(companyView(...))` does not contain `'"skill"'`.
  - `'an outsider and a shareholder never get two opinions at the same level'` (R13): outsider's and 2%-holder's stars of the same executive come from different draws; the outsider's equal `skillStars(w, WORLD, id)`.
  - `'keeps pay for shareholders'`: outsider of a private company → every `salaryM === null`; holder → numbers; listed → numbers.
  - `'says when the team does not move the accounts'`: `rulesView(w).teamCounts` is `true` for a new world and `false` for each of the fixtures; there every `salaryM` is `null`.
  - `'fame is the same for everybody'`: `personView(w, player, id).fameStars === personView(w, WORLD, id).fameStars === fameStars(fameOf(w, id))`.
  - `'a person card lists posts and attention'`: CEO with four empty posts and one seat elsewhere → `attention === 105` for a hand-made overload, `roles.length === 2`.
  - `'ranks by fame and says where the player stands'`: `rows[0].fameStars >= rows[1].fameStars`, `me.id === playerId`, `total` = living persons.
  - `'board items appear apart from shareholders\' votes'`: one assembly and one board motion awaiting the player → `decisionsView.open.length === 1`, `.board.length === 1`, `.board[0].boardVotes` lists every director with `vote: null | 'yes' | 'no'`.
  - `'a shareholder who does not sit does not see the open board item'`: `companyView(...).openMotions` has no motion with `body: 'board'`; after it closes, `decisionsView.recent` has it.
  - `'the preview for a round ignores what others committed'`: `boardPreviewView` with the same arguments before and after a fund commits to the round → equal JSON.
  - `'looking changes nothing'`: every new view called on a world → `JSON.stringify(w)` unchanged; `protocol.test.ts`: queries `person`, `fameRanking`, `boardPreview` answer through `createSimHandler`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/teamViews.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Mostra a chi guarda il governo di un'azienda, la scheda di una persona e la classifica della fama, senza svelare l'abilità di nessuno`.

---

### Task 12: UI — "Governo", person card, fame ranking

**Files:** Create `src/ui/components/Governance.tsx`, `src/ui/components/PersonLink.tsx`, `src/ui/screens/PersonPage.tsx`, `tests/ui/governance.test.tsx`, `tests/ui/person.test.tsx`. Modify `src/ui/screens/CompanyPage.tsx`, `Rankings.tsx`, `src/ui/store.ts`, `src/ui/App.tsx`, `src/ui/components/NewsLine.tsx`, `src/i18n/it.ts`, `tests/ui/helpers.ts`, `src/ui/styles.css`.

**Interfaces — Consumes:** `GovernanceView`, `PersonView`, `FameRankingView` (Task 11); queries `company`, `person`, `fameRanking`; existing `Panel`, `Stars`, `Link`, `DataTable`, `Segmented`, `useSimQuery`, `fill`.

**Interfaces — Produces:** `Screen` gains `'person'` (`PATHS.person = 'persona'` in `store.ts`), `Params` gains `personId?: Id`; `<PersonLink id name />` (a `Link` to `person`); `<Governance view={GovernanceView} />` with `data-testid="governance"`; `Rankings` gains a third tab `'fame'`; `it.governance`, `it.person`, `it.course`, `it.execArea`, `it.seatKind`, `it.roleKind`, `it.rankings.fame`, news texts for `execHired`, `execLeft`, `courseChanged`, `chairElected`, `seatChanged`.

Fixed copy (`src/i18n/it.ts`; the rest of the wording is the implementer's, plain Italian, no jargon): panel title `Governo`; `it.course`: `{ growth: 'Crescita', balance: 'Equilibrio', profit: 'Utile' }` with the explanations `Crescita: spende di più per crescere in fretta, e rischia di più.` / `Equilibrio: cresce senza forzare la cassa.` / `Utile: cresce meno, risparmia e genera cassa.`; `it.execArea`: `{ finance: 'Finanza', operations: 'Operazioni', commercial: 'Commerciale', product: 'Prodotto' }`; empty post: `Posto vuoto: lo copre l’amministratore, con meno resa.`; board heading `Consiglio di amministrazione`; no board: `Non c’è un consiglio: l’azienda è ancora tutta dei fondatori.`; `it.seatKind`: `{ stake: 'per quota', investor: 'da investitore', independent: 'indipendente' }`; Chair `Presidente`; delegate: `per conto di {name}`; blocs line: `Fondatori {f}, investitori {i}, indipendenti {n}` and majority `Maggioranza: {who}` with `fondatori` / `investitori` / `nessuno`; vacancy `{n} posti da assegnare`; own seat `Il tuo posto`; fame label `Fama`; attention `Attenzione: {used} su {limit}` and, above the limit, `Oltre il limite: rende meno in ogni incarico operativo.`; `it.roleKind`: `{ ceo: 'Amministratore delegato', cLevel: 'Dirigente', chair: 'Presidente', director: 'Consigliere', shareholder: 'Socio' }`; ranking tab `Fama`; in a game where `RulesView.teamCounts` is false, one line under the panel title: `In questa partita, iniziata prima che esistessero le squadre, dirigenti e rotta non cambiano i conti dell’azienda.`

- [ ] **Step 1: Write the failing tests:**
  - `governance.test.tsx`: `'shows the course, the CEO, the four posts and the board'` (a `GovernanceView` from `tests/ui/helpers.ts` → texts `Governo`, `Equilibrio`, `Finanza`, the executive's name as a link, `Posto vuoto` twice, `Presidente` once, `Maggioranza: investitori`); `'says there is no board'`; `'marks the player\'s seat and their delegate'` (`Il tuo posto`, `per conto di Anna Bruni`); `'hides pay where the view has none'` (no `€` in the panel when every `salaryM` is null); `'says so in a game begun before teams'` (`teamCounts: false` → the fixed line); `'holds no literal'` — covered by the existing `tests/ui/clarity.test.tsx` scan, which must pass with the new files.
  - `person.test.tsx`: `'shows fame, skill as a range, posts and attention'`; `'says when a person is above the limit'` (`attention: 120` → the fixed warning); `'opens from a name'`: clicking a `PersonLink` calls `go('person', { personId })`; `'the ranking by fame lists stars and the player\'s place'` (`Rankings` with a `FameRankingView`).
- [ ] **Step 2: Run** `npx vitest run tests/ui/governance.test.tsx tests/ui/person.test.tsx` → FAIL.
- [ ] **Step 3: Implement.** `Governance` is a `Panel` placed in `CompanyPage` (`LiveCompany`) right after `Judgement` — R59 is adding a "Profilo" block to the same page: keep it where it is and put `Governo` after `Judgement` and after it, if it sits there; `src/i18n/it.ts` gets R59's texts too, so add, do not reorder; names everywhere it appears (Governo, holders who are persons, CEO in `Judgement`, rankings, news about persons) become `PersonLink`. `PersonPage` uses `useSimQuery('person', [personId])`; an unknown id shows `it.person.unknown`.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Mostra il governo di ogni azienda, la scheda di ogni persona e la classifica della fama`.

---

### Task 13: UI — board meetings in Decisions, seat request and preview, notices

**Files:** Create `src/ui/components/BoardPreview.tsx`, `tests/ui/boardDecisions.test.tsx`, `tests/ui/seatPreview.test.tsx`. Modify `src/ui/screens/Decisions.tsx`, `src/ui/components/MotionCard.tsx`, `OpenMotions.tsx`, `ProposeVote.tsx`, `Notices.tsx`, `actions/RoundAction.tsx`, `actions/PrivateActions.tsx`, `actions/BidActions.tsx`, `src/ui/store.ts` (notices), `src/i18n/it.ts`, `tests/ui/alerts.test.tsx`.

R59 is rewriting the card of an offer received (`BidActions.tsx`, `src/ui/screens/Deals.tsx`, their texts in `it.ts`, `tests/ui/bids.test.tsx`): this task only adds the board preview under that card when accepting would move a seat, and leaves the card as R59 made it.

**Interfaces — Consumes:** `MotionView.body`, `boardVotes`, `seats`, `myVotes`, `deferred`, `votingFromIso`; `DecisionsView.board`; `RoundView.seat`; query `boardPreview`; command `subscribeRound` with `wantsSeat`, `proposeMotion` with `personId`; `TickNotice` `seat` (Task 10).

**Interfaces — Produces:** `<BoardPreview preview={BoardPreviewView} conditional={boolean} />` (`data-testid="board-preview"`); Decisions panel `data-testid="board-meetings"`.

Fixed copy: Decisions section title `Riunioni del consiglio` (the shareholders' section keeps its title); card tag `Consiglio` vs `Assemblea`; `it.motion` / `motionText` additions (final wording of what Task 1 put there): `course: 'cambio di rotta'`, `ceoPay: 'compenso dell’amministratore'`, `electChair: 'elezione del Presidente'`, `acquire: 'acquisto di un’altra azienda'`, `appointIndependent: 'nomina di un consigliere indipendente'`, `revokeIndependent: 'revoca di un consigliere indipendente'`; head count `Sì {yes}, no {no} su {seats} consiglieri`; own votes `Voti con {n} posti: il tuo e quello di chi siede per tuo conto.`; tie rule `In caso di parità decide il voto del Presidente.`; deferred `Rinviato dal Presidente alla riunione del {date}. Può farlo una volta sola.`; waiting for the meeting `Se ne discute nella riunione del {date}.`; proposing a board matter as a shareholder `Chiedi al consiglio di discuterne alla prossima riunione.`; seat request checkbox `Chiedi un posto in consiglio`; its hint `Lo ottieni se sottoscrivi più di tutti e almeno il {part} delle nuove quote. Resta tuo finché tieni almeno metà delle quote comprate.`; preview headings `Il consiglio oggi` / `Il consiglio dopo`; conditional line `Se la tua richiesta viene accolta per intero e nessuno sottoscrive più di te.`; `Un posto ogni {part} di quote.`; notices `Hai ottenuto un posto nel consiglio di {company}.` / `Hai perso il posto nel consiglio di {company}.`

- [ ] **Step 1: Write the failing tests:**
  - `boardDecisions.test.tsx`: `'board meetings are a section of their own'` (a `DecisionsView` with one of each → two panels, the board card carries `Consiglio`, the other `Assemblea`); `'a board card counts heads and names the directors'` (`Sì 2, no 1 su 5 consiglieri`, each director's name, `Presidente` next to the Chair); `'voting sends the same command'` (`{ c: 'castVote', motionId, vote: 'yes' }`); `'says when an item waits for the meeting or was put off'`; `'every new kind of decision has a title and an explanation'` (the six kinds render without a missing-text fallback); `'a shareholder asking the board is told it goes to the next meeting'` (`ProposeVote` for `replaceCeo` in a company with a board).
  - `seatPreview.test.tsx`: `'asking for a seat shows the board before and after, and who has the majority'` (tick the checkbox in `RoundAction` → query `boardPreview` with `{ viaRoundId, amount, wantsSeat: true }` → both headings, `Maggioranza: fondatori` then `Maggioranza: investitori`, the conditional line; the confirm button stays disabled until the preview has loaded); `'the command carries the request'` (`{ c: 'subscribeRound', roundId, amount, wantsSeat: true }`); `'no checkbox where the round offers no seat'`; `'a purchase or a sale that moves a seat shows the preview too'` (`PrivateActions`/`BidActions`: preview rendered only when `changed`); `'cancelling the subscription says the request goes with it'` (Review Focus 4).
  - `alerts.test.tsx`: `'tells of a seat won or lost'` (a `seat` notice → the fixed sentences, with a link to the company).
- [ ] **Step 2: Run** `npx vitest run tests/ui/boardDecisions.test.tsx tests/ui/seatPreview.test.tsx tests/ui/alerts.test.tsx` → FAIL.
- [ ] **Step 3: Implement** the section, the card variant, the checkbox with its preview, the notices and the texts above.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Porta le riunioni del consiglio tra le decisioni, distinte dai voti dei soci, e mostra come cambia il consiglio prima di investire`.

---

### Task 14: Calibration, in packages

**Files:** Modify `src/datapacks/fittizio-it/params.json`, `src/engine/migrations/team.ts` (the structure keys of `TEAM_FOR_OLD_GAMES` and all of `FAME_FOR_OLD_GAMES` to the final values; the neutral keys never change), `scripts/soak.ts`, `scripts/screen.ts`, `tests/soak/events.ts`, `tests/soak/players.ts` (the seed base, at the final run only), `tests/engine/sameWorld.test.ts`, `tests/engine/player.test.ts`, `tests/engine/datapack.test.ts` (plausibility bounds, if a bound of layer 1 is a dispatch guideline rather than spec — R16). Create `tests/soak/team.test.ts`, `tests/soak/board.ts`, `tests/soak/board.test.ts`, `docs/calibrazione-strato-2a.md`.

**Interfaces — Consumes:** `Stats`, `stats(w)`, `advanceDays`, `seedRoundMultiples` of `scripts/soak.ts`; `playSeeds`, `playGame`, `soakSeeds`, `median`, `STRATEGIES` of `tests/soak/players.ts`; `eventRaider` of `tests/soak/events.ts`; the groups `prices` and `choice` of `scripts/screen.ts`; all engine modules.

**Interfaces — Produces:** `Stats` gains

```ts
team: {
  fullTeamShare: Partial<Record<Stage, number>>;   // companies with all the posts their stage wants; stages that want none are absent
  ceoChangesPerCompanyYear: number;            // over the whole run
  boardShare: number;                          // of live companies beyond the idea stage
  boardSizes: Record<3 | 4 | 5 | 6 | 7, number>;   // shares, summing to 1
  investorMajorityShare: number;               // of private companies with at least 3 closed rounds
  fame: { median: number; p90: number; shareAbove4Stars: number };   // the living
  maxAttentionOfWorldPeople: number;
  holderProposalsPerCompanyYear: number;       // seekSale, liquidation, replaceCeo opened by holders run by the game (R43)
};
```

and `tests/soak/board.ts` exports three scripted players, which read views and send commands like every other (`tests/soak/players.ts`):

```ts
/** Buys enough of a company to sit on its board (RulesView.stakePerSeat), asks for the vote and votes its seats,
 *  then sells `patience` days after the vote was applied. `onDone` counts the votes that passed. */
export const boardRaider: (what: { kinds: ('replaceCeo' | 'dividend' | 'course')[]; patience: number; onDone?: () => void }) => Rule;
/** Buys wherever the news or the Governo panel show a change at the top — a new CEO with more public stars than
 *  the old one, a new Chair, a course turned to 'profit' — and sells `hold` days later. */
export const managementFollower: (what: { signal: 'ceo' | 'chair' | 'course'; hold: number }) => Rule;
/** Holds a small stake in many companies; where other shareholders open a vote to seek a buyer or to liquidate,
 *  buys more before it closes and sells after the offer, or after a year. */
export const saleFollower: Rule;
```

(`Rule` is the type `playSeeds` takes: `(seed: number, startCash: Cents) => Week`.)

**What must hold (R46–R58), in this order of priority** — it replaces the order of R41 that the first draft of this plan quoted:
1. **Banned mechanical tricks**, on every seed: reselling at once ends at no more than 1× the start (`flipper.test.ts`); every event or formula player — those of `events.test.ts`, `prelisting.test.ts`, `market.test.ts` and the three new ones — at most 1.5× within 2 years and at most 3× at 5 years; `passages.test.ts`.
2. **Chance loses and the world is credible**: `world.test.ts`, `player.test.ts` as they stand (random median below 1× at 10 and 20 years, survival, concentration, buy-everything at most 10% a year in the median world and 12% in each, giants).
3. **Careful play is rewarded, with no upper cap**: `careful.test.ts` (median at least 1.2× / 2.5× / 8× after 5 / 10 / 20 years, at least a fifth of the games at 25× or more), `signals.test.ts`, `patience.test.ts`.
4. **Careful at least as good as outsider**: measured and reported, not asserted (it was 17× against 28× in the layer-1 final run; open point of the spec, to be settled in delivery B).
5. **Not guaranteed** in the first ten years; 6. the **modest start** (`patience.test.ts`); 7. the **new bands** of `team.test.ts` below.
No assertion of a layer-1 soak file is edited, and no upper limit is ever put on careful play. If a target of 1–3 cannot be met with the principle of Task 6 (`'for a young company people can count more than the idea'`) in force, stop and report the trade-off with numbers (spec §3).

**Seeds.** Tuning: 1–30, with `SOAK_FIRST_SEED=1` and with `scripts/screen.ts` (`--seeds`, default 1–4; by its own header never the seeds of the suite). Never seen, for the final run of this delivery: **501–530**. Spent: 401–430 (layer-1 final run), and 101–110, 201–220, 301–320, 951–980 (earlier runs and reviews). If a number changes after the final run has been seen, the next final run uses 531–560, then 561–590; deliveries B and C take ranges of their own after those.

- [ ] **Step 1: The new soak tests and players.**
  - `tests/soak/team.test.ts` — `soakSeeds(3)`; full scale; 30 years; `checkInvariants` every 30 days; then on `stats(w).team` (all bands **proposed**, to be confirmed with the owner):
    - `fullTeamShare.growth` and `.mature` between 0.45 and 0.95; `.seed` between 0.3 and 0.9 (one post); `fullTeamShare.idea` is `undefined` (no post wanted).
    - `ceoChangesPerCompanyYear` between 0.03 and 0.12.
    - `boardShare` between 0.6 and 0.98; every key of `boardSizes` is 3..7; `boardSizes[7] < 0.5`; `boardSizes[3] > 0.1`.
    - `investorMajorityShare` between 0.15 and 0.7 (the consequence the spec wants, §12).
    - `fame.median` between 0.2 and 0.4; `fame.p90 >= 0.45`; `fame.shareAbove4Stars` between 0.002 and 0.05.
    - `maxAttentionOfWorldPeople <= 100`.
    - `holderProposalsPerCompanyYear` between 0.002 and 0.05.
  - `tests/soak/board.test.ts` — `soakSeeds(10)`, 5 years, each with `expect(Math.max(...after[2])).toBeLessThanOrEqual(1.5)` and `expect(Math.max(...after[5])).toBeLessThanOrEqual(3)`, and a floor that proves the tactic was really tried (votes passed, companies bought): `boardRaider` for `replaceCeo` (selling at once and after 730 days), for `dividend`, for `course`; `managementFollower` for each signal with `hold` 180 and 730; `saleFollower`.
  - `tests/soak/events.ts`: `eventRaider` follows `replaceCeo` and `dividend` to the board where there is one (it buys for the seats it needs, proposes, votes at the meeting). `tests/soak/events.test.ts` keeps its limits; its floors on votes passed (`voted > 20`, and the `least` of each kind) are re-based only if the measured count under the new routing is lower, with the old and new counts written in the calibration document.
  - `scripts/screen.ts`: the new players join the group `prices`.
- [ ] **Step 2: Measure, cheaply.** No full soak yet: `npx tsx scripts/screen.ts prices`, `npx tsx scripts/screen.ts choice`, `npx tsx scripts/soak.ts --years 50 --seed 1` (and seeds 2 and 3). Record in `docs/calibrazione-strato-2a.md`, next to the layer-1 figures of `docs/calibrazione-strato-1.md`, what moved with the starting values and by how much. Expected: survival falls (salaries are a new cost), growth and CEO turnover move, sales and liquidations are more frequent (R43).
- [ ] **Step 3: Package A — costs and survival.** Levers, in the order to try them: `team.execSalaryM`, `team.ceoPayM`, `team.vacantEffect`, `model.overheadM` (salaries were implicit in it), `team.course.*.costs`, `team.quitYearly`, `team.ceoQuitYearly`, `team.hireMinRunwayMonths`; for the frequency of sales and liquidations asked by shareholders, `FUND_EXIT_YEARS` (`governance.ts`; if it must change, move it to `team.board` as a structure key). Between single changes: `npx tsx scripts/soak.ts --years 50 --seed 1` (a minute and a half) against the bands of `world.test.ts` and of `team.test.ts`. When they look right on seeds 1–3: **one** tuning soak, `SOAK_FIRST_SEED=1 npm run test:soak`; record what passes and what does not.
- [ ] **Step 4: Package B — growth, fame, and what a player could exploit.** Levers: `team.effects.*`, `team.course.*.growthM` and `.noise`, `fame.*`, `team.board.poorCeoStars`, `model.qualityGrowth` / `model.ceoGrowth`, then the layer-1 levers of `docs/calibrazione-strato-1.md` ("I numeri che contano"). Between single changes: `npx tsx scripts/screen.ts prices` and `… choice`. Any player of priority 1 above its limit on any tuning seed is fixed first, by a rule or a number, never by widening the limit. When the screens look right: **one** tuning soak; record.
- [ ] **Step 5: Package C — teams, boards, fame, speed.** Levers: `team.postsByStage`, `team.worldgenFilled`, `team.talentPerCompany`, `team.board.*`, `fame.*`. `npx tsx scripts/bench.ts` → every line `PASS` (average year under 3 s; year at scale 25 under 90 s). If not, profile first: the likely costs are `syncBoard` for every company each month (skip companies whose cap table and stage did not change since the last sync, with a `WeakMap` beside the world — it must survive the copy tests of `sameWorld.test.ts`) and the yearly `richestPersons`. Then **one** tuning soak, which must pass in every file. If it does not, the fix and its soak are a further package, recorded as such.
- [ ] **Step 6: Freeze the defaults of old saves.** Copy the final values of the structure keys of `team`, and all of `fame`, into `TEAM_FOR_OLD_GAMES` / `FAME_FOR_OLD_GAMES`; the neutral keys stay neutral. `npx vitest run tests/engine/migrationTeam.test.ts tests/engine/publishedSaves.test.ts` → PASS.
- [ ] **Step 7: The final run, once, on seeds never seen.** In `tests/soak/players.ts` set the default of `FIRST_SEED` to 501 and bring its comment up to date (1–30 tuned; 401–430 spent for layer 1; 501–530 chosen before any result on them was known). Commit everything, then run `npm run test:soak` **once**. Reading the result (R58, the owner's tolerance): a limit missed by less than 20% of its value is **accepted** and written down for the owner (a 1.5× limit up to 1.8×, a 3× limit up to 3.6×, a 1× limit up to 1.2×, 80% of worlds down to 64%, a careful median down to 80% of its target, a band of `team.test.ts` exceeded by less than 20% of its end); a miss of 20% or more is a new package (back to Step 3, 4 or 5) and a new final run on 531–560. Invariant errors, crashes, saves that do not load and leaks of hidden figures are not limits: never accepted. An accepted miss leaves its test red in that run: do not edit the assertion; write in the calibration document which, by how much, and that R58 covers it, and report it in the delivery summary.
- [ ] **Step 8: Take the fingerprints again, once.** Only now that no number will change: in `tests/engine/sameWorld.test.ts` remove the `skip` and replace the four hashes of `BEFORE`; in `tests/engine/player.test.ts` remove the `skip` and replace the two hashes; change both comments to say they were taken again at the end of delivery 2A, when every company got a team and a board. Run each file twice: same hashes.
- [ ] **Step 9: Write** `docs/calibrazione-strato-2a.md` (Italian, the structure of `calibrazione-strato-1.md`): what changed and why, the packages with their before/after numbers, the final numbers of the pack, the new statistics with their bands marked "proposte", the scripted players old and new with their results on the tuning seeds and in the final run, careful against outsider, every miss accepted under R58, every scripted player or floor that was edited, limits known.
- [ ] **Step 10: Run** `npm run lint && npm run typecheck && npm test && npx tsx scripts/bench.ts` → all PASS, 0 skipped. (The soak is not run again: its final run is Step 7.)
- [ ] **Step 11: Commit** — `Ritara l'economia con squadre, consigli e fama, a pacchetti e con una sola prova finale su mondi mai visti: i trucchi restano chiusi, chi gioca con cura è premiato, e si misurano squadre, cambi al vertice, consigli e fama`.

---

### Task 15: Acceptance, instructions for the owner, closing verification

**Files:** Create `e2e/board.spec.ts`, `e2e/seat.spec.ts`. Modify `e2e/worlds.ts`, `e2e/saves.spec.ts`, `docs/come-provare.md`, `README.md` (one paragraph: what delivery 2A adds). **No file of `src/engine/`, of the pack or of `tests/soak/` changes in this task**: the final run of Task 14 is the proof of the economy that ships; if a defect found here needs such a change, it is a new package of Task 14 with a new final run.

**Interfaces — Consumes:** `WORLDS`, `firstDay`, `give`, `isSolid` (private to `e2e/worlds.ts`: the new worlds are added there); `openWorld`, `runUntil`, `newGame` (`e2e/helpers.ts`); `importFile` (`e2e/saves.spec.ts`); the fixture `tests/fixtures/v1-eaf46b6.vgsave` (an exported game is the gzipped save, see `src/storage/file.ts`); `syncBoard`, `openMotion`, `openRound`, `mkBoard`-like set-up through engine calls only.

**Interfaces — Produces:** worlds `director` (the player holds 25% of a solid growth company with a board of 5 on which they sit; open board motions `course` and `replaceCeo`, and one assembly motion `seekSale` in the same company) and `seatRound` (large start; a private company with a board of 3 dominated by founders and an open round that offers a seat; no fund has committed).

- [ ] **Step 1: Write the e2e specs.**
  - `e2e/board.spec.ts`, world `director`: `'the company page shows who governs it'` (panel `Governo`: course, CEO, four posts, `Consiglio di amministrazione`, `Il tuo posto`); `'a board meeting is voted in Decisions, apart from the shareholders\' votes'` (two sections; vote yes on the course item; the card shows the head count; after one day the item is among the recent ones as approved or rejected); `'a name opens the person\'s card, and the ranking lists fame'` (click the CEO → `Fama`, posts, `Attenzione`; Classifiche → tab `Fama` → rows with stars and the player's place).
  - `e2e/seat.spec.ts`, world `seatRound`: `'asking for a seat shows the board before and after; leading the round wins it'` (Operazioni → the round → amount of 60% of the target → tick `Chiedi un posto in consiglio` → `Il consiglio oggi` / `Il consiglio dopo` and the majority line → confirm → run until the round closes → the company's `Governo` shows `Il tuo posto` `da investitore`, and a notice says the seat was obtained).
  - `e2e/saves.spec.ts`: `'a game saved with the first published version opens and goes on'` (import `tests/fixtures/v1-eaf46b6.vgsave` through the `import-file` control → the game opens paused → run 60 days → no error screen; open a company → `Governo` is there, with the line that says dirigenti and rotta do not change the accounts in this game); the same for `tests/fixtures/v4-5237c85.vgsave`.
- [ ] **Step 2: Run** `npm run e2e` → the new specs FAIL where worlds are missing; add the worlds; run again → all specs PASS (the 35 existing ones, and R59's, included; update texts of existing specs only where a layer-1 sentence legitimately changed, e.g. a dividend now decided by the board).
- [ ] **Step 3: Owner instructions.** Add to `docs/come-provare.md` a section `## Strato 2, prima consegna: le aziende hanno una squadra` with, in plain Italian: what is new (rotta, dirigenti, consiglio, Presidente, fama, attenzione); five things to try, each with the screen to open and what to expect — (1) open a company and read `Governo`; (2) click a name, read the card, find the person in the fame ranking; (3) buy 20% of a company and see the seat arrive, then vote at the next board meeting; (4) ask for a seat while subscribing to a round and read the before/after; (5) open an old save, and read that there the team does not change the accounts. Also: that other shareholders now propose to change the CEO, to look for a buyer or to close; that a new CEO changes the market's opinion of a company little by little, never in a day; and every limit accepted under the owner's 20% tolerance in the final run, if any. What is not there yet (Carriera, offerte, incarichi operativi, imprevisti, fondare, loghi). Correct any sentence of the older sections that this delivery made false (who decides dividends and the change of CEO).
- [ ] **Step 4: Closing verification.** Run, in a clean clone:

  ```bash
  npm ci && npm run lint && npm run typecheck && npm test && npm run build && npm run e2e && npx tsx scripts/bench.ts
  ```
  Expected: ESLint no output; `tsc` no output; Vitest all passed, 0 skipped; the build succeeds; Playwright all passed; bench prints only `PASS` lines and exits 0. The soak is **not** run again here: `git diff --stat <commit of Task 14>..HEAD -- src/engine src/datapacks tests/soak scripts` must be empty, which makes the final run of Task 14 the result of this code (the run is deterministic), and its record in `docs/calibrazione-strato-2a.md` is what the delivery reports. Then by hand, once: `npm run build && npm run preview`, new game, run a year at maximum speed, open one company, one person, the fame ranking.
- [ ] **Step 5: Commit** — `Prova nel browser il governo delle aziende, il posto in consiglio e l'apertura di una vecchia partita; spiega al committente che cosa provare`.

---

## What is provisioned for deliveries B and C (no second migration of these structures)

- `World.roles` is keyed by person and already carries every `RoleKind` and the executive's area: giving the player a CEO, executive or Chair post in B is `addRole` plus commands; `attentionOf`/`focusOf` already apply to the player (no limit enforced for them).
- `hireExec`, `vacate`, `appointCeo`, `setCourse`, `setChair`, `deferItem`, `addBacker`, `findCandidates` take plain person ids and have no "run by the game" assumption: B's commands call them. `Motion.order` and `Motion.backers` exist for a Chair and directors who are the player.
- `Exec.salaryM` and `Company.ceoPayM` are per post, so offers with their own pay (B) and the founder's salary within a cap (C) need no new field; shares for executives are ordinary shares.
- `PlayerState.careerHistory` already records fame and skill each year for the Carriera screen; growth of the player's skill (B) only changes `Person.skill`.
- A founder ousted by the board (C, "cacciata del fondatore") already works for founders run by the game (Task 9 test).
- The scripted players the spec's §14 asks for (serial founders, maximum salary, piled-up chairs, found-and-flip) belong to C; the three of `tests/soak/board.ts` and the limits they are held to (1.5× within 2 years, 3× at 5 years, on every seed) are the pattern for them.
- Not provisioned, on purpose: job offers, event cards, logos, a reserve of shares for executives. They are new structures and will come with their own migration.

## Scelte del pianificatore

Reconciled with `5e6d0ba` + R59: entries 11, 13, 17, 22, 24, 25, 26, 27, 29 and 30 are amended (each says how); 26 is the only one the new code overturns. The others stand as written.

1. **Posts are stored on the company (`ceoId`, `execs`, `board`) and indexed by person in `World.roles` (a record, no longer an array)** — every "who holds what" question is O(1) at 50,000 companies; an invariant checks the two agree.
2. **Fame is the existing `Person.repIndustry`, not renamed** — the spec says the value is already in the data; no rename means no migration of the field; in code it is always read through `fameOf`.
3. **Initial fame comes from `hash01(seed, personId, 8)`, not from `world.rng`** — the migration can give old saves the same kind of value from their own seed, and creating a person draws nothing more.
4. **One number for seats by stake: 20%** (`team.board.stakePerSeat`) — within the spec's 15–20%; easy to say ("un posto ogni 20%").
5. **A plain director's seat on the board of the company one leads costs no attention** — otherwise a solo founder-CEO (100 points by the spec's own sum) would be over the limit the day the first investor arrives, against §9 "può guidare una startup senza squadra". The Chair's 10 points are always charged.
6. **A holder with several seats, a fund or a company sits through delegates** (people of the talent pool, most famous first) who vote as their principal — one head one vote needs heads; the player's delegates copy the player's vote.
7. **An investor seat is a right stored on the board (`investorRights`), counted together with stake seats: a holder has `max(stake seats, 1)`** — avoids double seats, keeps the spec's intended consequence (several small investors can outnumber a majority founder).
8. **The seat of a round goes to the lead only: most shares won, at least 25% of the shares issued, if they asked** — "chi guida un aumento"; one seat per round; the preview needs nothing of other subscribers' commitments (R22).
9. **Board size by stage 3/3/3/5/7/5 (idea…decline), growing to 7 when rights exceed it; the k-th claim of a holder ranks by stake/k** — "da 3 a 7, in crescita con lo stadio; oltre, quote maggiori".
10. **A board exists from the first holder who is not a founder (the public and an executive with granted shares included) and then for life** — one cheap rule; dissolving boards would add cases with no gain.
11. **Board decisions are `Motion`s with `body: 'board'`, weight 1 per director, always simple majority** — reuses waiting for the player, cooldowns (R28), freezing (R32), news, the Decisions screen. *Amended:* waiting is no longer R31 for everybody but R44's `awaitsPlayer && asksPlayer`; both functions learn about the board (Task 8).
12. **Where a company has no board, the matters moved to the board stay with the assembly as in layer 1, and the CEO changes course alone** — founders deciding as shareholders is the same thing, and no layer-1 test of a founders-only company changes.
13. **Meetings: company proposals of capital increases, dividends, CEO removal and acquisitions are voted at once; items asked by shareholders (and, in B, by directors) wait for the quarter start; the ordinary quarterly items (course, CEO pay, Chair, independents) are opened on quarter starts** — "di norma una a trimestre più quelle straordinarie" without delaying what keeps companies alive. *Amended:* shareholders run by the game now ask too, once a quarter (R43, Task 9); the first draft had only the player and the board itself.
14. **The Chair's ordering is `Motion.order`, applied among the board items of one company resolved the same day; Chairs run by the game use a fixed priority** — gives "sceglie l'ordine dei punti" a real effect at low cost; the player's ordering comes with B.
15. **A Chair run by the game defers exactly the deferrable items it would vote against** — a simple, legible rule that makes the power visible to the player in delivery A.
16. **"Majority of directors asked for it" is `Motion.backers`** — in A only the mechanism and its test exist (no director run by the game co-signs); B's command fills it.
17. **Acquisitions: the acquirer's board votes `acquire` with a premium, not a price; the target's assembly then votes at the price of that day; a player who sits on the acquirer's board cannot trade the target meanwhile** — the board matter exists without creating an insider shortcut (R32's reason). *Amended:* the price of that day is `trueValuePerShare × (1 + premium)` as in `stepAcquisitionsMonth`; there is no separate reputation factor any more (it is `nameFactor`, inside the true value).
18. **CEO pay is a board item (`ceoPay`) opened when the formula for the stage differs from the pay in force** — the matter is the board's; directors run by the game approve, a player-director may not.
19. **Independents: the company proposes one candidate at a time to the assembly; in A the player with 10% may propose themself as independent or the revocation of a seated one** — the assembly matter is real and the ≥10% right has something to do, without a candidate picker (B).
20. **Executives come from `World.talent`, a pool of about half a person per company refilled monthly; candidates are 5 draws from it who accept only companies attractive enough (stage, runway, lead fame)** — "i migliori rifiutano aziende deboli", bounded cost, no scan of all persons.
21. **Salaries are set from public stars, 70% is spent at once** — pay must not reveal true skill; people do not pile up cash that the economy never sees again.
22. **An empty post is covered at 60% of the CEO's skill; overload scales skill by 100/attention** — one formula for "reduced effect" and for "in proportion to the excess". *Amended:* in games begun before teams `vacantEffect` is 1 and every effect is 0 (entry 26).
23. **Lead fame = 70% CEO + 30% Chair** — both count, the one who runs the company more.
24. **Skill of a person is drawn once per observer and level, independent of the company; `stars(…, 'ceo')` delegates to it** — people now move between companies; a draw per company would let anyone cross two views (R13, R21). Cost: CEO stars are redrawn once in every game, old saves included (precedent: migration 2). *Amended:* since R42 the price of a name is the stored `nameFactor`, so the redraw changes only where that belief is heading: no price moves on the day, and in games of versions 1 and 2 none moves at all (Task 4).
25. **The migration is a frozen structural step (`toTeamShape` in `migrations/team.ts`, literals `TEAM_FOR_OLD_GAMES`/`FAME_FOR_OLD_GAMES`; *amended:* no version number in the names, the step is `migrations[N]` for whatever N is then) plus `upgradeLoaded`, which lets today's engine form boards and the talent pool once at loading** — migrations stay never-edited data transforms; the board logic is not duplicated in frozen code; old saves start with empty executive posts that companies fill over the following months.
26. **Old saves keep their own layer-1 numbers and get the new structures with economically neutral `team` numbers** — *overturned:* the first draft gave old games the live team numbers of the new version. Since then every layer-1 migration has given old games neutral values (no price of the name, no cycles, no market view), `publishedSaves.test.ts` holds them to "the economy it began with", and the live numbers are tuned together with a retuned `model.overheadM` that an old game does not get: live salaries on old overheads would be an untuned economy in the owner's own saved games. So: boards, executives, course, fame and attention exist and are shown, the board decides what boards decide, and pay, effects and course multipliers are neutral (Task 2); the interface says so (Task 12). To be confirmed, see "Scelte da confermare" 1.
27. **The pinned no-player fingerprints are suspended in Task 1 and taken again in Task 14** — every task in between changes the world on purpose; one re-take, on the calibrated engine, after the final run. *Amended:* they are six hashes in two files (`sameWorld.test.ts` and `player.test.ts`), not two cases in one; the self-relative tests stay on throughout.
28. **Open board items are visible only to those who sit; shareholders learn the outcome from the news and the recent decisions** — a board is a room; outcomes are public as today.
29. **A board meeting stops time for a player-director whatever their stake; a seat won or lost is a notice that does not** — the first is a decision only they can take; the second is information. *Amended:* this is now an explicit clause of `asksPlayer` (true for a board motion on which the player has a vote), the one exception to R44's "only from the pause threshold".
30. **New views live in `teamViews.ts`, new engine rules in four modules** — `views.ts` is already 925 lines (more with R59's profile); one responsibility per file. *Amended:* the count.

## Scelte da confermare

The code that landed after the first draft forced these choices. Each is taken the conservative way; each can be changed before the task that builds it.

1. **Old games: structures on, accounts untouched** (Task 2; overturns "Scelta" 26). A game saved with versions 1, 2, 4 (and R59's) gets boards, executives, a course, fame and attention, and its board decides what boards decide; but pay is 0, team effects are 0 and the course multiplies nothing, so growth, costs and prices are computed as before, and the Governo panel says so. *Alternative:* give old games the live team numbers (the first draft): the team would matter there too, on an economy that was never tuned for it. *Not neutral in either case:* who decides (boards replace CEOs, shareholders propose sales), because those are rules, not numbers.
2. **The team's effect on growth is amplified in a sector boom and fades for giants, like quality; the course is not, and a CEO run by the game does not read the phase** (Task 6). *Alternative:* a separate term outside `traits`, the same in every phase: simpler to explain, but a good team would then count least exactly when the general design says being good counts most.
3. **The public stars of every CEO are drawn again once** (Task 4, "Scelta" 24): the opinion now belongs to the person, not to the pair person–company. Prices do not move on the day; in games with the price of the name on (version 4 onwards) the market's belief drifts towards the new stars over the following months. *Alternative:* keep the old draw for CEOs who never change company — two rules for the same stars.
4. **Only one thing a hire changes at once: the price of new shares in a round** (finance executive, at most ±5% with the starting values, inside the ±15% a round's price already varies by). `trueValuation` does not read it. *Alternative:* phase it in over the executive's first year, if the flipper tests of Task 14 show it matters.
5. **How shareholders run by the game propose** (R43, Task 9): once a quarter, only the largest holder with at least 10%, at most one proposal per company, by the judgement they already vote with (poor CEO; decline, or a fund in for six years; decline with losses), under the same blocks as the player. It draws nothing at random. *Risk named below:* more sales and liquidations than layer 1 was tuned on.
6. **A seat always asks the player** (Task 8, "Scelta" 29): the one exception to R44's "only from the pause threshold". *Alternative:* apply the threshold to seats too — a director with a small stake would then find board items already decided.
7. **Team pay is inside the company's costs and accounts** (Task 5; correction of the first draft, where it was paid beside them).
8. **Starting values changed from the first draft** (Tasks 1 and 6): commercial growth 0.020 and fame growth 0.016 (the spec's principle would otherwise fail by equality with today's pack); course cost factors 1.05 / 0.97 instead of 1.12 / 0.92 (the old ones were larger than most margins and would have announced a jump in profits a year ahead). All remain starting values for Task 14.
9. **Final-run seeds 501–530 for delivery 2A, one final run per published delivery; 531–590 kept for repeats, B and C take their own after** (Task 14). *Alternative:* a single final run for the whole layer at delivery C, with A and B published on tuning seeds only.
10. **Three new scripted players held to the event limits** (1.5× within 2 years, 3× at 5 years, on every seed): one who buys a seat and votes, one who follows changes at the top, one who follows sales asked by other shareholders (Task 14). The floors "the tactic was really tried" of `events.test.ts` may be re-based, with numbers, because two of its votes moved to the board.
11. **A fixture for every published version, R59's included** (Task 2), built by the real old code and never by hand.
12. **Careful against outsider is measured and reported, not asserted** in this delivery (Task 14): the spec's open point is settled in delivery B.

