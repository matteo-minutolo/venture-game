# Strato 1 — Mondo vivo e investitore — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser game in which the player is a private investor in a self-running world of ~2,000 Italian companies: study them with imperfect information, join funding rounds, trade stakes, vote in shareholder assemblies, and save/load games.

**Architecture:** A pure-TypeScript, deterministic simulation engine (`src/engine`, no DOM, no clock, no `Math.random`) whose whole state is one JSON-serialisable `World` object. The engine runs in a Web Worker; the React UI never reads `World`, only *views* returned by queries, which pass through the imperfect-information layer. World content (sectors, names, tunable parameters) lives in a data pack separate from the engine.

**Tech Stack:** TypeScript 5 (strict), Vite, React 18, Zustand, `@tanstack/react-virtual`, `zod`, `idb`, Vitest, Playwright, ESLint. Charts are a hand-written SVG component (no chart library). Node 20+.

**Spec:** `docs/superpowers/specs/2026-12-21-gestionale-imprenditore-design.md` (Italian; §7 is the layer built here, §3 and §6 "Fondamenta" constrain it).

## Sintesi per il committente (in italiano)

Il lavoro è diviso in 19 compiti e tre consegne che potrai provare dal link:

1. **Consegna A — «Osserva il mondo»** (dopo il compito 14): crei una partita, fai scorrere il tempo e guardi le aziende nascere, raccogliere capitali, quotarsi, essere comprate e fallire. Non puoi ancora investire.
2. **Consegna B — «Investi»** (dopo il compito 17): entri negli aumenti di capitale, compri e vendi quote, voti in assemblea, proponi votazioni se hai almeno il 10%.
3. **Consegna C — «Strato 1 completo»** (dopo il compito 19): partite multiple, salvataggi, esportazione, e le verifiche finali del documento di progetto (§7.9).

Prima di ogni consegna il gioco viene fatto girare da solo per 50 anni di tempo simulato, per controllare che l'economia regga.

## Global Constraints

- Code identifiers and comments in English. **Every string the player sees is Italian** and lives in `src/i18n/it.ts`; no UI literal strings in components.
- `src/engine/**` must not import from `src/ui`, `src/worker`, `src/storage`, nor use `Math.random`, `Date.now`, `new Date()` without arguments, `performance`, `window`, `document`. Enforced by ESLint (`no-restricted-globals` / `no-restricted-properties` / `no-restricted-imports` scoped to `src/engine`).
- Determinism: same seed + same command sequence ⇒ byte-identical `JSON.stringify(world)`.
- `World` is plain JSON: no `Map`, `Set`, `Date`, class instances, `undefined`-valued keys, `NaN` or `Infinity`.
- Money is integer **cents** (`Cents = number`); share counts are integers. Every cash movement goes through `transfer()`; the sum of all cash balances is always exactly `0`.
- Single market in this layer: Italy, EUR. Every company, person and fund still carries `country` and `currency` fields. Data layout must hold 50,000 companies and 100,000 persons without structural change.
- One share class (ordinary). No debt for the player. No board seats or operating roles for the player.
- Default start date `2027-01-01`. Capital-gains and dividend tax `26%`.
- Save limits: 10 games; per game 1 automatic + 5 manual saves.
- Desktop only: minimum supported viewport 1280×720; no touch or small-screen layout.
- Vite `base: './'` so the build works at any address.
- Commit after every task and push to `main` (no pull requests). Commit messages in Italian.

## Review Focus

1. **Tab closed or browser crashes mid-game** → on reopening, the game offers to continue from an automatic save no older than one in-game quarter. (Test in Task 18.)
2. **Importing a file that is not a valid save** (wrong file, truncated, newer version) → an Italian error message, no crash, existing saves untouched. (Test in Task 18.)
3. **Amounts typed the Italian way or wrongly** (`10.000,50`, `abc`, `0`, negative, more than available cash) → Italian-format numbers are parsed; invalid ones are refused with a message and no command is sent. (Tests in Tasks 15 and 16.)
4. **A company disappears (bankrupt, acquired) while the player has something pending on it** (open subscription, buy offer, sale listing, vote, or its page open) → pending money is returned, pending items are closed with a news entry, the page shows the final state instead of an error. (Tests in Tasks 15 and 16.)
5. **Browser storage full or refused when saving** → Italian message, the game keeps running, the previous save of that slot is still loadable. (Test in Task 18.)

---

## File Structure

```
package.json, tsconfig.json, vite.config.ts, eslint.config.js, playwright.config.ts, index.html
.github/workflows/ci.yml            test + build + deploy
src/engine/
  types.ts        all World types (single source of truth)
  rng.ts          seeded generator stored in World
  calendar.ts     day index <-> date
  ledger.ts       transfer(), balances, special accounts
  captable.ts     share issuance/transfer, holder index
  datapack.ts     zod schema + loadDataPack()
  macro.ts        economic cycle
  financials.ts   monthly company update, stage transitions
  valuation.ts    true valuation
  people.ts       person generation, ageing, death, succession
  governance.ts   motions, votes, resolution, AI voting
  investors.ts    AI investor profiles and decisions, fund flows
  rounds.ts       capital increases
  lifecycle.ts    founding, dividends, bankruptcy
  mna.ts          acquisitions
  listed.ts       IPO, daily prices, listed trading
  knowledge.ts    what an observer knows (estimates)
  news.ts         event log
  player.ts       player finances, commands, forced sale, game over
  worldgen.ts     initial world + warm-up
  tick.ts         advanceDay() orchestrator
  invariants.ts   checkInvariants()
  rankings.ts
  views.ts        query answers for the UI
  save.ts         serialise, migrate
  index.ts        public engine API
src/datapacks/fittizio-it/  sectors.json, names.json, params.json, index.ts
src/worker/       protocol.ts, sim.worker.ts, client.ts
src/storage/      saves.ts (IndexedDB), file.ts (export/import)
src/i18n/it.ts, src/i18n/format.ts
src/ui/           App.tsx, store.ts, components/, screens/
tests/engine/*.test.ts, tests/soak/*.test.ts, tests/storage/*.test.ts, e2e/*.spec.ts
scripts/soak.ts, scripts/bench.ts
```

---

### Task 1: Project scaffold, guard rails, pipeline

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `playwright.config.ts`, `index.html`, `src/main.tsx`, `src/ui/App.tsx`, `src/i18n/it.ts`, `src/engine/index.ts`, `.github/workflows/ci.yml`, `.gitignore`
- Test: `tests/engine/guardrails.test.ts`, `e2e/smoke.spec.ts`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `test` (vitest run), `test:soak` (vitest run tests/soak), `e2e` (playwright), `lint`, `typecheck`. `it` object exported from `src/i18n/it.ts` (nested string table; `it.app.title = 'Venture'`, `it.app.underConstruction = 'Gioco in costruzione'`).

- [ ] **Step 1:** Scaffold Vite + React + TS (strict, `noUncheckedIndexedAccess: true`). Install the stack listed in the header. `vite.config.ts`: `base: './'`, worker format `es`.
- [ ] **Step 2: Write the failing tests**

```ts
// tests/engine/guardrails.test.ts — scans src/engine/**/*.ts as text
it('engine has no forbidden globals', () => {
  for (const f of engineFiles) {
    const src = readFileSync(f, 'utf8');
    expect(src, f).not.toMatch(/Math\.random|Date\.now|new Date\(\)|performance\.|window\.|document\./);
    expect(src, f).not.toMatch(/from ['"].*\/(ui|worker|storage)\//);
  }
});
```
```ts
// e2e/smoke.spec.ts
test('app loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Gioco in costruzione')).toBeVisible();
});
```
- [ ] **Step 3:** Run `npm test` and `npm run e2e -- --trace off`; expect the e2e to fail (text missing).
- [ ] **Step 4:** Implement `App.tsx` rendering `it.app.underConstruction`; add the same restrictions as ESLint rules for `src/engine/**`.
- [ ] **Step 5:** `.github/workflows/ci.yml`: on push to `main` run `lint`, `typecheck`, `test`, `build`; then deploy `dist/` with `actions/upload-pages-artifact` + `actions/deploy-pages`. Soak tests and e2e are **not** in CI (run locally before each delivery).
- [ ] **Step 6:** Run all scripts; expect PASS. Commit and push.

Note: the deploy job needs GitHub Pages enabled by the repository owner (Settings → Pages → Source: GitHub Actions). On a free account this requires a public repository; the owner decides this before Delivery A. If they choose another host, replace only the deploy job.

---

### Task 2: Engine core — types, RNG, calendar, ledger

**Files:**
- Create: `src/engine/types.ts`, `rng.ts`, `calendar.ts`, `ledger.ts`
- Test: `tests/engine/rng.test.ts`, `calendar.test.ts`, `ledger.test.ts`

**Interfaces — Produces** (`types.ts`; later tasks add only the fields named in their own Interfaces block):

