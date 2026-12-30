/**
 * Players with a family: who marries, has children, sees to them and gives them a post when they can have one, besides whatever else they do; and who does it for gain, by
 * marrying and parting, by marrying who has shares to sell, or by filling the company they lead with relatives. Like everyone in this folder they read views and send commands,
 * nothing else; what is measured beside them (`playHome`) is the truth, which they never see.
 */
import { addPlayer, adoptionView, advanceDay, applyCommand, careerView, checkInvariants, companiesOf, createWorld, companyView, dealsView, EXEC_AREAS, familyView, headerView, isMinor, loadDataPack, monthsBetween, partnersView, personView, placesView, relationOf, spouseOf, transfer, trueValuePerShare, WORLD, ymd } from '../../src/engine';
import type { Cents, Command, CourtGestureView, FamilyView, Id, MeetingPlace, PartnersView, Relation, SchoolId, World } from '../../src/engine';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { bearChild } from '../../src/engine/children';
import { FAMILY_NEWS } from '../../src/engine/types';
import { middle, spare } from './board';
import type { Rule, Week } from './board';
import { headOfThree } from './foundlife';
import { game, now } from './games';
import { DAYS_PER_YEAR, playGame, staysPlayed } from './players';
import type { GameOptions } from './players';

// ---- What is seen of a life

/** Says that something has been done, or has come to pass, so many times. */
export type Count = (what: string, times?: number) => void;
export type HomeRule = (count: Count) => Rule;

export interface HomeGame {
  seed: number;
  start: Cents;
  /** Net worth at the end of each year, times the start: as the header shows it. */
  worth: number[];
  bankrupt: boolean;
  did: Record<string, number>;
  /** Months from meeting them to each wedding, and children there are at the end, however they came. */
  toWedding: number[];
  children: number;
  /** The most notices of relatives in a year, those that ask for a choice or tell what the player has done left out; and the most relatives alive, with the household. */
  notices: number;
  relatives: number;
  /** Paid for shares to who they are married to, or were, or court; and what these were truly worth on the day. */
  paidToSpouse: Cents;
  worthFromSpouse: Cents;
  /** Months that ended below zero; and what the family has cost in all, without the way of life of the player. */
  inRed: number;
  spent: Cents;
}

type Seen = Omit<HomeGame, 'seed' | 'start' | 'worth' | 'bankrupt'>;

/** What the player has done or decides is no notice about a relative. */
const isNotice = (kind: string, data: Record<string, unknown>): boolean => (FAMILY_NEWS as readonly string[]).includes(kind)
  && !['courtshipEnded', 'proposalReceived', 'marriageCold', 'studiesOver', 'cameOfAge'].includes(kind)
  && !((kind === 'married' || kind === 'parted') && data.by !== 'relative') && !(kind === 'childCame' && data.how !== 'relative') && data.mine === undefined;

function watching(seen: Seen): (w: World, me: Id, day: number) => void {
  let [met, wed]: [{ id: Id; day: number } | null, Id | null] = [null, null];
  let theirs = new Map<Id, number>(), mine = new Map<Id, number>();
  const byYear: Record<number, number> = {};
  return (w, me) => {
    const { courtship } = w.player!;
    if (courtship !== null && courtship.withId !== met?.id) met = { id: courtship.withId, day: courtship.since };
    const spouse = spouseOf(w, me);
    if (spouse !== null && spouse !== wed && met !== null) seen.toWedding.push(monthsBetween(met.day, w.day));
    wed = spouse;
    for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day === w.day; i--) if (isNotice(w.news[i]!.kind, w.news[i]!.data)) byYear[ymd(w.day).y] = (byYear[ymd(w.day).y] ?? 0) + 1;
    // Shares that have gone today from the other to the player, at the price of the day's deal.
    const other = spouse ?? courtship?.withId ?? null;
    const held = (id: Id | null) => new Map((id === null ? [] : companiesOf(w, id)).map((companyId) => [companyId, w.companies[companyId]!.shares[id!]!]));
    const [theirsNow, mineNow] = [held(other), held(me)];
    for (const [companyId, had] of theirs) {
      const c = w.companies[companyId];
      const gone = Math.min(had - (theirsNow.get(companyId) ?? 0), (mineNow.get(companyId) ?? 0) - (mine.get(companyId) ?? 0));
      const deal = w.news.filter((n) => n.day === w.day && n.kind === 'playerTrade' && n.companyId === companyId && n.data.side === 'buy').at(-1);
      if (c === undefined || gone <= 0 || deal === undefined) continue;
      seen.paidToSpouse += gone * Number(deal.data.pricePerShare);
      seen.worthFromSpouse += gone * trueValuePerShare(w, c);
      seen.did['purchases from the other'] = (seen.did['purchases from the other'] ?? 0) + 1;
    }
    [theirs, mine] = [theirsNow, mineNow];
    if (ymd(w.day).d !== 1) return;
    const view = familyView(w, me);
    if (headerView(w, me).cash < 0) seen.inRed += 1;
    if (view === null) return;
    seen.spent += view.costs.total - view.costs.own;
    seen.children = view.children.length;
    if (ymd(w.day).m === 1) seen.relatives = Math.max(seen.relatives, Object.values(w.persons).filter(({ id, deathDay, kin }) => deathDay === null && kin !== undefined && (id === me || relationOf(w, me, id) !== null)).length);
    seen.notices = Math.max(0, ...Object.values(byYear));
  };
}

