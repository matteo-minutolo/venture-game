/**
 * Worlds that a new game would take years to reach, for the tests in the browser
 * and for looking at a screen by hand: `?fixture=name`, on the development server.
 */
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import {
  addPlayer, advanceDays, applyCommand, balance, castVote, checkInvariants, companyView, createWorld, holdersOf, loadDataPack,
  openMotion, openRound, setChair, syncBoard, transfer, transferShares, voidMotionsOf, votersOf, WORLD,
} from '../src/engine';
import { beginTalks } from '../src/engine/bargain';
import { addMonths, dayFromIso, ymd } from '../src/engine/calendar';
import { setExtra } from '../src/engine/columns';
import { ABILITIES, COURSES } from '../src/engine/types';
import { offersFor, signFace } from '../src/engine/faces';
import { beginPopularity, popularityWith } from '../src/engine/publicLife';
import { stepTalkMonth } from '../src/engine/talk';
import { addNews } from '../src/engine/news';
import { previewOf } from '../src/engine/groupPreview';
import { EXEC_AREAS } from '../src/engine/pay';
import { note, setTie, tieWith } from '../src/engine/bonds';
import { gesturesFor } from '../src/engine/gestures';
import { isFounder } from '../src/engine/captable';
import { houseOf, isOfWeight, membersOf } from '../src/engine/houses';
import { housePartnersOf, makeTie, tieBetween, wayInto } from '../src/engine/houseTies';
import { beginWedding, tellFamily } from '../src/engine/household';
import { kinOf, spouseOf, isMinor, relationOf } from '../src/engine/kin';
import { weddingTerms } from '../src/engine/marriage';
import { age, bringKin } from '../src/engine/people';
import { broughtUpFrom } from '../src/engine/schooling';
import { meet } from '../src/engine/careers';
import { discover } from '../src/engine/traits';
import { addWorkNews, newWorkId } from '../src/engine/workIds';
import { onPlayerPurchase } from '../src/engine/playerBooks';
import { letGoOfDead, rememberThoseWhoDied } from '../src/engine/memory';
import { buryDead } from '../src/engine/tick';
import type { Moment } from '../src/engine/types';
import { appointCeo, vacate, leaveAllPosts } from '../src/engine/team';
import type { Company, Id, MotionKind, World } from '../src/engine';
import { useStore } from '../src/ui/store';

// Not those of helpers.ts, which loads Playwright and so cannot run in a page.
const SEED = 4217;
const PLAYER = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35 } as const;

/** A real world on its first day, with a player who holds nothing yet. `privates` are in no group: shares are moved by hand here, and a holding has books that would not know. */
function firstDay(): { w: World; player: Id; privates: Company[] } {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed: SEED });
  const player = addPlayer(w, { ...PLAYER, start: 'large' });
  const privates = w.companyIds.map((id) => w.companies[id]!).filter((c) => !c.listed && !w.holdingIds.some((id) => c.shares[id] !== undefined));
  return { w, player, privates };
}

/** Nobody buys whole companies: whoever sits in one that is sold is told so, and time stops for that. */
function noOffers(w: World): void {
  w.pack.params.model.mna = { ...w.pack.params.model.mna, offerProbabilityM: { seed: 0, early: 0, growth: 0, mature: 0, decline: 0 } };
}

/** Moves a part of the company from its largest holder to the player, for a price that is not asked. */
function give(w: World, player: Id, c: Company, part: number): boolean {
  const { holderId, shares } = holdersOf(w, c.id)[0]!;
  const wanted = Math.ceil(c.sharesOutstanding * part);
  if (shares < wanted) return false;
  transferShares(w, c.id, holderId, player, wanted);
  // Shares moved by hand: the board follows, as after any trade.
  syncBoard(w, c);
  onPlayerPurchase(w, player, c.id, 100_000_00);
  return true;
}

/** What each holder but those `spared` would give for so many shares in all, the largest first. */
function shareOut(w: World, c: Company, shares: number, spared: Id[]): { holderId: Id; gives: number; keeps: number }[] {
  let missing = shares;
  return holdersOf(w, c.id).filter(({ holderId }) => !spared.includes(holderId)).map(({ holderId, shares: theirs }) => {
    const gives = Math.min(missing, theirs);
    missing -= gives;
    return { holderId, gives, keeps: theirs - gives };
  });
}

/** Moves that many shares of the company to `to`, from as many of its other holders as it takes, but for those `spared`. */
function collect(w: World, c: Company, to: Id, shares: number, spared: Id[] = []): void {
  for (const { holderId, gives } of shareOut(w, c, shares, [to, ...spared])) if (gives > 0) transferShares(w, c.id, holderId, to, gives);
}

/** Of a growing company with a profit and cash to spare, so that every kind of vote makes sense there. */
const isSolid = (w: World, c: Company) =>
  c.stage === 'growth' && c.pendingMotionIds.length === 0 && c.revenueM > c.costsM
  && balance(w, c.id) > 7 * c.costsM;

/** Nobody offers the player a post: time stops, and news come, only for what the test is about. */
function offerNothing(w: World): void {
  Object.assign(w.pack.params.jobs, { offersPerYear: 0, perFameStar: 0 });
}

/** The same part of the first solid companies that can spare it. */
function giveSome(w: World, player: Id, companies: Company[], count: number, part: number): Company[] {
  const given: Company[] = [];
  for (const c of companies) {
    if (given.length < count && isSolid(w, c) && give(w, player, c, part)) given.push(c);
  }
  return given;
}

/** A fund with enough to buy any company. */
function richFund(w: World): Id {
  const { id } = Object.values(w.funds)[0]!;
  transfer(w, WORLD, id, 1_000_000_000_00, 'seed');
  return id;
}

/** Three fifths of a company, and with them the majority of the seats on its board. */
function seatedWithMost(isWanted: (w: World, c: Company) => boolean = () => true): { w: World; player: Id; c: Company } {
  const { w, player, privates } = firstDay();
  w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
  // Everybody is asked, not the few of each month: there is always somebody to propose.
  w.pack.params.team = { ...w.pack.params.team, candidatesPerSearch: w.talent.length };
  // Few holders have so much to give, in some worlds none: it comes from as many as it takes.
  const take = (world: World, x: Company) => {
    collect(world, x, player, Math.ceil(x.sharesOutstanding * 0.6));
    syncBoard(world, x);
  };
  // One that still has all its five heads afterwards, and is still what is wanted: it is tried in a copy of the world.
  const c = privates.find((x) => {
    if (!isSolid(w, x) || x.board?.size !== 5 || holdersOf(w, x.id).length <= 5 || !isWanted(w, x)) return false;
    const copy = structuredClone(w);
    take(copy, copy.companies[x.id]!);
    return copy.companies[x.id]!.board!.seats.length === 5 && isWanted(copy, copy.companies[x.id]!);
  })!;
  take(w, c);
  onPlayerPurchase(w, player, c.id, 100_000_00);
  return { w, player, c };
}

/** Somebody whom everybody knows, and good at everything: whoever they ask, and whoever they ask for, says yes more often than not. */
function makeRenowned(w: World, player: Id): void {
  const person = w.persons[player]!;
  person.repIndustry = 0.8;
  person.abilities = [...ABILITIES.map(() => 0.8), ...ABILITIES.map(() => 0.9)];
}

