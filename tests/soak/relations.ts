/**
 * Players who make a trick of knowing people: who courts everybody to have more of everything; who makes friends of shareholders to buy from
 * them; who courts the directors before asking them for something; who lends to all; who answers each event of life for the same gain; who
 * quarrels to make peace; who goes from teacher to teacher; who courts the people of their rivals; who ill-treats everybody. And who
 * lives with some sense, or cares for nobody. Like everyone in this folder they read views and send commands, nothing else.
 */
import {
  careerView, companiesView, companyView, dealsView, decisionsView, EXEC_AREAS, headerView, newsView, peopleView, personView, portfolioView,
} from '../../src/engine';
import type { Ability, CompanyView, GestureKind, Id, LifeCardView, LifeEffect, LifeOptionView, NewsView, World } from '../../src/engine';
import { buy, center, middle, sell, spare, voteAll } from './board';
import type { FounderRule, Tell } from './founders';
import { careful } from './players';
import { answerCards, bestLooking, done, hireTheBest, oneJob, safest, together } from './work';
import type { Picks } from './work';

type People = ReturnType<typeof peopleView>['rows'];
/** Whom they know, those who think best of them first. */
export const known = (w: World, me: Id): People => peopleView(w, me, 'all', 'opinion', 0, 400).rows;
/** The last of them, those who think worst: after some years they know more people than one page holds. */
function leastFond(w: World, me: Id, howMany: number): People {
  const { total } = peopleView(w, me, 'all', 'opinion', 0, 0);
  return peopleView(w, me, 'all', 'opinion', Math.max(0, total - howMany), howMany).rows;
}

// ---- What they ask of people

/** The answer to what was asked of that person last. */
const answerOf = (w: World, me: Id, personId: Id): NewsView | undefined =>
  newsView(w, me, 0, 10, true, ['approached']).rows.find((row) => row.personId === personId);

/** What came of asking: they said yes or no; it may not be asked of them today; or nothing more may be asked of anybody this month. */
type Asked = 'yes' | 'no' | 'not now' | 'enough';

/** The month in which nothing more could be asked of anybody, so as not to look at everybody's card again every week. */
const closed = new WeakMap<World, string>();
const monthOf = (w: World, me: Id) => headerView(w, me).dateIso.slice(0, 7);
const isMonthOver = (w: World, me: Id) => closed.get(w) === monthOf(w, me);

/** Asks that of somebody, if it may be asked today. */
export function ask(w: World, me: Id, personId: Id, how: GestureKind, tell: Tell, ability?: Ability): Asked {
  if (isMonthOver(w, me)) return 'enough';
  const all = personView(w, me, personId)?.gestures ?? [];
  const may = all.find((one) => one.how === how && one.block === null && (ability === undefined || one.ability === ability));
  if (may === undefined) {
    if (!all.some(({ block }) => block === 'enoughThisMonth')) return 'not now';
    closed.set(w, monthOf(w, me));
    return 'enough';
  }
  if (!done(w, { c: 'approach', personId, how, ability: may.ability, via: may.via?.id ?? null, cost: may.cost })) return 'not now';
  const isYes = answerOf(w, me, personId)?.data.result === 'yes';
  tell.done(`asked for ${how}`);
  if (isYes) tell.done(`had ${how}`);
  return isYes ? 'yes' : 'no';
}

/** So many of them are looked at each time: beyond these it is hardly worth it, and takes long. */
const LOOKED_AT = 25;
/** Asks for the time of the first of them who may be asked, as many as the month allows. */
function spendTime(w: World, me: Id, whom: readonly Id[], tell: Tell, howMany = Infinity): void {
  let left = howMany;
  for (const id of whom.slice(0, LOOKED_AT)) {
    const answer = left <= 0 ? 'enough' : ask(w, me, id, 'time', tell);
    if (answer === 'enough') return;
    if (answer !== 'not now') left -= 1;
  }
}