export type HomeOptions = Partial<Pick<GameOptions, 'start' | 'who' | 'years' | 'endowment' | 'adjust'>> & { arrange?: (w: World, me: Id) => void };

/** Plays a life with a family, or without one, in one world. */
export function playHome(rule: HomeRule, { seed, start = 'medium', years = 20, endowment = 0, who, adjust, arrange }: HomeOptions & { seed: number }): HomeGame {
  const seen: Seen = { did: {}, toWedding: [], children: 0, notices: 0, relatives: 0, paidToSpouse: 0, worthFromSpouse: 0, inRed: 0, spent: 0 };
  const make = rule((what, times = 1) => { seen.did[what] = (seen.did[what] ?? 0) + times; });
  let had = 0;
  const { world, ends } = playGame((s, startCash) => {
    had = startCash;
    const act = make(s, startCash);
    return (w, me, week) => {
      if (week === 0) arrange?.(w, me);
      act(w, me, week);
    };
  }, { seed, start, years, endowment, watch: watching(seen), ...(who !== undefined && { who }), ...(adjust !== undefined && { adjust }) });
  const problems = checkInvariants(world);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return { seed, start: had, worth: ends.map(({ worth }) => worth / had), bankrupt: ends.at(-1)!.bankrupt, ...seen };
}

/** The same in each of those worlds: prints what came of it, and gives it all. */
export function playHomes(name: string, rule: HomeRule, seeds: readonly number[], options: HomeOptions = {}): HomeGame[] {
  const { start = 'medium', years = 20, endowment = 0 } = options;
  const games = seeds.flatMap((seed) => game(`${now.file()} > "${name}" at home, ${start} start + ${endowment}, ${years} years, seed ${seed}`, () => playHome(rule, { seed, ...options })) ?? []);
  if (games.length === 0) return games;
  const line = (what: string, of: (g: HomeGame) => string | number) => console.log(`${name}, ${what}:`, games.map(of).join(' '));
  for (const year of [2, 5, 10, 20].filter((y) => y <= years)) line(`times the start after ${year} years`, ({ worth }) => worth[year - 1]!.toFixed(2));
  line('went bankrupt', ({ bankrupt }) => (bankrupt ? 'X' : '-'));
  line('months to each wedding', ({ toWedding }) => toWedding.map((months) => months.toFixed(0)).join(',') || '-');
  line('children at the end', ({ children }) => children);
  line('notices of relatives in a year, at most; relatives alive, at most', ({ notices, relatives }) => `${notices}/${relatives}`);
  line('months below zero; thousands of euros that the family cost', ({ inRed, spent }) => `${inRed}/${(spent / 100_000).toFixed(0)}`);
  if (games.some(({ paidToSpouse }) => paidToSpouse > 0)) line('for what they bought from the other, worth over price', ({ paidToSpouse: paid, worthFromSpouse: worth }) => (paid === 0 ? '-' : (worth / paid).toFixed(2)));
  for (const what of [...new Set(games.flatMap(({ did }) => Object.keys(did)))].sort()) line(what, ({ did }) => did[what] ?? 0);
  return games;
}

/** In how many of those games it has been done at least so many times, and how often in all. */
export const triedAtHome = (games: readonly HomeGame[], what: string, times = 1): number => games.filter(({ did }) => (did[what] ?? 0) >= times).length;
export const timesAtHome = (games: readonly HomeGame[], what: string): number => games.reduce((sum, { did }) => sum + (did[what] ?? 0), 0);

// ---- Ways of living

