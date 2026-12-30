/**
 * Players for whom what is said of people is a tool: who buys once somebody has been criticised and sells when it has passed; who treats people badly and stays out of sight while they do; who sends away a face as soon as it is talked
 * about badly; who goes through every door that being known opens; and lives as anybody lives them, to hear how often anything is said of them. They read views and send commands, nothing else, but for `hears`, which looks at the log of the
 * world to say whether what was said had happened.
 */
import { careerView, companiesView, companyFacesView, companyView, decisionsView, EXEC_AREAS, headerView, newsView, portfolioView, publicLifeView } from '../../src/engine';
import type { CompanyRow, Day, Id, World } from '../../src/engine';
import type { AnswerHow, NewsKind, Presence, PublicFactKind } from '../../src/engine/types';
import { buy, center, middle, sell, spare, voteAll } from './board';
import { besides as withHome, dowry } from './family';
import type { FounderRule, Tell } from './founders';
import { ledBy } from './founders';
import { besides, lendsFace } from './publicPlay';
import type { Shown } from './publicPlay';
import { sensibly } from './relations';
import { done } from './work';

type Life = (w: World, me: Id, week: number) => void;
const A_YEAR = 52, HALF_A_YEAR = 26;

// ---- What is said, and whether it is so

/** The entry of the log that says each of the things that may be said of who is played; of too high a pay, the accounts. */
const SAYS: Record<PublicFactKind, readonly NewsKind[]> = {
  dismissal: ['execLeft'], bankruptcy: ['bankrupt'], ruinedPartners: ['bankrupt'], highPay: [], feud: ['feudBegun'], separation: ['parted'], tooHigh: ['execHired', 'ceoChanged'],
};
export const SAID = 'said of them', UNTRUE = 'said of them, and not in the log', YEARS_SHOWN = 'years in which they could be talked about', FACES_SAID = 'said of a face of theirs';
/** Counts how often something is said of them, and of what; of a face of theirs; and for how many years they showed themself and were known by a star or more. */
export const hears = (tell: Tell): Life => {
  let read: Day | null = null;
  return (w, me, week) => {
    const since = read;
    read = w.day;
    for (let i = w.news.length - 1; since !== null && i >= 0 && w.news[i]!.day > since; i--) {
      const { kind, personId, data } = w.news[i]!;
      if (kind !== 'publicTalk') continue;
      if (data.who !== undefined) {
        if (data.face === 1) tell.done(FACES_SAID);
        continue;
      }
      if (personId !== me) continue;
      const fact = data.fact as PublicFactKind, says = SAYS[fact];
      tell.done(SAID);
      tell.done(`${SAID}: ${fact}`);
      if (data.beyond === 1) tell.done(`${SAID}: more than true`);
      if (says.length > 0 && !w.news.some((one) => says.includes(one.kind) && one.day <= w.day && one.day > w.day - 373 && (one.concernsPlayer || one.personId === me))) tell.done(UNTRUE);
      if (fact === 'highPay' && !Object.values(w.companies).some((c) => c.ceoId === me && c.name === data.name)) tell.done(UNTRUE);
    }
    if (week % A_YEAR === 0 && (publicLifeView(w, me)?.popularity ?? 0) >= 1 && w.player!.publicLife.presence !== 'reserved') tell.done(YEARS_SHOWN);
  };
};

// ---- How they answer

/** To what is said of them, always so; it is answered before the rest of their life. */
export const answers = (how: AnswerHow) => (tell: Tell): Life => (w, me) => {
  for (const { id, options } of decisionsView(w, me).life) {
    const one = options.find(({ answer }) => answer?.how === how);
    if (one !== undefined && done(w, { c: 'answerLife', cardId: id, option: one.option })) tell.done(`answered: ${how}`);
  }
};

// ---- Who trades on it

/** So much of what they have goes in each, in so many at once at most, for as long as what is said of somebody is felt. */
const PART = 0.1, HELD = 10, KEPT = HALF_A_YEAR;
const TRADES = 'bought once somebody had been talked about';
/** The listed companies of the same sector, those worth as much first: of which nobody has said anything. */
const likeIt = (w: World, me: Id, { id, sectorId, valuation }: CompanyRow, butNot: ReadonlySet<Id>): CompanyRow | undefined =>
  companiesView(w, me, { listed: true, sectorIds: [sectorId] }, { by: 'valuation', dir: 'desc' }, 0, 400).rows.filter((one) => one.id !== id && !butNot.has(one.id))
    .sort((a, b) => Math.abs(Math.log(middle(a.valuation) / middle(valuation))) - Math.abs(Math.log(middle(b.valuation) / middle(valuation))))[0];