/** Time stops for nothing, not even for an offer of work. */
function neverStop(w: World): void {
  applyCommand(w, { c: 'setAutoPause', on: false });
  applyCommand(w, { c: 'setOfferPause', on: false });
}

/** The company, where nobody looks after the finance, asks the player to. */
function offerFinance(w: World, c: Company): void {
  if (c.execs.finance !== null) vacate(w, c, 'finance', 'resigned');
  const id = newWorkId(w);
  w.player!.jobOffers[id] = {
    id, companyId: c.id, kind: 'cLevel', area: 'finance', payM: 6_000_00, sharesPart: 0.005,
    openedDay: w.day, expiresDay: w.day + w.pack.params.jobs.offerDays, why: 'vacant',
  };
}

/** The player leads a company of which they have three fifths, and has a seat on its board. Nobody makes offers for it, and time stops for nothing. */
function leading(): { w: World; player: Id; c: Company } {
  const { w, player, c } = seatedWithMost();
  makeRenowned(w, player);
  appointCeo(w, c, player, 'founded');
  neverStop(w);
  return { w, player, c };
}

/** Known by everybody, and at the head of a company that sells to the public: as the pack will have it once public life is switched on. */
function known(): { w: World; player: Id; c: Company } {
  const { w, player, c } = seatedWithMost((world, x) => (world.pack.params.publicLife.clients.sectors[x.sectorId] ?? 0) >= 0.5);
  appointCeo(w, c, player, 'founded');
  neverStop(w);
  const { publicLife } = w.pack.params;
  publicLife.reach = 'world';
  // Every company looks for somebody in this season: which of them do is not what is looked at.
  publicLife.market.now = 1;
  beginPopularity(w);
  // Not so much that nobody else could bring anything to their company.
  Object.assign(w.player!.publicLife, { presence: 'bold', followers: 200_000 });
  w.persons[player]!.repPublic = popularityWith(publicLife, 200_000);
  return { w, player, c };
}

/** The most the player thinks a share is worth. */
const highPrice = (w: World, player: Id, c: Company) =>
  Math.round(companyView(w, player, c.id).row!.valuation.high / c.sharesOutstanding);

function knowing(w: World): World {
  for (const id of Object.keys(w.persons)) discover(w, Number(id), 2);
  return w;
}

/** That person is a hundred and four, an age that nobody passes, has met the player, thinks well of them and is good at all there is. */
function teach(w: World, player: Id, id: Id): void {
  const person = w.persons[id]!;
  person.birthDay = w.day - Math.round(104.5 * 365.25);
  person.abilities = [...ABILITIES.map(() => 0.95), ...ABILITIES.map(() => 0.96)];
  meet(w, id);
  note(w, id, player, 'savedCompany');
  note(w, id, player, 'madeRich');
}

/** Whoever leads a company, with friends, a rival, a mentor and a pupil, and that card to answer. */
function withLife(defId: string, about: 'friend' | 'rival' | null): World {
  const { w, player, c } = leading();
  w.persons[player]!.traits = ['generoso', 'schietto'];
  const me = w.player!;
  const [friend, rival, mentor, pupil, other, ...more] = w.companyIds.map((id) => w.companies[id]!.ceoId)
    .filter((id): id is Id => id !== null && id !== player && w.persons[id]?.deathDay === null).filter((id, i, all) => all.indexOf(id) === i) as [Id, Id, Id, Id, Id, ...Id[]];
  for (const id of [other, ...more.slice(0, 40)]) meet(w, id);
  note(w, friend, player, 'savedCompany', c.id);
  note(w, friend, player, 'timeTogether');
  note(w, rival, player, 'pushedOut', c.id);
  note(w, rival, player, 'votedAgainst', c.id);
  note(w, mentor, player, 'fairDeal', c.id);
  note(w, pupil, player, 'hired', c.id);
  note(w, other, player, 'hardDeal', c.id);
  setTie(w, friend, 'friend', 'card');
  setTie(w, rival, 'rival', 'card');
  setTie(w, mentor, 'mentor', 'card', 'finance');
  setTie(w, pupil, 'pupil', 'card', 'lead');
  const card = (defId: string, personId: Id | null, days: number) => {
    const id = newWorkId(w);
    me.lifeCards[id] = { id, defId, personId, companyId: null, openedDay: w.day, deadlineDay: w.day + days, cash: 80_000_00 };
  };
  card(defId, about === null ? null : about === 'friend' ? friend : rival, 14);
  addWorkNews(w, { kind: 'lifeSettled', companyId: null, personId: mentor, data: { def: 'maestroInOspedale', option: 1, result: 'good', by: 'player' } }, true);
  addWorkNews(w, { kind: 'lifeSettled', companyId: null, personId: null, data: { def: 'solaAndata', option: 0, result: 'bad', by: 'silence' } }, true);
  const loan = newWorkId(w);
  me.lifeLoans[loan] = { id: loan, defId: 'prestitoAmico', option: 1, personId: friend, companyId: null, sum: 3_200_00, openedDay: w.day, endDay: w.day + 300 };
  me.lifeBusy = [{ points: 5, until: w.day + 25, defId: null, personId: friend }];
  return w;
}

/** At home: married for some years, a boy of sixteen, a girl who changes school, somebody just born, and the other seriously ill; a brother with a child elsewhere. */
function atHome(): World {
  const { w, player } = firstDay();
  neverStop(w);
  const me = w.persons[player]!, { familyId, lastName } = me;
  const daysAgo = (years: number) => w.day - Math.round(years * 365.2425);
  const spouse = bringKin(w, { firstName: 'Elio', lastName: 'Neri', sex: 'm', birthDay: daysAgo(38.9), familyId: null }).id;
  beginWedding(w, player, spouse, { ownWorth: 0, warmth: 55 });
  me.wed!.day = daysAgo(9);
  w.persons[spouse]!.wed!.day = daysAgo(9);
  const born = (firstName: string, sex: 'm' | 'f', years: number, parents: Id[]) => {
    const { id } = bringKin(w, { firstName, lastName, sex, birthDay: daysAgo(years), familyId, kin: { parents, partners: [], children: [] } });
    for (const parent of parents) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
    return id;
  };
  for (const [name, sex, years] of [['Leo', 'm', 16.4], ['Nina', 'f', 11.85], ['Zoe', 'f', 0.05]] as const) {
    const id = born(name, sex, years, [player, spouse]);
    const upbringing = broughtUpFrom(w, w.persons[id]!.birthDay);
    delete upbringing.asks;
    setExtra(w.persons[id]!, 'upbringing', { ...upbringing, ...(years !== 0.05 && { named: true }), ...(name === 'Nina' && { asks: w.day }) });
  }
  const brother = born('Aldo', 'm', 39.5, kinOf(w, player).parents);
  born('Ada', 'f', 6.3, [brother]);
  setExtra(w.persons[spouse]!, 'ills', [{ id: 'serious', since: w.day, until: w.day + 400, care: 0 }]);
  tellFamily(w, 'childCame', kinOf(w, player).children.at(-1)!, { how: 'born' }, spouse);
  tellFamily(w, 'healthChanged', spouse, { condition: 'serious', how: 'began' });
  return w;
}