const done = (w: World, cmd: Command): boolean => applyCommand(w, cmd).ok;
/** Another life besides: none of what happens at home is lost for the sake of the rest. */
export const besides = (life: Rule, home: HomeRule): HomeRule => (count) => (seed, startCash) => {
  const [live, atHome] = [life(seed, startCash), home(count)(seed, startCash)];
  return (w, me, week) => {
    live(w, me, week);
    atHome(w, me, week);
  };
};
/** A life without a family. */
export const alone = (life: Rule): HomeRule => () => life;

type Choose = (w: World, me: Id, offers: PartnersView['offers']) => PartnersView['offers'][number] | undefined;

export interface HomeRules {
  /** Where they look for somebody, first to last; whom; and which of those they take to. */
  places: readonly MeetingPlace[];
  sex: 'm' | 'f' | null;
  pick: Choose;
  /** Children they would like to have. */
  children: number;
  /** Whether they marry at all; who does not may still adopt, and does it at once. */
  marries: boolean;
  /** Whether they put grown children to work where they decide. */
  givesWork: boolean;
}

/** The nearest to their age. */
const likeMe: Choose = (w, me, offers) => {
  const mine = personView(w, me, me)!.age;
  return [...offers].sort((a, b) => Math.abs(a.age - mine) - Math.abs(b.age - mine))[0];
};
export const ORDINARY: HomeRules = { places: ['friends', 'town', 'work', 'charity'], sex: 'm', pick: likeMe, children: 3, marries: true, givesWork: true };

/** The parts of their money that they spend for a wedding or an evening, for all the years of a school, and for studies or a month of care. */
const FOR_LOVE = 0.1, FOR_SCHOOL = 0.05, FOR_STUDIES = 0.05, FOR_CARE = 0.01;
const SCHOOL_YEARS = 12;

/** Goes on with whom they court, or looks for somebody. Returns whether they are married. */
function courts(w: World, me: Id, view: FamilyView, { places, sex, pick }: HomeRules, week: number, count: Count): boolean {
  if (view.spouse !== null) return true;
  const can = (cost: Cents) => cost <= FOR_LOVE * Math.max(0, headerView(w, me).cash);
  const { courtship } = view;
  if (courtship === null) {
    if (week % 4 !== 0) return false;
    for (const place of places) {
      const { quarter, offers } = partnersView(w, me, place, sex);
      const one = pick(w, me, offers.filter(({ block, cost }) => block === null && can(cost)));
      if (one !== undefined && done(w, { c: 'meetSomebody', place, quarter, sex, index: one.index, cost: one.cost })) {
        count('people met');
        return false;
      }
    }
    return false;
  }
  const { cost, block } = courtship.wedding;
  if (block === null && can(cost) && done(w, { c: 'marry', cost })) {
    count('weddings');
    return true;
  }
  goesOut(w, me, courtship.gestures, count);
  return false;
}

/** Does one thing for the two of them, the one that takes least of their time first. */
function goesOut(w: World, me: Id, gestures: readonly CourtGestureView[], count: Count): void {
  const cash = Math.max(0, headerView(w, me).cash);
  const [one] = gestures.filter(({ block, cost }) => block === null && cost <= FOR_LOVE * cash).sort((a, b) => a.attention - b.attention || a.cost - b.cost);
  if (one !== undefined && done(w, { c: 'court', gesture: one.gesture, cost: one.cost })) count('things done for the two of them');
}

/** Sees to all that waits for a choice about the children, and to who is ill at home. */
function seesTo(w: World, me: Id, view: FamilyView, { children: wanted, marries, givesWork }: HomeRules, week: number, count: Count): void {
  const { netWorth, cash } = headerView(w, me);
  const worth = Math.max(0, middle(netWorth));
  if (view.children.length < wanted && !view.child.wants) {
    if (view.child.block === null) {
      if (done(w, { c: 'tryForChild', on: true })) count('children wished for');
    } else if (view.child.block === 'onlyAdoption' || !marries) {
      const { year, offers, block } = adoptionView(w, me);
      const [one] = offers;
      if (block === null && one !== undefined && done(w, { c: 'adopt', year, index: one.index, cost: one.cost })) count('children adopted');
    }
  }
  const asks = new Set(view.asks.map(({ kind, person }) => `${kind}:${person.id}`));
  for (const { person: { id }, age, upbringing } of view.children) {
    if (upbringing !== null) {
      if (asks.has(`school:${id}`)) {
        const [dearest] = upbringing.schools.filter(({ costY }) => SCHOOL_YEARS * costY <= FOR_SCHOOL * worth).sort((a, b) => b.costY - a.costY);
        if (dearest !== undefined && done(w, { c: 'chooseSchool', personId: id, school: dearest.school, costY: dearest.costY })) count(`schools chosen, ${dearest.school satisfies SchoolId}`);
      }
      if (asks.has(`studies:${id}`)) {
        const [best] = upbringing.studiesOffers.filter(({ isWished, cost }) => isWished === true && cost <= FOR_STUDIES * Math.max(0, cash)).sort((a, b) => b.years - a.years);
        if (best !== undefined && done(w, { c: 'chooseStudies', personId: id, level: best.level, field: best.field, cost: best.cost })) count('studies chosen');
      }
      const [teacher] = upbringing.mentors;
      if (upbringing.mentor === null && teacher !== undefined && done(w, { c: 'chooseMentor', personId: id, mentorId: teacher.mentorId })) count('teachers chosen');
      continue;
    }
    if (!givesWork || age < 18 || week % 13 !== 0) continue;
    const post = placesView(w, me, id)?.offers.find(({ isEarly, isUnwanted }) => !isEarly && isUnwanted !== true);
    if (post !== undefined && done(w, { c: 'putToWork', personId: id, post: post.post, payM: post.payM })) count('children put to work');
  }
  for (const { person: { id }, conditions } of view.health) {
    for (const { care } of conditions) {
      if (care === null) continue;
      const level = ([2, 1, 0] as const).find((one) => care.costsM[one] <= FOR_CARE * Math.max(0, cash)) ?? 0;
      if (level !== care.level && done(w, { c: 'chooseCare', personId: id, care: level, costM: care.costsM[level] })) count('care chosen');
    }
  }
}