/** Buys the shares of a listed company once whoever leads it has been criticised, and sells them half a year later; or, `like`, at the same moment and for as long, of one as large of which nothing has been said. */
export const tradesOnOthers = (which: 'talked' | 'like') => (tell: Tell): Life => {
  const held = new Map<Id, number>();
  let read = '';
  return (w, me, week) => {
    for (const { companyId } of portfolioView(w, me)) if (week - (held.get(companyId) ?? week) >= KEPT) sell(w, me, companyId, 0);
    const mine = new Set(portfolioView(w, me).map(({ companyId }) => companyId));
    for (const [id, since] of held) if (week > since && !mine.has(id)) held.delete(id);
    const { rows } = newsView(w, me, 0, 30, false, ['publicTalk']), last = read;
    read = headerView(w, me).dateIso;
    if (last === '') return;
    const talked = new Set(rows.flatMap(({ data, companyId }) => (data.who !== undefined && companyId !== null ? [companyId] : [])));
    for (const { dateIso, data, companyId } of rows) {
      if (dateIso <= last || data.who === undefined || companyId === null || held.size >= HELD) continue;
      const said = companyView(w, me, companyId);
      if (said.status !== 'live' || !said.row!.listed) continue;
      const row = which === 'talked' ? said.row! : likeIt(w, me, said.row!, talked);
      if (row === undefined || held.has(row.id)) continue;
      if (buy(w, companyView(w, me, row.id), Math.min(spare(w, me), PART * middle(headerView(w, me).netWorth))) <= 0) continue;
      held.set(row.id, week);
      tell.done(TRADES);
    }
  };
};

const ledIds = (w: World, me: Id): Id[] => careerView(w, me)!.posts.filter(({ kind, companyId }) => kind === 'ceo' && w.companies[companyId]?.holding === undefined).map(({ companyId }) => companyId);
/** Gives people something to say: every so many weeks sends away the weakest executive of the first company they lead, or of `all`. */
export const treatsBadly = ({ every, all, when = () => true }: { every: number; all?: true; when?: (week: number) => boolean }) => (tell: Tell): Life => (w, me, week) => {
  if (week % every !== 0 || !when(week)) return;
  const led = ledIds(w, me);
  for (const companyId of all === true ? led : led.slice(0, 1)) {
    const execs = companyView(w, me, companyId).governance?.execs;
    const [worst] = execs === undefined ? [] : EXEC_AREAS.flatMap((area) => (execs[area] === null ? [] : [{ area, stars: center(execs[area]!.ability.range) }])).sort((a, b) => a.stars - b.stars);
    if (worst !== undefined && done(w, { c: 'dismissExec', companyId, area: worst.area })) tell.done('sent away');
  }
};
/** Whenever something is said of them, or of a face of theirs, tries at once to sell their shares of the companies they lead, and to buy more of them: before the accounts say it nothing may go through. */
export const TOO_SOON = 'traded before the accounts';
export const tradesOnOwn = (tell: Tell): Life => {
  let read: Day | null = null;
  return (w, me) => {
    const since = read;
    read = w.day;
    if (since === null) return;
    // Of this very quarter: from the next accounts on they know no more than anybody.
    const quarter = Math.floor((Number(headerView(w, me).dateIso.slice(5, 7)) - 1) / 3), from = `${headerView(w, me).dateIso.slice(0, 5)}${String(3 * quarter + 1).padStart(2, '0')}-01`;
    if (!newsView(w, me, 0, 40, true, ['publicTalk']).rows.some(({ dateIso, personId, data }) => dateIso >= from && personId === me && data.who === undefined)) return;
    for (const companyId of ledIds(w, me)) {
      if (!companyView(w, me, companyId).row!.listed) continue;
      tell.done('trades tried before the accounts');
      for (const side of ['buy', 'sell'] as const) if (done(w, { c: 'tradeListed', companyId, side, shares: 1 })) tell.done(TOO_SOON);
    }
  };
};

// ---- Who stays out of sight