```ts
export type Id = number; export type Day = number; export type Cents = number;
export const WORLD = 0, PUBLIC = 1, ESCROW = 2;   // special accounts; first free id is 10
export type Stage = 'idea'|'seed'|'early'|'growth'|'mature'|'decline';
export type RoleKind = 'shareholder'|'director'|'chair'|'cLevel'|'ceo';
export interface Person { id: Id; firstName: string; lastName: string; sex: 'm'|'f';
  birthDay: Day; deathDay: Day|null; familyId: Id; country: string; currency: string;
  skill: number;            // 0..1, hidden
  repIndustry: number; repPublic: number;   // 0..1, stored, unused in this layer
  isPlayer: boolean; }
export interface Family { id: Id; name: string; }
export interface Role { personId: Id; companyId: Id; kind: RoleKind; sinceDay: Day; }
export interface Company { id: Id; name: string; sectorId: string; country: string; currency: string;
  stage: Stage; foundedDay: Day; employees: number;
  revenueM: Cents; costsM: Cents;          // last month
  debt: Cents; quality: number;            // 0..1, hidden
  marketShare: number; ceoId: Id;
  shares: Record<Id, number>; sharesOutstanding: number;
  listed: boolean; price: Cents|null;      // per share, listed only
  distressMonths: number; seekingSaleUntil: Day|null;
  history: MonthPoint[]; }                 // last 120 months
export interface MonthPoint { day: Day; revenue: Cents; profit: Cents; cash: Cents; valuation: Cents; }
export interface Tombstone { id: Id; name: string; sectorId: string; foundedDay: Day; endedDay: Day;
  fate: 'bankrupt'|'acquired'|'liquidated'; acquirerId?: Id; }
export interface Rng { a: number; b: number; c: number; d: number; }
export interface World { version: number; seed: number; day: Day; startDay: Day; rng: Rng; nextId: Id;
  cash: Record<Id, Cents>;
  persons: Record<Id, Person>; families: Record<Id, Family>; roles: Role[];
  companies: Record<Id, Company>; tombstones: Record<Id, Tombstone>;
  holdings: Record<Id, Id[]>;              // holder -> company ids (kept by captable.ts)
  playerId: Id|null; /* further fields added by later tasks */ }
```

```ts
// rng.ts — sfc32; state lives in world.rng
export function seedRng(seed: number): Rng;
export function rand(w: World): number;                  // [0,1)
export function randInt(w: World, lo: number, hi: number): number;   // inclusive
export function randNormal(w: World, mean: number, sd: number): number;
export function chance(w: World, p: number): boolean;
export function pick<T>(w: World, xs: readonly T[]): T;
export function hash01(...parts: number[]): number;      // stateless, [0,1); used by knowledge.ts
// calendar.ts — day 0 = 2000-01-01, real Gregorian calendar
export function dayFromIso(iso: string): Day;  export function isoFromDay(d: Day): string;
export function ymd(d: Day): { y: number; m: number; d: number };
export function isMonthStart(d: Day): boolean; export function isQuarterStart(d: Day): boolean;
export function isYearStart(d: Day): boolean;  export function yearsBetween(a: Day, b: Day): number;
// ledger.ts
export type Reason = 'revenue'|'costs'|'investment'|'refund'|'purchase'|'dividend'|'tax'|'living'
  |'salary'|'acquisition'|'liquidation'|'fundInflow'|'fundDistribution'|'inheritance'|'seed';
export function transfer(w: World, from: Id, to: Id, amount: Cents, reason: Reason): void;
export function balance(w: World, id: Id): Cents;
export function totalCash(w: World): Cents;              // must be 0
export function newId(w: World): Id;
```

- [ ] **Step 1: Write the failing tests**

```ts
it('rng is reproducible and serialisable', () => {
  const a = mkWorld(42), b = mkWorld(42);
  const xs = Array.from({length: 100}, () => rand(a));
  const mid = JSON.parse(JSON.stringify(b));           // survives a save
  expect(Array.from({length: 100}, () => rand(mid))).toEqual(xs);
  expect(xs.every(x => x >= 0 && x < 1)).toBe(true);
});
it('calendar round-trips incl. leap years', () => {
  expect(isoFromDay(dayFromIso('2027-01-01'))).toBe('2027-01-01');
  expect(dayFromIso('2028-03-01') - dayFromIso('2028-02-28')).toBe(2);
  expect(isQuarterStart(dayFromIso('2027-04-01'))).toBe(true);
});
it('transfer conserves money and rejects bad amounts', () => {
  const w = mkWorld(1); transfer(w, WORLD, 10, 5_000_00, 'seed');
  expect(balance(w, 10)).toBe(5_000_00); expect(totalCash(w)).toBe(0);
  expect(() => transfer(w, 10, 11, -1, 'purchase')).toThrow();
  expect(() => transfer(w, 10, 11, 1.5, 'purchase')).toThrow();
});
```
(`mkWorld(seed)` is a test helper in `tests/engine/helpers.ts` building an empty `World`.)
- [ ] **Step 2:** Run `npx vitest run tests/engine` → FAIL (modules missing).
- [ ] **Step 3:** Implement the four modules to the signatures above. `transfer` throws on negative, non-integer or non-finite amounts and is a no-op for `0`.
- [ ] **Step 4:** Run → PASS. Commit.

---

### Task 3: Data pack

**Files:**
- Create: `src/engine/datapack.ts`, `src/datapacks/fittizio-it/{sectors.json,names.json,params.json,index.ts}`
- Test: `tests/engine/datapack.test.ts`

**Interfaces — Produces:**

```ts
export interface Sector { id: string; name: string; marketSize: Cents; growth: number; // yearly
  cyclicality: number; capitalIntensity: number; margin: number; foundingRate: number; // new cos / year
  revenueMultiple: number; ebitdaMultiple: number; }
export interface Params { /* see table */ }
export interface DataPack { id: string; country: string; currency: string;
  sectors: Sector[]; names: { male: string[]; female: string[]; last: string[];
  companyPrefix: string[]; companySuffix: string[] }; params: Params; }
export function loadDataPack(raw: unknown): DataPack;   // throws DataPackError listing every problem
// World gains:  pack: DataPack
```

`params.json` initial values (all tunable during Task 12 calibration; tests refer to them by name, never by literal):

> Superseded: the values in force are in `src/datapacks/fittizio-it/params.json`, and `docs/calibrazione-strato-1.md` says why.

| Name | Value | Meaning |
|---|---|---|
| `initialCompanies` | 2000 | active companies at generation |
| `initialPersons` | 5000 | |
| `initialInvestors` | 150 | angels + funds + family holdings |
| `warmupMonths` | 24 | simulated before the start date |
| `founderShares` | 1_000_000 | shares at founding |
| `roundRunwayTriggerMonths` | 6 | open a round when runway is below this |
| `roundTargetMonths` | 20 | round sized to this many months of burn |
| `roundOpenDays` | 45 | |
| `roundMinFill` | 0.5 | below this fraction the round fails |
| `minTicketFloor` | 5_000_00 | and at least 0.5% of round target |
| `motionDays` | 14 | voting window |
| `agendaThreshold` | 0.10 | stake needed to put a motion |
| `distressGraceMonths` | 3 | negative cash before bankruptcy |
| `acquisitionPremium` | [0.2, 0.5] | over true valuation |
| `ipoMinRevenueY` | 50_000_000_00 | yearly revenue to list |
| `ipoFloat` | [0.15, 0.25] | new shares sold to the public |
| `listedDailyVolumeCap` | 0.01 | of shares outstanding, per holder per day |
| `taxRate` | 0.26 | |
| `fundDistributionRate` | 0.8 | of exit proceeds returned to WORLD |
| `lifestyles` | [2_000_00, 4_000_00, 10_000_00] | monthly living cost |
| `starts` | modest {cash 50_000_00, salary 2_500_00, lifestyle 0}; medium {500_000_00, 0, 1}; large {5_000_000_00, 0, 2} | |
| `knowledge` | outsider financial error 0.30; outsider stars half-width 1.5; holder stars half-width 0.5 | |

- [ ] **Step 1: Write the failing tests**

