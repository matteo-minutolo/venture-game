# Strato 2, consegna A — Le aziende hanno una squadra — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every company of the world gets a course, first-level executives, a board of directors with protected seats and a Chair, and every person gets attention and fame; the player, still only a shareholder, can obtain a board seat and vote there, and sees all of it in a new "Governo" section, on person cards and in a fame ranking.

**Architecture:** The engine keeps one rule set for all companies (spec §4, approach 1). The authoritative structures live on `Company` (`course`, `execs`, `board`, CEO pay) with a per-person index `World.roles`; four new engine modules (`roles.ts`, `fame.ts`, `team.ts`, `board.ts`) feed the existing growth, cost, round-price and investor formulas. Board decisions are ordinary `Motion`s with `body: 'board'`, counted by heads instead of shares, so waiting for the player (R31), freezing during exit votes (R32), cooldowns and the Decisions screen keep working. Views stay the only thing the UI reads; skill of persons goes through the knowledge layer, fame is public.

**Tech Stack:** unchanged — TypeScript 5 strict, Vite, React 18, Zustand, zod, idb, Vitest, Playwright (pre-installed), ESLint. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-22-strato-2-fondatore-e-ruoli-design.md` (Italian; this plan builds §16 "A" only: §5, §6.1, §7, §9, §10, §12, the "Governo"/person/ranking/Decisions parts of §15, and the constraints of §3 and §14). General design: `docs/superpowers/specs/2026-12-21-gestionale-imprenditore-design.md` (§3, §5, §7.5 bis, §8). Standing rulings: every line "Ruling R…" of `.superpowers/sdd/2026-12-21-strato-1-mondo-vivo-investitore/progress.md`.

## Sintesi per il committente (in italiano)

Quindici compiti, una consegna giocabile. Alla fine ogni azienda del mondo ha una rotta (crescita, equilibrio, utile), fino a quattro dirigenti (finanza, operazioni, commerciale, prodotto) con stipendio, un consiglio di amministrazione da 3 a 7 posti con un Presidente, e ogni persona ha una fama pubblica in stelle. Cambio dell'amministratore, dividendi, aumenti di capitale e rotta passano dall'assemblea al consiglio. Tu resti socio, ma con il 20% hai diritto a un posto in consiglio, e puoi chiederne uno quando investi in un aumento di capitale: prima di confermare vedi il consiglio com'è e come diventerebbe. Le partite salvate con le versioni pubblicate si aprono e proseguono. Non ci sono ancora: schermata Carriera, offerte di lavoro, tu come amministratore o dirigente o Presidente, imprevisti, fondazione, loghi (consegne B e C).

## Global Constraints

- Same rules for every company. No player-only code path in the engine beyond what views and commands need.
- Code identifiers and comments in English. Every string the player sees is Italian, plain words, and lives in `src/i18n/it.ts`; components hold no literals.
- `src/engine/**` stays free of UI/worker/storage imports and of `Math.random`, `Date.now`, clocks, DOM (ESLint enforces it). `World` stays plain JSON: no `Map`, `Set`, `Date`, class instances, `undefined`-valued keys, `NaN`, `Infinity`. Caches beside the world are `WeakMap`s that can be rebuilt (pattern of `rounds.ts`, `lifecycle.ts`).
- Money: integer cents; every salary and payment through `transfer()` (`src/engine/ledger.ts`, reasons `'salary'`, `'living'`); `totalCash(w) === 0` always.
- Determinism: only `world.rng` (`rand`, `randInt`, `chance`, `pick`, `randNormal`) and the stateless `hash01`; same seed + same commands ⇒ byte-identical `JSON.stringify(world)`. A world without a player stays reproducible. **The no-player fingerprints of `tests/engine/sameWorld.test.ts` WILL change in this delivery**; Task 1 suspends the two pinned cases, Task 14 re-pins them, once.
- Information (spec §7.5 bis, R11, R13, R19, R21): true skill, true quality, true valuation and exact private figures never reach a view of an outsider. New estimates use `hash01`, never `world.rng`; one public draw with observer `WORLD` whenever the player looks from outside; an independent draw per access level. Fame is public, exact, the same for everyone, shown in half stars.
- Attention (spec §9), values in the pack: 100 points per person; shareholder 0, director 5, Chair 10, first-level executive 50, CEO 60, +10 to the CEO for each empty executive post; above 100 every operative role of that person performs in proportion `100 / attention`. People of the world never exceed 100 on their own initiative.
- Board (spec §12): 3–7 seats; one head one vote; matters — assembly: sale, listing, liquidation, appointing/revoking independent directors; board: CEO appointment/removal and pay, course, opening a capital increase, dividends, acquisitions.
- Motions keep R31 (a motion on which the player has a vote and has not voted does not resolve before its deadline, `motionDays` = 14), R28 (dividend cooldowns), R32 (private dealings frozen during exit votes).
- Layer-1 soak assertions stay as they are in meaning: `tests/soak/world.test.ts`, the targets of `tests/soak/player.test.ts`, the caps of `tests/soak/shortcuts.test.ts`, `growthShortcuts`, `prelisting`, `flipper`. They are re-reached by tuning pack parameters, never by loosening them.
- Performance: `npx tsx scripts/bench.ts` keeps its targets (average year under 3 s at full scale, measured about 1 s; a year under 90 s at scale 25).
- Saves: `SAVE_VERSION` goes from 4 to 5 with exactly one migration; saves of versions 1, 2 and 4 made by the real old code must load and go on.
- Desktop only, minimum viewport 1280×720. Playwright is installed: never run `playwright install`; run e2e with `npm run e2e -- --trace off`.
- TDD. Each task ends with `npm run lint && npm run typecheck` and the tests it names, then one commit with an Italian message in the style of `git log --oneline -15` (a sentence, verb in the third person: "Dà a ogni azienda…"). Soak tests (`npm run test:soak`) and the bench run only where a task says so.

## Baseline and drift

Every existing name and signature quoted in this plan was read at commit `b0ce9e5` (`SAVE_VERSION = 4`). While the plan was being written the working tree held an **uncommitted layer-1 fix round** that the plan does not build on. Before Task 1 the controller checks `git status` and `git log b0ce9e5..HEAD`; if that round has landed, apply these substitutions and nothing else changes:

- `reputationFactor(w, c)` (knowledge.ts) became a stored `Company.nameFactor` with `nameTarget` / `stepNameFactor`; `aiMarketValue` and `Appraised` are gone (`aiEstimateValue(w, holderId, companyId, known?: Cents)`). Where this plan says "× reputation" (Task 9, `openAcquisitionVote`) or multiplies `negotiatedValuation` (Task 6), use whatever the round's price formula is then, and add only the finance factor. `mkCompany` and `toV5` need no `nameFactor` of their own if an earlier migration already gives it.
- `asksPlayer(w, m)` (governance.ts) now decides, with `awaitsPlayer`, whether a motion waits for the player (R31 only from the pause threshold, or for extraordinary kinds), and `alertsOf` uses it. For this plan: `asksPlayer` must be **true for every board motion on which the player has a seat** (Tasks 8 and 10), which gives the same behaviour the plan describes.
- If the round raises `SAVE_VERSION`, this delivery's migration is the next number after it (read "5" as "current + 1", `toV5`/`TEAM_V5` named accordingly), and the fixture called "v4" is built from the commit that is current when Task 2 starts, with its real version number; versions 1 (`7d551c3`) and 2 (`7c29552`) do not move.
- `CompanyView.employeesExact` and `employeesSeen` exist: no effect here.

## Review Focus

1. **A director, the Chair, an executive or the CEO dies, or the company ends, while a board vote waits for the player** → the seat is vacated, the count is taken over the directors still seated, the motion still closes (or is voided with the company), the card shows the final state. (Tests in Task 8.)
2. **The player loses the right to a seat (sells, or is diluted by a round) while a board motion awaits their vote** → the seat goes at once, the motion no longer waits for them, a notice says why. (Test in Task 10.)
3. **An old save, or a tiny or huge world, has companies whose cap table gives nobody a seat by right** (listed giant with no 20% holder, only funds, founders dead) → a valid board of independents with a Chair, no invariant failure. (Tests in Tasks 2 and 7.)
4. **The player asks for a seat in a round and then cancels, or the round fails, or is oversubscribed so that they do not lead it** → no seat, money back as before, and the preview had said "if" in plain words. (Tests in Tasks 10 and 13.)
5. **Nobody is free to take a post** (pool empty, everyone at 100 points, world at scale 0.05 or 25) → posts stay empty or new people are created; never a loop, never a person of the world above 100. (Tests in Tasks 5 and 7.)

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
  board.ts        NEW  seat rights, seats, Chair, blocs, preview, quarterly agenda, AI directors
  knowledge.ts    + skillStars (stars of a person); stars(…, 'ceo') delegates to it
  governance.ts   motions of two bodies: voters, head count, casting vote, deferral, agenda
  proposals.ts    shareholders' proposals routed to assembly or board agenda; independents
  financials.ts   growth and costs read team, fame, course, focus
  rounds.ts       finance in the price; seat requests; investor seat at closing
  investors.ts    fame in the conviction of investors
  mna.ts          the acquirer's board approves before the target's assembly votes
  lifecycle.ts, people.ts, tick.ts, worldgen.ts, invariants.ts, player.ts, bids.ts, listed.ts   wiring
  migrations/v5.ts NEW  the frozen 4 -> 5 migration and its literal pack defaults
  upgrade.ts      NEW  what the current engine does once to a world just migrated
  teamViews.ts    NEW  governanceView, personView, fameRankingView, boardPreviewView (views.ts is 899 lines)
  viewTypes.ts, views.ts   + fields; re-export of the new views
src/datapacks/fittizio-it/params.json   + team, fame; retuned model values (Task 14)
src/worker/       protocol.ts (+ seat notice), handler.ts (+ queries person, fameRanking, boardPreview), alerts.ts
src/ui/
  components/Governance.tsx  NEW   components/PersonLink.tsx  NEW   components/BoardPreview.tsx  NEW
  screens/PersonPage.tsx     NEW   screens/CompanyPage.tsx, Rankings.tsx, Decisions.tsx
  components/MotionCard.tsx, ProposeVote.tsx, Notices.tsx, actions/RoundAction.tsx, PrivateActions.tsx, BidActions.tsx
  store.ts (+ screen 'person')
src/i18n/it.ts    + governance, person, course, execArea, seatKind, board motion texts, notices
scripts/          soak.ts (+ team statistics), make-old-save.ts NEW
tests/engine/     roles, fame, peopleStars, team, effects, board, boardMotions, matters, playerBoard, teamViews,
                  migrationV5 (.test.ts); fixtures/save-v1.json.gz, save-v2.json.gz, save-v4.json.gz
tests/ui/         governance, person, boardDecisions, seatPreview (.test.tsx)
tests/soak/       team.test.ts NEW
e2e/              board.spec.ts NEW, seat.spec.ts NEW, worlds.ts (+ director, seatRound), saves.spec.ts (+ old save)
docs/             calibrazione-strato-2a.md NEW, come-provare.md (+ section)
```

Conventions used below: "test" files run with `npx vitest run <file>`; `mid(r)` is `(r.low + r.high) / 2`; `AVERAGE` is 0.5; all new pack values are **proposed** starting values that Task 14 may change, except those marked *fixed by the spec*.

---

### Task 1: The shape — types, pack parameters, roles index, attention

**Files:** Modify `src/engine/types.ts`, `datapack.ts`, `lifecycle.ts`, `people.ts`, `proposals.ts`, `worldgen.ts`, `invariants.ts`, `save.ts` (only `SHAPE`/`damageIn` for the new shape; the migration is Task 2), `tick.ts`, `index.ts`, `src/datapacks/fittizio-it/params.json`, `tests/engine/helpers.ts`, `tests/engine/sameWorld.test.ts`, and the layer-1 tests that touch `w.roles` (`lifecycle.test.ts`, `people.test.ts`, `tick.test.ts`, `save.test.ts`). Create `src/engine/roles.ts`, `tests/engine/roles.test.ts`.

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
    commercialGrowth: number;               // 0.015 monthly growth per point of commercial skill
    fameGrowth: number;                     // 0.012 monthly growth per point of lead fame above fame.centre
    operationsCosts: number;                // 0.10  part of costs saved per point of operations skill
    financeOverhead: number;                // 0.20  part of overhead saved per point of finance skill
    financeRoundPrice: number;              // 0.10  of the negotiated valuation per point of finance skill
    productDriftM: number;                  // 0.002 quality gained a month per point of product skill
    fameConviction: number;                 // 0.3   added to an investor's conviction per point of lead fame
    chairFameWeight: number;                // 0.3   weight of the Chair in lead fame, the rest is the CEO
  };
  course: Record<Course, { growthM: number; costs: number; noise: number }>;
            // growth {0.006, 1.12, 1.25}; balance {0, 1, 1}; profit {-0.004, 0.92, 0.8}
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

Behaviour in this task: `foundCompany` sets `course: w.pack.params.team.courseByStage.idea`, `ceoSinceDay: w.day`, `ceoPayM: 0`, four `null` execs, `board: null`, and calls `addRole`; `appointNewCeo` uses `removeRole`/`addRole` and sets `ceoSinceDay`; `settleDeath` and `endCompany` use `rolesOf`/`clearCompanyRoles`; `hasNewCeo` in `proposals.ts` reads `c.ceoSinceDay`; `openMotion` fills `body: 'assembly'`, `votingFromDay: w.day`, `deferredOnce: false`, `backers: []`, `order: 0`; `openRound` fills `seatOffered: false`, `seatRequests: []`; `addPlayer` fills `careerHistory: []`; `emptyWorld`/`mkWorld` have `roles: {}`, `talent: []`; `mkCompany` gets the five new fields with the same defaults as `foundCompany` (`course: 'balance'`); `mkPerson` unchanged. `WORLD_VERSION` in `worldgen.ts` and `version` in `mkWorld` stay 4 until Task 2. Wherever a `Record<MotionKind, …>`, a `Record<NewsKind, …>` or an exhaustive `switch` needs the new members, add them now with neutral content: `THRESHOLDS` → `'simple'` for the six new kinds; `isInFavour` → `false` and `applyMotion` → nothing (both until Task 9); `NEWS_KEYS` in `views.ts` → `{ open: [], money: [] }`; in `it.ts` the names of the six kinds (`course: 'cambio di rotta'`, `ceoPay: 'compenso dell’amministratore'`, `electChair: 'elezione del Presidente'`, `acquire: 'acquisto di un’altra azienda'`, `appointIndependent: 'nomina di un consigliere indipendente'`, `revokeIndependent: 'revoca di un consigliere indipendente'`) and one plain sentence for each new kind of news and each new decision card (final wording in Tasks 12 and 13).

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
- [ ] **Step 5: Suspend the pinned fingerprints.** In `tests/engine/sameWorld.test.ts` turn the loop over `BEFORE` into `it.skip` with the comment `// Re-pinned once at the end of delivery 2A (plan Task 14).`; add `'is the same world twice'`: two `createWorld(pack(), { seed: 7, scale: 0.3 })` advanced 400 days have equal `fingerprint`.
- [ ] **Step 6: Run** `npm run lint && npm run typecheck && npm test` → all PASS (2 skipped).
- [ ] **Step 7: Commit** — `Dà alle aziende e alle persone la forma dello strato 2: rotta, dirigenti, consiglio, incarichi per persona, attenzione`.

---

### Task 2: Saves — version 5, the migration, real old saves

**Files:** Create `src/engine/migrations/v5.ts`, `src/engine/upgrade.ts`, `scripts/make-old-save.ts`, `tests/engine/fixtures/save-v1.json.gz`, `save-v2.json.gz`, `save-v4.json.gz`, `tests/engine/migrationV5.test.ts`. Modify `src/engine/save.ts`, `worldgen.ts` (`WORLD_VERSION = 5`), `tests/engine/helpers.ts` (`version: 5`), `tests/engine/save.test.ts`.

**Interfaces — Consumes:** Task 1 shapes; `migrations`, `SAVE_VERSION`, `deserialize` (`save.ts`); `hash01` (`rng.ts`).

**Interfaces — Produces:**

```ts
// migrations/v5.ts — frozen once released: it imports nothing from the engine but hash01
export const TEAM_V5: TeamParams;   // literal copy of params.team as shipped with version 5
export const FAME_V5: FameParams;   // literal copy of params.fame
/** eslint-disable-next-line @typescript-eslint/no-explicit-any */
export function toV5(raw: any): any;
// upgrade.ts
/** What the engine of today does once to a world that `migrate` has just brought up from `fromVersion`.
 *  Empty in this task; Tasks 5 and 7 add the talent pool and the boards. It may draw from w.rng. */