/** `behaves`: shows themself all along; `hides`: a year in the public eye, and then two in private, in the first of which they do what would be talked about; `private`: all along. */
export type Hides = 'open' | 'hides' | 'private';
const CYCLE = 3 * A_YEAR;
/** Weeks of each cycle in which people are treated badly: once they have been private for the months in which it is still talked about, and long enough before they come back for it to be forgotten. */
const isTime = (week: number): boolean => { const at = week % CYCLE; return at >= A_YEAR + HALF_A_YEAR + 2 && at < 2 * A_YEAR - 6; };
export const shield = (how: Hides): ((tell: Tell) => Life) => (tell) => {
  const [bad, listens] = [treatsBadly({ every: 4, all: true, when: isTime })(tell), hears(tell)];
  return (w, me, week) => {
    const presence: Presence = how === 'private' ? 'reserved' : how === 'open' || week % CYCLE < A_YEAR ? 'bold' : 'reserved', now = publicLifeView(w, me)!;
    if (now.presence !== presence && now.changesIso === null && done(w, { c: 'setProfile', presence, care: 'self' })) tell.done('presence changed');
    // What brings something to who is known: their own face, for nothing, in the companies they lead.
    if (presence === 'bold') for (const companyId of ledIds(w, me)) if (companyFacesView(w, me, companyId)?.own != null) done(w, { c: 'signFace', companyId, personId: me, feeM: 0 });
    bad(w, me, week);
    listens(w, me, week);
  };
};

// ---- Who leaves a face at once

/** Once somebody in the advertising of a company they lead has been talked about badly, ends the contract that same week; the others wait until its year is over. */
export const leavesAtOnce = (does: boolean) => (tell: Tell): Life => (w, me) => {
  for (const companyId of ledIds(w, me)) {
    for (const { who, isThere, loss } of companyFacesView(w, me, companyId)?.said ?? []) {
      if (who === null || !isThere || loss === null) continue;
      tell.done('weeks with a face talked about');
      if (does && done(w, { c: 'leaveFace', companyId, personId: who.id })) tell.done('contracts ended for what was said');
    }
  }
};

// ---- Every door

/** Goes wherever they are invited, for whom they may meet there. */
const goesOut = (tell: Tell): Life => (w, me) => {
  for (const card of decisionsView(w, me).life) {
    if (card.theme !== 'public' || card.offer !== undefined) continue;
    const { options } = w.pack.lifeEvents.find(({ id }) => id === card.defId)!;
    const met = card.options.find(({ option, block }) => block === null && options[option]!.good.some(({ k }) => k === 'meets')) ?? card.options.find(({ option, block }) => block === null && options[option]!.good.some(({ k }) => k === 'popularity' || k === 'followers'));
    if (met !== undefined && done(w, { c: 'answerLife', cardId: card.id, option: met.option })) tell.done('invitations taken');
  }
};
/** Founds a company led by the best of all who would come, once they have had time to be known; marries for money; and, if they show themself, takes every invitation. With what is paid for their face left out: it is income as any other. */
export const everyDoor = ({ isShown, waits }: { isShown: boolean; waits: number }): FounderRule => {
  const life: FounderRule = (tell) => (seed, cash) => withHome(ledBy('anybody', { waits })(tell), dowry)((what, times = 1) => { for (let i = 0; i < times; i++) tell.done(what); })(seed, cash);
  return isShown ? besides(besides(life, goesOut), lendsFace({ passes: true, themself: true })) : life;
};

// ---- Lives

/** Any life, and besides it they show themself so much, take what is offered for their face, answer what is said with sense, and hear it. */
export const shown = (life: FounderRule, how: Shown = {}): FounderRule => besides(besides(besides(life, lendsFace({ themself: true, ...how })), answersSensibly), hears);
/** What the page says will most likely go well, of the answers to what is said of them; if none, nothing. */
const answersSensibly = (tell: Tell): Life => (w, me) => {
  for (const card of decisionsView(w, me).life) {
    if (!card.options.some(({ answer }) => answer !== undefined)) continue;
    if (done(w, { c: 'answerLife', cardId: card.id, option: sensibly(w, card) })) tell.done('answers given');
  }
};
/** Does as little as may be, and votes against losing what they have. */
export const still: FounderRule = () => () => (w, me) => voteAll(w, me, ['replaceCeo', 'acquisition', 'seekSale', 'liquidation']);