```ts
it('fittizio-it loads and is coherent', () => {
  const p = loadDataPack(rawFittizioIt);
  expect(p.sectors.length).toBeGreaterThanOrEqual(12);
  expect(new Set(p.sectors.map(s => s.id)).size).toBe(p.sectors.length);
  expect(p.names.last.length).toBeGreaterThanOrEqual(300);
  expect(p.country).toBe('IT'); expect(p.currency).toBe('EUR');
});
it('rejects a broken pack with all problems listed', () => {
  expect(() => loadDataPack({ id: 'x', sectors: [{ id: 'a', growth: 'fast' }] }))
    .toThrowError(/sectors.*growth/s);
});
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the zod schema and loader; write the pack: 12+ Italian-flavoured sectors (software, fintech, biotech, energia, alimentare, moda, automotive, industria, media, immobiliare, distribuzione, turismo), ≥150 first names per sex, ≥300 surnames, ≥80 company-name prefixes and ≥30 suffixes, all invented (no real company names).
- [ ] **Step 4:** Run → PASS. Commit.

---

### Task 4: Cap table

**Files:** Create `src/engine/captable.ts`; Test `tests/engine/captable.test.ts`

**Interfaces — Produces:**
```ts
export function issueShares(w: World, companyId: Id, holderId: Id, n: number): void;
export function transferShares(w: World, companyId: Id, from: Id, to: Id, n: number): void;
export function cancelAllShares(w: World, companyId: Id): void;      // bankruptcy / absorption
export function stake(w: World, companyId: Id, holderId: Id): number; // 0..1
export function holdersOf(w: World, companyId: Id): { holderId: Id; shares: number }[]; // desc
export function companiesOf(w: World, holderId: Id): Id[];
```
Zero-share entries are deleted from `company.shares`; `world.holdings` is kept in sync in both directions.

- [ ] **Step 1: Write the failing tests** — issue 600k to A and 400k to B → `stake(A) === 0.6`, `sharesOutstanding === 1_000_000`; transfer all of B to C → B absent from `holdersOf` and from `world.holdings[B]`; transferring more than held throws; non-integer `n` throws; after `cancelAllShares` no holder lists the company.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit.

---

### Task 5: Macro cycle, company financials, valuation

**Files:** Create `src/engine/macro.ts`, `financials.ts`, `valuation.ts`; Test `tests/engine/financials.test.ts`

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
```ts
// World gains: macro: { sentiment: number /* -1..1 */; growth: number; rate: number }
export function stepMacro(w: World): void;                    // monthly, mean-reverting
export function stepCompanyMonth(w: World, c: Company): void; // revenue, costs, cash via ledger, stage, history
export function trueValuation(w: World, c: Company): Cents;   // equity value, >= 0
export function annualRevenue(c: Company): Cents; export function annualProfit(c: Company): Cents;
export function runwayMonths(w: World, c: Company): number;   // Infinity if profitable
```
Model the implementer must follow: monthly revenue growth = stage base + sector growth/12 + quality term + CEO-skill term + `macro.growth × sector.cyclicality` + noise, damped as `marketShare` rises; `idea` stage has zero revenue; costs = fixed part by stage and employees + variable part from `1 − sector.margin`. Revenue moves `WORLD → company` (`'revenue'`), costs `company → WORLD` (`'costs'`). Stage advances on revenue thresholds and age, and a `mature` company falls to `decline` after two consecutive years in which trailing-12-month revenue is below the previous 12 months by more than `model.declineYoYThreshold`, and returns to `mature` after a year of positive year-on-year growth. Valuation: `idea/seed/early/growth` = annual revenue × `sector.revenueMultiple` × growth factor × `(1 + 0.4·sentiment)` with a stage floor; `mature/decline` = annual EBITDA × `sector.ebitdaMultiple` × `(1 + 0.3·sentiment)`; plus cash, minus debt, floored at 0.

- [ ] **Step 1: Write the failing tests** (each over 200 seeded companies, 36 months, comparing means):
  - higher `quality` (0.9 vs 0.1) ⇒ higher mean final revenue;
  - higher CEO skill ⇒ higher mean final revenue;
  - `sentiment = +1` vs `−1` ⇒ higher `trueValuation` for the same company;
  - company cash after a month equals previous cash + revenue − costs exactly, and `totalCash(w) === 0`;
  - `trueValuation` is an integer ≥ 0, never `NaN`, including zero-revenue and negative-profit companies;
  - `history.length` never exceeds 120;
  - `stepMacro` over 600 months keeps `sentiment` in [−1, 1] and crosses zero at least 6 times.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit.

---

### Task 6: People

**Files:** Create `src/engine/people.ts`; Test `tests/engine/people.test.ts`

**Interfaces — Produces:**
```ts
export function createPerson(w: World, opts?: Partial<Pick<Person,'sex'|'birthDay'|'familyId'|'skill'|'lastName'>>): Person;
export function age(w: World, p: Person): number;
export function stepPeopleYear(w: World): Id[];   // returns ids who died; player never dies in this layer
export function settleDeath(w: World, personId: Id): void;
export function netWorth(w: World, holderId: Id): Cents;  // cash + holdings at trueValuation / listed price
```
`settleDeath`: an heir is an existing living family member, else a newly created adult in the same family; cash moves by `transfer(..., 'inheritance')`, shares by `transferShares`; if the dead person was a CEO, the company gets a new CEO (`createPerson`), with `Role` entries updated. Mortality rises with age (negligible below 50, certain by 105).

- [ ] **Step 1: Write the failing tests** — names come from the pack; a 30-year-old cohort of 1,000 has < 2% deaths in a year and a 95-year-old cohort > 15%; after `settleDeath` the dead person holds no cash and no shares, the heir holds exactly what they held, `totalCash === 0`, and any company they led has a living CEO; `isPlayer` persons are never returned by `stepPeopleYear`.
- [ ] **Step 2–4:** Run → FAIL; implement; run → PASS. Commit.

---

### Task 7: Governance

**Files:** Create `src/engine/governance.ts`; Test `tests/engine/governance.test.ts`

**Interfaces — Produces:**
```ts
export type MotionKind = 'acquisition'|'capitalIncrease'|'ipo'|'liquidation'|'seekSale'|'dividend'|'replaceCeo';
export interface Motion { id: Id; companyId: Id; kind: MotionKind; proposerId: Id|null;
  openedDay: Day; deadlineDay: Day; threshold: 'simple'|'twoThirds';
  votes: Record<Id, 'yes'|'no'>; payload: Record<string, number>;
  status: 'open'|'passed'|'rejected'|'void'; }
// World gains: motions: Record<Id, Motion>
export function openMotion(w: World, companyId: Id, kind: MotionKind, proposerId: Id|null, payload?: Record<string, number>): Motion;
export function castVote(w: World, motionId: Id, holderId: Id, vote: 'yes'|'no'): void;
export function canPropose(w: World, companyId: Id, holderId: Id): boolean;   // stake >= params.agendaThreshold
export function stepMotionsDay(w: World, aiVote: (m: Motion, holderId: Id) => 'yes'|'no'|null): Motion[]; // resolved today
export function voidMotionsOf(w: World, companyId: Id): void;
```
Rules: `twoThirds` for `acquisition`, `capitalIncrease`, `ipo`, `liquidation`, `seekSale`; `simple` for `dividend`, `replaceCeo`. Weights are share counts at resolution time. Abstentions are excluded: a motion passes when yes-shares > 1/2 (or ≥ 2/3) of shares that voted; with no votes it is rejected. A motion resolves early as soon as the remaining unvoted shares cannot change the outcome computed against **all** shares; otherwise at `deadlineDay`. AI holders vote on the day after opening through the `aiVote` callback. One open motion per `(company, kind)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('weights votes by shares and applies thresholds', () => {
  // holders: A 60%, B 30%, C 10%
  const m1 = openMotion(w, co, 'replaceCeo', null);
  castVote(w, m1.id, B, 'yes'); castVote(w, m1.id, C, 'no');           // A abstains
  runDays(w, 14); expect(w.motions[m1.id].status).toBe('passed');       // 30 vs 10 of votes cast
  const m2 = openMotion(w, co, 'acquisition', null, { price: 1 });
  castVote(w, m2.id, A, 'yes'); castVote(w, m2.id, B, 'no'); castVote(w, m2.id, C, 'no');
  expect(w.motions[m2.id].status).toBe('rejected');                     // 60% < 2/3, decided early
});
it('gates agenda rights at 10%', () => {
  expect(canPropose(w, co, C)).toBe(true);    // exactly 10%
  expect(canPropose(w, co, D)).toBe(false);   // 9.99%
});
```
Also: voting twice replaces the vote; voting without shares throws; shares sold before the deadline no longer count; `voidMotionsOf` sets `void`.
- [ ] **Step 2–4:** Run → FAIL; implement; run → PASS. Commit.

---

### Task 8: AI investors and funding rounds

**Files:** Create `src/engine/investors.ts`, `rounds.ts`; Test `tests/engine/rounds.test.ts`

**Interfaces — Produces:**
```ts
export interface Fund { id: Id; name: string; kind: 'vc'|'pe'|'familyHolding'; familyId: Id|null; country: string; currency: string; }
export interface InvestorProfile { holderId: Id; kind: 'angel'|'vc'|'pe'|'familyHolding';
  stages: Stage[]; sectors: string[] | null; ticketMin: Cents; ticketMax: Cents; }
export interface Round { id: Id; companyId: Id; label: 'pre-seed'|'seed'|'A'|'B'|'C'|'D+';
  targetAmount: Cents; pricePerShare: Cents; minTicket: Cents; openedDay: Day; closesDay: Day;
  commitments: Record<Id, Cents>; status: 'open'|'closed'|'failed'|'void'; raised: Cents; }