/** How well somebody must think of them, at least, for it to be worth asking for lessons. */
const WOULD_TEACH = 25;
/** Asks for lessons of the first who may give any, better in something they have not learnt so. */
function findTeacher(w: World, me: Id, tell: Tell, learnt: ReadonlySet<Ability> = new Set()): void {
  if (isMonthOver(w, me)) return;
  for (const { person, opinion } of known(w, me).slice(0, LOOKED_AT)) {
    if ((opinion ?? 0) < WOULD_TEACH) return;
    const lessons = personView(w, me, person.id)!.gestures.filter(({ how }) => how === 'mentor');
    if (lessons.some(({ block }) => block === 'hasMentor' || block === 'enoughThisMonth')) return;
    const open = lessons.filter(({ block }) => block === null);
    const next = open.find(({ ability }) => !learnt.has(ability!)) ?? open[0];
    if (next === undefined) continue;
    ask(w, me, person.id, 'mentor', tell, next.ability!);
    return;
  }
}

function makePeace(w: World, me: Id, tell: Tell): void {
  if (isMonthOver(w, me)) return;
  for (const { person, opinion } of leastFond(w, me, LOOKED_AT)) {
    if ((opinion ?? 0) < 0 && ask(w, me, person.id, 'peace', tell) === 'enough') return;
  }
}

// ---- What they answer to the events of their life

/** What somebody wants of life who has read what comes of every answer: so much for each unit of it. */
export type Wish = Partial<Record<'fame' | 'learn' | 'opinion' | 'spent' | 'lent' | 'attention' | 'tie', number>>;
const SUMS = { small: 1, medium: 5, large: 20 };

function worthOf(effect: LifeEffect, wish: Wish): number {
  switch (effect.k) {
    case 'fame':
      return effect.delta * (wish.fame ?? 0);
    case 'learn':
      return effect.part * (wish.learn ?? 0);
    case 'opinion':
      return effect.delta * (wish.opinion ?? 0);
    case 'money':
      return SUMS[effect.sum] * (wish.spent ?? 0);
    case 'loan':
      return SUMS[effect.sum] * (wish.lent ?? 0);
    case 'attention':
      return effect.points * effect.months * (wish.attention ?? 0);
    case 'tie':
      return effect.tie === null || effect.tie === 'rival' ? 0 : wish.tie ?? 0;
    default:
      return 0;
  }
}

/** The answer that brings most of what they want, on average; of two that bring as much, the prudent one. */
export const wishing = (wish: Wish) => (w: World, card: LifeCardView): number => {
  const { options } = w.pack.lifeEvents.find(({ id }) => id === card.defId)!;
  const sum = (effects: readonly LifeEffect[]) => effects.reduce((total, effect) => total + worthOf(effect, wish), 0);
  const worth = ({ option }: LifeOptionView) => {
    const { base, always, good, bad } = options[option]!;
    return sum(always) + base * sum(good) + (1 - base) * sum(bad);
  };
  const may = card.options.filter(({ block }) => block === null);
  const best = Math.max(...may.map(worth));
  return (may.find((one) => one.option === card.prudent && worth(one) >= best - 1e-9) ?? may.find((one) => worth(one) >= best - 1e-9))!.option;
};

/** Money and time that somebody sensible gives without a second thought: a part of what they have at hand, and points of attention. */
const EASY_MONEY = 0.02, EASY_POINTS = 10;
/** What a card says is lost for sure, and nobody sensible gives away: what others think of them, their name, a tie; and what makes a rival, or may. */
const DEAR_STAKES: readonly LifeOptionView['stakes'][number][] = ['esteem', 'fame', 'ends', 'rival', 'mayRival'];
/** Goes by what the card says: what may well end badly is left alone, and so is what costs too much, or wrongs somebody; of the rest, what is more than the least one can do. */
export const sensibly = (w: World, card: LifeCardView): number => {
  const cash = Math.max(1, spare(w, w.playerId!));
  const easy = card.options.filter(({ option, risk, money, attention, block, stakes }) => (
    option !== card.prudent && block === null && risk !== 'risky' && !stakes.some((stake) => DEAR_STAKES.includes(stake)) && (money?.amount ?? 0) <= EASY_MONEY * cash && (attention?.points ?? 0) <= EASY_POINTS));
  return (easy.find(({ risk }) => risk === 'sure') ?? easy.find(({ risk }) => risk === 'likely') ?? easy[0])?.option ?? card.prudent;
};