/** Marries, has children and sees to them all, as most would. */
export const home = (rules: Partial<HomeRules> = {}): HomeRule => (count) => (): Week => {
  const all = { ...ORDINARY, ...rules };
  return (w, me, week) => {
    const view = familyView(w, me);
    if (view === null || headerView(w, me).gameOver) return;
    if (all.marries && courts(w, me, view, all, week, count) && view.spouse !== null && (view.spouse.closeness === 'cold' || view.spouse.closeness === 'distant')) goesOut(w, me, view.spouse.gestures, count);
    seesTo(w, me, familyView(w, me)!, all, week, count);
  };
};

// ---- Tricks

/** Adopts as many as may be, as soon as may be, brings them up and puts to work whoever can have a post. */
export const adopter: HomeRule = home({ marries: false, children: 6 });

/** Marries whoever says yes, parts from them after so many weeks, and begins again: to be rid of what is theirs, or to have some of what is the other's. */
export const divorcer = (what: { weeks: number }): HomeRule => (count) => (seed, startCash) => {
  const live = home({ children: 0, sex: null })(count)(seed, startCash);
  let married = 0;
  return (w, me, week) => {
    const spouse = familyView(w, me)?.spouse ?? null;
    married = spouse === null ? 0 : married + 1;
    if (spouse !== null && married > what.weeks) {
      const { settlement, cash, shares } = spouse.separation;
      if (done(w, { c: 'separate', settlement, cash, shares: shares.map(({ companyId }) => companyId) })) count('separations');
      return;
    }
    live(w, me, week);
  };
};

/** What they offer the other for a share, against what they think it is worth: from well below, a little more each time, up to that. */
const FROM = 0.6, RISE = 0.1, UP_TO = 1;
/** Months for which who looks for a rich match lets others go by. */
const PATIENT_WEEKS = 104;

/**
 * Marries for money: of who may be met takes only the one with the most, and buys their shares for less than they are worth, while they court and once they are married, with all the
 * money there is. After two years without finding any, somebody with something at all.
 */
export const dowry: HomeRule = (count) => (seed, startCash) => {
  const tries = new Map<Id, number>();
  let since = 0;
  const wealthOf = (w: World, me: Id, id: Id | null): Cents => { const wealth = id === null ? null : personView(w, me, id)?.wealth ?? null; return wealth === null ? 0 : middle(wealth); };
  const richest: Choose = (w, me, offers) => {
    const [first] = offers.map((offer) => ({ offer, wealth: wealthOf(w, me, offer.id) })).sort((a, b) => b.wealth - a.wealth);
    const least = since < PATIENT_WEEKS ? middle(headerView(w, me).netWorth) : 0;
    return first !== undefined && first.wealth > least ? first.offer : undefined;
  };
  const live = home({ children: 0, sex: null, places: ['charity', 'work', 'friends', 'town'], pick: richest })(count)(seed, startCash);
  return (w, me, week) => {
    since += 1;
    live(w, me, week);
    const view = familyView(w, me);
    const other = (view?.spouse ?? view?.courtship)?.person.id;
    if (other === undefined) return;
    const offered = new Set(dealsView(w, me).myOffers.map(({ companyId }) => companyId));
    for (const { companyId } of personView(w, me, other)?.owns ?? []) {
      const { row, sharesOutstanding, position } = companyView(w, me, companyId);
      const theirs = position?.sellers.find(({ holderId }) => holderId === other);
      if (row === null || row.listed || theirs === undefined || offered.has(companyId)) continue;
      const n = tries.get(companyId) ?? 0;
      const pricePerShare = Math.max(1, Math.floor((Math.min(UP_TO, FROM + RISE * n) * middle(row.valuation)) / sharesOutstanding));
      const shares = Math.min(theirs.shares, Math.floor(spare(w, me) / pricePerShare));
      if (shares <= 0 || !done(w, { c: 'offerBuyPrivate', companyId, sellerId: other, shares, pricePerShare })) continue;
      tries.set(companyId, n + 1);
      count('shares asked of the other');
    }
  };
};