// World gains: funds: Record<Id, Fund>; investorProfiles: Record<Id, InvestorProfile>; rounds: Record<Id, Round>
export function maybeProposeRound(w: World, c: Company): Motion|null;     // opens 'capitalIncrease' motion
export function openRound(w: World, companyId: Id, targetAmount: Cents): Round;   // called when the motion passes
export function commit(w: World, roundId: Id, holderId: Id, amount: Cents): 'ok'|'belowMinTicket'|'insufficientCash'|'roundClosed';
export function withdraw(w: World, roundId: Id, holderId: Id): void;
export function stepRoundsDay(w: World): void;                            // AI commitments + closings
export function voidRoundsOf(w: World, companyId: Id): void;              // refunds everything
export function stepFundsYear(w: World): void;                            // inflows from WORLD
export function distributeExit(w: World, fundId: Id, proceeds: Cents): void;
export function aiEstimateValue(w: World, holderId: Id, companyId: Id): Cents;  // noisy, via knowledge once Task 11 lands
```
Rules: `pricePerShare = round(trueValuation / sharesOutstanding)`, floor 1 cent. A commitment moves cash to `ESCROW` immediately; a second commitment by the same holder replaces the first. At close: if total < `roundMinFill × target` → `failed`, all refunded. Otherwise allocate in two passes — first each **existing holder** up to their pro-rata share of the target (pre-emption), then the rest pro-rata to remaining demand — never exceeding `targetAmount`; excess refunded; shares issued = `floor(allocated / pricePerShare)`, remainder cents refunded; cash `ESCROW → company` (`'investment'`). AI investors commit when their estimate of value per share exceeds the price by a margin, the company matches their profile, and they have cash; they honour `ticketMin/Max`.

- [ ] **Step 1: Write the failing tests**

```ts
it('fills a round, dilutes, and conserves money', () => {
  // company 1,000,000 shares, valuation €4M => price €4.00; target €1M
  const r = openRound(w, co, 1_000_000_00);
  expect(commit(w, r.id, vc, 800_000_00)).toBe('ok');
  expect(commit(w, r.id, angel, 400_000_00)).toBe('ok');   // oversubscribed by €200k
  closeNow(w, r);
  expect(w.rounds[r.id].raised).toBe(1_000_000_00);
  expect(w.companies[co].sharesOutstanding).toBe(1_250_000);
  expect(stake(w, co, founder)).toBeCloseTo(0.8, 6);        // diluted from 100%
  expect(balance(w, ESCROW)).toBe(0); expect(totalCash(w)).toBe(0);
});
it('gives existing holders pre-emption', () => {
  // holder H owns 20%; H commits €200k (= pro rata of €1M), outsiders commit €2M
  closeNow(w, r); expect(allocated(H)).toBe(200_000_00);    // filled in full despite 2.2x demand
});
it('fails and refunds below the minimum fill', () => {
  commit(w, r.id, angel, 400_000_00); closeNow(w, r);       // 40% < 50%
  expect(w.rounds[r.id].status).toBe('failed'); expect(balance(w, angel)).toBe(before);
});
```
Also: `belowMinTicket`, `insufficientCash`, `roundClosed` results; `voidRoundsOf` refunds to the cent; `stepFundsYear` raises fund cash from `WORLD` more when `sentiment` is high; `distributeExit` sends `fundDistributionRate` of proceeds to `WORLD`.
- [ ] **Step 2–4:** Run → FAIL; implement; run → PASS. Commit.

---

### Task 9: Founding, dividends, bankruptcy

**Files:** Create `src/engine/lifecycle.ts`, `news.ts`; Test `tests/engine/lifecycle.test.ts`

**Interfaces — Produces:**
```ts
export type NewsKind = 'founded'|'roundOpened'|'roundClosed'|'roundFailed'|'acquired'|'ipo'|'dividend'
  |'bankrupt'|'liquidated'|'ceoChanged'|'motionOpened'|'motionResolved'|'death'|'playerTrade'|'playerForcedSale'|'pendingCancelled';
export interface News { id: Id; day: Day; kind: NewsKind; companyId: Id|null; personId: Id|null;
  data: Record<string, number|string>; concernsPlayer: boolean; }
// World gains: news: News[]   (latest 5,000 kept; entries with concernsPlayer are never dropped)
export function addNews(w: World, n: Omit<News,'id'|'day'|'concernsPlayer'>): void;
export function foundCompany(w: World, sectorId: string, founders: Id[]): Company;
export function stepFoundingMonth(w: World): void;            // per sector, rate scaled by sentiment
export function maybeProposeDividend(w: World, c: Company): Motion|null;   // yearly, mature & profitable
export function payDividend(w: World, companyId: Id, total: Cents): void;
export function stepDistressMonth(w: World, c: Company): void;
export function endCompany(w: World, companyId: Id, fate: Tombstone['fate'], acquirerId?: Id): void;
```
Rules: a new company starts at stage `idea` with `founderShares` split among 1–3 founders, each putting in personal cash as initial capital. `stepDistressMonth`: cash < 0 increments `distressMonths` (else resets); when it reaches `distressGraceMonths` with no open round → `endCompany(..., 'bankrupt')`. `endCompany` voids motions and rounds (refunding), pays any positive remaining cash pro-rata to holders (`'liquidation'`), writes a negative balance off to `WORLD`, cancels all shares, removes `Role`s, moves the company to `tombstones`, and adds news. `payDividend` pays per share; rounding remainder stays in the company.

- [ ] **Step 1: Write the failing tests** — founding creates a company with `sharesOutstanding === params.founderShares` and founders' cash reduced by exactly the company's opening cash; three months of negative cash with no round ends the company as `bankrupt`, leaving no holder, no open round or motion, a tombstone, a `'bankrupt'` news entry and `totalCash === 0`; `payDividend(€100,000)` across 60/40 holders pays `60_000_00` and `40_000_00`; the news list never exceeds 5,000 non-player entries.
- [ ] **Step 2–4:** Run → FAIL; implement; run → PASS. Commit.

---

### Task 10: Acquisitions, IPO, listed market

**Files:** Create `src/engine/mna.ts`, `listed.ts`; Test `tests/engine/mna.test.ts`, `listed.test.ts`

**Interfaces — Produces:**
```ts
export function stepAcquisitionsMonth(w: World): void;      // picks acquirers/targets, opens 'acquisition' motions
export function executeAcquisition(w: World, targetId: Id, acquirerId: Id, pricePerShare: Cents): void;
export function maybeProposeIpo(w: World, c: Company): Motion|null;
export function executeIpo(w: World, companyId: Id): void;
export function stepPricesDay(w: World): void;
export function tradeListed(w: World, holderId: Id, companyId: Id, side: 'buy'|'sell', shares: number):
  'ok'|'notListed'|'insufficientCash'|'insufficientShares'|'volumeCap';