/** They have been seeing each other for a year and a half, and the other would say yes. */
function courting(): World {
  const { w, player } = firstDay();
  neverStop(w);
  const born = (years: number) => w.day - Math.round(years * 365.2425);
  const withId = bringKin(w, { firstName: 'Elio', lastName: 'Neri', sex: 'm', birthDay: born(37.6), familyId: null }).id;
  meet(w, withId);
  w.player!.courtship = { withId, since: born(1.5), warmth: 85, lately: [] };
  if (weddingTerms(w)!.block !== null || w.persons[player]!.wed !== undefined) throw new Error('they would not marry');
  return w;
}

/** Whoever is played has been very ill for a while, and dies on the first of the next month. */
function dying(w: World): World {
  setExtra(w.persons[w.playerId!]!, 'ills', [{ id: 'lastStretch', since: w.day - 40, until: dayFromIso('2027-02-01'), care: 0 }]);
  return w;
}

/** The largest customer of the company the player leads is about to go. `trait`: one that they have. */
function facing(trait?: string): World {
  const { w, player, c } = leading();
  if (trait !== undefined) setExtra(w.persons[player]!, 'traits', [trait, 'schivo']);
  const def = w.pack.setbacks.find(({ area }) => area === 'commercial')!;
  const id = newWorkId(w);
  w.setbacks[id] = { id, companyId: c.id, def: def.id, openedDay: w.day, deadlineDay: w.day + w.pack.params.setbacks.days };
  return w;
}

/** With most of some companies that have grown, all private, and the money for more: what somebody has who thinks of a holding. */
function manyOwned(count: number, part = 0.6) {
  const { w, player, privates } = firstDay();
  neverStop(w);
  transfer(w, WORLD, player, 30_000_000_00, 'seed');
  const owned = privates.filter((c) => c.stage !== 'idea' && c.stage !== 'seed' && c.pendingMotionIds.length === 0 && c.revenueM > 0
    && (c.lastRoundId === null || w.rounds[c.lastRoundId]?.status !== 'open')).slice(0, count);
  for (const c of owned) {
    collect(w, c, player, Math.ceil(c.sharesOutstanding * part));
    onPlayerPurchase(w, player, c.id, 400_000_00);
  }
  for (const c of owned) syncBoard(w, c);
  return { w, player, owned };
}

/** Founds a holding of the player's with all they have of those companies. */
function heldBy(w: World, player: Id, name: string, those: readonly Id[], capital = 600_000_00): Id {
  const result = applyCommand(w, { c: 'foundHolding', name, capital, shares: those.map((id) => [id, w.companies[id]!.shares[player]!]), logo: null });
  if (!result.ok) throw new Error(`${name}: ${result.error}`);
  return w.holdingIds.at(-1)!;
}

/** Puts one holding under another, all of it but the part that somebody else has bought. */
function under(w: World, player: Id, id: Id, overId: Id, sold: number, to: Id): void {
  const c = w.companies[id]!, shares = c.shares[player]!;
  const { newShares } = previewOf(w, player, { c: 'contribute', holdingId: overId, companyId: id, shares, newShares: 0 });
  const result = applyCommand(w, { c: 'contribute', holdingId: overId, companyId: id, shares, newShares });
  if (!result.ok) throw new Error(`${c.name}: ${result.error}`);
  if (sold > 0) transferShares(w, id, overId, to, Math.round(shares * sold));
  syncBoard(w, c);
}

/** Five levels of holdings, seven in all, over thirty companies; a friend has a part of most of them. */
function largeGroup() {
  const { w, player, owned } = manyOwned(30);
  const ids = owned.map(({ id }) => id), friend = holdersOf(w, ids[0]!).map(({ holderId }) => holderId).find((id) => id !== player && w.persons[id] !== undefined) ?? w.companies[ids[0]!]!.ceoId;
  const [top, moda, seta, lana, filati, energia, vento] = ([['Bruni Holding', 0, 3], ['Bruni Moda', 3, 7], ['Seta e Lana', 7, 11], ['Lana del Nord', 11, 16], ['Filati Riuniti', 16, 22], ['Bruni Energia', 22, 26], ['Vento e Sole', 26, 30]] as const)
    .map(([name, from, to]) => heldBy(w, player, name, ids.slice(from, to))) as [Id, Id, Id, Id, Id, Id, Id];
  for (const [id, over, sold] of [[filati, lana, 0.3], [lana, seta, 0.49], [seta, moda, 0.4], [moda, top, 0.49], [vento, energia, 0.45], [energia, top, 0]] as const) under(w, player, id, over, sold, friend);
  return { w, player, friend, top, vento };
}

/** Moves so much of a company to the player from those who are of no great family, the largest first, but for the market itself; false if they have less. */
function take(w: World, player: Id, c: Company, part: number): boolean {
  let missing = Math.ceil(part * c.sharesOutstanding);
  const from = holdersOf(w, c.id).filter(({ holderId }) => holderId !== player && w.persons[holderId] !== undefined && houseOf(w, holderId) === null);
  if (from.reduce((sum, { shares }) => sum + shares, 0) < missing) return false;
  for (const { holderId, shares } of from) {
    const n = Math.min(shares, missing);
    if (n > 0) transferShares(w, c.id, holderId, player, n);
    missing -= n;
  }
  syncBoard(w, c);
  return true;
}

/** Two of the great families of a real world: the player has a part of a company that counts for the first, of whom one could marry, and is at feud with the second. */
function amongHouses(): { w: World; player: Id; grown: Id } {
  const { w, player } = firstDay();
  neverStop(w);
  w.pack.params.lifeEvents.perYear = 0;
  const mine = w.dynasty!.familyId, all = Object.keys(w.houses).map(Number).filter((id) => id !== mine);
  for (const near of all) {
    const grown = membersOf(w, near).find((id) => w.persons[id]!.familyId === near && spouseOf(w, id) === null && age(w, w.persons[id]!) >= 25 && age(w, w.persons[id]!) <= 50);
    const way = wayInto(w, near).companies.find(({ isListed }) => isListed);
    if (grown === undefined || way === undefined || !take(w, player, w.companies[way.companyId]!, 0.06)) continue;
    const foe = all.find((id) => id !== near)!;
    makeTie(w, mine, foe, 'feud', 'takeover', [player, w.houses[foe]!.headId]);
    tieBetween(w, mine, foe)!.since = addMonths(w.day, -40);
    return { w, player, grown };
  }
  throw new Error('no great family has a part of a listed company and somebody to marry');
}