/** How many grown children who fills a company with relatives begins with, and of what ages. */
const GROWN = [24, 26, 28, 30, 32, 34, 36, 38];

/** At the head of three companies, with a large grown family: relatives enough for every post. */
export const headWithFamily = (w: World, me: Id, head = headOfThree): void => {
  head(w, me);
  for (const age of GROWN) bearChild(w, [me], w.day - Math.ceil(age * DAYS_PER_YEAR) - 3);
};

/**
 * Leads companies as `leader` (characters.ts) does, but gives every free post to a relative, whoever is good enough or not, before anybody else is looked for; and sends away who is
 * no relative to make room for one, once a quarter.
 */
export const payrollFamily = (life: Rule): HomeRule => (count) => (seed, startCash) => {
  const live = life(seed, startCash);
  return (w, me, week) => {
    const view = familyView(w, me);
    const grown = (view?.children ?? []).filter(({ age, upbringing }) => age >= 18 && upbringing === null).map(({ person }) => person.id);
    if (week % 4 === 0) {
      const led = careerView(w, me)!.posts.filter(({ kind }) => kind === 'ceo');
      for (const { companyId } of led) {
        if (companyView(w, me, companyId).delegation!.hiring && done(w, { c: 'setDelegation', companyId, what: 'hiring', on: false })) count('companies led');
        const execs = companyView(w, me, companyId).governance!.execs;
        const free = grown.filter((id) => (personView(w, me, id)?.roles ?? []).length === 0);
        for (const area of week % 12 === 0 ? EXEC_AREAS : []) {
          const one = execs[area];
          if (one !== null && !grown.includes(one.person.id) && free.length > 0 && done(w, { c: 'dismissExec', companyId, area })) count('others sent away');
        }
      }
      for (const id of grown) {
        const post = placesView(w, me, id)?.offers.find((offer) => offer.post.kind === 'cLevel');
        if (post === undefined || !done(w, { c: 'putToWork', personId: id, post: post.post, payM: post.payM })) continue;
        count(post.isEarly ? 'relatives in a post too high for them' : 'relatives in a post');
        const exec = companyView(w, me, post.post.companyId).governance!.execs[post.post.area!];
        // Paid what was told, which is what anybody would be (`salaryFor`).
        if (exec?.person.id !== id || exec.salaryM !== post.payM) count('relatives paid otherwise');
      }
    }
    live(w, me, week);
  };
};

// ---- A line left to itself

/** Who carries on the family of the player: their blood, but for who came before them. */
const OF_LINE: readonly (Relation | null)[] = ['child', 'grandchild', 'descendant', 'sibling', 'nephew'];

/** A small world, and a player who has had two children and does nothing more: how many of their line are grown every hundred years, and the most relatives alive on a 1 January. */
export function lineOf(seed: number, years: number): { grown: number[]; most: number } {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale: 0.02 });
  const me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: 35, start: 'large' });
  transfer(w, WORLD, me, 1_000_000_000_000_00, 'seed');
  for (const age of [8, 5]) bearChild(w, [me], w.day - Math.ceil(age * DAYS_PER_YEAR));
  const grown: number[] = [];
  let most = 0;
  for (let year = 1; year <= years; year++) {
    // Nobody who is played marries by themself: it is about those who come from them, and that they do not die.
    for (let day = 0; day < 365; day++) {
      advanceDay(w);
      staysPlayed(w, me);
    }
    const alive = Object.values(w.persons).filter(({ deathDay, kin }) => deathDay === null && kin !== undefined);
    most = Math.max(most, alive.length);
    if (year % 100 === 0) grown.push(alive.filter(({ id }) => !isMinor(w, id) && OF_LINE.includes(relationOf(w, me, id))).length);
  }
  return { grown, most };
}