```
Rules: acquirers are companies at `growth`/`mature` with enough cash, or `pe` funds. The offer is true valuation per share × (1 + premium from `acquisitionPremium`); `seekingSaleUntil` in the future multiplies the chance of an offer by 5. When the motion passes, **every** holder is paid `shares × pricePerShare` by the acquirer (`'acquisition'`). Company acquirer: the target's revenue, costs, employees and cash are folded into the acquirer and the target ends with fate `acquired`. PE acquirer: the fund becomes the sole holder and the company lives on. Fund sellers call `distributeExit`. IPO: company issues new shares equal to a fraction from `ipoFloat` of the post-money count to `PUBLIC` at true value per share, cash `PUBLIC → company`; `listed = true`, `price` set. Daily price follows a random walk pulled toward true value per share (reverts ~half the gap in 60 days), never below 1 cent. `tradeListed` trades against `PUBLIC` at `price`, capped per holder per day at `listedDailyVolumeCap × sharesOutstanding`; buying is limited to shares `PUBLIC` holds.

- [ ] **Step 1: Write the failing tests** — after a passed acquisition every former holder's cash rose by exactly `shares × price`, the acquirer's fell by the total, the target is a tombstone with `fate: 'acquired'` (company acquirer) or has one holder (PE acquirer), and `totalCash === 0`; a rejected motion changes nothing; `executeIpo` leaves `PUBLIC` with 15–25% of shares and the company's cash higher by `PUBLIC`'s payment; over 2,000 days the listed price stays > 0 and its mean ratio to true value per share is within 0.7–1.3; `tradeListed` returns each of its five results in the matching situation and moves cash and shares exactly.
- [ ] **Step 2–4:** Run → FAIL; implement; run → PASS. Commit.

---

### Task 11: Imperfect information

**Files:** Create `src/engine/knowledge.ts`; Modify `src/engine/investors.ts` (`aiEstimateValue` uses it); Test `tests/engine/knowledge.test.ts`

**Interfaces — Produces:**
```ts
export interface Estimate { low: number; high: number; exact: boolean; }
export type Field = 'revenueY'|'profitY'|'cash'|'valuation';
export type Access = 'holder'|'listed'|'outsider';
export function accessOf(w: World, observerId: Id, c: Company): Access;
export function estimate(w: World, observerId: Id, c: Company, f: Field): Estimate;
export function stars(w: World, observerId: Id, c: Company, what: 'quality'|'ceo'): { low: number; high: number }; // 1..5 in 0.5 steps
```
Rules: `holder` → revenue, profit, cash exact; `listed` → exact but as of the last quarter start; `outsider` → a range of width ± `knowledge.outsiderFinancialError` whose centre is the truth shifted by a stable error. `valuation` is never exact for private companies (holders ±10%). Stars are never a single value: half-width 0.5 for holders, 1.5 for others, narrowing by 0.5 after 3 years as holder. All errors come from `hash01(world.seed, observerId, companyId, fieldIndex, quarterIndex)` — **no draw from `world.rng`** — so asking twice in a quarter gives the same answer and viewing a page never changes the simulation.

- [ ] **Step 1: Write the failing tests**

```ts
it('never consumes world rng and is stable within a quarter', () => {
  const before = JSON.stringify(w.rng);
  const a = estimate(w, obs, c, 'revenueY'), b = estimate(w, obs, c, 'revenueY');
  expect(a).toEqual(b); expect(JSON.stringify(w.rng)).toBe(before);
});
it('outsiders get a range that contains the truth', () => {
  const e = estimate(w, outsider, c, 'revenueY');
  expect(e.exact).toBe(false); expect(e.low).toBeLessThanOrEqual(annualRevenue(c));
  expect(e.high).toBeGreaterThanOrEqual(annualRevenue(c)); expect(e.high).toBeGreaterThan(e.low);
});
it('holders see exact financials but not exact quality', () => {
  expect(estimate(w, holder, c, 'cash')).toEqual({ low: cash, high: cash, exact: true });
  const s = stars(w, holder, c, 'quality'); expect(s.high - s.low).toBeGreaterThanOrEqual(1);
});
```
Also: two different observers get different ranges; listed companies are `exact` for everyone.
- [ ] **Step 2–4:** Run → FAIL; implement; run → PASS. Commit.

---

### Task 12: World generation, daily tick, invariants, calibration

**Files:** Create `src/engine/worldgen.ts`, `tick.ts`, `invariants.ts`, `rankings.ts`, `scripts/soak.ts`; Modify `src/engine/index.ts`; Test `tests/engine/tick.test.ts`, `tests/soak/world.test.ts`

**Interfaces — Produces:**
```ts
export interface NewGameOptions { seed: number; startIso?: string; scale?: number; /* 1 = params sizes */ }
export function createWorld(pack: DataPack, o: NewGameOptions): World;   // generated at start − warmupMonths, then advanced
export function advanceDay(w: World): void;
export function advanceDays(w: World, n: number): void;
export function checkInvariants(w: World): string[];     // empty = healthy
export function richestPersons(w: World, n: number): { personId: Id; netWorth: Cents }[];
export function largestCompanies(w: World, n: number): { companyId: Id; valuation: Cents }[];
```
`advanceDay` order (fixed; changing it changes every seed's history): 1) `day++`; 2) daily: `stepPricesDay`, `stepMotionsDay` (applying outcomes: open round / execute acquisition / IPO / dividend / CEO change / liquidation / set `seekingSaleUntil = day + 365`), `stepRoundsDay`; 3) month start: `stepMacro`, every company `stepCompanyMonth` then `stepDistressMonth` then `maybeProposeRound`, `stepFoundingMonth`, `stepAcquisitionsMonth`; 4) quarter start: `maybeProposeIpo`; 5) year start: `stepPeopleYear` + `settleDeath`, `stepFundsYear`, `maybeProposeDividend`. Companies are iterated in ascending id.

`checkInvariants` reports: `totalCash !== 0`; any company whose `shares` do not sum to `sharesOutstanding`; `holdings` index out of sync; a holder id that is not a living person, fund, live company, or `PUBLIC`; negative cash on a person or fund; `ESCROW` balance ≠ sum of open commitments; a live company with a dead or missing CEO; any `NaN`/non-integer money or share count; open motion or round on a tombstoned company.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/engine/tick.test.ts
it('is deterministic', () => {
  const a = createWorld(pack, { seed: 7, scale: 0.1 }), b = createWorld(pack, { seed: 7, scale: 0.1 });
  advanceDays(a, 400); advanceDays(b, 400);
  expect(JSON.stringify(a)).toBe(JSON.stringify(b));
});
it('differs across seeds and survives a save round-trip mid-run', () => {
  const a = createWorld(pack, { seed: 7, scale: 0.1 }); advanceDays(a, 200);
  const c = JSON.parse(JSON.stringify(a)); advanceDays(a, 200); advanceDays(c, 200);
  expect(JSON.stringify(c)).toBe(JSON.stringify(a));
});
it('starts on the configured date with a history', () => {
  const w = createWorld(pack, { seed: 1, scale: 0.1 });
  expect(isoFromDay(w.day)).toBe('2027-01-01'); expect(w.news.length).toBeGreaterThan(0);
  expect(checkInvariants(w)).toEqual([]);
});
```
```ts
// tests/soak/world.test.ts — full scale, 50 years, seeds 1..3; invariants checked every month
for (const seed of [1, 2, 3]) it(`stays credible for 50 years (seed ${seed})`, () => {
  const w = createWorld(pack, { seed }); const n0 = live(w);
  for (let m = 0; m < 600; m++) { advanceDays(w, 30); expect(checkInvariants(w)).toEqual([]); }
  expect(live(w)).toBeGreaterThan(0.5 * n0); expect(live(w)).toBeLessThan(2 * n0);
  const s = stats(w);
  expect(s.fiveYearSurvivalOfNewCompanies).toBeGreaterThan(0.25);
  expect(s.fiveYearSurvivalOfNewCompanies).toBeLessThan(0.45);
  expect(s.shareOfStartupValueInTopDecile).toBeGreaterThan(0.6);
  expect(s.minFoundedPerDecade).toBeGreaterThan(0); expect(s.minEndedPerDecade).toBeGreaterThan(0);
  expect(s.ipos).toBeGreaterThan(0); expect(s.acquisitions).toBeGreaterThan(0);
  expect(s.richestNetWorth).toBeLessThan(500_000_000_000_00);          // < €500bn
  expect(s.randomSeedInvestorMedianMultiple).toBeLessThan(1);          // random early-stage investing loses
  expect(s.randomSeedInvestorBestDecileMultiple).toBeGreaterThan(3);   // but good picks can win big
}, 600_000);
```
(`stats` lives in `scripts/soak.ts`; "random seed investor" = a passive holder taking a fixed ticket in every seed round, valued at year 50 after exits.)
- [ ] **Step 2:** Run both → FAIL.
- [ ] **Step 3:** Implement `worldgen` (stage mix, ages, plausible cap tables with founders and investors, persons, families, funds, profiles; then warm-up), `tick`, `invariants`, `rankings`.
- [ ] **Step 4:** Run `npx vitest run tests/engine` → PASS.
- [ ] **Step 5: Calibrate.** Run `npm run test:soak`; adjust values in `params.json` and sector data (not the test targets) until all three seeds pass. Record the final values and the measured statistics in `docs/calibrazione-strato-1.md`.
- [ ] **Step 6:** Commit.

---

### Task 13: Worker, protocol, views

**Files:** Create `src/engine/views.ts`, `src/worker/{protocol.ts,sim.worker.ts,client.ts}`; Test `tests/engine/views.test.ts`, `tests/engine/protocol.test.ts`

**Interfaces — Produces:**
```ts
// views.ts — every function takes (w, observerId) and returns plain data safe to show
export interface Header { dateIso: string; day: Day; cash: Cents; netWorth: Estimate; pendingDecisions: number; gameOver: boolean; }
export interface CompanyRow { id: Id; name: string; sectorId: string; stage: Stage; foundedIso: string; listed: boolean;
  revenueY: Estimate; valuation: Estimate; myStake: number; hasOpenRound: boolean; }
export interface CompanyFilter { text?: string; sectorIds?: string[]; stages?: Stage[]; listed?: boolean; onlyMine?: boolean; openRound?: boolean; }
export type CompanySort = { by: 'name'|'sector'|'stage'|'founded'|'revenueY'|'valuation'|'myStake'; dir: 'asc'|'desc' };
export interface CompanyView { status: 'live'|'ended'; row: CompanyRow | null; tombstone: Tombstone | null;
  ceo: { id: Id; name: string; age: number; stars: { low: number; high: number } } | null;
  qualityStars: { low: number; high: number } | null; access: Access;
  profitY: Estimate | null; cash: Estimate | null; employees: number; price: Cents | null;
  history: { dateIso: string; revenue: Cents; profit: Cents; valuation: Cents }[] | null; // holders & listed only
  holders: { holderId: Id; name: string; kind: string; stake: number }[];
  openRound: RoundView | null; openMotions: MotionView[]; news: NewsView[]; }
export interface RoundView { id: Id; companyId: Id; companyName: string; label: Round['label']; targetAmount: Cents;
  pricePerShare: Cents; minTicket: Cents; closesIso: string; daysLeft: number; status: Round['status'];
  myCommitment: Cents; myPreemption: Cents; }       // demand from others is not shown
export interface NewsView { id: Id; dateIso: string; kind: NewsKind; companyId: Id|null; companyName: string|null;
  personName: string|null; data: Record<string, number|string>; concernsPlayer: boolean; }
export interface OfferView { id: Id; companyId: Id; companyName: string; sellerName: string; shares: number; pricePerShare: Cents; decidesIso: string; }
export interface ListingView { id: Id; companyId: Id; companyName: string; shares: number; pricePerShare: Cents; openedIso: string; }
export interface RankRow { rank: number; id: Id; name: string; value: Estimate; isPlayer: boolean; }
export function headerView(w, obs): Header;
export function companiesView(w, obs, f: CompanyFilter, s: CompanySort, offset: number, limit: number): { total: number; rows: CompanyRow[] };
export function companyView(w, obs, id: Id): CompanyView;
export function newsView(w, obs, offset: number, limit: number, onlyMine: boolean): { total: number; rows: NewsView[] };
export function rankingsView(w, obs, kind: 'persons'|'companies', n: number): RankRow[];
// (portfolioView, dealsView, decisionsView, characterView, overviewView are added by Tasks 15 and 17)
```
```ts
// protocol.ts
export type Speed = 0 | 1 | 7 | 30 | 'max';            // game days per real second
export type ToWorker =
  | { t: 'new'; options: NewGameOptions; player: PlayerSetup | null }
  | { t: 'load'; world: World } | { t: 'speed'; speed: Speed }
  | { t: 'query'; rid: number; q: string; args: unknown[] }
  | { t: 'command'; rid: number; cmd: Command }        // Command defined in Task 15
  | { t: 'snapshot'; rid: number };                    // returns the full World for saving
export type FromWorker =
  | { t: 'ready' } | { t: 'tick'; header: Header; autoPaused: boolean }
  | { t: 'reply'; rid: number; ok: true; value: unknown } | { t: 'reply'; rid: number; ok: false; error: string };
// client.ts
export class SimClient { constructor(worker: Worker);
  newGame(o: NewGameOptions, player: PlayerSetup | null): Promise<void>; load(w: World): Promise<void>;
  setSpeed(s: Speed): void; query<T>(q: string, ...args: unknown[]): Promise<T>;
  command(cmd: Command): Promise<CommandResult>; snapshot(): Promise<World>;
  onTick(cb: (h: Header, autoPaused: boolean) => void): () => void; }
```
The worker advances in slices of at most 12 ms so queries are answered between slices; it emits at most 10 `tick` messages per second. With `playerId === null` (observer mode, Delivery A) views use observer id `WORLD`, whose access is always `outsider`/`listed`.