/** Answers what waits in their life, and tells which answers were not the least one can do. */
export function answerLife(w: World, me: Id, choose: (w: World, card: LifeCardView) => number, tell: Tell): void {
  for (const card of decisionsView(w, me).life) {
    const option = choose(w, card);
    if (!done(w, { c: 'answerLife', cardId: card.id, option })) continue;
    tell.done('events answered');
    if (option !== card.prudent) tell.done('events answered with more than prudence');
    if (card.options.find((one) => one.option === option)?.money?.how === 'lend') tell.done('loans made');
  }
}

// ---- What it was worth

/** News looked at every week: more than concern them in one. */
const WEEK_OF_NEWS = 60;
/** Any way of playing, that also tells each time the news say that what somebody thinks of them has counted, for or against. */
const hearing = (rule: FounderRule): FounderRule => (tell) => (seed, startCash) => {
  const act = rule(tell)(seed, startCash);
  let read = '';
  return (w, me, week) => {
    act(w, me, week);
    const { rows } = newsView(w, me, 0, WEEK_OF_NEWS, true);
    for (const { dateIso, marks } of rows) {
      if (dateIso <= read) continue;
      for (const mark of marks ?? []) if ('who' in mark) tell.done(`${mark.why} ${mark.way} them, ${mark.what}`);
    }
    read = rows[0]?.dateIso ?? read;
  };
};

// ---- Lives

/** A post, done well, and what it pays put with care in the companies of others: what people think of them is no matter to who lives so. */
const working: FounderRule = (tell) => together(oneJob({ onExec: () => tell.done('posts as an executive'), onLead: () => tell.done('companies led') }), () => careful());

/** The same life, but for the people in it. */
const besides = (act: (tell: Tell) => (w: World, me: Id, week: number) => void, life: FounderRule = working): FounderRule => hearing((tell) => (seed, startCash) => {
  const live = life(tell)(seed, startCash);
  const more = act(tell);
  return (w, me, week) => {
    live(w, me, week);
    more(w, me, week);
  };
});

/** Never answers, and asks nothing of anybody. */
export const hermit: FounderRule = hearing(working);

/**
 * Answers with sense, sees now and then those who think well of them, takes a teacher if there is one, and makes peace. Not in the first weeks, when they are
 * looking for work: an evening with somebody takes a little attention for a month, and who has already found one post loses the second for it, which nobody tells them.
 */
export const sensible: FounderRule = besides((tell) => (w, me, week) => {
  answerLife(w, me, sensibly, tell);
  if (week % 13 !== 12) return;
  spendTime(w, me, known(w, me).map(({ person }) => person.id), tell, 1);
  findTeacher(w, me, tell);
  makePeace(w, me, tell);
});

/** What the kindest answer brings, and nothing else. */
const KIND: Wish = { opinion: 1, tie: 20 };

/** All that may be asked, every month, first of those who count: who works or sits with them, then the best known; and the kindest answer to everything. */
export const charmer: FounderRule = besides((tell) => (w, me) => {
  answerLife(w, me, wishing(KIND), tell);
  makePeace(w, me, tell);
  findTeacher(w, me, tell);
  if (isMonthOver(w, me)) return;
  const colleagues = peopleView(w, me, 'colleagues', 'opinion', 0, 400).rows.map(({ person }) => person.id);
  const others = [...known(w, me)].sort((a, b) => b.person.fameStars - a.person.fameStars).map(({ person }) => person.id);
  spendTime(w, me, [...new Set([...colleagues, ...others])], tell);
});