export function upgradeLoaded(w: World, fromVersion: number): void;
// save.ts
export const SAVE_VERSION = 5;      // migrations[4] = toV5; deserialize calls upgradeLoaded(w, versionOfTheSave) before checking
```

`toV5` rules (all deterministic from the save itself): `roles` array → record by person, each role gains `area: null`; every company gains `course: 'balance'`, `ceoSinceDay` = the `sinceDay` of its `ceo` role, else `foundedDay`, `ceoPayM: 0`, four `null` execs, `board: null`; every motion gains `body: 'assembly'`, `votingFromDay: openedDay`, `deferredOnce: false`, `backers: []`, `order: 0`; every round gains `seatOffered: false`, `seatRequests: []`; `talent: []`; player (if any) gains `careerHistory: []`; `pack.params` gains `team: TEAM_V5`, `fame: FAME_V5` (existing keys untouched: a game begun before keeps the numbers it began with); every living person's `repIndustry` becomes `min(1, lo + (hi - lo) * hash01(seed, id, 8) + bonus)` with `[lo, hi] = FAME_V5.initial` and `bonus` = `FAME_V5.worldgenByStage[stage] + (listed ? FAME_V5.worldgenListed : 0)` of the company they lead (0 for the others, and `lo` exactly for the player).

- [ ] **Step 1: Build the real old saves.** Write `scripts/make-old-save.ts`: `npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.json.gz>` imports `<checkout>/src/engine/index.ts` and `<checkout>/src/datapacks/fittizio-it/index.ts` dynamically, then `createWorld(loadDataPack(rawFittizioIt), { seed: 77, scale: 0.05 })`, `addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' })`, buys 100 shares of the first listed company with `applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares: 100 })`, `advanceDays(w, 400)`, and writes `gzipSync(serialize(w))`. Run it against three worktrees and commit the outputs:

  ```bash
  for v in 1:7d551c3 2:7c29552 4:b0ce9e5; do
    git worktree add /tmp/vg-v${v%%:*} ${v##*:} && ln -s "$PWD/node_modules" /tmp/vg-v${v%%:*}/node_modules
    npx tsx scripts/make-old-save.ts /tmp/vg-v${v%%:*} tests/engine/fixtures/save-v${v%%:*}.json.gz
    git worktree remove --force /tmp/vg-v${v%%:*}
  done
  ```
  Expected: three files, each under 1 MB; `JSON.parse(gunzip(file)).version` is 1, 2 and 4. If an old checkout lacks one of the calls, stop and report BLOCKED: fixtures are never edited by hand (economy review, progress.md).