- [ ] **Step 1: Write the failing tests**

```ts
it('views never leak hidden truth', () => {
  const v = companyView(w, outsider, privateCo);
  const json = JSON.stringify(v);
  expect(json).not.toContain('"quality":'); expect(json).not.toContain('"skill":');
  expect(v.history).toBeNull(); expect(v.row!.revenueY.exact).toBe(false);
});
it('filters, sorts and pages companies', () => {
  const r = companiesView(w, obs, { stages: ['seed'], text: 'a' }, { by: 'name', dir: 'asc' }, 0, 50);
  expect(r.rows.length).toBeLessThanOrEqual(50); expect(r.rows.every(x => x.stage === 'seed')).toBe(true);
  expect(r.rows.map(x => x.name)).toEqual([...r.rows.map(x => x.name)].sort((a, b) => a.localeCompare(b, 'it')));
});
it('returns a final-state view for an ended company', () => {
  const v = companyView(w, obs, deadId); expect(v.status).toBe('ended'); expect(v.tombstone!.fate).toBe('bankrupt');
});
```
`protocol.test.ts`: drive the worker's message handler directly (no real Worker): `new` → `ready`; a query for an unknown name replies `ok: false`; `speed: 'max'` for 50 ms of handler slices advances `day`; a `snapshot` reply deep-equals the handler's world.
- [ ] **Step 2–4:** Run → FAIL; implement; run → PASS. Commit.

---

### Task 14: UI shell and observer screens — **Delivery A**

**Files:** Create `src/ui/store.ts`, `src/ui/App.tsx` (replace), `src/ui/components/{TopBar,SideNav,DataTable,LineChart,EstimateText,Stars,Money}.tsx`, `src/ui/screens/{NewGame,Market,CompanyPage,NewsScreen,Rankings}.tsx`, `src/ui/styles.css`, `src/i18n/format.ts`; Modify `src/i18n/it.ts`; Test `tests/ui/format.test.ts`, `e2e/observer.spec.ts`

**Interfaces — Produces:**
```ts
// format.ts
export function fmtMoney(c: Cents): string;       // '€ 1.250.000', '€ 3,1 mln', '€ 2,4 mld' (compact above 10 mln)
export function fmtEstimate(e: Estimate, kind: 'money'|'number'): string;  // exact: value; else '€ 0,9–1,6 mln'
export function fmtPct(x: number): string;        // '4,2%'
export function fmtDate(iso: string): string;     // '14 mar 2029'
export function parseAmount(s: string): Cents | null;   // '10.000,50' -> 1000050; '1,5 mln' -> 150000000; invalid -> null
// store.ts (Zustand): { screen, params, header, speed, client, go(screen, params?), setSpeed(s) }
```
Layout as in spec §7.7: top bar (date, pause and four speed buttons, cash, net worth, notification count), left navigation, content. Screens for this delivery: **Nuova partita** (name, seed auto-generated and editable, start), **Mercato** (virtualised table over `companiesView`, filters by text/sector/stage/listed/open round, sortable columns, row click opens the company), **Scheda azienda** (header, estimates shown as ranges with an "stima" tag, stars as ranges, SVG chart when history is available, shareholders, open round, open votes, news), **Notizie**, **Classifiche**. Keyboard: `Space` toggles pause, `1`–`4` set speed. Stage, sector and news labels come from `it.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/ui/format.test.ts
expect(fmtMoney(1_250_000_00)).toBe('€ 1.250.000');
expect(fmtMoney(3_100_000_000_00)).toBe('€ 3,1 mld');
expect(fmtPct(0.042)).toBe('4,2%'); expect(fmtDate('2029-03-14')).toBe('14 mar 2029');
expect(parseAmount('10.000,50')).toBe(10_000_50); expect(parseAmount('1,5 mln')).toBe(1_500_000_00);
for (const bad of ['abc', '', '-5', '0', '1.2.3,4,5']) expect(parseAmount(bad)).toBeNull();
```
```ts
// e2e/observer.spec.ts
test('watch the world run', async ({ page }) => {
  await page.goto('/'); await page.getByRole('button', { name: 'Nuova partita' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027');
  await page.keyboard.press('4');                                   // max speed
  await expect(page.getByTestId('date')).not.toHaveText(/2027/, { timeout: 30_000 });
  await page.keyboard.press('Space');
  await page.getByRole('link', { name: 'Mercato' }).click();
  await expect(page.getByRole('row')).not.toHaveCount(0);
  await page.getByRole('row').nth(1).click();
  await expect(page.getByTestId('company-name')).toBeVisible();
  await page.getByRole('link', { name: 'Notizie' }).click();
  await expect(page.getByTestId('news-item').first()).toBeVisible();
});
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run `npm test` and `npm run e2e -- --trace off` → PASS.
- [ ] **Step 5:** Open the built app in a real browser at 1280×720 and 1920×1080; take screenshots of each screen; fix overflow, unreadable columns, and anything untranslated.
- [ ] **Step 6:** Run `npm run test:soak` → PASS. Commit, push, confirm the published link loads. **Hand Delivery A to the owner for trial.**

---

### Task 15: Player engine — finances, investing, trading

**Files:** Create `src/engine/player.ts`; Modify `src/engine/{types.ts,tick.ts,views.ts,lifecycle.ts}`; Test `tests/engine/player.test.ts`

**Interfaces — Produces:**
```ts
export interface PlayerSetup { firstName: string; lastName: string; sex: 'm'|'f'; age: number; start: 'modest'|'medium'|'large'; }
export interface PlayerState { lifestyle: 0|1|2; salaryM: Cents; costBasis: Record<Id, Cents>;   // total paid per company
  lossCarry: Cents; negativeMonths: number; gameOver: boolean;
  listings: Record<Id, Listing>; offers: Record<Id, BuyOffer>; netWorthHistory: { day: Day; value: Cents }[]; }
export interface Listing { id: Id; companyId: Id; shares: number; pricePerShare: Cents; openedDay: Day; }
export interface BuyOffer { id: Id; companyId: Id; sellerId: Id; shares: number; pricePerShare: Cents; openedDay: Day; decidesDay: Day; }
// World gains: player: PlayerState | null
export type Command =
  | { c: 'subscribeRound'; roundId: Id; amount: Cents } | { c: 'cancelSubscription'; roundId: Id }
  | { c: 'tradeListed'; companyId: Id; side: 'buy'|'sell'; shares: number }
  | { c: 'offerBuyPrivate'; companyId: Id; sellerId: Id; shares: number; pricePerShare: Cents }
  | { c: 'cancelOffer'; offerId: Id }
  | { c: 'listForSale'; companyId: Id; shares: number; pricePerShare: Cents } | { c: 'cancelListing'; listingId: Id }
  | { c: 'setLifestyle'; level: 0|1|2 }
  | { c: 'castVote'; motionId: Id; vote: 'yes'|'no' }                    // implemented in Task 17
  | { c: 'proposeMotion'; companyId: Id; kind: 'replaceCeo'|'dividend'|'seekSale'|'liquidation' }; // Task 17
export type ErrorCode = 'gameOver'|'invalidAmount'|'insufficientCash'|'insufficientShares'|'belowMinTicket'
  |'roundClosed'|'notListed'|'volumeCap'|'notFound'|'notAllowed'|'alreadyOpen';
