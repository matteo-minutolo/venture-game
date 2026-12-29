/**
 * Players who use the search for people (sought.ts) for something else than a good company: who takes away the head of a company to buy it once it is worth less, and who hires and sends
 * away, over and over, to be liked or to be known. Like everyone in this folder they read views and send commands, nothing else.
 */
import { applyCommand, companiesView, companyView, EXEC_AREAS, foundingView, headerView, nameProblem, personView, portfolioView, soughtView } from '../../src/engine';
import type { Cents, Id, Stage, World } from '../../src/engine';
import { note, setTie } from '../../src/engine/bonds';
import type { SoughtView } from '../../src/engine/viewTypes';
import { buy, sell, spare, voteAll } from './board';
import { bestOfAll } from './founders';
import type { FounderRule } from './founders';
import { famous } from './foundlife';
import { done, liveSparingly } from './work';

const QUARTER = 13;
/** How often they look for a prey, for how long they buy it, and how long they hold what they have bought. */
const EVERY = 2 * QUARTER, BUY = QUARTER, HOLD = 4 * QUARTER;
/** How many companies they look at each time, and the part of their money that goes into each prey. */
const LOOKED_AT = 250, PART = 0.25;
/** The private companies they are after. */
const PRIVATE: Stage[] = ['growth', 'early'];

/** So many friends of those heads: there is room in mind for no more than some hundreds of people. */
const FRIENDS = 200;
/** As famous as can be, and a friend of whoever leads the companies they are after: hardly any of them would come to lead a new one for less. */
export const friendOfHeads = (listed: boolean) => (w: World, me: Id): void => {
  famous(w, me);
  const heads = companiesView(w, me, listed ? { listed } : { listed, stages: PRIVATE }, { by: 'valuation', dir: 'desc' }, 0, FRIENDS).rows.map(({ id }) => w.companies[id]!.ceoId);
  for (const id of heads) {
    if (id === me) continue;
    note(w, id, me, 'event', undefined, { weight: 90, cardId: 'nuovaAmicizia' });
    setTie(w, id, 'friend', 'card');
  }
};

/** How the head of that company would come to lead a new one of theirs, if they would. */
function headOf(w: World, me: Id, companyId: Id, sectorId: string): SoughtView | null {
  const head = companyView(w, me, companyId).governance?.ceo?.person;
  if (head === undefined || head.id === me) return null;
  const { rows } = soughtView(w, me, { post: { kind: 'founding', sectorId }, among: 'market', name: head.name, sort: 'ability', onlyComing: true, offset: 0, limit: 5 });
  return rows.find(({ person, answer }) => person.id === head.id && answer.comes) ?? null;
}

const cheapest = (w: World, me: Id) => [...(foundingView(w, me)?.sectors ?? [])].sort((a, b) => a.minCapital - b.minCapital)[0]!;

function freeName(w: World): string {
  let n = 1;
  while (nameProblem(w, `Bottega ${n}`) !== null) n++;
  return `Bottega ${n}`;
}

/**
 * Twice a year picks a company whose head would come to them, buys shares of it after so many weeks (`waits`), and sells them after a year. With `robs`, first takes its head away, to lead a small new
 * company that they then forget; without, everything else is the same.
 */
export const headhunter = ({ robs, listed, waits = QUARTER }: { robs: boolean; listed: boolean; waits?: number }): FounderRule => (tell) => () => {
  const prey: { id: Id; since: number }[] = [];
  const picked = new Set<Id>();
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo']);
    if (week % EVERY === 0) {
      const sector = cheapest(w, me);
      const rows = companiesView(w, me, listed ? { listed } : { listed, stages: PRIVATE }, { by: 'valuation', dir: 'desc' }, 0, LOOKED_AT).rows;
      for (const { id } of rows) {
        if (picked.has(id)) continue;
        const head = headOf(w, me, id, sector.id);
        if (head === null) continue;
        if (robs && !done(w, {
          c: 'foundCompany', sectorId: sector.id, name: freeName(w), capital: Math.max(sector.minCapital, 3 * head.payM), poolPermille: 0, logo: null,
          lead: { personId: head.person.id, payM: head.payM, sharesPermille: head.sharesPermille },
        })) continue;
        tell.done(robs ? 'heads taken away' : 'preys picked');
        picked.add(id);
        prey.push({ id, since: week });
        break;
      }
    }
    for (const { id, since } of prey) {
      const weeks = week - since;
      const view = companyView(w, me, id);
      if (view.status !== 'live') continue;
      if (weeks >= waits && weeks < waits + BUY) {
        if (buy(w, view, PART * Math.max(0, spare(w, me)), 0.4) > 0) tell.done('weeks of buying');
      } else if (weeks >= waits + HOLD && portfolioView(w, me).some(({ companyId }) => companyId === id)) {
        sell(w, me, id, weeks - waits - HOLD);
        tell.done('weeks of selling');
      }
    }
  };
};

/** How long who is hired stays, in weeks. */
const STAYS = 8;
/** Points of an opinion, of a hundred, by which it is clearly another. */
const CLEARLY = 5;

/**
 * Leads a company of their own, and fills its posts with whoever of all there are thinks least of them. With `turns`, sends each away after two months and hires another, never the same;
 * without, keeps them. Says of whom they have sent away whether they think better of them than before, or worse.
 */
export const revolvingDoor = ({ turns, capital }: { turns: boolean; capital: Cents }): FounderRule => (tell) => () => {
  let mine: Id | null = null;
  const had = new Set<Id>();
  const inside = new Map<Id, { since: number; before: number }>();
  /** What they think of the player for what has happened between them: whoever has met them thinks something of what they are like, too, and would have it from any other meeting. */
  const thinks = (w: World, me: Id, id: Id) => (personView(w, me, id)?.opinion?.reasons ?? []).reduce((sum, { kind, value }) => (kind === 'character' ? sum : sum + value), 0);
  return (w, me, week) => {
    liveSparingly(w, me);
    voteAll(w, me, ['replaceCeo']);
    if (mine === null) {
      const { id: sectorId, minCapital } = cheapest(w, me);
      const result = applyCommand(w, { c: 'foundCompany', sectorId, name: freeName(w), capital: Math.max(minCapital, Math.min(capital, headerView(w, me).cash)), lead: null, poolPermille: 0, logo: null });
      mine = result.ok ? result.companyId! : null;
      if (result.ok) tell.done('founded');
    }
    if (mine === null || week % 2 !== 0) return;
    for (const area of EXEC_AREAS) {
      const view = companyView(w, me, mine);
      if (view.status !== 'live' || view.governance?.ceo?.person.id !== me) return;
      const exec = view.governance.execs[area];
      if (exec === null) {
        const one = bestOfAll(w, me, { kind: 'cLevel', companyId: mine, area }, 'pay').find(({ person }) => !had.has(person.id));
        const before = one === undefined ? 0 : thinks(w, me, one.person.id);
        if (one === undefined || !done(w, { c: 'hireExec', companyId: mine, area, personId: one.person.id, payM: one.payM })) continue;
        had.add(one.person.id);
        inside.set(one.person.id, { since: week, before });
        tell.done('hired');
        continue;
      }
      const { id } = exec.person, one = inside.get(id);
      if (!turns || one === undefined || week - one.since < STAYS || !done(w, { c: 'dismissExec', companyId: mine, area })) continue;
      const after = thinks(w, me, id);
      tell.done('sent away');
      tell.done(after > one.before + CLEARLY ? 'they think better of them' : after < one.before - CLEARLY ? 'they think worse of them' : 'they think as before');
    }
  };
};