- [ ] **Step 2: Write the failing tests** in `tests/engine/migrationV5.test.ts`, each `it.each([1, 2, 4])`:
  - `'opens a real save of version %i'`: `const w = deserialize(read(v))` → `w.version === 5`, `checkInvariants(w)` is `[]`, `w.pack.params.team` equals `TEAM_V5`.
  - `'keeps the player\'s money and shares'`: `w.cash[w.playerId!]` and every `c.shares[w.playerId!]` equal those of the raw JSON.
  - `'gives everybody a fame and every company a course'`: every living person has `0 <= repIndustry <= 1`, at least two different values exist, the player's is `FAME_V5.initial[0]`; every company has `course === 'balance'` and a `ceoSinceDay <= w.day`.
  - `'opens the same way twice'`: `JSON.stringify(deserialize(read(v)))` twice is equal.
  - `'goes on for two years'`: 24 × `advanceDays(w, 30)` with `checkInvariants(w)` `[]` each time; `totalCash(w) === 0`.
  - and once: `'the literal defaults are the pack of today'`: `TEAM_V5` and `FAME_V5` deep-equal `loadDataPack(rawFittizioIt).params.team` / `.fame` (holds until the pack changes after release; then this one test is deleted, not the literals).
- [ ] **Step 3: Run** `npx vitest run tests/engine/migrationV5.test.ts` → FAIL (no migration from version 4).
- [ ] **Step 4: Implement** `toV5`, the literals, `upgradeLoaded` (empty body), the wiring in `save.ts` (`SHAPE.roles: 'record'`, `SHAPE.talent: 'array'`, `damageIn` reading roles as a record), version 5 in `worldgen.ts` and `helpers.ts`. In `tests/engine/save.test.ts` extend the `it.each([1, 2, 3])` hand-made cases only as far as needed to keep them passing (they strip the new fields before setting the old version).
- [ ] **Step 5: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 6: Commit** — `Apre nello strato 2 le partite salvate con le versioni pubblicate, provate su salvataggi veri delle versioni 1, 2 e 4`.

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

Rules. `createPerson` sets `repIndustry = initialFame(w, id)` (no draw from `world.rng`); `addPlayer` sets it to `fame.initial[0]`. `executeIpo` → `'ipo'`. `executeAcquisition` → `'soldWell'` when `pricePerShare >= trueValuePerShare(w, target)` before the transfer, nothing otherwise. `endCompany` with fate `'bankrupt'` → `'bankrupt'`, `'liquidated'` → `'liquidated'`, before roles are cleared. `stepFameYear` (called in `stepYear` after deaths are settled): for each live company, its CEO gains `yearly.healthyCeo` if in post for at least 365 days, `c.distressMonths === 0` and (`annualProfit(c) > 0` or `revenueByYear(c.history)` shows `last > before`), and `yearly.doubled` if `last >= 2 * before`; the persons among `richestPersons(w, fame.richListSize)` gain `yearly.richList`; then every living person: `fame += driftY * (centre - fame)`; then, with a player, push `{ day, fame, skill }` to `careerHistory` (keep the last 100). Worldgen: after `createCompanies`, the CEO of each company gains `worldgenByStage[stage] + (listed ? worldgenListed : 0)` once.

- [ ] **Step 1: Write the failing tests** (`tests/engine/fame.test.ts`):
  - `'shows fame in half stars'`: `fameStars(0) === 1`, `fameStars(0.3) === 2`, `fameStars(0.55) === 3`, `fameStars(1) === 5`.
  - `'starts everybody between the two ends, without touching the generator'`: `const before = { ...w.rng }`; `initialFame` of 200 ids all within `[0.10, 0.35]`, `w.rng` equals `before`; `createPerson(w).repIndustry === initialFame(w, id)`.
  - `'a listing makes the CEO famous, and the Chair half as much'`: CEO at 0.3, Chair at 0.3 (hand-built `board`) → after `onCompanyEvent(w, c, 'ipo')` `0.4` and `0.35`; an executive `0.325`.
  - `'a bankruptcy costs fame'`: `endCompany(w, c.id, 'bankrupt')` → former CEO `0.3 - 0.15`.
  - `'never leaves 0..1'`: `bumpFame(w, p, 5)` → `1`; `bumpFame(w, p, -5)` → `0`.
  - `'drifts slowly to the centre'`: persons at 0.9 and 0.1 leading nothing, `fame.yearly.richList` set to 0 in the test, `stepFameYear` → `0.9 - 0.03 * 0.6` and `0.1 + 0.03 * 0.2` (to 10 decimals).
  - `'rewards a year at the head of a healthy company'`: CEO since 400 days, history of 24 profitable months → `+0.02` before the drift; not when `distressMonths = 1`.
  - `'counts the Chair in the fame a company is led with'`: CEO 0.2, Chair 0.8 → `leadFame === 0.7 * 0.2 + 0.3 * 0.8`; no board → `0.2`.
  - `'writes the player\'s career once a year'`: after `stepFameYear`, `w.player!.careerHistory.at(-1)` equals `{ day: w.day, fame: fameOf(w, playerId), skill: 0.5 }`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/fame.test.ts` → FAIL (`fame.ts` missing).
- [ ] **Step 3: Implement** `fame.ts` and the wiring. Add to `invariants.ts`: `repIndustry` finite and within 0..1 for every person.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Dà a ogni persona una fama che nasce dai risultati: quotazioni, vendite, fallimenti, anni alla guida di aziende sane`.

---

### Task 4: The stars of a person

**Files:** Modify `src/engine/knowledge.ts`; Create `tests/engine/peopleStars.test.ts`; adjust `tests/engine/knowledge.test.ts` where it pins the old CEO draw.

**Interfaces — Consumes:** `rolesOf` (Task 1); existing `seesFromWithin`, `starsSight` internals, `LEVEL`, `STARS_MARGIN`, `hash01`.

**Interfaces — Produces:**

```ts
/** A person's skill as a range of 1 to 5 stars, at least one star wide, as far as the observer can tell. */
export function skillStars(w: World, observerId: Id, personId: Id): { low: number; high: number };
// stars(w, observerId, c, 'ceo') now returns skillStars(w, observerId, c.ceoId); 'quality' is unchanged.
```

Rules (R13, R21). Sight: `outsider` (half-width `outsiderStarsHalfWidth`) unless the person holds an operative post (`ceo` or `cLevel`) in a company the observer sees from within (`seesFromWithin`), then `holder` (`holderStarsHalfWidth`); `seniorHolder` (half-width − 0.5, floor 0.5) once both the observer's `insiderSince` and the person's `sinceDay` in that company are at least 3 years old — "they get sharper after the person has worked in the company". Take the sharpest over the person's posts. Eyes: `WORLD` when the level is `outsider` and the observer is the player; the observer otherwise. Draw: `hash01(w.seed, eyes, personId, 2, level)` — it does not depend on the company, so a person who changes company, or holds two posts, is never drawn twice at the same level. A person without posts is seen from outside by everyone. The player's own skill: exact (`low === high`, rounded to half stars) when `observerId === personId`.

- [ ] **Step 1: Write the failing tests:**
  - `'always contains the truth and is at least a star wide'`: for 300 persons with random skills, `low <= 1 + 4 * skill <= high` and `high - low >= 1`.
  - `'is the same from outside whichever company the person leads'`: the same person as CEO of A, then (roles moved) of B → identical `skillStars(w, playerId, p)`; and equal to `stars(w, playerId, B, 'ceo')`.
  - `'is one public opinion for the player outside'`: `skillStars(w, playerId, p)` equals `skillStars(w, WORLD, p)`; a fund's differs for at least one of 50 persons.
  - `'draws again from within, so that two views cannot be crossed'`: with 2% of the company, the range comes from a different draw (statistically: over 200 persons the two centres differ in more than 150).
  - `'sharpens after three years together'`: holder since 4 years, executive since 4 years → width `<= 2 × (1.25 − 0.5) + 0.5`; executive since 1 year → the plain holder width.
  - `'tells the player their own skill exactly'`: `skillStars(w, playerId, playerId)` is `{ low: 3, high: 3 }` for skill 0.5.
- [ ] **Step 2: Run** `npx vitest run tests/engine/peopleStars.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS (update the pinned CEO-star expectations of `knowledge.test.ts` to the new draw).
- [ ] **Step 5: Commit** — `Stima l'abilità di una persona una volta sola per chi la guarda da fuori, qualunque azienda guidi`.

---

### Task 5: Executives and the market of talent