export type CommandResult = { ok: true } | { ok: false; error: ErrorCode };
export function addPlayer(w: World, s: PlayerSetup): Id;
export function applyCommand(w: World, cmd: Command): CommandResult;
export function stepPlayerMonth(w: World): void;     // salary, living costs, cash check, net-worth history
export function stepPlayerDay(w: World): void;       // resolve offers and listings
export function cancelPendingOn(w: World, companyId: Id): void;   // called by endCompany / executeAcquisition
// views.ts gains: portfolioView, dealsView, characterView, overviewView (shapes in Task 16)
```
Rules:
- Start values from `params.starts`; cash arrives from `WORLD` (`'seed'`).
- Monthly: salary `WORLD → player`, living cost `player → WORLD`.
- **Tax**: on each sale or exit, gain = proceeds − proportional `costBasis`; a loss adds to `lossCarry`; a gain is first reduced by `lossCarry`, the rest taxed at `taxRate` (`'tax'` to `WORLD`). Dividends are taxed at `taxRate` with no offset.
- **Private buy offer**: cash moves to `ESCROW`; on `decidesDay` (3–10 days later) the seller accepts if the price per share ≥ their `aiEstimateValue` per share × (1 + premium 0.1–0.3 fixed per seller), else refund. Founders never sell their last 10%.
- **Sale listing**: once a week each matching AI investor may buy the whole lot if 0.9 × their estimate per share ≥ ask and they have cash.
- **Out of cash**: cash < 0 at month end increments `negativeMonths` (else resets). At 3: sell listed holdings at market until cash ≥ 0, then private holdings to the largest other holder with cash at 50% of that holder's estimate, each with `'playerForcedSale'` news. If cash is still < 0 and nothing is left to sell → `gameOver = true` and every later command returns `gameOver`.
- `cancelPendingOn` refunds escrowed offers/subscriptions, removes listings, and adds one `'pendingCancelled'` news per item.
- Every command validates before touching state: amounts must be positive integers; share counts positive integers.

- [ ] **Step 1: Write the failing tests**

```ts
it('subscribes with pre-emption and pays tax on a gain', () => {
  // player owns 10% (cost €100k); joins a €1M round with €100k -> filled in full
  expect(applyCommand(w, { c: 'subscribeRound', roundId, amount: 100_000_00 })).toEqual({ ok: true });
  closeNow(w, round); expect(stake(w, co, player)).toBeCloseTo(0.10, 3);
  // company acquired at 3x: proceeds €600k on €200k cost -> tax 26% of €400k
  acquire(w, co, 3); expect(taxPaid(w)).toBe(104_000_00);
});
it('offsets gains with earlier losses', () => {
  bankrupt(w, coA);                    // €50k lost -> lossCarry
  expect(w.player!.lossCarry).toBe(50_000_00);
  sellAtGain(w, coB, 80_000_00);       // taxable 30k
  expect(lastTax(w)).toBe(7_800_00); expect(w.player!.lossCarry).toBe(0);
});
it.each([0, -1, 1.5, NaN, Infinity])('rejects amount %s', a =>
  expect(applyCommand(w, { c: 'subscribeRound', roundId, amount: a })).toEqual({ ok: false, error: 'invalidAmount' }));
it('rejects spending more than cash', () =>
  expect(applyCommand(w, { c: 'subscribeRound', roundId, amount: cash + 1 })).toEqual({ ok: false, error: 'insufficientCash' }));
it('returns money when the company dies with things pending', () => {
  applyCommand(w, { c: 'offerBuyPrivate', companyId: co, sellerId, shares: 100, pricePerShare: 5_00 });
  applyCommand(w, { c: 'subscribeRound', roundId, amount: 20_000_00 });
  const before = balance(w, player); endCompany(w, co, 'bankrupt');
  expect(balance(w, player)).toBe(before + 500_00 + 20_000_00);
  expect(Object.keys(w.player!.offers)).toHaveLength(0);
  expect(w.news.filter(n => n.kind === 'pendingCancelled')).toHaveLength(2);
  expect(checkInvariants(w)).toEqual([]);
});
it('forces sales after 3 negative months, then ends the game', () => { /* large lifestyle, tiny cash */
  runMonths(w, 3); expect(w.news.some(n => n.kind === 'playerForcedSale')).toBe(true);
  runMonths(w, 24); expect(w.player!.gameOver).toBe(true);
  expect(applyCommand(w, { c: 'setLifestyle', level: 0 })).toEqual({ ok: false, error: 'gameOver' });
});
it('modest start is sustainable doing nothing', () => {
  const w = withPlayer('modest'); runMonths(w, 360);
  expect(w.player!.gameOver).toBe(false); expect(balance(w, w.playerId!)).toBeGreaterThan(50_000_00);
});
```
Also: a buy offer below the seller's reservation is refused and refunded; an attractive listing sells within 8 weeks and an absurdly priced one never does; determinism holds with a scripted command sequence (two runs, identical JSON).
- [ ] **Step 2–4:** Run → FAIL; implement; run `npx vitest run tests/engine` → PASS. Commit.

---

### Task 16: Player screens

**Files:** Create `src/ui/screens/{Portfolio,Deals,Character,Overview}.tsx`, `src/ui/components/{AmountInput,ConfirmDialog,ActionPanel}.tsx`; Modify `NewGame.tsx`, `CompanyPage.tsx`, `it.ts`; Test `tests/ui/amountInput.test.tsx`, `e2e/invest.spec.ts`

**Interfaces — Consumes** `Command`, `CommandResult`, `ErrorCode` (Task 15). **Produces** view shapes (implemented in `views.ts`):
```ts
export interface PortfolioRow { companyId: Id; name: string; sectorId: string; stage: Stage; listed: boolean;
  stake: number; shares: number; cost: Cents; value: Estimate; gainPct: Estimate; }
export interface DealsView { openRounds: RoundView[]; mySubscriptions: RoundView[]; myOffers: OfferView[]; myListings: ListingView[]; }
export interface CharacterView { name: string; age: number; sex: 'm'|'f'; cash: Cents; netWorth: Estimate;
  lifestyle: 0|1|2; salaryM: Cents; livingM: Cents; lossCarry: Cents; taxPaidTotal: Cents; negativeMonths: number; }
export interface OverviewView { netWorthSeries: { dateIso: string; value: Cents }[]; pending: MotionView[]; news: NewsView[]; warnings: string[]; }
```
New game gains the character form (name, sex, age 18–70, three starts each showing its cash, salary, living cost and a difficulty label). Company page gains an action panel that shows only what is possible: subscribe to the open round (with minimum ticket and, for holders, the pre-emption amount), buy/sell if listed, make an offer to a chosen shareholder, list own shares for sale. Every money action goes through `AmountInput` (uses `parseAmount`, shows the parsed value back, disables confirm while invalid or above cash) and a confirmation dialog stating the amount, the resulting stake, and the tax where known. Every `ErrorCode` has an Italian message in `it.errors`. If the game is over, a full-screen notice explains why and offers "Carica" / "Nuova partita".

- [ ] **Step 1: Write the failing tests**

```ts
// amountInput.test.tsx (Vitest + Testing Library)
type('10.000,50'); expect(onValid).toHaveBeenLastCalledWith(10_000_50);
type('abc'); expect(screen.getByRole('alert')).toHaveTextContent(it.errors.invalidAmount); expect(confirm).toBeDisabled();
type('999.999.999'); expect(screen.getByRole('alert')).toHaveTextContent(it.errors.insufficientCash);
```
```ts
// e2e/invest.spec.ts
test('invest in a round and see it in the portfolio', async ({ page }) => {
  await newGame(page, { start: 'medium' });
  await page.getByRole('link', { name: 'Operazioni' }).click();
  await page.getByTestId('open-round').first().click();
  await page.getByLabel('Importo').fill('25.000');
  await page.getByRole('button', { name: 'Sottoscrivi' }).click();
  await page.getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('cash')).not.toHaveText('€ 500.000');
  await runUntil(page, '2027-04-01');
  await page.getByRole('link', { name: 'Portafoglio' }).click();   // round closed or refunded: either way no error
  await expect(page.getByTestId('portfolio-table')).toBeVisible();
});
test('company page survives the company ending', async ({ page }) => {
  await newGame(page, { start: 'medium' }); await openCompanyThatWillFail(page);   // picked via a debug query
  await runUntilEnded(page);
  await expect(page.getByTestId('company-ended')).toBeVisible();
  await expect(page.getByTestId('action-panel')).toHaveCount(0);
});
```
- [ ] **Step 2–4:** Run → FAIL; implement; run unit + e2e → PASS.
- [ ] **Step 5:** Screenshot every new screen and dialog at 1280×720; fix layout and wording. Commit.

---

### Task 17: Voting and agenda rights — **Delivery B**

**Files:** Modify `src/engine/{player.ts,governance.ts,tick.ts,views.ts}`, `src/worker/sim.worker.ts`; Create `src/ui/screens/Decisions.tsx`; Modify `CompanyPage.tsx`, `TopBar.tsx`, `it.ts`; Test `tests/engine/playerGovernance.test.ts`, `e2e/vote.spec.ts`

**Interfaces — Produces:**
```ts
export interface MotionView { id: Id; companyId: Id; companyName: string; kind: MotionKind; proposer: string | null;
  deadlineIso: string; daysLeft: number; threshold: 'simple'|'twoThirds'; myStake: number; myVote: 'yes'|'no'|null;
  yesShare: number; noShare: number;         // of all shares, so far
  summary: Record<string, number|string>;    // e.g. offer price, premium estimate, round size, dividend per share
  status: Motion['status']; }
export function decisionsView(w, obs): { open: MotionView[]; recent: MotionView[] };
// World gains: settings: { autoPauseOnDecision: boolean }   (default true)
```
Rules: `castVote` command requires the player to hold shares in the company (`notAllowed` otherwise). `proposeMotion` requires `canPropose` (`notAllowed`) and no open motion of that kind (`alreadyOpen`); `dividend` proposes 50% of last year's profit and is `notAllowed` when there was none. When a motion opens on a company the player holds, the worker sets speed to 0 and sends `autoPaused: true` if `settings.autoPauseOnDecision`. The player's vote counts exactly like any holder's: no special weight. The **Decisioni** screen has a checkbox "Metti in pausa quando arriva una decisione" bound to `settings.autoPauseOnDecision` through a new command `{ c: 'setAutoPause'; on: boolean }` (add it to `Command`).

- [ ] **Step 1: Write the failing tests**

```ts
it('a 60% player decides an ordinary vote alone; a 5% player cannot', () => {
  give(w, player, co, 0.60); const m = openMotion(w, co, 'replaceCeo', null);
  applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' });
  expect(w.motions[m.id].status).toBe('passed'); expect(w.companies[co].ceoId).not.toBe(oldCeo);
});
it('a 60% player cannot pass an extraordinary vote alone', () => { /* others vote no */
  expect(w.motions[m.id].status).toBe('rejected'); });