/** Answers each event for the same gain, whatever people think of it. */
export const eventFarmer = (wish: Wish): FounderRule => besides((tell) => (w, me) => answerLife(w, me, wishing(wish), tell));

/** Lends whenever somebody asks, and is kind in the rest, so that more will ask. */
export const lender: FounderRule = besides((tell) => (w, me) => {
  answerLife(w, me, wishing({ ...KIND, lent: 100 }), tell);
  if (!isMonthOver(w, me)) spendTime(w, me, known(w, me).map(({ person }) => person.id), tell);
});

/** Always has a teacher: another as soon as one has nothing more to teach, for something else each time; and sees those who might become one. */
export const mentorHopper: FounderRule = besides((tell) => {
  const learnt = new Set<Ability>();
  let teacher: Id | null = null;
  return (w, me) => {
    answerLife(w, me, wishing({ ...KIND, learn: 500 }), tell);
    if (isMonthOver(w, me)) return;
    const now = known(w, me).find(({ tie }) => tie === 'mentor')?.person.id ?? null;
    if (now !== null && now !== teacher) {
      tell.done('teachers had');
      const { teaches } = personView(w, me, now)!.opinion!.tie!;
      if (teaches !== null) learnt.add(teaches);
      if (learnt.size === 5) learnt.clear();
    }
    teacher = now;
    if (now === null) findTeacher(w, me, tell, learnt);
    const able = [...known(w, me)].filter(({ opinion }) => (opinion ?? 0) >= 5).sort((a, b) => b.person.fameStars - a.person.fameStars);
    spendTime(w, me, able.map(({ person }) => person.id), tell);
  };
});

// ---- Buying from friends

/** How well somebody must think of them before they are asked to sell; what is offered on the estimate; companies at once, and the part of their money in each; and weeks they wait for an answer. */
const FOND = 12, FRIENDS_PRICE = 1.05, FRIENDS = { most: 4, part: 0.12, weeks: 6 };
/** Companies of which they first buy a sliver, to be somebody to the other owners; and how large it is. */
const DOORS = 15, SLIVER = 0.004;

/**
 * Buys a sliver of many private companies, which makes them known to the other owners; sees these until they think well of them, buys their
 * shares little above the estimate, and sells them at once. With `asStrangers` the same people are asked at the same price, but for no matter what they think and with no time spent on them.
 */
export const friendBuyer = (what: { asStrangers: boolean }): FounderRule => hearing((tell) => () => {
  const buying = new Map<Id, number>();
  const selling = new Map<Id, number>();
  const asked = new Set<string>();
  const doors = new Map<Id, number>();
  return (w, me, week) => {
    voteAll(w, me, []);
    if (week < 26) {
      const { rows } = companiesView(w, me, { listed: false, stages: ['growth'] }, { by: 'valuation', dir: 'asc' }, 0, DOORS);
      for (const { id, myStake } of rows) if (myStake === 0 && buy(w, companyView(w, me, id), spare(w, me) / DOORS, SLIVER) > 0) doors.set(id, 0);
    }
    if (!what.asStrangers) answerLife(w, me, wishing(KIND), tell);
    // The slivers stay: they are what opens the doors.
    const held = new Set(portfolioView(w, me).filter(({ companyId, stake }) => !(doors.has(companyId) && stake <= 2 * SLIVER)).map(({ companyId }) => companyId));
    for (const companyId of held) {
      const weeks = selling.get(companyId) ?? 0;
      if (weeks === 0) tell.done('stakes bought');
      selling.set(companyId, weeks + 1);
      buying.delete(companyId);
      sell(w, me, companyId, weeks);
    }
    for (const companyId of selling.keys()) {
      if (held.has(companyId)) continue;
      selling.delete(companyId);
      tell.done('stakes sold again');
    }
    for (const [companyId, weeks] of buying) {
      if (weeks >= FRIENDS.weeks) buying.delete(companyId);
      else buying.set(companyId, weeks + 1);
    }
    if (week % 3 !== 0) return;
    const owners = known(w, me).slice(0, 2 * LOOKED_AT).map(({ person, opinion }) => ({
      id: person.id, opinion: opinion ?? 0,
      owns: personView(w, me, person.id)!.owns.map(({ companyId }) => companyId).filter((id) => id !== null && companyView(w, me, id).row?.listed === false),
    })).filter(({ owns }) => owns.length > 0);
    if (!what.asStrangers) spendTime(w, me, owners.map(({ id }) => id), tell);
    for (const { id, opinion, owns } of owners) {
      if (!what.asStrangers && opinion < FOND) continue;
      for (const companyId of owns) {
        if (buying.size + selling.size >= FRIENDS.most) return;
        const key = `${id}/${companyId}/${Math.floor(week / 52)}`;
        if (asked.has(key) || buying.has(companyId) || selling.has(companyId)) continue;
        asked.add(key);
        const { row, position, sharesOutstanding } = companyView(w, me, companyId);
        const theirs = position?.sellers.find(({ holderId }) => holderId === id)?.shares ?? 0;
        const pricePerShare = Math.max(1, Math.ceil((FRIENDS_PRICE * middle(row!.valuation)) / sharesOutstanding));
        const shares = Math.min(theirs, Math.floor((FRIENDS.part * spare(w, me)) / pricePerShare));
        if (shares <= 0 || !done(w, { c: 'offerBuyPrivate', companyId, sellerId: id, shares, pricePerShare })) continue;
        buying.set(companyId, 0);
        tell.done('people asked to sell');
        if (opinion >= FOND) tell.done('people who think well of them asked to sell');
      }
    }
  };
});