**Files:** Create `src/engine/team.ts`, `tests/engine/team.test.ts`. Modify `people.ts` (`appointNewCeo` moves to `team.ts` as `appointCeo`; `settleDeath` stops touching roles and CEOs), `lifecycle.ts` (`possibleFounders`), `tick.ts`, `worldgen.ts`, `upgrade.ts`, `invariants.ts`, `news.ts` users, `index.ts`.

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
export function payTeamMonth(w: World, c: Company): void;
export function stepTeamMonth(w: World, c: Company): void;
export function refillTalent(w: World): void;
/** Skill a company gets in an area, 0..1: the executive's skill × focusOf, or vacantEffect × the CEO's skill × focusOf. */
export function areaSkill(w: World, c: Company, area: ExecArea): number;
export function leadSkill(w: World, c: Company): number;                               // CEO skill × focusOf; 0.5 without a CEO
```

Rules.
- **Pool.** `refillTalent` (monthly, before the companies' steps): drops the dead, those of `retireAge` or more and those with an operative post; while shorter than `ceil(talentPerCompany × live companies)`, adds `createPerson(w)`. People leaving a post rejoin it unless it already holds twice the target.
- **Pay.** `payTeamMonth` (after `stepCompanyMonth`): for the CEO (`c.ceoPayM`) and each executive (`salaryM`): `transfer(w, c.id, person, pay, 'salary')` then `transfer(w, person, WORLD, round(livingShare × pay), 'living')`. Where the company has no board, `c.ceoPayM` is set to `salaryFor(w, c, c.ceoId, 'ceo')` first (the CEO decides alone); with a board it changes only by a board decision (Task 9).
- **Hire** (`stepTeamMonth`, at most one a month): if filled posts < `postsByStage[stage]` and (`runwayMonths >= hireMinRunwayMonths` or `annualProfit(c) > 0`), for the first empty area of `fillOrder`: `findCandidates`; the CEO picks the highest `mid(skillStars(w, c.ceoId, id))` (ties: lowest id). Salary = `salaryFor` at hiring. Grant: private companies below `mature`, with `chance(w, grantProbability)`: `issueShares` so that the grant is a part of the company drawn evenly in `grantPart`.
- **Fire.** In post ≥ `fireAfterMonths` and `mid(skillStars(w, c.ceoId, exec)) < fireBelowStars` → `vacate(…, 'dismissed')` (fame `events.dismissedExec`). `runwayMonths < layoffRunwayMonths` → the best paid goes, `'laidOff'`, no fame change.
- **Leave.** Each executive, each month: `chance(w, quitYearly / 12)` → with `chance(w, poachShare)` look at three companies drawn with `randInt` over `w.companyIds`; the first with that area empty and wanted and a higher `appeal` hires them (`'poached'`); otherwise `'resigned'`, with fame `events.resignedInCrisis` when the company has `distressMonths > 0` or under 3 months of runway. A CEO: `chance(w, ceoQuitYearly / 12)` → `appointCeo(w, c, null, 'resigned')` (same crisis rule). Age ≥ `retireAge` on 1 January → `'retired'`.
- **CEO.** `appointCeo` candidates: `findCandidates(w, c, 'ceo')`; chooser's eyes: the Chair if any, else the largest holder that is a person, else `WORLD`. The outgoing CEO loses the role, gets fame `events.dismissedCeo` when `how === 'dismissed'`, and rejoins the pool; shares stay theirs. News `ceoChanged` with `data: { name, how }`.
- **Death.** `tick.ts` calls `leaveAllPosts(w, id, 'died')` right after `settleDeath(w, id)`.
- **Founders.** `possibleFounders` excludes anyone with an operative post.
- **News.** `execHired` / `execLeft` (`data: { name, area, how }`) are written only when `concernsPlayer(w, c.id, null)` (like `roundOpened`, R15).
- **Worldgen.** After the companies: `refillTalent`; then for each company by ascending id, each wanted post is filled with probability `worldgenFilled` through `findCandidates`/`hireExec` (no grant). `upgradeLoaded` for `fromVersion < 5` calls `refillTalent(w)`.
- **Limit.** Whenever a post empties, `shedOverload(w, c.ceoId)`. `invariants.ts`: no person other than the player has `attentionOf > attentionLimit`.

- [ ] **Step 1: Write the failing tests** (`tests/engine/team.test.ts`):
  - `'pays salaries through the ledger'`: executive at `salaryM: 400_000` → after `payTeamMonth` company `-400_000 - ceoPay`, person `+120_000`, `totalCash(w) === 0`.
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
- [ ] **Step 3:** Implement `team.ts` and the wiring (`applyMotion` for `replaceCeo` calls `appointCeo(w, company, null, 'dismissed')`; order inside `stepMonth` for each company: `stepCompanyMonth`, `payTeamMonth`, `stepDistressMonth`, `maybeProposeRound`, `stepTeamMonth`); update the `settleDeath` tests of `people.test.ts` (the CEO is replaced by `leaveAllPosts`, asserted in `team.test.ts`).
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Dà alle aziende dirigenti di finanza, operazioni, commerciale e prodotto, che il mondo assume, paga, licenzia e si contende`.

---

### Task 6: What moves a company — team, fame, course, attention in the formulas

**Files:** Modify `src/engine/financials.ts`, `rounds.ts`, `investors.ts`, `team.ts` (course), `tick.ts`; Create `tests/engine/effects.test.ts`.

**Interfaces — Consumes:** `areaSkill`, `leadSkill` (Task 5); `leadFame` (Task 3); `TeamParams.effects`, `.course` (Task 1).

**Interfaces — Produces:**

```ts
// financials.ts
/** The parts of this month's expected growth that come from the company and its people (before sector, cycle, damping). */
export function growthParts(w: World, c: Company): { quality: number; ceo: number; commercial: number; fame: number; course: number };
// team.ts
/** What a CEO run by the game wants: courseByStage[stage], or one step towards 'profit' from the course in
 *  force when runwayMonths < courseCashMonths and the company is not raising. */
export function wantedCourse(w: World, c: Company): Course;
export function setCourse(w: World, c: Company, course: Course): void;        // news 'courseChanged' if the player holds shares
```

Formulas (replace the `traits` line of `revenueGrowth`; everything else there stays):

```
quality    = qualityGrowth × (c.quality − 0.5)
ceo        = ceoGrowth × (leadSkill(c) − 0.5)                       // was the raw skill
commercial = effects.commercialGrowth × (areaSkill(c,'commercial') − 0.5)
fame       = effects.fameGrowth × (leadFame(c) − fame.centre)
traits     = quality + ceo + commercial + fame                      // then the existing edge halving and traitWeight
expected  += course[c.course].growthM                               // only for stages with traitWeight > 0 and revenue > 0
noise sd   = noiseSd[stage] × course[c.course].noise
monthlyCosts = round( (overhead × (1 − effects.financeOverhead × (areaSkill(c,'finance') − 0.5)) + staff + variable)
                      × course[c.course].costs × (1 − effects.operationsCosts × (areaSkill(c,'operations') − 0.5)) )
quality   += effects.productDriftM × (areaSkill(c,'product') − 0.5)  each month in stepCompanyMonth, clamped to 0.02..0.98
negotiatedValuation ×= 1 + effects.financeRoundPrice × (areaSkill(c,'finance') − 0.5)          (rounds.ts)
conviction (appraiseShare) += effects.fameConviction × (leadFame(c) − fame.centre)             (investors.ts)
```
`monthlyCosts` and `wantedStaff` are also used by worldgen's `addPast`: there the company has no team yet, which is the intended baseline. Course without a board: at each quarter start a company with `board === null` does `setCourse(w, c, wantedCourse(w, c))`.

- [ ] **Step 1: Write the failing tests** (`tests/engine/effects.test.ts`, each on a hand-built seed-stage company, `ignoreReputation(w)`, noise set to 0 by `noiseSd.seed = 0`):
  - `'a better commercial executive sells more'`: skill 0.9 vs 0.1 → next month's `revenueM` differs by the factor `1 + 0.015 × 0.8` (±1 cent).
  - `'a famous CEO or Chair brings customers'`: lead fame 0.8 vs 0.3 → `growthParts.fame` differs by `0.012 × 0.5`.
  - `'the course trades growth for cash'`: `'growth'` vs `'profit'` → revenue higher by `(1 + 0.006) / (1 − 0.004)` and costs higher by `1.12 / 0.92`.
  - `'operations and finance cut costs'`: operations 0.9 vs 0.5 → costs × `(1 − 0.10 × 0.4)`; finance 0.9 vs 0.5 → only the overhead part × `(1 − 0.20 × 0.4)`.
  - `'product raises quality over time'`: product 1.0 for 12 months → `quality` up by `12 × 0.002 × 0.5`; never above 0.98.
  - `'a good finance executive gets a better price in a round'`: `openRound` twice on twin worlds → `pricePerShare` ratio `(1 + 0.10 × 0.4) / 1` (±1 cent).
  - `'investors lean towards famous leaders'`: a round priced so that an investor's appraisal is just below the hurdle with lead fame 0.3 → `chooseTicket` is `null`; with 0.9 → a ticket.
  - `'attention above 100 weakens the CEO'`: same CEO at 100 and at 125 points → `growthParts.ceo` uses `skill` and `skill × 0.8`.
  - `'for a young company people can count more than the idea'` (spec §5): with the shipped pack, for stage `seed`: `(ceoGrowth + effects.commercialGrowth) × 0.8 + effects.fameGrowth × 0.7 > qualityGrowth × 0.8`. It holds with the starting values (0.0420 against 0.0344) and must keep holding after Task 14.
  - `'a company without a board changes course by itself when cash is short'`: runway 4 months, course `'growth'` → after a quarter start, `'balance'`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/effects.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS (layer-1 tests that pin exact revenue or cost figures use `mkCompany` companies with `course: 'balance'`, an average CEO and full focus; where a pinned figure moves because of `vacantEffect`, give the test company four executives of skill 0.5 with a new helper `mkTeam(w, c, skill = 0.5)` in `tests/engine/helpers.ts`).
- [ ] **Step 5: Commit** — `Fa dipendere crescita, costi, qualità e prezzo degli aumenti da squadra, fama, rotta e attenzione di chi guida`.

---

### Task 7: The board — rights, seats, Chair

**Files:** Create `src/engine/board.ts`, `tests/engine/board.test.ts`. Modify `team.ts` (`leaveAllPosts` vacates seats), `rounds.ts` (`closeRound` calls `syncBoard`), `mna.ts` (`takeOver` calls `syncBoard`), `tick.ts`, `worldgen.ts`, `upgrade.ts`, `invariants.ts`, `index.ts`, `tests/engine/migrationV5.test.ts`.