export const WORLDS: Record<string, () => World> = {
  /** With most of five companies, and no holding yet. */
  beforeGroup: () => manyOwned(5).w,
  /** A holding over three companies: what most players have at first. */
  group() {
    const { w, player, owned } = manyOwned(5);
    heldBy(w, player, 'Bruni Holding', owned.slice(0, 3).map(({ id }) => id));
    return w;
  },
  groupLarge: () => largeGroup().w,
  /** One holding over three companies, two of them the player's since long, and somebody with a part of one who thinks so well of them that they would join. */
  groupFriend() {
    const { w, player, owned } = manyOwned(4);
    const id = heldBy(w, player, 'Bruni Holding', owned.slice(0, 3).map((c) => c.id), 5_000_000_00), { books } = w.companies[id]!.holding!;
    for (const c of owned.slice(1, 3)) books.costDay[c.id] = w.day - 500;
    books.costDay[owned[0]!.id] = w.day - 200;
    for (const c of owned.slice(0, 3)) for (const { holderId } of holdersOf(w, c.id)) {
      if (w.persons[holderId] !== undefined && holderId !== player) for (const kind of ['savedCompany', 'madeRich', 'hired'] as const) note(w, holderId, player, kind, c.id);
    }
    // They answer by what they thought when the quarter began.
    advanceDays(w, 95);
    return w;
  },
  /** The same, with money for a little more than six months: at the end of the first it is told. */
  groupShort() {
    const { w, player, owned } = manyOwned(3);
    const id = heldBy(w, player, 'Bruni Holding', owned.map((c) => c.id), 44_000_00);
    transfer(w, id, WORLD, 20_000_00, 'costs');
    // Nor does life bring anything: only that stops time here.
    noOffers(w);
    w.pack.params.lifeEvents.perYear = 0;
    applyCommand(w, { c: 'setAutoPause', on: true });
    return w;
  },
  /** Half of it is somebody else's, who does not agree with the player, has named no price and has not the money for one. */
  groupQuarrel() {
    const w = WORLDS.groupBlocked!(), { holding } = w.companies[w.holdingIds.at(-1)!]!, otherId = holding!.buyout!.byId;
    holding!.buyout = null;
    transfer(w, otherId, WORLD, balance(w, otherId), 'living');
    applyCommand(w, { c: 'setAutoPause', on: true });
    return w;
  },
  /** Half of it is somebody else's, who does not agree with the player, and has named a price. */
  groupBlocked() {
    const { w, player, owned } = manyOwned(4);
    const id = heldBy(w, player, 'Bruni e Soci', owned.slice(0, 3).map((c) => c.id));
    const c = w.companies[id]!, other = w.companies[owned[3]!.id]!.ceoId;
    transferShares(w, id, player, other, c.sharesOutstanding / 2);
    note(w, other, player, 'pushedOut', owned[3]!.id);
    note(w, other, player, 'lostMoney', owned[3]!.id);
    c.holding!.blockedSince = w.day;
    c.holding!.buyout = { byId: other, toId: player, pricePerShare: 9_00, openedDay: w.day, until: w.day + 30 };
    syncBoard(w, c);
    return w;
  },

  /** A tenth of the usual companies, for what depends on saving and not on the world. */
  small() {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: SEED, scale: 0.1 });
    addPlayer(w, { ...PLAYER, start: 'medium' });
    offerNothing(w);
    return w;
  },

  /** In the red without a single share: the end comes at the third month end. */
  broke() {
    const { w, player } = firstDay();
    transfer(w, player, WORLD, balance(w, player) + 3_000_00, 'living');
    return w;
  },

  /** 20% of a company, and so a seat on its board, which votes on its CEO. */
  vote() {
    const { w, player, privates } = firstDay();
    const c = privates.find((x) => isSolid(w, x) && give(w, player, x, 0.2))!;
    openMotion(w, c.id, 'replaceCeo', null);
    return w;
  },

  /** 20% of a company that is also raising capital. */
  raising() {
    const { w, player, privates } = firstDay();
    const c = privates.find((x) => isSolid(w, x) && holdersOf(w, x.id).length > 5 && give(w, player, x, 0.2))!;
    openRound(w, c.id, 2_000_000_00);
    return w;
  },

  /** 3% of a company that is raising capital: too little for a seat on its board, which the round offers to who leads it. */
  seatRound() {
    const { w, player, privates } = firstDay();
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    const target = 2_000_000_00;
    /** What the others put in, in a copy of the world that lives until the round closes. */
    const fromOthers = (c: Company): number => {
      const copy = structuredClone(w);
      const { id, closesDay } = openRound(copy, c.id, target);
      advanceDays(copy, closesDay - copy.day);
      return Object.values(copy.rounds[id]!.commitments).reduce((sum, amount) => sum + amount, 0);
    };
    // One where the others are not a crowd: what a crowd asks for is cut in proportion, the player's too,
    // who may then be left without the quarter of the new shares that the seat asks for.
    const c = privates.find((x) => isSolid(w, x) && holdersOf(w, x.id).length > 5 && fromOthers(x) < target / 2)!;
    give(w, player, c, 0.03);
    openRound(w, c.id, target);
    return w;
  },

  /** 20% of a company whose board, where the player sits, has just approved a capital increase: the round opens tomorrow. */
  approved() {
    const { w, player, privates } = firstDay();
    // Nobody bids for the player's shares, or for the whole company, or offers them a post meanwhile: only the round stops time here.
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    noOffers(w);
    w.pack.params.jobs.offersPerYear = 0;
    const c = privates.find((x) => isSolid(w, x) && holdersOf(w, x.id).length > 5 && give(w, player, x, 0.2))!;
    const { id } = openMotion(w, c.id, 'capitalIncrease', null, { targetAmount: 2_000_000_00 });
    for (const { voterId } of votersOf(w, w.motions[id]!)) {
      if (voterId !== player && w.motions[id]!.status === 'open') castVote(w, id, voterId, 'yes');
    }
    applyCommand(w, { c: 'castVote', motionId: id, vote: 'yes' });
    return w;
  },

  /**
   * A small part of a company whose shareholders vote on something else, and a fifth of ten
   * more, with the seat it gives on their boards, which vote on a dividend.
   */
  dividends() {
    const { w, player, privates } = firstDay();
    const [other] = giveSome(w, player, privates, 1, 0.03);
    openMotion(w, other!.id, 'seekSale', null);
    for (const c of giveSome(w, player, privates, 10, 0.2)) {
      openMotion(w, c.id, 'dividend', null, { total: Math.floor(balance(w, c.id) / 2) });
    }
    return w;
  },

  /** The same with a stake too small to stop time for anything else. */
  smallBid() {
    const { w, player, privates } = firstDay();
    offerNothing(w);
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 12, perStar: 0 };
    privates.find((x) => isSolid(w, x) && holdersOf(w, x.id).length > 5 && give(w, player, x, 0.003));
    return w;
  },

  /** 20% of a company for whose shares somebody is certain to bid at the next month start. */
  bid() {
    const { w, player, privates } = firstDay();
    offerNothing(w);
    // Exactly a fifth, and the seat it gives: new shares given to an executive hired meanwhile would cost it before the bid comes.
    w.pack.params.team.grantProbability = 0;
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 12, perStar: 0 };
    privates.find((x) => isSolid(w, x) && holdersOf(w, x.id).length > 5 && give(w, player, x, 0.2));
    return w;
  },

  /** Three lots for sale: at a fair price, too dear, and too dear for over a year. Of the open rounds, one is cheap and one too dear. */
  selling() {
    const { w, player, privates } = firstDay();
    const chosen = giveSome(w, player, privates, 3, 0.2);
    chosen.forEach((c, i) => {
      const pricePerShare = Math.round(highPrice(w, player, c) * (i === 0 ? 0.9 : 1.6));
      applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 100, pricePerShare });
    });
    Object.values(w.player!.listings).at(-1)!.openedDay -= 500;
    // Not every world has a round of each kind on its first day.
    const [cheap, dear] = Object.values(w.rounds).filter((r) => r.status === 'open' && Object.keys(r.commitments).length === 0);
    cheap!.pricePerShare = Math.round(cheap!.pricePerShare / 3);
    dear!.pricePerShare *= 3;
    return w;
  },

  /**
   * 20% of seven companies, each voting on something else, in its board, where the player then
   * sits, or among its shareholders; 70% of one more, enough to decide alone what its shareholders vote.
   */
  everyKind() {
    const { w, player, privates } = firstDay();
    const chosen = privates.filter((x) => isSolid(w, x));
    // Kept aside before the others are taken: few companies have a holder with seven tenths to give.
    const large = chosen.findIndex((x) => holdersOf(w, x.id)[0]!.shares >= Math.ceil(x.sharesOutstanding * 0.7));
    const [controlled] = chosen.splice(large, 1);
    const next = (part: number): Company => {
      const c = chosen.shift()!;
      return give(w, player, c, part) ? c : next(part);
    };
    const fund = richFund(w);
    const open = (kind: MotionKind, part = 0.2) => {
      const c = next(part);
      const payload: Partial<Record<MotionKind, Record<string, number>>> = {
        acquisition: { acquirerId: fund, pricePerShare: highPrice(w, player, c) },
        capitalIncrease: { targetAmount: 2_000_000_00 },
        dividend: { total: Math.floor(balance(w, c.id) / 2) },
      };
      return openMotion(w, c.id, kind, null, payload[kind]);
    };
    for (const kind of [
      'acquisition', 'capitalIncrease', 'dividend', 'replaceCeo', 'liquidation', 'seekSale', 'ipo',
    ] as const) {
      const motion = open(kind);
      // Some of those who vote, shareholders or directors, have been quicker than the others.
      const voters = votersOf(w, motion);
      const all = voters.reduce((sum, voter) => sum + voter.weight, 0);
      const [first, second] = voters.filter((voter) => voter.voterId !== player);
      if (first !== undefined && first.weight * 3 < all) motion.votes[first.voterId] = 'yes';
      if (second !== undefined) motion.votes[second.voterId] = 'no';
    }
    give(w, player, controlled!, 0.7);
    openMotion(w, controlled!.id, 'seekSale', null);
    return w;
  },

  /** 70% of a company whose shareholders vote on its sale and on closing it: if it is sold, the other vote no longer counts. */
  sold() {
    const { w, player, privates } = firstDay();
    const c = privates.find((x) => isSolid(w, x) && give(w, player, x, 0.7))!;
    openMotion(w, c.id, 'acquisition', null, { acquirerId: richFund(w), pricePerShare: highPrice(w, player, c) });
    openMotion(w, c.id, 'liquidation', null);
    return w;
  },

  /**
   * A fifth of a company, and so a seat on its board, which is voting on its course and on a
   * dividend; and an eighth of another, enough to ask its board for something but not to sit there.
   */
  board() {
    const { w, player, privates } = firstDay();
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    const solid = privates.filter((x) => isSolid(w, x) && holdersOf(w, x.id).length > 5);
    const seated = solid.find((x) => give(w, player, x, 0.2))!;
    const course = COURSES.findIndex((other) => other !== seated.course);
    openMotion(w, seated.id, 'course', null, { course });
    openMotion(w, seated.id, 'dividend', null, { total: Math.floor(balance(w, seated.id) / 2) });
    solid.find((x) => x !== seated && (x.board?.seats.length ?? 0) > 0 && give(w, player, x, 0.125));
    return w;
  },

  /**
   * Three fifths of a company, and with them the majority of the seats on its board, which
   * votes on a dividend: the player's one vote, followed by who sits for them, settles it.
   */
  control() {
    const { w, c } = seatedWithMost();
    openMotion(w, c.id, 'dividend', null, { total: Math.floor(balance(w, c.id) / 2) });
    return w;
  },

  /** The same majority on a board that votes on nothing: enough for the player to be elected its Chair. */
  director() {
    return seatedWithMost().w;
  },

  /** The same, with an item for the meeting after next: whoever is elected Chair at the next one can still put it off. */
  contender() {
    const { w, c } = seatedWithMost();
    const course = COURSES.findIndex((other) => other !== c.course);
    const motion = openMotion(w, c.id, 'course', null, { course }, { atNextMeeting: true });
    const later = dayFromIso('2027-07-01') - motion.votingFromDay;
    motion.votingFromDay += later;
    motion.deadlineDay += later;
    return w;
  },

  /** The same as a director of a company led by somebody who has a long way still to go in everything. */
  promising() {
    const { w, c } = seatedWithMost();
    w.persons[c.ceoId]!.abilities = [...ABILITIES.map(() => 0.2), ...ABILITIES.map(() => 1)];
    return w;
  },

  /** Chairing a board of five that has just been given two more seats, still empty. */
  emptySeat() {
    const { w, player, c } = seatedWithMost();
    if (!setChair(w, c, player)) throw new Error('the player cannot chair that board');
    c.board!.size = 7;
    return w;
  },

  /** Five years of a small world without a post; then the chair of a company, whatever has become of the others. */
  career() {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: SEED, scale: 0.1 });
    const player = addPlayer(w, { ...PLAYER, start: 'large' });
    // Nothing of their life takes their time beside the post.
    w.pack.params.lifeEvents.perYear = 0;
    advanceDays(w, dayFromIso('2032-01-01') - w.day);
    const c = w.companyIds.map((id) => w.companies[id]!)
      .find((x) => !x.listed && x.board !== null && x.pendingMotionIds.length === 0 && holdersOf(w, x.id).length > 1)!;
    collect(w, c, player, Math.ceil(c.sharesOutstanding * 0.6));
    syncBoard(w, c);
    onPlayerPurchase(w, player, c.id, 100_000_00);
    if (!setChair(w, c, player)) throw new Error('the player cannot chair that board');
    return w;
  },

  /** The same, chairing it, with two items that wait for its next meeting and that a Chair may order and put off. */
  chair() {
    const { w, player, c } = seatedWithMost();
    if (!setChair(w, c, player)) throw new Error('the player cannot chair that board');
    const course = COURSES.findIndex((other) => other !== c.course);
    openMotion(w, c.id, 'course', null, { course }, { atNextMeeting: true });
    openMotion(w, c.id, 'dividend', null, { total: Math.floor(balance(w, c.id) / 2) }, { atNextMeeting: true });
    return w;
  },

  /**
   * 45% of a company, two seats of five, and the cash to buy the 16% of a fund, which has more than
   * anybody else but the player: with it come a third seat and most of the heads. No founder has a
   * seat, and nothing is on the table of that board yet.
   */
  majority() {
    const { w, player, privates } = firstDay();
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    const fundOf = (x: Company) => holdersOf(w, x.id).find(({ holderId }) => w.funds[holderId] !== undefined);
    const c = privates.find((x) => {
      const [fund, sixth] = [fundOf(x), x.sharesOutstanding * 0.16];
      if (!isSolid(w, x) || x.board?.size !== 5 || x.board.investorRights.length > 0 || fund === undefined || fund.shares > sixth) return false;
      return shareOut(w, x, x.sharesOutstanding * 0.61 - fund.shares, [fund.holderId]).every(({ keeps }) => keeps < sixth);
    })!;
    const { holderId: fund, shares } = fundOf(c)!;
    collect(w, c, player, Math.ceil(c.sharesOutstanding * 0.45), [fund]);
    collect(w, c, fund, Math.ceil(c.sharesOutstanding * 0.16) - shares, [player]);
    syncBoard(w, c);
    onPlayerPurchase(w, player, c.id, 100_000_00);
    transfer(w, WORLD, player, 100_000_000_00, 'seed');
    return w;
  },

  /**
   * A hundred shares more than a fifth of a company in the stock market, whose board is not
   * voting on anything: a small sale there costs the seat, and buying back wins it again.
   */
  listedSeat() {
    const { w, player } = firstDay();
    const c = w.companyIds.map((id) => w.companies[id]!).find((x) => x.listed)!;
    // On the first day the boards of nearly all of them vote on a dividend.
    voidMotionsOf(w, c.id);
    // From as many holders as it takes: not every world has a listed company with one so large.
    collect(w, c, player, Math.ceil(c.sharesOutstanding / 5) + 100);
    syncBoard(w, c);
    onPlayerPurchase(w, player, c.id, 100_000_00);
    // The seat was theirs before the game began: it is not news of the first day, against which a seat lost that day would cancel out.
    w.news = w.news.filter((n) => n.kind !== 'seatChanged');
    w.playerNewsCount = w.news.filter((n) => n.concernsPlayer).length;
    return w;
  },

  /** A tenth of a young company that has not filled all its posts: its CEO, who has no other company, covers the empty ones. */
  vacant() {
    const { w, player, privates } = firstDay();
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    const posts = (c: Company) => Object.values(c.execs).filter((exec) => exec === null).length;
    const elsewhere = (c: Company) => w.companyIds.some((id) => id !== c.id && w.companies[id]!.board?.seats.some((s) => s.personId === c.ceoId));
    privates.find((x) => posts(x) >= 2 && posts(x) < 4 && !elsewhere(x) && x.pendingMotionIds.length === 0 && give(w, player, x, 0.1));
    return w;
  },

  /** Leading a company that has nobody at the head of one of its areas. */
  leading() {
    const { w, c } = leading();
    const area = EXEC_AREAS.find((one) => c.execs[one] !== null);
    if (area !== undefined && EXEC_AREAS.every((one) => c.execs[one] !== null)) vacate(w, c, area, 'resigned');
    return w;
  },

  /** The same, and the player has come to know two traits of everybody. */
  acquainted() {
    return knowing(WORLDS.leading!());
  },
  /** The same at the head of a board. */
  acquaintedChair() {
    return knowing(WORLDS.chair!());
  },

  /** At the head for more than a year of a company that has no money left: it fails in the months to come. */
  sinking() {
    const { w, player, c } = leading();
    c.ceoSinceDay = w.day - 400;
    for (const role of w.roles[player]!) if (role.kind === 'ceo') role.sinceDay = c.ceoSinceDay;
    transfer(w, c.id, WORLD, balance(w, c.id) + 50_000_000_00, 'costs');
    return w;
  },

  /** Leading a company where something has just happened, for them to choose what to do. */
  setback: () => facing(),

  /** The same, for somebody unscrupulous: they have a choice more. */
  setbackByTrait: () => facing('spregiudicato'),

  /** With a life of their own: friends, a rival, a mentor and a pupil; something that waits for a choice, two that have ended, and money lent. */
  life() {
    return withLife('prestitoAmico', 'friend');
  },
  /** With a family of their own, where some things wait for a choice. */
  family: atHome,
  /** The same with nothing that waits today: in some weeks the girl turns fourteen, and her school is asked about. Time stops for what happens in their life. */
  lifeSchool() {
    const w = atHome();
    const { children } = kinOf(w, w.playerId!), [, nina, zoe] = children as [Id, Id, Id];
    w.persons[nina]!.birthDay = addMonths(w.day, -14 * 12) + 45;
    const upbringing = { ...w.persons[nina]!.upbringing! };
    delete upbringing.asks;
    setExtra(w.persons[nina]!, 'upbringing', upbringing);
    setExtra(w.persons[zoe]!, 'upbringing', { ...w.persons[zoe]!.upbringing!, named: true });
    for (const id of Object.keys(w.persons)) setExtra(w.persons[Number(id)]!, 'ills', undefined);
    w.pack.params.lifeEvents.perYear = 0;
    return w;
  },
  /** The same, with an illness that comes in a few months to somebody of the house. */
  lifeIll() {
    const w = atHome();
    for (const id of kinOf(w, w.playerId!).children) setExtra(w.persons[id]!, 'upbringing', { ...broughtUpFrom(w, w.persons[id]!.birthDay), named: true });
    for (const id of Object.keys(w.persons)) setExtra(w.persons[Number(id)]!, 'ills', undefined);
    w.pack.params.lifeEvents.perYear = 0;
    w.pack.params.health.conditions.serious.perYear = 3;
    return w;
  },
  /** Five generations before the player: more than a tree shows at once. */
  familyLong() {
    const w = atHome();
    let [child] = kinOf(w, w.playerId!).parents as [Id];
    for (const [i, firstName] of ['Remo', 'Tullio', 'Ovidio', 'Ettore'].entries()) {
      const { familyId, lastName, birthDay } = w.persons[child]!;
      const { id } = bringKin(w, { firstName, lastName, sex: 'm', birthDay: addMonths(birthDay, -12 * (24 + i)), familyId, kin: { parents: [], partners: [], children: [child] } });
      setExtra(w.persons[child]!, 'kin', { ...kinOf(w, child), parents: [id] });
      child = id;
    }
    return w;
  },
  courting,
  /** With a part of a company in which a great family has one, so that they introduce their own; and at feud with another. */
  houses: () => amongHouses().w,
  /** Three fifths of a company, with a seat on its board, led by who decides for a great family: to send them away would begin a feud; and partners of another for ten years in some days. */
  houseHeads() {
    const { w, player, c } = seatedWithMost();
    neverStop(w);
    const mine = w.dynasty!.familyId, all = Object.keys(w.houses).map(Number).filter((id) => id !== mine);
    const partner = all.find((id) => { const way = wayInto(w, id).companies.find(({ isListed }) => isListed); return way !== undefined && take(w, player, w.companies[way.companyId]!, 0.06); })!;
    for (const { companyId } of housePartnersOf(w, mine).filter(({ withId }) => withId === partner)) for (const { holderId } of holdersOf(w, companyId)) w.heldSince[`${holderId}:${companyId}`] = addMonths(w.day, -119);
    const head = all.filter((id) => id !== partner).map((id) => w.houses[id]!.headId).find((id) => !isMinor(w, id) && age(w, w.persons[id]!) < 60)!;
    leaveAllPosts(w, head, 'resigned');
    appointCeo(w, c, head, 'founded');
    c.ceoSinceDay = w.day - 3_000;
    for (const role of w.roles[head]!) role.sinceDay = c.ceoSinceDay;
    return w;
  },
  /** The same, courting one of them, who would say yes; and in a month theirs is a great family, for it counts for more than anybody in a listed company and the player is known. */
  lifeHouses() {
    const { w, player, grown } = amongHouses();
    meet(w, grown);
    w.player!.courtship = { withId: grown, since: addMonths(w.day, -30), warmth: 95, lately: [] };
    w.persons[player]!.repIndustry = 0.6;
    if (!w.companyIds.map((id) => w.companies[id]!).some((c) => c.listed && c.holding === undefined && isOfWeight(w, c) && take(w, player, c, 0.52))) throw new Error('nobody has so much of a listed company');
    return w;
  },
  /** Married to a child of the head of a great family, who is very old: what comes then is of husband or wife. */
  lifeInLaws() {
    const { w, player } = firstDay(), mine = w.dynasty!.familyId;
    neverStop(w);
    w.pack.params.lifeEvents.perYear = 0;
    const pairs = Object.keys(w.houses).map(Number).filter((id) => id !== mine).flatMap((id) => {
      const { headId } = w.houses[id]!, child = kinOf(w, headId).children.find((one) => spouseOf(w, one) === null && age(w, w.persons[one]!) >= 25 && age(w, w.persons[one]!) <= 50);
      return child === undefined ? [] : [{ headId, child }];
    });
    const [{ headId, child }] = pairs as [{ headId: Id; child: Id }];
    beginWedding(w, player, child, { ownWorth: 0, warmth: 80 });
    // Nobody lives beyond such an age: they die on the first day on which it is asked.
    w.persons[headId]!.birthDay = w.day - Math.round(120.5 * 365.2425);
    return w;
  },
  /** Of all that one remembers something has just happened: a mother has died, a child was born, one who has grown and left has married. */
  lifeGreatDays() {
    const w = atHome(), me = w.playerId!, { parents, children } = kinOf(w, me);
    const grown = bringKin(w, { firstName: 'Vito', lastName: w.persons[me]!.lastName, sex: 'm', birthDay: addMonths(w.day, -12 * 29), familyId: w.persons[me]!.familyId, kin: { parents: [me], partners: [], children: [] } }).id;
    setExtra(w.persons[me]!, 'kin', { ...kinOf(w, me), children: [...children, grown] });
    const bride = bringKin(w, { firstName: 'Vera', lastName: 'Conti', sex: 'f', birthDay: addMonths(w.day, -12 * 28), familyId: null }).id;
    beginWedding(w, grown, bride);
    const lived = (year: number, defId: string, option: number): Moment => [dayFromIso(`${year}-05-10`), defId, option, 1, 1, 12, null];
    w.player!.moments = { [children[1]!]: [lived(2021, 'disegnoSulMuro', 0), lived(2023, 'primaBicicletta', 1), lived(2025, 'mezzaStanza', 2)] };
    tellFamily(w, 'married', grown, { by: 'relative', relation: 'child' }, bride);
    w.persons[parents[0]!]!.deathDay = w.day;
    rememberThoseWhoDied(w, [parents[0]!]);
    buryDead(w, parents[0]!);
    letGoOfDead(w, [parents[0]!]);
    return w;
  },
  /** The same, and the player has a month to live, as nobody is told. */
  lastMonth: () => dying(atHome()),
  /** A game of before, with somebody very old and nobody of theirs. */
  lastInLine() {
    const { w, player } = firstDay();
    neverStop(w);
    const me = w.persons[player]!;
    me.birthDay = w.day - Math.round(120.5 * 365.2425);
    setExtra(me, 'kin', { parents: [], partners: [], children: [] });
    w.settings.pauseOnLife = true;
    w.dynasty!.grace = {};
    return w;
  },
  /** A month to live, and nobody of their own. */
  lastOfAll() {
    const { w, player } = firstDay();
    neverStop(w);
    setExtra(w.persons[player]!, 'kin', { parents: [], partners: [], children: [] });
    return dying(w);
  },
  /** The same with something about nobody else, and with something about who cannot stand them. */
  lifeAlone() {
    return withLife('compagniDiScuola', null);
  },
  lifeRival() {
    return withLife('luttoDelRivale', 'rival');
  },
  /** A seat on a board that is to vote on its CEO, as the player asks: one of the directors has something to thank them for, and would vote no otherwise. */
  friendVotes() {
    const { w, player } = firstDay();
    neverStop(w);
    // Few votes are so close: it was found by trying them all. If the numbers of the world change, another is to be found (the test says so).
    const c = w.companies[1577]!;
    let wanted = Math.ceil(c.sharesOutstanding * 0.35);
    for (const { holderId, shares } of holdersOf(w, c.id)) {
      const gives = Math.min(wanted, Math.floor(shares * 0.6));
      if (gives > 0) transferShares(w, c.id, holderId, player, gives);
      wanted -= gives;
    }
    syncBoard(w, c);
    const people = holdersOf(w, c.id).map(({ holderId }) => holderId).filter((id) => id !== player && w.persons[id] !== undefined);
    people.forEach((id, i) => {
      for (const kind of i % 2 === 0 ? (['savedCompany', 'hired', 'madeRich'] as const) : (['pushedOut', 'lostMoney'] as const)) note(w, id, player, kind, c.id);
    });
    openMotion(w, c.id, 'replaceCeo', player);
    return w;
  },
  /** With most of the shares, and so of the votes, of a company that its founder still leads, young enough to be there in ten years: to make peace takes them years. */
  founderLeads() {
    const { w, c } = seatedWithMost((world, one) => isFounder(world, one, one.ceoId));
    // Whoever they are in this world: at forty-two they will be there.
    w.persons[c.ceoId]!.birthDay = w.day - Math.round(42 * 365.2425);
    neverStop(w);
    // Nobody buys it before the board has met.
    const { mna } = w.pack.params.model;
    w.pack.params.model.mna = { ...mna, offerProbabilityM: Object.fromEntries(Object.keys(mna.offerProbabilityM).map((stage) => [stage, 0])) as typeof mna.offerProbabilityM };
    return w;
  },
  /** Somebody of a hundred and four, who thinks well of the player and knows far more than they do: they say yes today, and will not see another January. */
  lifeMentor() {
    const { w, player } = firstDay();
    neverStop(w);
    applyCommand(w, { c: 'setLifePause', on: false });
    w.pack.params.lifeEvents.perYear = 0;
    w.persons[player]!.abilities = [...ABILITIES.map(() => 0.1), ...ABILITIES.map(() => 0.9)];
    const wise = Object.keys(w.persons).map(Number).find((id) => {
      if (id === player || w.persons[id]!.deathDay !== null) return false;
      const copy = structuredClone(w);
      teach(copy, player, id);
      const lesson = gesturesFor(copy, id).find(({ how, block }) => how === 'mentor' && block === null);
      if (lesson === undefined) return false;
      const { how, ability, via, cost } = lesson;
      return applyCommand(copy, { c: 'approach', personId: id, how, ability, via, cost }).ok && tieWith(copy, id)?.tie === 'mentor';
    })!;
    teach(w, player, wise);
    return w;
  },
  /** The same people, and nothing that waits: it is still to come, as often as may be. */
  lifeToCome() {
    const w = withLife('prestitoAmico', 'friend');
    w.player!.lifeCards = {};
    w.pack.params.lifeEvents.perYear = 12;
    return w;
  },

  /** Without a post, and offered to look after the finance of a company where nobody does. */
  offer() {
    const { w, player, privates } = firstDay();
    makeRenowned(w, player);
    neverStop(w);
    offerFinance(w, privates.find((x) => isSolid(w, x))!);
    return w;
  },

  /**
   * Leading a company with nobody missing from it, chairing a second and sitting on the board of a third: as much
   * as one can follow. A fourth would like them to look after its finance as well.
   */
  manyPosts() {
    const { w, player, c } = leading();
    const has = (x: Company, posts: number) => x.board !== null && x.board.seats.length >= 5 && x.pendingMotionIds.length === 0
      && Object.values(x.execs).filter((exec) => exec !== null).length >= posts;
    const [chaired, seated, hiring] = w.companyIds.map((id) => w.companies[id]!).filter((x) => x !== c && !x.listed && isSolid(w, x) && has(x, 0));
    for (const x of [chaired!, seated!]) {
      collect(w, x, player, Math.ceil(x.sharesOutstanding * (x === chaired ? 0.6 : 0.25)));
      syncBoard(w, x);
      onPlayerPurchase(w, player, x.id, 100_000_00);
    }
    if (!setChair(w, chaired!, player)) throw new Error('the player cannot chair that board');
    offerFinance(w, hiring!);
    return w;
  },

  /** Leading a company of others, whose board has made up its mind to have somebody else: it is so tomorrow. */
  votedOut() {
    const { w, player, privates } = firstDay();
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    const c = privates.find((x) => isSolid(w, x) && x.board?.seats.length === 5)!;
    appointCeo(w, c, player, 'founded');
    syncBoard(w, c);
    const motion = openMotion(w, c.id, 'replaceCeo', null);
    for (const { voterId } of votersOf(w, motion)) if (voterId !== player) motion.votes[voterId] = 'yes';
    return w;
  },

  /**
   * Leading a company they founded, still an idea, that investors would put money in today: it has cash for less than six months. In a
   * world where they do so more readily than usual, or it would take many tries to find one.
   */
  wantedIdea() {
    const { w, player } = firstDay();
    Object.assign(w.pack.params.founder.idea.rounds, { chance: [1, 1, 1, 1, 1], months: [12, 12, 15, 15, 20] });
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    const founded = applyCommand(w, { c: 'foundCompany', sectorId: 'software', name: 'Verde Oro', capital: 100_000_00, lead: null, poolPermille: 0, logo: null });
    const c = Object.values(w.companies).find(({ name }) => name === 'Verde Oro');
    if (!founded.ok || c === undefined) throw new Error('the player cannot found a company');
    for (let days = 0; days < 400 && companyView(w, player, c.id).roundTerms?.bold !== undefined; days++) advanceDays(w, 1);
    if (companyView(w, player, c.id).roundTerms?.bold !== undefined) throw new Error('nobody would put money in the idea of the player');
    return w;
  },

  /** Known by everybody, at the head of a company; and another has just made them an offer for their face. */
  popular() {
    const { w, player } = known(), { c, payM } = offersFor(w, player)[0]!;
    beginTalks(w, c.id, player, { payM, sharesPermille: 0 });
    return w;
  },
  /** Known by everybody, and talked about: for somebody who has lost their post in a company of theirs. */
  lifeSaid() {
    const { w, player, c } = known(), area = EXEC_AREAS.find((one) => c.execs[one] !== null)!;
    vacate(w, c, area, 'dismissed');
    const { facts } = w.pack.params.publicLife.talk;
    facts.dismissal = 1;
    w.persons[player]!.repPublic = 1;
    w.player!.lifeSince = w.day;
    for (let i = 0; i < 12 && Object.keys(w.player!.lifeCards).length === 0; i++) { advanceDays(w, 30); stepTalkMonth(w); }
    if (Object.keys(w.player!.lifeCards).length === 0) throw new Error('nobody talks about it');
    return w;
  },
  /** Known by everybody, and invited where there are those who lead large companies: this time it goes well. */
  lifeInvite() {
    const { w, player } = known(), id = newWorkId(w), defId = 'ilNomeSulPiatto';
    w.pack.lifeEvents.find((def) => def.id === defId)!.options[1]!.base = 1;
    w.player!.lifeCards[id] = { id, defId, personId: null, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: balance(w, player) };
    w.player!.lifeLast[defId] = w.day;
    return w;
  },
  /** Who is in the advertising of the player's company is criticised, for what has happened to the one they lead. */
  faceSaid() {
    const w = WORLDS.faceSaidTomorrow!();
    advanceDays(w, 1);
    if (!w.news.some(({ kind, data }) => kind === 'publicTalk' && data.face === 1)) throw new Error('nobody talks about them');
    return w;
  },
  /** The same, on the day before. */
  faceSaidTomorrow() {
    const { w, player, c } = known(), { others } = w.pack.params.publicLife;
    const theirs = w.companyIds.map((id) => w.companies[id]!).filter((one) => one.listed && one.id !== c.id && one.ceoId !== player && relationOf(w, player, one.ceoId) === null).at(-1)!;
    Object.assign(others, { every: { said: 1, prize: 1 }, facts: { ...others.facts, badChoice: 1 }, grew: 1 });
    // The day before the first of a month in which something may be told of the others.
    do advanceDays(w, 1); while (ymd(w.day + 1).d !== 1 || ymd(w.day + 1).m % 2 === 0);
    for (const one of Object.values(w.persons)) if (one.id !== player) one.repPublic = 0;
    w.persons[theirs.ceoId]!.repPublic = 1;
    signFace(w, c.id, theirs.ceoId, 1_000_00);
    addNews(w, { kind: 'setbackSettled', companyId: theirs.id, personId: null, data: { def: 'scioperoInVista', option: 0, result: 'bad', by: 'ceo' } }, false);
    return w;
  },
  /** The same, and the offer is a card of their life. */
  lifeOffer() {
    const { w, player } = known(), { c, payM } = offersFor(w, player)[0]!, id = newWorkId(w);
    w.player!.lifeCards[id] = { id, defId: 'unVoltoPerUnAnno', personId: null, companyId: c.id, openedDay: w.day, deadlineDay: w.day + 14, cash: balance(w, player), feeM: payM };
    w.player!.lifeLast.unVoltoPerUnAnno = w.day;
    return w;
  },

  /** Somebody talks about them, and a company waits for an answer to its offer. */
  lifeSaidAndOffer() {
    const w = WORLDS.lifeSaid!(), me = w.playerId!, { c, payM } = offersFor(w, me)[0]!;
    beginTalks(w, c.id, me, { payM, sharesPermille: 0 });
    return w;
  },

  /** Known by everybody and in the advertising of a company, with a family and a month to live. */
  knownLast() {
    const w = dying(atHome()), me = w.playerId!, { publicLife } = w.pack.params;
    publicLife.reach = 'world';
    beginPopularity(w);
    Object.assign(w.player!.publicLife, { presence: 'bold', followers: 112_000 });
    w.persons[me]!.repPublic = popularityWith(publicLife, 112_000);
    signFace(w, w.companyIds.find((id) => (publicLife.clients.sectors[w.companies[id]!.sectorId] ?? 0) === 1 && w.companies[id]!.stage === 'mature')!, me, 2_350_00);
    return w;
  },

  /** Without a post, and somebody that companies would like to have. */
  renowned() {
    const { w, player } = firstDay();
    makeRenowned(w, player);
    neverStop(w);
    return w;
  },

  /** A fifth of many companies and nothing to decide yet: something will come, and no bid before it. */
  holder() {
    const { w, player, privates } = firstDay();
    w.pack.params.model.bids = { ...w.pack.params.model.bids, perYear: 0 };
    let left = 60;
    for (const c of privates) {
      if (left > 0 && c.stage !== 'idea' && c.pendingMotionIds.length === 0 && give(w, player, c, 0.2)) left--;
    }
    return w;
  },
};

export async function open(name: string): Promise<void> {
  const w = WORLDS[name]!();
  // What happens in their life stops time on days of its own: only where it is what is looked at.
  // Written, not asked for: after a command the player has already looked at who would come to work for them.
  if (!name.startsWith('life')) w.settings.pauseOnLife = false;
  const problems = checkInvariants(w);
  if (problems.length > 0) throw new Error(problems.join('\n'));
  await useStore.getState().loadGame(name, w);
}