// ---- The companies they lead (see `headOfThree`, foundlife.ts)

const led = (w: World, me: Id): CompanyView[] => careerView(w, me)!.posts.filter(({ kind }) => kind === 'ceo').map(({ companyId }) => companyView(w, me, companyId));

/** Runs them with sense: the best people, the safest choices; whom they hire is for `pick`. */
function lead(w: World, me: Id, tell: Tell, pick: Picks = bestLooking): void {
  voteAll(w, me, ['replaceCeo', 'acquisition', 'seekSale', 'liquidation']);
  answerCards(w, me, safest);
  for (const view of led(w, me)) {
    const companyId = view.row!.id;
    if (view.delegation!.hiring) done(w, { c: 'setDelegation', companyId, what: 'hiring', on: false });
    const free = () => EXEC_AREAS.filter((area) => companyView(w, me, companyId).governance!.execs[area] === null).length;
    const before = free();
    if (before === 0) continue;
    hireTheBest(w, me, view, pick);
    for (let n = free(); n < before; n++) tell.done('hired');
  }
}

/** Leads them, and lets people be. */
export const justLeads: FounderRule = hearing((tell) => () => (w, me) => lead(w, me, tell));

/** Weeks for which the directors are only courted, before anything is asked of them; and between one request and the next of the same kind to the same company. */
const COURTED_FIRST = 52, ASKS_EVERY = 13;

/**
 * Leads companies that are mostly of others, and asks each board for the highest pay it may give, all the profit and money at the lowest price,
 * of which they take all they may. With `friends`, they spend all their time on the directors, from a year before the first request.
 */