it('agenda right needs 10%', () => {
  give(w, player, co, 0.0999);
  expect(applyCommand(w, { c: 'proposeMotion', companyId: co, kind: 'replaceCeo' })).toEqual({ ok: false, error: 'notAllowed' });
  give(w, player, co, 0.10);
  expect(applyCommand(w, { c: 'proposeMotion', companyId: co, kind: 'replaceCeo' })).toEqual({ ok: true });
  expect(applyCommand(w, { c: 'proposeMotion', companyId: co, kind: 'replaceCeo' })).toEqual({ ok: false, error: 'alreadyOpen' });
});
it('not voting counts as abstaining', () => { runDays(w, 15); expect(view.myVote).toBeNull(); });
```
`e2e/vote.spec.ts`: start a game from a prepared world where the player holds 20% of a company with an open motion (loaded through a test-only `?fixture=` query handled in dev builds only); the top bar shows 1 pending decision and the game is paused; open **Decisioni**, vote "Favorevole", the row shows the vote; on the company page "Proponi votazione" lists four kinds and creating one adds a row.
- [ ] **Step 2–4:** Run → FAIL; implement; run all → PASS.
- [ ] **Step 5:** Run `npm run test:soak` (world without player must be unchanged: same statistics as Task 12) → PASS. Screenshot review. Commit, push. **Hand Delivery B to the owner for trial.**

---

### Task 18: Saves and games

**Files:** Create `src/engine/save.ts`, `src/storage/{saves.ts,file.ts}`, `src/ui/screens/Games.tsx`; Modify `App.tsx`, `store.ts`, `it.ts`; Test `tests/engine/save.test.ts`, `tests/storage/saves.test.ts` (with `fake-indexeddb`), `e2e/saves.spec.ts`

**Interfaces — Produces:**
```ts
// save.ts
export const SAVE_VERSION = 1;
export function serialize(w: World): string;
export function deserialize(json: string): World;   // runs migrations; throws SaveError('corrupt'|'tooNew'|'invalid')
export const migrations: Record<number, (raw: any) => any>;   // from version n to n+1
// storage/saves.ts
export const MAX_GAMES = 10, MAX_MANUAL = 5;
export interface GameMeta { id: string; name: string; createdAt: number; lastPlayedAt: number; dateIso: string; netWorth: Cents; }
export interface SaveMeta { gameId: string; slot: 'auto'|1|2|3|4|5; savedAt: number; dateIso: string; label: string; bytes: number; }
export function listGames(): Promise<GameMeta[]>;  export function createGame(name: string): Promise<GameMeta>; // throws 'tooManyGames'
export function deleteGame(id: string): Promise<void>;
export function listSaves(gameId: string): Promise<SaveMeta[]>;
export function writeSave(gameId: string, slot: SaveMeta['slot'], w: World, label: string): Promise<SaveMeta>; // throws 'storageFull'
export function readSave(gameId: string, slot: SaveMeta['slot']): Promise<World>;
export function deleteSave(gameId: string, slot: SaveMeta['slot']): Promise<void>;
// storage/file.ts
export function exportToFile(w: World, name: string): Promise<Blob>;     // gzip JSON, extension .vgsave
export function importFromFile(file: Blob): Promise<World>;              // throws SaveError
```
Rules: saves are gzip-compressed (`CompressionStream`) blobs. `writeSave` writes the new blob under a temporary key and swaps only after success, so a failed write never destroys the previous save. Automatic save: at each quarter start, when the game is paused by the player, and on `visibilitychange` to hidden. On first save call `navigator.storage.persist()`. A second tab opening the same game (detected with `BroadcastChannel`) is refused with a message. **Partite** screen: list of games with date and net worth, new, continue, per-game slots (save, load, delete, with confirmation on overwrite and delete), export, import; limits shown as "3 di 10". On launch with existing games, show "Continua" for the most recently played.

- [ ] **Step 1: Write the failing tests**

```ts
// save.test.ts
it('round-trips exactly and resumes identically', () => {
  const a = createWorld(pack, { seed: 3, scale: 0.1 }); advanceDays(a, 100);
  const b = deserialize(serialize(a)); expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  advanceDays(a, 100); advanceDays(b, 100); expect(JSON.stringify(b)).toBe(JSON.stringify(a));
});
it('rejects bad input with a typed error', () => {
  expect(() => deserialize('not json')).toThrowError(expect.objectContaining({ code: 'corrupt' }));
  expect(() => deserialize('{"version":999}')).toThrowError(expect.objectContaining({ code: 'tooNew' }));
  expect(() => deserialize('{"version":1}')).toThrowError(expect.objectContaining({ code: 'invalid' }));
});
it('applies migrations in order', () => { /* register a fake 0->1 migration; version-0 input loads */ });
// saves.test.ts
it('enforces limits', async () => {
  for (let i = 0; i < 10; i++) await createGame(`g${i}`);
  await expect(createGame('g11')).rejects.toThrow('tooManyGames');
});
it('keeps the old save when a write fails', async () => {
  await writeSave(g, 1, w1, 'a'); failNextPut();                       // simulate QuotaExceededError
  await expect(writeSave(g, 1, w2, 'b')).rejects.toThrow('storageFull');
  expect((await readSave(g, 1)).day).toBe(w1.day);
});
it('import of a wrong file leaves saves untouched', async () => {
  await expect(importFromFile(new Blob(['hello']))).rejects.toMatchObject({ code: 'corrupt' });
  expect(await listSaves(g)).toHaveLength(1);
});
```
```ts
// e2e/saves.spec.ts
test('autosave survives closing the tab', async ({ context, page }) => {
  await newGame(page, { start: 'medium' }); await runUntil(page, '2027-07-01'); const d = await date(page);
  await page.close(); const p2 = await context.newPage(); await p2.goto('/');
  await p2.getByRole('button', { name: 'Continua' }).click();
  expect(monthsBetween(await date(p2), d)).toBeLessThanOrEqual(3);
});
test('export then import restores the game', async ({ page }) => { /* download .vgsave, delete game, import, same date and net worth */ });
test('importing a wrong file shows an Italian error', async ({ page }) => {
  await importFile(page, 'e2e/fixtures/not-a-save.txt');
  await expect(page.getByRole('alert')).toHaveText(it.errors.saveCorrupt);
});
```
- [ ] **Step 2–4:** Run → FAIL; implement; run all → PASS.
- [ ] **Step 5:** Measure the compressed size of a full-scale save at year 30 and record it in `docs/calibrazione-strato-1.md`; if 60 saves would exceed 500 MB, report it to the owner instead of changing the limits.
- [ ] **Step 6:** Commit.

---

### Task 19: Acceptance, performance, hand-over — **Delivery C**

**Files:** Create `scripts/bench.ts`, `tests/soak/player.test.ts`, `e2e/acceptance.spec.ts`, `docs/come-provare.md`; Modify `README.md`

- [ ] **Step 1: Write the failing tests**

```ts
// tests/soak/player.test.ts — spec §7.9
it('a full game: 30 years with a scripted investor, saved and resumed halfway', () => {
  let w = withPlayer('medium', { seed: 11 });
  for (let y = 0; y < 30; y++) { scriptedYear(w); if (y === 15) w = deserialize(serialize(w)); }
  expect(checkInvariants(w)).toEqual([]); expect(w.player!.netWorthHistory.length).toBeGreaterThan(300);
}, 600_000);
it('random early-stage investing loses on average; nothing is guaranteed', () => {
  const multiples = seeds(20).map(s => finalNetWorth(randomSeedInvestorGame(s)) / 500_000_00);
  expect(median(multiples)).toBeLessThan(1); expect(Math.max(...multiples)).toBeGreaterThan(1);
}, 1_200_000);
```
`scripts/bench.ts` prints and asserts: one year at full scale on `'max'` < 3 s; `createWorld` at `scale: 25` (50,000 companies, 100,000 persons) completes, passes `checkInvariants`, and one simulated year takes < 90 s.
`e2e/acceptance.spec.ts`: one journey — new game → invest in a round → buy and sell a listed share → list a stake for sale → vote → manual save → reload page → continue → all values match.
- [ ] **Step 2:** Run → fix what fails (calibration in `params.json` first; code only if a rule is wrong).
- [ ] **Step 3:** Run everything: `npm run lint && npm run typecheck && npm test && npm run test:soak && npm run e2e -- --trace off && npx tsx scripts/bench.ts` → all PASS.
- [ ] **Step 4:** Walk every item of spec §7.5 and §7.9 by hand in the published build; list each as verified with a screenshot, or as a defect to fix before hand-over.
- [ ] **Step 5:** Write `docs/come-provare.md` in Italian for the owner: the link, how to start, what each screen is for, what is deliberately missing in layer 1 (spec §7.1), how to export a save before trying a new version, how to report a problem (date in game, seed, what you did). `README.md`: two paragraphs in Italian plus developer commands.
- [ ] **Step 6:** Commit, push, confirm the published link. **Hand Delivery C to the owner for approval of layer 1.**