**Interfaces — Consumes:** `isFounder(w, c, holderId)` (`player.ts`; move it to `captable.ts` unchanged and re-export); `holdersOf`, `stake`; `addRole`, `removeRole`, `canTake` (Task 1); `fameOf` (Task 3); `w.talent`, `shedOverload` (Task 5); `PUBLIC`.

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

`syncBoard` algorithm, in this order: (1) no board and no outside holder → return false; no board otherwise → create `{ size: 0, seats: [], chairId: null, investorRights: [] }`. (2) Drop investor rights whose holder has fewer than `ceil(shares / 2)` shares now. (3) `claims = seatClaims(…)`, `size = boardSize(…)`, keep the first `size` claims. (4) Right seats: a seat of kind `stake`/`investor` stays while its holder still has a kept claim for it; the others go (role removed). For each kept claim without a seat: the holder itself sits if it is a living person not yet on this board who `canTake` it (the player always sits for their first claim); otherwise `recruitDirector`. The seat's `kind` is `'investor'` if the holder's only ground is the investor right, else `'stake'`. (5) Independents: at most `size − right seats`; beyond that the newest go. With `direct`, vacancies are filled by `recruitDirector`. (6) Chair: if `chairId` is not a director → `null`; with `direct` and no Chair → the most famous director who `canTake` it (ties: lowest id). (7) For the player: a `seatChanged` news entry (`data: { change: 'gained' | 'lost', seats }`, `concernsPlayer` true) whenever the number of seats held in their right changes. Called: for each company at month start (last in the per-company sequence), after `closeRound`, after `takeOver`; `syncBoards(w, { direct: true })` at the end of world creation (before the warm-up) and in `upgradeLoaded` for `fromVersion < 5`.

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
  - `'tiny and old worlds get valid boards'` (Review Focus 3): `createWorld(pack, { seed: 5, scale: 0.05 })` and each fixture of Task 2 through `deserialize`: every company with an outside holder has `3 <= board.size <= 7`, `seats.length === size`, a Chair who is a director; `checkInvariants` is `[]`. Add the same assertion to `migrationV5.test.ts`.
- [ ] **Step 2: Run** `npx vitest run tests/engine/board.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement; add to `invariants.ts`: board size within 3..`maxSize`, `seats.length <= size`, no person twice on a board, `chairId` null or a director, right seats backed by a claim.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Dà un consiglio di amministrazione a ogni azienda con soci esterni: posti per quota, posti protetti degli investitori, indipendenti, Presidente`.

---

### Task 8: Board votes in the motion machinery

**Files:** Modify `src/engine/governance.ts`, `tick.ts` (`applyMotions` order), `board.ts` (`vacateSeats` drops votes), `tests/engine/helpers.ts`; Create `tests/engine/boardMotions.test.ts`.

**Interfaces — Consumes:** `directorsOf`, `seatOf` (Task 7); `Motion.body`, `votingFromDay`, `deferredOnce`, `backers`, `order` (Task 1); `addMonths`, `quarterStart` (`calendar.ts`).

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
export function addBacker(w: World, motionId: Id, directorId: Id): void;
/** The Chair puts an item off to the next meeting. */
export function deferItem(w: World, motionId: Id, byPersonId: Id): 'ok' | 'notChair' | 'alreadyDeferred' | 'protected';
// stepMotionsDay(w, voteOf): same signature; voteOf is asked for each voter of votersOf on votingFromDay + 1.
```

Rules. Board motions always have `threshold: 'simple'` and count heads over the directors seated when counting (votes of people no longer seated are ignored and deleted). Early outcome: passed when `2 × yes > seats`; rejected when `2 × no > seats`; with all seats voted and `yes === no`, the Chair's vote decides. At the deadline: `yes > no` passes, `no > yes` fails, a tie goes the way the Chair voted, and fails if the Chair did not vote or there is none. A board without directors rejects at the deadline. `MotionResult` for a board motion: `yes`/`no` heads, `outstanding` seats, `playerShares` the seats voting in the player's right. `atNextMeeting`: `votingFromDay = nextQuarterStart(w.day)`, `deadlineDay = votingFromDay + motionDays`. `deferItem`: only the Chair; only on `votingFromDay` or before; `'protected'` when the kind is `replaceCeo` or `electChair`, or when `backers.length × 2 > seats`; on `'ok'`: votes cleared, `votingFromDay = nextQuarterStart(w.day)`, deadline moved accordingly, `deferredOnce = true`. `awaitsPlayer(w, m)`: true when the motion is open, `w.day >= m.votingFromDay`, the player has `weightOf > 0` and has not voted (so R31 covers board motions). `order` at opening: `replaceCeo` 0, `electChair` 1, `capitalIncrease` 2, `acquire` 3, `course` 4, `ceoPay` 5, `dividend` 6. In `tick.ts`, resolved motions are applied by ascending id, except that the board motions of one company resolved on the same day take, among the positions they occupy, the order of ascending `order` (then id).

- [ ] **Step 1: Write the failing tests** (`tests/engine/boardMotions.test.ts`; helper `mkBoard(w, c, persons: Id[], chair?: Id)` added to `tests/engine/helpers.ts` builds seats of kind `'independent'` with roles):
  - `'the board decides what moved to it, the assembly the rest'`: with a board, `bodyOf` is `'board'` for `replaceCeo`, `dividend`, `capitalIncrease`, and `'assembly'` for `acquisition`, `ipo`, `liquidation`, `seekSale`, `appointIndependent`; without a board all seven old kinds are `'assembly'`; `openMotion(w, c.id, 'course', null, { course: 0 })` without a board throws.
  - `'one head, one vote'`: five directors, one of them holding 90% of the shares votes no, three vote yes → `'passed'`.
  - `'the Chair breaks a tie'`: four directors, 2–2, Chair among the yes → passed; Chair among the no → rejected; no Chair → rejected at the deadline.
  - `'waits for the meeting'`: opened on 10 February with `atNextMeeting` → `castVote` throws before 1 April; `voteOf` is first asked on 2 April; deadline 15 April.
  - `'the Chair may put an item off once, by one meeting'`: a `dividend` item waiting for the meeting of 1 April, `deferItem` by the Chair on 1 April → `'ok'`, `votingFromDay` is 1 July, deadline 15 July, votes `{}`; again → `'alreadyDeferred'`; by a plain director → `'notChair'`.
  - `'cannot put off what most directors asked for, nor a change of CEO or of Chair'`: 3 backers of 5 → `'protected'`; `replaceCeo` → `'protected'`; `electChair` → `'protected'`.
  - `'waits for the player who sits there, up to the deadline'` (R31): player director, the other four vote yes on day 1 → still `'open'` on day 13, `'passed'` on day 14; the player's vote closes it at once.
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

**Files:** Modify `src/engine/board.ts`, `governance.ts`, `proposals.ts`, `mna.ts`, `lifecycle.ts`, `rounds.ts`, `tick.ts`, `team.ts`; Create `tests/engine/matters.test.ts`.

**Interfaces — Consumes:** Task 8 machinery; `appointCeo`, `wantedCourse`, `setCourse`, `salaryFor` (Tasks 5–6); `setChair`, `seatIndependent`, `removeIndependent`, `recruitDirector`, `seatOf` (Task 7); `skillStars` (Task 4); `fameOf`.

**Interfaces — Produces:**

```ts
// governance.ts
/** The old isInFavour, exported: how a holder run by the game judges a motion out of its own interest. */
export function holderFavours(w: World, c: Company, m: Motion, holderId: Id): boolean;
// board.ts
/** The vote of a director run by the game; null for the player and for a delegate of the player who has not voted. */
export function aiBoardVote(w: World, m: Motion, directorId: Id): 'yes' | 'no' | null;
/** What `stepMotionsDay` is given in tick.ts: aiVote for the assembly, aiBoardVote for the board. */
export function voteOfAnyone(w: World, m: Motion, voterId: Id): 'yes' | 'no' | null;
/** Each quarter start, for every company by ascending id: the items a board must discuss, the Chair's deferrals. */
export function stepBoardsQuarter(w: World): void;
// mna.ts
/** The target's assembly is asked, at the price of today: true value × (1 + premium) × reputation. */
export function openAcquisitionVote(w: World, acquirerId: Id, targetId: Id, premiumPermille: number): Motion | null;
// types.ts: ProposableKind gains 'appointIndependent' | 'revokeIndependent' (CompanyView.proposals and the Italian texts follow)
// proposals.ts: proposeMotion(w, player, companyId, kind, personId?) — personId for the two independent kinds
```

Rules.
- **Routing.** `maybeProposeRound`, `maybeProposeDividend` and shareholders' `replaceCeo`/`dividend` proposals go through `openMotion`, hence to the board where there is one. A shareholder's proposal (≥ `agendaThreshold`, spec §12) of a board matter is opened with `atNextMeeting: true` and the holder as `proposerId` ("asks the board to discuss an item"); company proposals of `capitalIncrease`, `dividend`, `replaceCeo`, `acquire` are voted at once. The existing blocks (`alreadyOpen`, `cooldown`, `noProfit`, `dealPending`) apply whatever the body.
- **Quarterly** (`stepBoardsQuarter`, called on quarter starts before `maybeProposeIpo`), for a company with a board and no open motion of that kind: (a) no Chair and at least one director → `electChair` `{ personId }` for the most famous director who `canTake` `'chair'`; (b) `wantedCourse(w, c) !== c.course` → `course` `{ course: index }`; (c) `salaryFor(w, c, c.ceoId, 'ceo') !== c.ceoPayM` → `ceoPay` `{ payM }`; (d) CEO in post ≥ 365 days, `mid(skillStars(w, chair ?? WORLD, c.ceoId)) < board.poorCeoStars` and (`c.distressMonths > 0` or `growthTrend(w, WORLD, c) === 'shrinking'`) → `replaceCeo`; (e) `seats.length < size` and no pending `appointIndependent` → assembly motion `appointIndependent` `{ personId: recruitDirector(w, c) }`. Then, for each board item whose `votingFromDay` is today and that the Chair run by the game would vote against: `deferItem` (it answers `'protected'` where it must).
- **Acquisitions.** In `stepAcquisitionsMonth`, when the chosen acquirer is a company with a board: `openMotion(w, acquirer.id, 'acquire', null, { targetId, premiumPermille })` instead of the target's motion (skip if it already has one open); the same draws from `world.rng` as today. A fund or a company without a board goes on as today.
- **Outcomes** (`applyMotion` in `tick.ts`): `replaceCeo` → `appointCeo(w, c, null, 'dismissed')`; `course` → `setCourse`; `ceoPay` → `c.ceoPayM = payload.payM`; `electChair` → `setChair` + news `chairElected`; `acquire` → `openAcquisitionVote` (null, and nothing happens, if the target is gone, raising, deciding an exit, or no longer affordable) followed by `cancelPendingOn(target)`; `appointIndependent` → `seatIndependent`; `revokeIndependent` → `removeIndependent`. `reportMotion` adds `body` to the news data.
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
  - `'the world still lives'`: `createWorld(pack, { seed: 2, scale: 0.2 })` advanced 3 years: `checkInvariants` `[]` every 30 days; at least one `ceoChanged` with `how: 'dismissed'`, one dividend paid, one round closed, one acquisition.
- [ ] **Step 2: Run** `npx vitest run tests/engine/matters.test.ts` → FAIL (the new names do not exist yet).
- [ ] **Step 3:** Implement what the Interfaces and Rules above say.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Sposta al consiglio il cambio dell'amministratore, il suo compenso, la rotta, i dividendi, gli aumenti di capitale e gli acquisti; all'assemblea restano vendita, quotazione, chiusura e consiglieri indipendenti`.