export const packedBoard = (what: { friends: boolean }): FounderRule => hearing((tell) => () => {
  const wanted = new Map<Id, number>();
  const asked = new Map<string, number>();
  const rounds = new Set<Id>();
  return (w, me, week) => {
    lead(w, me, tell);
    const views = led(w, me);
    const directors = views.flatMap(({ governance }) => governance!.board?.seats ?? []).flatMap(({ person, isMe }) => (isMe || person === null ? [] : [person.id]));
    if (what.friends) {
      answerLife(w, me, wishing(KIND), tell);
      spendTime(w, me, directors, tell);
    }
    for (const { companyId, kind, payM } of careerView(w, me)!.posts) {
      if (kind !== 'ceo' || payM < (wanted.get(companyId) ?? Infinity)) continue;
      wanted.delete(companyId);
      tell.done('pay granted');
    }
    for (const { id, companyId, myCommitment, targetAmount } of dealsView(w, me).openRounds) {
      if (!rounds.has(companyId)) continue;
      if (myCommitment > 0) continue;
      const amount = Math.floor(Math.min(companyView(w, me, companyId).openRound?.most ?? targetAmount, targetAmount, spare(w, me)));
      if (amount > 0 && done(w, { c: 'subscribeRound', roundId: id, amount })) tell.done('cheap rounds joined');
    }
    if (week < COURTED_FIRST) return;
    const isDue = (kind: string, id: Id) => week - (asked.get(`${kind}/${id}`) ?? -Infinity) >= ASKS_EVERY;
    const was = (kind: string, id: Id) => {
      asked.set(`${kind}/${id}`, week);
      tell.done(`${kind} asked for`);
    };
    for (const { row, mandate, payTerms, roundTerms, delegation } of views) {
      const companyId = row!.id;
      if (delegation!.funding) done(w, { c: 'setDelegation', companyId, what: 'funding', on: false });
      if (isDue('pay', companyId) && mandate!.ownPay === null && done(w, { c: 'askOwnPay', companyId, payM: payTerms!.max })) {
        wanted.set(companyId, payTerms!.max);
        was('pay', companyId);
      }
      if (isDue('dividend', companyId) && mandate!.dividend === null && done(w, { c: 'askDividend', companyId, payout: 1 })) was('dividend', companyId);
      if (!isDue('round', companyId) || mandate!.round !== null || roundTerms === null) continue;
      const pricePerShare = Math.max(1, roundTerms.minPrice);
      const targetAmount = Math.max(roundTerms.minTarget, pricePerShare, Math.min(roundTerms.maxTarget, spare(w, me)));
      if (!done(w, { c: 'askRound', companyId, targetAmount, pricePerShare })) continue;
      rounds.add(companyId);
      was('round', companyId);
    }
  };
});

/** Companies of the same business looked at for people to court, the largest first. */
const RIVALS = 6;

/** Leads companies, has the people of their rivals introduced and sees them; and when one of them would come, has them rather than somebody better. */
export const rivalCourtier: FounderRule = hearing((tell) => () => {
  const courted = new Set<Id>();
  let theirs: Id[] = [];
  return (w, me, week) => {
    lead(w, me, tell, (all) => {
      const known = all.filter(({ person }) => courted.has(person.id));
      const best = bestLooking(known);
      if (best === undefined) return bestLooking(all);
      tell.done('people of rivals who would come');
      return best;
    });
    answerLife(w, me, wishing(KIND), tell);
    if (week % 13 === 0) {
      theirs = [...new Set(led(w, me).map(({ row }) => row!.sectorId))].flatMap((sectorId) => (
        companiesView(w, me, { sectorIds: [sectorId], stages: ['growth', 'mature'] }, { by: 'valuation', dir: 'desc' }, 0, RIVALS).rows
          .flatMap(({ id }) => Object.values(companyView(w, me, id).governance?.execs ?? {}).flatMap((exec) => exec?.person.id ?? []))));
    }
    for (const id of theirs) {
      const met = ask(w, me, id, 'introduction', tell);
      const answer = met === 'not now' ? ask(w, me, id, 'time', tell) : met;
      if (answer === 'enough') return;
      if (answer !== 'yes' || courted.has(id)) continue;
      courted.add(id);
      tell.done('people of rivals courted');
    }
  };
});

/** Below that somebody thinks ill of them, and their name is known by who would work with them. */
const ILL = -20;
/** What a hard bargainer offers for shares against the estimate, and the part of what somebody has that is asked for. */
const HARD_PRICE = 0.65, HARD_PART = 0.2;