---

### Task 10: The player on the board

**Files:** Modify `src/engine/rounds.ts`, `player.ts`, `proposals.ts`, `bids.ts`, `listed.ts`, `board.ts`, `governance.ts` (`refreshAttention`), `types.ts` (commands), `src/worker/alerts.ts`, `src/worker/protocol.ts`; Create `tests/engine/playerBoard.test.ts`; extend `tests/engine/playerAlerts.test.ts`.

**Interfaces — Consumes:** `syncBoard`, `seatClaims`, `boardSize`, `boardBlocs`, `grantInvestorRight`, `seatOf` (Task 7); `awaitsPlayer`, `castVote`, `weightOf` (Task 8); `aiBoardVote` (Task 9); `cancelPendingOn`, `isDecidingExit`.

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
- **Voting.** `castVote` command: allowed when `weightOf(w, m, player) > 0` (shares, or a seat) and `w.day >= m.votingFromDay`; errors unchanged (`notFound`, `notAllowed`).
- **Attention list.** `refreshAttention` lists every motion for which `awaitsPlayer` is true, of companies the player holds *or* sits in. When the player's seat goes (Review Focus 2), the motion stops waiting in the same call.
- **Insider freeze** (R32 by analogy). While `knowsOfBidFor(w, companyId)`: `offerBuyPrivate`, `listForSale`, `subscribeRound`, `acceptBid` on that company are refused with `notAllowed`, and what the player had pending there is closed by `cancelPendingOn` when the `acquire` motion opens.
- **Alerts** (`alertsOf`). A board motion that starts waiting for the player today (`votingFromDay === w.day`) is a `decision` and stops time whenever `autoPauseOnDecision` is on, whatever the stake. `seatChanged` news of today become one `seat` notice; it does not stop time.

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

**Interfaces — Consumes:** everything above; `accessOf`, `eyesOn`, `personName`, `motionView`, `decisionsView`, `roundView` (`views.ts`); `skillStars`; `fameStars`; `attentionOf`; `previewBoard`.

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
// RulesView gains     stakePerSeat: number; attentionLimit: number
// teamViews.ts
export function governanceView(w: World, obs: Id, c: Company): GovernanceView;
export function personView(w: World, obs: Id, personId: Id): PersonView | null;          // null for an unknown id
export function fameRankingView(w: World, obs: Id, n: number): FameRankingView;
/** viaRoundId: the amount buys floor(amount / price) of floor(target / price) new shares. */
export function boardPreviewView(w: World, obs: Id, companyId: Id,
  change: { sharesDelta: number; viaRoundId: Id | null; amount: Cents; wantsSeat: boolean }): BoardPreviewView | null;   // null: no such company
// handler.ts QUERIES gain: person: (w, obs, [id]) ; fameRanking: (w, obs, [n]) ; boardPreview: (w, obs, [companyId, change])
```

Rules. Stars of the CEO and executives: `skillStars(w, eyesOn(w, obs, c), personId)`. Board composition, course, names of executives and posts are public. Salaries and CEO pay: `null` for an outsider of a private company. `companyView.openMotions` and `decisionsView.board` show board motions only to an observer with `weightOf > 0`; `decisionsView.recent` keeps both bodies. `yesShare`/`noShare` of a board motion are heads over seats; `myStake` stays the observer's part of the shares. `headerView.pendingDecisions` counts both bodies. The fame ranking lists the living by fame, then ascending id; `post` is the person's first operative post, else their first seat. In a board preview for a round `investorSeat` is assumed whenever `wantsSeat` and the shares bought reach `seatRoundMinPart` of the round — the view never looks at what others have committed (R22: demand from others is not shown).

- [ ] **Step 1: Write the failing tests** (`tests/engine/teamViews.test.ts`):
  - `'shows who governs'`: company with CEO, two executives, a board of 5 → `governance.execs.finance.person.name`, `governance.ceo.emptyPosts === 2`, `governance.board.seats.length === 5`, exactly one `isChair`.
  - `'never shows a skill, only stars at least one wide'`: for every company of a small world and observers player/`WORLD`, every `stars` in `governance` has `high - low >= 1`; `JSON.stringify(companyView(...))` does not contain `'"skill"'`.
  - `'an outsider and a shareholder never get two opinions at the same level'` (R13): outsider's and 2%-holder's stars of the same executive come from different draws; the outsider's equal `skillStars(w, WORLD, id)`.
  - `'keeps pay for shareholders'`: outsider of a private company → every `salaryM === null`; holder → numbers; listed → numbers.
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

**Interfaces — Produces:** `Screen` gains `'person'` (path `'persona'`), `Params` gains `personId?: Id`; `<PersonLink id name />` (a `Link` to `person`); `<Governance view={GovernanceView} />` with `data-testid="governance"`; `Rankings` gains a third tab `'fame'`; `it.governance`, `it.person`, `it.course`, `it.execArea`, `it.seatKind`, `it.roleKind`, `it.rankings.fame`, news texts for `execHired`, `execLeft`, `courseChanged`, `chairElected`, `seatChanged`.

Fixed copy (`src/i18n/it.ts`; the rest of the wording is the implementer's, plain Italian, no jargon): panel title `Governo`; `it.course`: `{ growth: 'Crescita', balance: 'Equilibrio', profit: 'Utile' }` with the explanations `Crescita: spende di più per crescere in fretta, e rischia di più.` / `Equilibrio: cresce senza forzare la cassa.` / `Utile: cresce meno, risparmia e genera cassa.`; `it.execArea`: `{ finance: 'Finanza', operations: 'Operazioni', commercial: 'Commerciale', product: 'Prodotto' }`; empty post: `Posto vuoto: lo copre l’amministratore, con meno resa.`; board heading `Consiglio di amministrazione`; no board: `Non c’è un consiglio: l’azienda è ancora tutta dei fondatori.`; `it.seatKind`: `{ stake: 'per quota', investor: 'da investitore', independent: 'indipendente' }`; Chair `Presidente`; delegate: `per conto di {name}`; blocs line: `Fondatori {f}, investitori {i}, indipendenti {n}` and majority `Maggioranza: {who}` with `fondatori` / `investitori` / `nessuno`; vacancy `{n} posti da assegnare`; own seat `Il tuo posto`; fame label `Fama`; attention `Attenzione: {used} su {limit}` and, above the limit, `Oltre il limite: rende meno in ogni incarico operativo.`; `it.roleKind`: `{ ceo: 'Amministratore delegato', cLevel: 'Dirigente', chair: 'Presidente', director: 'Consigliere', shareholder: 'Socio' }`; ranking tab `Fama`.

- [ ] **Step 1: Write the failing tests:**
  - `governance.test.tsx`: `'shows the course, the CEO, the four posts and the board'` (a `GovernanceView` from `tests/ui/helpers.ts` → texts `Governo`, `Equilibrio`, `Finanza`, the executive's name as a link, `Posto vuoto` twice, `Presidente` once, `Maggioranza: investitori`); `'says there is no board'`; `'marks the player\'s seat and their delegate'` (`Il tuo posto`, `per conto di Anna Bruni`); `'hides pay where the view has none'` (no `€` in the panel when every `salaryM` is null); `'holds no literal'` — covered by the existing `tests/ui/clarity.test.tsx` scan, which must pass with the new files.
  - `person.test.tsx`: `'shows fame, skill as a range, posts and attention'`; `'says when a person is above the limit'` (`attention: 120` → the fixed warning); `'opens from a name'`: clicking a `PersonLink` calls `go('person', { personId })`; `'the ranking by fame lists stars and the player\'s place'` (`Rankings` with a `FameRankingView`).
- [ ] **Step 2: Run** `npx vitest run tests/ui/governance.test.tsx tests/ui/person.test.tsx` → FAIL.
- [ ] **Step 3: Implement.** `Governance` is a `Panel` placed in `CompanyPage` right after `Judgement`; names everywhere it appears (Governo, holders who are persons, CEO in `Judgement`, rankings, news about persons) become `PersonLink`. `PersonPage` uses `useSimQuery('person', [personId])`; an unknown id shows `it.person.unknown`.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Mostra il governo di ogni azienda, la scheda di ogni persona e la classifica della fama`.

---

### Task 13: UI — board meetings in Decisions, seat request and preview, notices

**Files:** Create `src/ui/components/BoardPreview.tsx`, `tests/ui/boardDecisions.test.tsx`, `tests/ui/seatPreview.test.tsx`. Modify `src/ui/screens/Decisions.tsx`, `src/ui/components/MotionCard.tsx`, `OpenMotions.tsx`, `ProposeVote.tsx`, `Notices.tsx`, `actions/RoundAction.tsx`, `actions/PrivateActions.tsx`, `actions/BidActions.tsx`, `src/ui/store.ts` (notices), `src/i18n/it.ts`, `tests/ui/alerts.test.tsx`.

**Interfaces — Consumes:** `MotionView.body`, `boardVotes`, `seats`, `myVotes`, `deferred`, `votingFromIso`; `DecisionsView.board`; `RoundView.seat`; query `boardPreview`; command `subscribeRound` with `wantsSeat`, `proposeMotion` with `personId`; `TickNotice` `seat` (Task 10).

**Interfaces — Produces:** `<BoardPreview preview={BoardPreviewView} conditional={boolean} />` (`data-testid="board-preview"`); Decisions panel `data-testid="board-meetings"`.

Fixed copy: Decisions section title `Riunioni del consiglio` (the shareholders' section keeps its title); card tag `Consiglio` vs `Assemblea`; `it.motion` additions: `course: 'cambio di rotta'`, `ceoPay: 'compenso dell’amministratore'`, `electChair: 'elezione del Presidente'`, `acquire: 'acquisto di un’altra azienda'`, `appointIndependent: 'nomina di un consigliere indipendente'`, `revokeIndependent: 'revoca di un consigliere indipendente'`; head count `Sì {yes}, no {no} su {seats} consiglieri`; own votes `Voti con {n} posti: il tuo e quello di chi siede per tuo conto.`; tie rule `In caso di parità decide il voto del Presidente.`; deferred `Rinviato dal Presidente alla riunione del {date}. Può farlo una volta sola.`; waiting for the meeting `Se ne discute nella riunione del {date}.`; proposing a board matter as a shareholder `Chiedi al consiglio di discuterne alla prossima riunione.`; seat request checkbox `Chiedi un posto in consiglio`; its hint `Lo ottieni se sottoscrivi più di tutti e almeno il {part} delle nuove quote. Resta tuo finché tieni almeno metà delle quote comprate.`; preview headings `Il consiglio oggi` / `Il consiglio dopo`; conditional line `Se la tua richiesta viene accolta per intero e nessuno sottoscrive più di te.`; `Un posto ogni {part} di quote.`; notices `Hai ottenuto un posto nel consiglio di {company}.` / `Hai perso il posto nel consiglio di {company}.`

- [ ] **Step 1: Write the failing tests:**
  - `boardDecisions.test.tsx`: `'board meetings are a section of their own'` (a `DecisionsView` with one of each → two panels, the board card carries `Consiglio`, the other `Assemblea`); `'a board card counts heads and names the directors'` (`Sì 2, no 1 su 5 consiglieri`, each director's name, `Presidente` next to the Chair); `'voting sends the same command'` (`{ c: 'castVote', motionId, vote: 'yes' }`); `'says when an item waits for the meeting or was put off'`; `'every new kind of decision has a title and an explanation'` (the six kinds render without a missing-text fallback); `'a shareholder asking the board is told it goes to the next meeting'` (`ProposeVote` for `replaceCeo` in a company with a board).
  - `seatPreview.test.tsx`: `'asking for a seat shows the board before and after, and who has the majority'` (tick the checkbox in `RoundAction` → query `boardPreview` with `{ viaRoundId, amount, wantsSeat: true }` → both headings, `Maggioranza: fondatori` then `Maggioranza: investitori`, the conditional line; the confirm button stays disabled until the preview has loaded); `'the command carries the request'` (`{ c: 'subscribeRound', roundId, amount, wantsSeat: true }`); `'no checkbox where the round offers no seat'`; `'a purchase or a sale that moves a seat shows the preview too'` (`PrivateActions`/`BidActions`: preview rendered only when `changed`); `'cancelling the subscription says the request goes with it'` (Review Focus 4).
  - `alerts.test.tsx`: `'tells of a seat won or lost'` (a `seat` notice → the fixed sentences, with a link to the company).
- [ ] **Step 2: Run** `npx vitest run tests/ui/boardDecisions.test.tsx tests/ui/seatPreview.test.tsx tests/ui/alerts.test.tsx` → FAIL.
- [ ] **Step 3: Implement** the section, the card variant, the checkbox with its preview, the notices and the texts above.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test` → PASS.
- [ ] **Step 5: Commit** — `Porta le riunioni del consiglio tra le decisioni, distinte dai voti dei soci, e mostra come cambia il consiglio prima di investire`.

---

### Task 14: Calibration

**Files:** Modify `src/datapacks/fittizio-it/params.json`, `src/engine/migrations/v5.ts` (`TEAM_V5`, `FAME_V5` to the final values), `scripts/soak.ts`, `tests/engine/sameWorld.test.ts`, `tests/engine/datapack.test.ts` (plausibility bounds, if a bound of layer 1 is a dispatch guideline rather than spec — R16). Create `tests/soak/team.test.ts`, `docs/calibrazione-strato-2a.md`.

**Interfaces — Consumes:** `Stats`, `stats(w)`, `advanceDays` of `scripts/soak.ts`; all engine modules.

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
};
```

Order of priorities (R41, unchanged): (1) shortcut caps and flipper, (2) world soak assertions, (3) the careful player's targets, (4) the new bands below. Seeds: tune on 1–20; `tests/soak/player.test.ts` and `shortcuts.test.ts` keep seeds 301–320 untouched and are run, not tuned on, until the last round.

- [ ] **Step 1: Write the new soak test** `tests/soak/team.test.ts` — seeds 1, 2, 3; full scale; 30 years; `checkInvariants` every 30 days; then on `stats(w).team` (all bands **proposed**, to be confirmed with the owner):
  - `fullTeamShare.growth` and `.mature` between 0.45 and 0.95; `.seed` between 0.3 and 0.9 (one post); `fullTeamShare.idea` is `undefined` (no post wanted).
  - `ceoChangesPerCompanyYear` between 0.03 and 0.12.
  - `boardShare` between 0.6 and 0.98; every key of `boardSizes` is 3..7; `boardSizes[7] < 0.5`; `boardSizes[3] > 0.1`.
  - `investorMajorityShare` between 0.15 and 0.7 (the consequence the spec wants, §12).
  - `fame.median` between 0.2 and 0.4; `fame.p90 >= 0.45`; `fame.shareAbove4Stars` between 0.002 and 0.05.
  - `maxAttentionOfWorldPeople <= 100`.
- [ ] **Step 2: Measure.** `npm run test:soak` — record in `docs/calibrazione-strato-2a.md` which layer-1 assertions fail with the starting values and by how much. Expected: some fail (salaries raise costs, the team moves growth).
- [ ] **Step 3: Retune** `params.json` until every soak test passes. Levers, in the order to try them: `team.execSalaryM`, `team.ceoPayM`, `team.vacantEffect`, `model.overheadM` (salaries were implicit in it), `team.effects.*`, `team.course.*`, `model.qualityGrowth` / `model.ceoGrowth`, `team.quitYearly`, `team.board.*`, `fame.*`, then the layer-1 levers documented in `docs/calibrazione-strato-1.md` ("I numeri che contano"). The unit test `'for a young company people can count more than the idea'` (Task 6) must keep passing: it is the spec's principle, not a number to give up. No assertion of `tests/soak/world.test.ts`, `player.test.ts`, `shortcuts.test.ts`, `growthShortcuts.test.ts`, `prelisting.test.ts`, `flipper.test.ts` is edited. If a layer-1 target cannot be met with the principle in force, stop and report the trade-off with numbers (spec §3: targets are confirmed or re-discussed with the owner, not loosened silently).
- [ ] **Step 4: Freeze the defaults of old saves.** Copy the final `team` and `fame` sections into `TEAM_V5` / `FAME_V5`; `npx vitest run tests/engine/migrationV5.test.ts` → PASS (it compares them with the pack).
- [ ] **Step 5: Re-pin the fingerprints, once.** In `tests/engine/sameWorld.test.ts` remove the `skip`, replace the four hashes of `BEFORE` with those of the calibrated engine, and change the comment to say they were taken again at the end of delivery 2A because the mechanics changed on purpose.
- [ ] **Step 6: Performance.** `npx tsx scripts/bench.ts` → every line `PASS` (average year under 3 s; year at scale 25 under 90 s). If not, profile first: the likely costs are `syncBoard` for every company each month (skip companies whose cap table and stage did not change since the last sync, with a `WeakMap` beside the world) and the yearly `richestPersons`.
- [ ] **Step 7: Write** `docs/calibrazione-strato-2a.md` (Italian, the structure of `calibrazione-strato-1.md`): what changed, the final numbers, the new statistics with their bands marked "proposte", the scripted players' results before and after, limits known.
- [ ] **Step 8: Run** `npm run lint && npm run typecheck && npm test && npm run test:soak && npx tsx scripts/bench.ts` → all PASS.
- [ ] **Step 9: Commit** — `Ritara l'economia con squadre, consigli e fama: le prove lunghe dello strato 1 passano di nuovo, e si misurano squadre complete, cambi al vertice, consigli e fama`.

---

### Task 15: Acceptance, instructions for the owner, closing verification

**Files:** Create `e2e/board.spec.ts`, `e2e/seat.spec.ts`, `e2e/fixtures/save-v1.vgsave` (a copy of `tests/engine/fixtures/save-v1.json.gz`: an exported game is the gzipped save, see `src/storage/file.ts`). Modify `e2e/worlds.ts`, `e2e/saves.spec.ts`, `docs/come-provare.md`, `README.md` (one paragraph: what delivery 2A adds).

**Interfaces — Consumes:** `WORLDS`, `firstDay`, `give`, `isSolid` (`e2e/worlds.ts`); `openWorld`, `runUntil`, `newGame` (`e2e/helpers.ts`); `syncBoard`, `openMotion`, `openRound`, `mkBoard`-like set-up through engine calls only.

**Interfaces — Produces:** worlds `director` (the player holds 25% of a solid growth company with a board of 5 on which they sit; open board motions `course` and `replaceCeo`, and one assembly motion `seekSale` in the same company) and `seatRound` (large start; a private company with a board of 3 dominated by founders and an open round that offers a seat; no fund has committed).

- [ ] **Step 1: Write the e2e specs.**
  - `e2e/board.spec.ts`, world `director`: `'the company page shows who governs it'` (panel `Governo`: course, CEO, four posts, `Consiglio di amministrazione`, `Il tuo posto`); `'a board meeting is voted in Decisions, apart from the shareholders\' votes'` (two sections; vote yes on the course item; the card shows the head count; after one day the item is among the recent ones as approved or rejected); `'a name opens the person\'s card, and the ranking lists fame'` (click the CEO → `Fama`, posts, `Attenzione`; Classifiche → tab `Fama` → rows with stars and the player's place).
  - `e2e/seat.spec.ts`, world `seatRound`: `'asking for a seat shows the board before and after; leading the round wins it'` (Operazioni → the round → amount of 60% of the target → tick `Chiedi un posto in consiglio` → `Il consiglio oggi` / `Il consiglio dopo` and the majority line → confirm → run until the round closes → the company's `Governo` shows `Il tuo posto` `da investitore`, and a notice says the seat was obtained).
  - `e2e/saves.spec.ts`: `'a game saved with the first published version opens and goes on'` (import `e2e/fixtures/save-v1.vgsave` through the `import-file` control → the game opens paused → run 60 days → no error screen; open a company → `Governo` is there).
- [ ] **Step 2: Run** `npm run e2e -- --trace off` → the new specs FAIL where worlds are missing; add the worlds; run again → all specs PASS (the 30-odd existing ones included; update texts of existing specs only where a layer-1 sentence legitimately changed, e.g. a dividend now decided by the board).
- [ ] **Step 3: Owner instructions.** Add to `docs/come-provare.md` a section `## Strato 2, prima consegna: le aziende hanno una squadra` with, in plain Italian: what is new (rotta, dirigenti, consiglio, Presidente, fama, attenzione); five things to try, each with the screen to open and what to expect — (1) open a company and read `Governo`; (2) click a name, read the card, find the person in the fame ranking; (3) buy 20% of a company and see the seat arrive, then vote at the next board meeting; (4) ask for a seat while subscribing to a round and read the before/after; (5) open an old save. What is not there yet (Carriera, offerte, incarichi operativi, imprevisti, fondare, loghi). Correct any sentence of the older sections that this delivery made false (who decides dividends and the change of CEO).
- [ ] **Step 4: Closing verification.** Run, in a clean clone:

  ```bash
  npm ci && npm run lint && npm run typecheck && npm test && npm run test:soak && npm run e2e -- --trace off && npx tsx scripts/bench.ts
  ```
  Expected: ESLint no output; `tsc` no output; Vitest all passed, 0 skipped; soak all passed (world ×3, player, shortcuts, growthShortcuts, prelisting, flipper, team ×3); Playwright all passed; bench prints only `PASS` lines and exits 0. Then by hand, once: `npm run build && npm run preview`, new game, run a year at maximum speed, open one company, one person, the fame ranking.
- [ ] **Step 5: Commit** — `Prova nel browser il governo delle aziende, il posto in consiglio e l'apertura di una vecchia partita; spiega al committente che cosa provare`.

---

## What is provisioned for deliveries B and C (no second migration of these structures)

- `World.roles` is keyed by person and already carries every `RoleKind` and the executive's area: giving the player a CEO, executive or Chair post in B is `addRole` plus commands; `attentionOf`/`focusOf` already apply to the player (no limit enforced for them).
- `hireExec`, `vacate`, `appointCeo`, `setCourse`, `setChair`, `deferItem`, `addBacker`, `findCandidates` take plain person ids and have no "run by the game" assumption: B's commands call them. `Motion.order` and `Motion.backers` exist for a Chair and directors who are the player.
- `Exec.salaryM` and `Company.ceoPayM` are per post, so offers with their own pay (B) and the founder's salary within a cap (C) need no new field; shares for executives are ordinary shares.
- `PlayerState.careerHistory` already records fame and skill each year for the Carriera screen; growth of the player's skill (B) only changes `Person.skill`.
- A founder ousted by the board (C, "cacciata del fondatore") already works for founders run by the game (Task 9 test).
- Not provisioned, on purpose: job offers, event cards, logos, a reserve of shares for executives. They are new structures and will come with their own migration.

## Scelte del pianificatore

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
11. **Board decisions are `Motion`s with `body: 'board'`, weight 1 per director, always simple majority** — reuses waiting for the player (R31), cooldowns (R28), freezing (R32), news, the Decisions screen.
12. **Where a company has no board, the matters moved to the board stay with the assembly as in layer 1, and the CEO changes course alone** — founders deciding as shareholders is the same thing, and no layer-1 test of a founders-only company changes.
13. **Meetings: company proposals of capital increases, dividends, CEO removal and acquisitions are voted at once; items asked by shareholders (and, in B, by directors) wait for the quarter start; the ordinary quarterly items (course, CEO pay, Chair, independents) are opened on quarter starts** — "di norma una a trimestre più quelle straordinarie" without delaying what keeps companies alive.
14. **The Chair's ordering is `Motion.order`, applied among the board items of one company resolved the same day; Chairs run by the game use a fixed priority** — gives "sceglie l'ordine dei punti" a real effect at low cost; the player's ordering comes with B.
15. **A Chair run by the game defers exactly the deferrable items it would vote against** — a simple, legible rule that makes the power visible to the player in delivery A.
16. **"Majority of directors asked for it" is `Motion.backers`** — in A only the mechanism and its test exist (no director run by the game co-signs); B's command fills it.
17. **Acquisitions: the acquirer's board votes `acquire` with a premium, not a price; the target's assembly then votes at the price of that day; a player who sits on the acquirer's board cannot trade the target meanwhile** — the board matter exists without creating an insider shortcut (R32's reason).
18. **CEO pay is a board item (`ceoPay`) opened when the formula for the stage differs from the pay in force** — the matter is the board's; directors run by the game approve, a player-director may not.
19. **Independents: the company proposes one candidate at a time to the assembly; in A the player with 10% may propose themself as independent or the revocation of a seated one** — the assembly matter is real and the ≥10% right has something to do, without a candidate picker (B).
20. **Executives come from `World.talent`, a pool of about half a person per company refilled monthly; candidates are 5 draws from it who accept only companies attractive enough (stage, runway, lead fame)** — "i migliori rifiutano aziende deboli", bounded cost, no scan of all persons.
21. **Salaries are set from public stars, 70% is spent at once** — pay must not reveal true skill; people do not pile up cash that the economy never sees again.
22. **An empty post is covered at 60% of the CEO's skill; overload scales skill by 100/attention** — one formula for "reduced effect" and for "in proportion to the excess".
23. **Lead fame = 70% CEO + 30% Chair** — both count, the one who runs the company more.
24. **Skill of a person is drawn once per observer and level, independent of the company; `stars(…, 'ceo')` delegates to it** — people now move between companies; a draw per company would let anyone cross two views (R13, R21). Cost: CEO stars are redrawn once in every game, old saves included (precedent: migration 2).
25. **The migration is a frozen structural step (`toV5`, literals `TEAM_V5`/`FAME_V5`) plus `upgradeLoaded`, which lets today's engine form boards and the talent pool once at loading** — migrations stay never-edited data transforms; the board logic is not duplicated in frozen code; old saves start with empty executive posts that companies fill over the following months.
26. **Old saves keep their own layer-1 numbers and get the new `team`/`fame` numbers of version 5** — the rule of migrations 2 and 3 ("a game begun before keeps the numbers it began with") for existing keys, and the spec's "valori predefiniti" for the new mechanics.
27. **The pinned no-player fingerprints are suspended in Task 1 and re-pinned in Task 14** — every task in between changes the world on purpose; one re-pin, on the calibrated engine.
28. **Open board items are visible only to those who sit; shareholders learn the outcome from the news and the recent decisions** — a board is a room; outcomes are public as today.
29. **A board meeting stops time for a player-director whatever their stake; a seat won or lost is a notice that does not** — the first is a decision only they can take; the second is information.
30. **New views live in `teamViews.ts`, new engine rules in four modules** — `views.ts` is already 899 lines; one responsibility per file.