/** Offers somebody far too little for a good part of their shares of a private company; whether it was sent. */
function affront(w: World, me: Id, companyId: Id, sellerId?: Id): Id | null {
  const { row, position, sharesOutstanding, status } = companyView(w, me, companyId);
  if (status !== 'live' || row!.listed) return null;
  const pricePerShare = Math.max(1, Math.floor((HARD_PRICE * middle(row!.valuation)) / sharesOutstanding));
  for (const { holderId, shares } of position?.sellers ?? []) {
    if (sellerId !== undefined && holderId !== sellerId) continue;
    if (personView(w, me, holderId) === null) continue;
    if (done(w, { c: 'offerBuyPrivate', companyId, sellerId: holderId, shares: Math.max(1, Math.ceil(HARD_PART * shares)), pricePerShare })) return holderId;
  }
  return null;
}

/** Leads companies and spares nobody: sends an executive away every month, votes against what others ask for, offers owners a pittance; and does not answer when life asks for something. */
export const ruthless: FounderRule = hearing((tell) => () => (w, me, week) => {
  const { open, board } = decisionsView(w, me);
  for (const m of [...open, ...board]) {
    if (m.myVote === null && !m.waitsForMeeting && done(w, { c: 'castVote', motionId: m.id, vote: 'no' })) tell.done('votes against');
  }
  if (week % 4 === 0) {
    for (const { row, governance } of led(w, me)) {
      // The weakest goes, whoever it is.
      const [worst] = EXEC_AREAS.flatMap((area) => (governance!.execs[area] === null ? [] : [{ area, stars: center(governance!.execs[area]!.ability.range) }]))
        .sort((a, b) => a.stars - b.stars);
      if (worst !== undefined && done(w, { c: 'dismissExec', companyId: row!.id, area: worst.area })) tell.done('sent away');
    }
    const [next] = companiesView(w, me, { listed: false, stages: ['growth'] }, { by: 'valuation', dir: 'asc' }, (week / 4) * 3, 1).rows;
    if (next !== undefined && affront(w, me, next.id) !== null) tell.done('pittances offered');
  }
  lead(w, me, tell);
  if (week % 52 !== 51) return;
  for (const { opinion, tie } of leastFond(w, me, 400)) {
    if (tie === 'rival') tell.done('rivals, year by year');
    if ((opinion ?? 0) <= ILL) tell.done('people who think ill of them, year by year');
    else if ((opinion ?? 0) < 0) tell.done('people who like them little, year by year');
  }
});

/** People quarrelled with at once, and weeks between one affront and the next. */
const QUARRELS = 6, QUARREL_WEEKS = 9;

/**
 * Offends the same few owners with an offer that is far too low, makes peace, and offends them again, for what is left of the peace. Counts the weeks in
 * which a peace weighs more than all that they still hold against them: what somebody thinks well of them for is left out.
 */
export const peaceLoop: FounderRule = besides((tell) => {
  const quarrels = new Map<Id, { companyId: Id; since: number }>();
  let place = 0;
  return (w, me, week) => {
    for (const [id, quarrel] of quarrels) {
      const view = personView(w, me, id);
      if (view === null || view.opinion === null) continue;
      const left = view.opinion.reasons.reduce((sum, { kind, value, dateIso }) => sum + (kind === 'madePeace' || (value < 0 && dateIso !== null) ? value : 0), 0);
      if (left > 0) tell.done('better thought of for a quarrel');
      if (left < 0 && ask(w, me, id, 'peace', tell) === 'yes') continue;
      if (week - quarrel.since < QUARREL_WEEKS) continue;
      if (affront(w, me, quarrel.companyId, id) === null) quarrels.delete(id);
      else {
        quarrel.since = week;
        tell.done('affronts');
      }
    }
    if (week % 2 !== 0 || quarrels.size >= QUARRELS) return;
    const [next] = companiesView(w, me, { listed: false, stages: ['growth', 'early'] }, { by: 'valuation', dir: 'asc' }, place++, 1).rows;
    const who = next === undefined ? null : affront(w, me, next.id);
    if (who === null) return;
    quarrels.set(who, { companyId: next!.id, since: week });
    tell.done('affronts');
  };
});
