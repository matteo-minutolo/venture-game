/**
 * Health check of the whole world, for tests and long runs: each part of the
 * world is read once, so it can be called every month even at full scale.
 */
import { rightsOnFrozen, seatClaims } from './board';
import { checkBonds } from './bonds';
import { MAX_PLAYER_POSTS, MAX_POSTS } from './careers';
import { checkFounded } from './founding';
import { mostAsked } from './founded';
import { awaitsPlayer, isBoardVoting } from './governance';
import { checkJobs } from './jobs';
import { balance, totalCash } from './ledger';
import { isFarId, isHoldingId } from './holdingIds';
import { checkHoldings } from './holdings';
import { checkFamily } from './household';
import { checkHouses } from './greatHouses';
import { checkPublic } from './publicLife';
import { checkTalks } from './bargain';
import { checkLegacy } from './legacy';
import { isHouseKinId, isKinId, KIN_FROM } from './kinIds';
import { checkLife } from './lifeEvents';
import { MAX_NET_WORTH_POINTS } from './player';
import { checkSetbacks } from './setbacks';
import { MAX_STORY } from './story';
import { attentionOf, compareRoles, rolesOf } from './roles';
import { escrowExpected } from './rounds';
import { ABILITIES, COURSES, ESCROW, MAX_SCALE, PUBLIC } from './types';
import type { Board, Company, ExecArea, Id, Motion, Role, RoleKind, SeatKind, World } from './types';

/** The smallest board the game knows. */
const MIN_BOARD = 3;
const SEAT_KINDS: readonly SeatKind[] = ['stake', 'investor', 'independent'];

type Report = (problem: string) => void;

function isAlive(w: World, personId: Id): boolean {
  return w.persons[personId]?.deathDay === null;
}

function isValidHolder(w: World, id: Id): boolean {
  return (
    id === PUBLIC || isAlive(w, id) || w.funds[id] !== undefined || w.companies[id] !== undefined
  );
}

/** Reports every value that is not an integer (NaN and infinities included). */
function checkIntegers(report: Report, what: string, values: Record<string, number | null>): void {
  for (const key in values) {
    const value = values[key]!;
    if (value !== null && !Number.isSafeInteger(value)) report(`${what}: ${key} is ${value}`);
  }
}

function checkFinite(report: Report, what: string, values: Record<string, number>): void {
  for (const key in values) {
    if (!Number.isFinite(values[key])) report(`${what}: ${key} is ${values[key]}`);
  }
}

function isAscending(ids: Id[]): boolean {
  return ids.every((id, i) => i === 0 || id > ids[i - 1]!);
}

/** Checks a list of keys kept beside a record: the same ids, ascending. */
function checkIds(report: Report, what: string, ids: Id[], record: Record<Id, unknown>): void {
  if (!isAscending(ids)) report(`${what} is not ascending`);
  for (const id of ids) if (record[id] === undefined) report(`${what} lists missing ${id}`);
  if (ids.length !== Object.keys(record).length) report(`${what} does not list everything`);
}

/** The next id is above every one there is, or two things would come to have the same; the same of who comes into the world for the family of the player and of holdings, in ranges of their own; of the great families, see `checkHouses`. */
function checkIdsLeft(w: World, report: Report): void {
  let last = 0;
  const { nextKinId = KIN_FROM } = w.dynasty ?? {};
  for (const record of [w.persons, w.past, w.families]) {
    for (const key in record) {
      const id = Number(key);
      if (isKinId(id) ? id < nextKinId : isHouseKinId(id)) continue;
      if (!isKinId(id)) last = Math.max(last, id);
      else report(`the next id of the family is ${nextKinId}, and ${id} is taken`);
    }
  }
  const records = [w.companies, w.tombstones, w.funds, w.rounds, w.motions, w.player?.listings, w.player?.offers, w.player?.bids];
  for (const record of records) for (const id in record) if (!isHoldingId(Number(id))) last = Math.max(last, Number(id));
  for (const record of [w.companies, w.tombstones]) {
    for (const id in record) if (isHoldingId(Number(id)) && Number(id) >= w.nextHoldingId) report(`the next id of a holding is ${w.nextHoldingId}, and ${id} is taken`);
  }
  for (const { id } of w.news) last = Math.max(last, id);
  if (!(w.nextId > last)) report(`the next id is ${w.nextId}, and ${last} is taken`);
}

function checkCash(w: World, report: Report): void {
  const total = totalCash(w);
  if (total !== 0) report(`total cash is ${total}`);
  checkIntegers(report, 'cash', w.cash);
  checkIntegers(report, 'cash of a holding', w.holdingCash);
  for (const id in w.cash) if (isFarId(Number(id))) report(`the cash of ${isHoldingId(Number(id)) ? 'holding' : 'person'} ${id} is among that of the others`);
  for (const [name, holders] of [['person', w.persons], ['fund', w.funds]] as const) {
    for (const id in holders) {
      const cash = balance(w, Number(id));
      // Only the player may run out of money for a while (see player.ts).
      if (cash < 0 && Number(id) !== w.playerId) report(`${name} ${id} has negative cash ${cash}`);
    }
  }
  const [held, expected] = [balance(w, ESCROW), escrowExpected(w)];
  if (held !== expected) report(`escrow holds ${held}, open commitments are ${expected}`);
}

function checkFamilies(w: World, report: Report): void {
  let members = 0;
  for (const family of Object.values(w.families)) {
    const ids = family.memberIds;
    members += ids.length;
    ids.forEach((id, i) => {
      if (i > 0 && id <= ids[i - 1]!) report(`family ${family.id}: members not ascending`);
      if (!isAlive(w, id)) report(`family ${family.id}: member ${id} is dead or missing`);
      else if (w.persons[id]!.familyId !== family.id) {
        report(`family ${family.id}: member ${id} is of another family`);
      }
    });
  }
  const living = Object.values(w.persons).filter((p) => p.deathDay === null).length;
  if (members !== living) report(`families have ${members} members, ${living} people are alive`);
}

/** The dead who are remembered are nobody among the living, and have a family still. */
function checkMemory(w: World, report: Report): void {
  for (const p of Object.values(w.past)) {
    if (w.persons[p.id] !== undefined && p.id !== w.passing?.deadId && !(w.dynasty?.ended !== undefined && p.id === w.playerId)) report(`person ${p.id} is both remembered and there`);
    if (w.families[p.familyId] === undefined) report(`person ${p.id} is remembered without their family`);
    if (!(p.birthDay <= p.deathDay && p.deathDay <= w.day)) report(`person ${p.id} lived from ${p.birthDay} to ${p.deathDay}`);
    if (!(p.fame >= 0 && p.fame <= 1)) report(`person ${p.id}: fame is ${p.fame}`);
    if (p.wealth !== null) checkFinite(report, `wealth of person ${p.id}`, p.wealth);
    if (p.posts.length > MAX_POSTS) report(`person ${p.id} is remembered for ${p.posts.length} posts`);
  }
  for (const [key, posts] of Object.entries(w.careers)) {
    if (!isAlive(w, Number(key)) && Number(key) !== w.passing?.deadId) report(`career of ${key}: dead or missing`);
    const most = Number(key) === w.playerId ? MAX_PLAYER_POSTS : MAX_POSTS;
    if (posts.length === 0 || posts.length > most) report(`career of ${key}: ${posts.length} posts`);
  }
  for (const key of Object.keys(w.player?.met ?? {})) if (!isAlive(w, Number(key))) report(`the player has met ${key}: dead or missing`);
}

/** Fame is a part of 1, for the dead too. */
function checkFame(w: World, report: Report): void {
  for (const p of Object.values(w.persons)) {
    if (!(p.repIndustry >= 0 && p.repIndustry <= 1)) report(`person ${p.id}: fame is ${p.repIndustry}`);
    if (!(Number.isFinite(p.repPublic) && p.repPublic >= 0 && p.repPublic <= 1)) report(`person ${p.id}: popularity is ${p.repPublic}`);
  }
}

/**
 * How the abilities of people are kept: one value for all in a game where they do not grow; elsewhere
 * written down for whoever has had a post, and for the player, and for the others worked out.
 */
function checkAbilities(w: World, report: Report): void {
  const { grows, success: { most } } = w.pack.params.abilities;
  const n = ABILITIES.length;
  for (const { id, abilities, flat, raises, schooling } of Object.values(w.persons)) {
    if (abilities !== undefined && flat !== undefined) report(`person ${id}: both one ability for all and five`);
    if (!grows && flat === undefined) report(`person ${id}: no ability in a game where they do not grow`);
    if (grows && flat !== undefined) report(`person ${id}: one ability for ever in a game where they grow`);
    if (grows && id === w.playerId && schooling === undefined) report(`person ${id}: the player's studies are not written`);
    if (abilities?.some((x, i) => !(x >= 0 && x <= 1) || (i < n && x > abilities[n + i]!))) report(`person ${id}: abilities are ${abilities.join(' ')}`);
    if (raises !== undefined && (abilities === undefined || !(raises.n >= 1 && raises.n <= most) || raises.day > w.day)) {
      report(`person ${id}: raised ${raises.n} times, the last on day ${raises.day}`);
    }
    if (abilities !== undefined || flat !== undefined) continue;
    if (id === w.playerId) report(`person ${id}: the player's abilities are not written`);
    else if (w.roles[id] !== undefined) report(`person ${id}: has a post, and abilities that are not written`);
  }
}

function checkCompany(w: World, c: Company, report: Report): void {
  const what = `company ${c.id}`;
  if (!isAlive(w, c.ceoId)) report(`${what}: CEO ${c.ceoId} is dead or missing`);
  const { revenueM, costsM, debt, price, sharesOutstanding, employees } = c;
  checkIntegers(report, what, { revenueM, costsM, debt, price, sharesOutstanding, employees });
  checkFinite(report, what, { quality: c.quality, polish: c.polish, marketShare: c.marketShare });
  if (price !== null && price < 1) report(`${what}: its price is ${price}`);
  if (employees < 0) report(`${what}: it has ${employees} employees`);
  if (!(c.quality >= 0 && c.quality <= 1)) report(`${what}: its quality is ${c.quality}`);
  // It is part of the quality, which goes from 0 to 1.
  if (Math.abs(c.polish) > 1) report(`${what}: the work on its product counts ${c.polish}`);
  const { band: [least, most] } = w.pack.params.model.reputation;
  // It goes from one end of the band to the other, or towards 1.
  if (!(c.nameFactor >= Math.min(1, least) && c.nameFactor <= Math.max(1, most))) {
    report(`${what}: its name counts ${c.nameFactor}`);
  }
  if (!(c.marketView > 0 && c.marketView < Infinity) || (!c.listed && c.marketView !== 1)) {
    report(`${what}: the market's view of it is ${c.marketView}`);
  }
  const isMature = c.stage === 'mature' || c.stage === 'decline';
  if (!(c.maturity >= 0 && c.maturity <= 1) || (!isMature && c.maturity > 0)) report(`${what}: its maturity is ${c.maturity}`);
  for (const p of c.history) {
    // Added up first: this runs over every month of every company.
    if (Number.isSafeInteger(p.revenue + p.profit + p.cash + p.valuation)) continue;
    const { revenue, profit, cash, valuation } = p;
    checkIntegers(report, `${what} on day ${p.day}`, { revenue, profit, cash, valuation });
  }
}

/**
 * Shares and the index of holdings, read together: companies come by ascending
 * id, so each must be the next one in the list of each of its holders.
 */
function checkCapTables(w: World, report: Report): void {
  const unread = new Map<Id, { ids: Id[]; next: number }>();
  for (const [key, ids] of Object.entries(w.holdings)) {
    if (!isValidHolder(w, Number(key))) report(`holder ${key} does not exist`);
    if (ids.length === 0) report(`holdings of ${key}: empty entry`);
    unread.set(Number(key), { ids, next: 0 });
  }

  let holdings = 0;
  for (const c of Object.values(w.companies)) {
    let sum = 0;
    for (const [key, shares] of Object.entries(c.shares)) {
      sum += shares;
      holdings += 1;
      if (!Number.isSafeInteger(shares) || shares <= 0) {
        report(`company ${c.id}: holder ${key} has ${shares} shares`);
      }
      const list = unread.get(Number(key));
      if (list?.ids[list.next] === c.id) list.next += 1;
      else report(`holdings of ${key}: company ${c.id} is missing or out of place`);
      if (w.heldSince[`${key}:${c.id}`] === undefined) {
        report(`company ${c.id}: holder ${key} has no start in heldSince`);
      }
    }
    if (sum !== c.sharesOutstanding) {
      report(`company ${c.id}: shares sum to ${sum}, outstanding is ${c.sharesOutstanding}`);
    }
  }
  for (const [holderId, { ids, next }] of unread) {
    if (next < ids.length) report(`holdings of ${holderId}: no shares of company ${ids[next]}`);
  }

  // Every holding has a start: if there are as many, there are no others.
  const starts = Object.keys(w.heldSince).length;
  if (starts !== holdings) report(`heldSince has ${starts} entries, there are ${holdings} holdings`);
}

/** A board counts heads by a plain majority, and on an open item only who sits has voted or asked for it. */
function checkBoardItem(m: Motion, company: Company | undefined, report: Report): void {
  if (m.threshold !== 'simple') report(`motion ${m.id} of a board needs ${m.threshold}`);
  if (m.status !== 'open' || company === undefined) return;
  if (company.board === null) {
    report(`motion ${m.id} is open for the board of company ${company.id}, which has none`);
    return;
  }
  const sitting = new Set(company.board.seats.map((seat) => seat.personId));
  for (const key of Object.keys(m.votes)) {
    if (!sitting.has(Number(key))) report(`motion ${m.id}: ${key} has voted and has no seat`);
  }
  for (const id of m.backers) if (!sitting.has(id)) report(`motion ${m.id}: ${id} asks for it and has no seat`);
}

function checkMotions(w: World, report: Report): void {
  let pending = 0;
  for (const m of Object.values(w.motions)) {
    checkIntegers(report, `motion ${m.id}`, m.payload);
    if (m.result !== undefined) {
      checkIntegers(report, `result of motion ${m.id}`, { ...m.result });
      if (m.status === 'open') report(`motion ${m.id} is open but has a result`);
    }
    const company = w.companies[m.companyId];
    if (m.status === 'open' && company === undefined) {
      report(`motion ${m.id} is open for missing company ${m.companyId}`);
    }
    if (m.body !== 'assembly' && m.body !== 'board') report(`motion ${m.id} is of the body ${String(m.body)}`);
    if (!(m.votingFromDay >= m.openedDay && m.deadlineDay >= m.votingFromDay)) {
      report(`motion ${m.id} is opened on ${m.openedDay}, voted from ${m.votingFromDay}, due on ${m.deadlineDay}`);
    }
    if (!isAscending(m.backers)) report(`motion ${m.id}: backers not ascending`);
    if (m.body === 'board') checkBoardItem(m, company, report);
    if (m.reported || m.status === 'void') continue;
    pending += 1;
    if (company !== undefined && !company.pendingMotionIds.includes(m.id)) {
      report(`motion ${m.id} is not pending for company ${m.companyId}`);
    }
  }
  let listed = 0;
  for (const { id, pendingMotionIds: ids } of Object.values(w.companies)) {
    listed += ids.length;
    if (!isAscending(ids)) report(`company ${id}: pending motions not ascending`);
  }
  if (listed !== pending) report(`${listed} motions listed as pending, ${pending} are`);
}

/** What waits for the player must really be waiting (see `Attention`). */
function checkAttention(w: World, report: Report): void {
  const { autoPauseOnDecision, pauseThreshold, pauseOnOffers, pauseOnLife } = w.settings;
  if (typeof autoPauseOnDecision !== 'boolean') {
    report(`settings: autoPauseOnDecision is ${String(autoPauseOnDecision)}`);
  }
  // By type too: a comparison would take a string or null for a number.
  if (typeof pauseThreshold !== 'number' || !(pauseThreshold >= 0 && pauseThreshold <= 1)) {
    report(`settings: pauseThreshold is ${String(pauseThreshold)}`);
  }
  if (pauseOnOffers !== undefined && typeof pauseOnOffers !== 'boolean') report(`settings: pauseOnOffers is ${String(pauseOnOffers)}`);
  if (pauseOnLife !== undefined && typeof pauseOnLife !== 'boolean') report(`settings: pauseOnLife is ${String(pauseOnLife)}`);
  const { motionIds, bidIds } = w.attention;
  const bids = Object.keys(w.player?.bids ?? {}).map(Number);
  if (!Array.isArray(bidIds) || bidIds.length !== bids.length || bidIds.some((id, i) => id !== bids[i])) {
    report(`attention: bids ${String(bidIds)} listed, the player has ${String(bids)}`);
  }
  if (!isAscending(motionIds)) report('attention: motions not ascending');
  for (const id of motionIds) {
    const motion = w.motions[id];
    if (motion === undefined || !awaitsPlayer(w, motion)) {
      report(`attention: motion ${id} does not await the player`);
    }
  }
}

function checkRounds(w: World, report: Report): void {
  const latest: Record<Id, Id> = {};
  for (const round of Object.values(w.rounds)) {
    const { id, companyId, targetAmount, pricePerShare, minTicket, raised } = round;
    checkIntegers(report, `round ${id}`, { targetAmount, pricePerShare, minTicket, raised });
    checkIntegers(report, `round ${id}`, round.commitments);
    latest[companyId] = Math.max(id, latest[companyId] ?? id);
    if (round.status !== 'open') continue;
    // The seat of a round is asked for by who has money in it, where one is offered.
    for (const holderId of round.seatRequests) {
      if (!round.seatOffered) report(`round ${id}: ${holderId} asks for a seat it does not offer`);
      else if (round.commitments[holderId] === undefined) report(`round ${id}: ${holderId} asks for a seat with no money in it`);
    }
    const company = w.companies[companyId];
    if (company === undefined) report(`round ${id} is open for missing company ${companyId}`);
    else if (company.lastRoundId !== id) report(`round ${id} is open but not the latest`);
  }
  for (const c of Object.values(w.companies)) {
    const expected = latest[c.id] ?? null;
    if (c.lastRoundId !== expected) {
      report(`company ${c.id}: last round is ${expected}, not ${c.lastRoundId}`);
    }
  }
}

function checkPlayer(w: World, report: Report): void {
  const { player, playerId } = w;
  if (player === null) return;
  // Dead and still played: today only, until it is said as whom they go on; and for good, with nobody left.
  if (playerId === null || (!isAlive(w, playerId) && w.passing?.deadId !== playerId && w.dynasty?.ended === undefined)) {
    report(`the player ${playerId} is not a living person`);
    return;
  }
  const { salaryM, lossCarry, taxPaidTotal, negativeMonths, costBasis, netWorthHistory } = player;
  const held = (companyId: Id) => w.companies[companyId]?.shares[playerId] ?? 0;
  // The shares have gone to the heirs, and it is not said yet who takes up the rest (`passOn`).
  const isBetween = w.passing !== null;
  const isPrivate = (companyId: Id) => w.companies[companyId]?.listed === false;
  checkIntegers(report, 'player', { salaryM, lossCarry, taxPaidTotal, negativeMonths });
  if (salaryM < 0) report(`player: the salary is ${salaryM}`);
  if (![0, 1, 2].includes(player.lifestyle)) report(`player: the lifestyle is ${player.lifestyle}`);
  if (lossCarry < 0) report(`player: lossCarry is ${lossCarry}`);

  for (const [id, cost] of Object.entries(costBasis)) {
    if (!Number.isSafeInteger(cost) || cost < 0) report(`player: cost of company ${id} is ${cost}`);
    if (held(Number(id)) === 0 && !isBetween) report(`player: cost of company ${id}, but no shares`);
  }
  const heldBy = (holderId: Id, companyId: Id) => w.companies[companyId]?.shares[holderId] ?? 0;
  const forSale: Record<string, number> = {};
  for (const [id, { companyId, via, shares, pricePerShare }] of Object.entries(player.listings)) {
    checkIntegers(report, `listing ${id}`, { shares, pricePerShare });
    if (!isPrivate(companyId)) report(`listing ${id}: company ${companyId} is gone or listed`);
    const key = `${via ?? playerId}:${companyId}`;
    forSale[key] = (forSale[key] ?? 0) + shares;
  }
  for (const [key, shares] of Object.entries(forSale)) {
    const [holderId, id] = key.split(':').map(Number) as [Id, Id];
    if (shares > heldBy(holderId, id)) report(`${holderId === playerId ? 'player' : `holding ${holderId}`}: ${shares} shares of company ${id} for sale, not held`);
  }
  for (const [id, { companyId, shares, pricePerShare }] of Object.entries(player.offers)) {
    checkIntegers(report, `offer ${id}`, { shares, pricePerShare });
    if (!isPrivate(companyId)) report(`offer ${id}: company ${companyId} is gone or listed`);
  }
  for (const [id, { companyId, buyerId, shares, pricePerShare }] of Object.entries(player.bids)) {
    checkIntegers(report, `bid ${id}`, { shares, pricePerShare });
    if (shares < 1 || pricePerShare < 1) report(`bid ${id}: ${shares} shares at ${pricePerShare}`);
    if (!isPrivate(companyId)) report(`bid ${id}: company ${companyId} is gone or listed`);
    if (buyerId === playerId) report(`bid ${id}: from the player`);
  }
  for (const [id, day] of Object.entries(player.costDay)) {
    if (!Number.isInteger(day) || day > w.day) report(`player: shares of company ${id} paid on day ${day}`);
    if (costBasis[Number(id)] === undefined) report(`player: a day for the cost of company ${id}, but no cost`);
  }
  for (const [id, day] of Object.entries(player.insiderSince)) {
    if (!Number.isInteger(day) || day > w.day) report(`player: from within company ${id} since ${day}`);
  }
  if (netWorthHistory.length > MAX_NET_WORTH_POINTS) {
    report(`player: net worth has ${netWorthHistory.length} points`);
  }
  for (const { day, value } of [...netWorthHistory, ...player.longWorth]) {
    checkIntegers(report, `player: net worth on day ${day}`, { value });
  }
  for (const [id, sums] of Object.entries(player.received)) {
    checkIntegers(report, `player: dividends of company ${id}`, sums);
    if (held(Number(id)) === 0 && !isBetween) report(`player: dividends of company ${id}, but no shares`);
  }
}

function checkInvestors(w: World, report: Report): void {
  for (const [id, { ticketMin, ticketMax }] of Object.entries(w.investorProfiles)) {
    for (const [name, ticket] of Object.entries({ ticketMin, ticketMax })) {
      if (!Number.isSafeInteger(ticket) || ticket < 0) report(`investor ${id}: ${name} is ${ticket}`);
    }
  }
}

function checkMarkets(w: World, report: Report): void {
  if (!(Math.abs(w.macro.sentiment) <= 1)) report(`the sentiment is ${w.macro.sentiment}`);
  for (const [id, { size, growth, heat, mood, index }] of Object.entries(w.markets)) {
    checkIntegers(report, `market of ${id}`, { size });
    checkFinite(report, `market of ${id}`, { growth, heat, mood, index: index.reduce((sum, x) => sum + x, 0) });
    if (size < 0) report(`market of ${id}: its size is ${size}`);
    // As much as the pack may say, and it only goes from there towards less.
    if (Math.abs(growth) > 1) report(`market of ${id}: its growth is ${growth}`);
    if (Math.abs(heat) > 1 || Math.abs(mood) > 1) report(`market of ${id}: heat ${heat}, mood ${mood}`);
  }
}

/** Stories are of living companies, in order of time and no longer than they may be. */
function checkStories(w: World, report: Report): void {
  for (const [id, story] of Object.entries(w.stories)) {
    if (w.companies[Number(id)] === undefined) report(`story of company ${id}, which is not there`);
    if (story.length > MAX_STORY) report(`story of company ${id}: ${story.length} events`);
    if (story.some((e, i) => !Number.isInteger(e.day) || e.day > w.day || (i > 0 && e.day < story[i - 1]!.day))) {
      report(`story of company ${id}: not in order of time`);
    }
  }
}

/** Whether the company says what the index says: that the person holds that post in it. */
function companyKnows(c: Company | undefined, role: Role): boolean {
  if (c === undefined) return false;
  switch (role.kind) {
    case 'ceo':
      return c.ceoId === role.personId;
    case 'cLevel':
      return role.area !== null && c.execs[role.area]?.personId === role.personId;
    case 'chair':
      return c.board?.chairId === role.personId;
    case 'director':
      return c.board !== null && c.board.chairId !== role.personId
        && c.board.seats.some((seat) => seat.personId === role.personId);
    case 'shareholder':
      return false;
  }
}

/** Reports a post the company names that the index of posts by person does not have, or dates otherwise. */
type Held = (where: string, personId: Id, sinceDay: number, kind: RoleKind) => void;

/** The board of a company: its size, who sits, by what right, and who chairs. */
function checkBoard(w: World, c: Company, board: Board, held: Held, report: Report): void {
  const what = `company ${c.id}`;
  const { size, seats, chairId, chairSinceDay, investorRights } = board;
  const { maxSize } = w.pack.params.team.board;
  if (!Number.isSafeInteger(size) || size < MIN_BOARD || size > maxSize) report(`${what}: a board of ${size}`);
  if (seats.length > size) report(`${what}: ${seats.length} directors on a board of ${size}`);
  const sitting = new Set<Id>();
  const byRight: Record<Id, number> = {};
  seats.forEach((seat, i) => {
    const where = `board.seats.${i}`;
    held(where, seat.personId, seat.sinceDay, seat.personId === chairId ? 'chair' : 'director');
    if (sitting.has(seat.personId)) report(`${what}: ${seat.personId} sits twice on its board`);
    sitting.add(seat.personId);
    if (!SEAT_KINDS.includes(seat.kind)) report(`${what}: ${where} is a seat of kind ${String(seat.kind)}`);
    else if ((seat.kind === 'independent') !== (seat.holderId === null)) {
      report(`${what}: ${where} is ${seat.kind} and ${seat.holderId === null ? 'nobody\'s' : `of ${seat.holderId}`}`);
    }
    if (seat.holderId !== null) byRight[seat.holderId] = (byRight[seat.holderId] ?? 0) + 1;
  });
  if (chairId !== null && !sitting.has(chairId)) report(`${what}: its Chair ${chairId} has no seat`);
  const seatedSince = seats.find((seat) => seat.personId === chairId)?.sinceDay ?? null;
  const isDated = chairSinceDay === null ? chairId === null : seatedSince !== null && chairSinceDay >= seatedSince && chairSinceDay <= w.day;
  if (!isDated) report(`${what}: it has had its Chair ${chairId} since day ${chairSinceDay}`);
  investorRights.forEach((right, i) => {
    if (!Number.isSafeInteger(right.shares) || right.shares <= 0) {
      report(`${what}: board.investorRights.${i} is for ${right.shares} shares`);
    }
  });
  // A seat by right is backed by a right that counts today. While the board is voting its seats
  // are frozen as they were: only the player's follow their shares at once, by their own rights alone.
  const voting = isBoardVoting(w, c);
  const claims = seatClaims(w, c);
  const due: Record<Id, number> = {};
  for (const { holderId } of claims.slice(0, size)) due[holderId] = (due[holderId] ?? 0) + 1;
  for (const [holderId, has] of Object.entries(byRight)) {
    if (voting && Number(holderId) !== w.playerId) continue;
    const right = voting ? rightsOnFrozen(c, claims, Number(holderId)) : due[Number(holderId)] ?? 0;
    if (has > right) report(`${what}: holder ${holderId} has ${has} seats on its board, backed by ${right} rights`);
  }
}

/** The posts of a company and the index of posts by person, each read once against the other. */
function checkRoles(w: World, report: Report): void {
  for (const [key, posts] of Object.entries(w.roles)) {
    const what = `roles of ${key}`;
    if (!isAlive(w, Number(key))) report(`${what}: dead or missing`);
    if (posts.length === 0) report(`${what}: empty`);
    if (posts.some((role, i) => i > 0 && compareRoles(posts[i - 1]!, role) >= 0)) report(`${what}: not in order`);
    for (const role of posts) {
      const post = role.area === null ? role.kind : `${role.kind} (${role.area})`;
      if (role.personId !== Number(key)) report(`${what}: a ${post} post of ${role.personId}`);
      else if (!companyKnows(w.companies[role.companyId], role)) {
        report(`${what}: company ${role.companyId} has no such ${post}`);
      }
    }
  }
  for (const id of [...w.companyIds, ...w.holdingIds]) {
    const c = w.companies[id];
    if (c === undefined) continue;
    const what = `company ${id}`;
    const held = (where: string, personId: Id, sinceDay: number, kind: RoleKind, area: ExecArea | null = null) => {
      const post = rolesOf(w, personId).find((r) => r.companyId === id && r.kind === kind && r.area === area);
      if (post === undefined) report(`${what}: ${where} is held by ${personId}, who has no such post`);
      else if (post.sinceDay !== sinceDay) {
        report(`${what}: ${where} is held by ${personId} since ${sinceDay}, their post says ${post.sinceDay}`);
      }
    };
    held('ceoId', c.ceoId, c.ceoSinceDay, 'ceo');
    if (!COURSES.includes(c.course)) report(`${what}: its course is ${c.course}`);
    if (!Number.isSafeInteger(c.courseSinceDay) || c.courseSinceDay > w.day) {
      report(`${what}: on its course since day ${c.courseSinceDay}`);
    }
    c.grants.forEach((grant, i) => {
      if (!Number.isSafeInteger(grant.shares) || grant.shares <= 0 || !Number.isSafeInteger(grant.day) || grant.day > w.day) {
        report(`${what}: grants.${i} is of ${grant.shares} shares on day ${grant.day}`);
      }
    });
    if (c.ceoAsked !== undefined && !(Number.isSafeInteger(c.ceoAsked) && c.ceoAsked > 0 && c.ceoAsked <= mostAsked(w) && (c.ceoId === w.playerId || c.holding === undefined))) {
      report(`${what}: ceoAsked is ${c.ceoAsked}, promised to ${c.ceoId}`);
    }
    const pay: Record<string, number> = { ceoPayM: c.ceoPayM };
    for (const [area, exec] of Object.entries(c.execs) as [ExecArea, Company['execs'][ExecArea]][]) {
      if (exec === null) continue;
      held(`execs.${area}`, exec.personId, exec.sinceDay, 'cLevel', area);
      pay[`execs.${area}.salaryM`] = exec.salaryM;
    }
    for (const [name, amount] of Object.entries(pay)) {
      if (!Number.isSafeInteger(amount) || amount < 0) report(`${what}: ${name} is ${amount}`);
    }
    if (c.board !== null) checkBoard(w, c, c.board, held, report);
  }
  // The player answers for their own excess; people of the world never take too much on.
  const { attentionLimit } = w.pack.params.team;
  for (const key of Object.keys(w.roles)) {
    const points = Number(key) === w.playerId ? 0 : attentionOf(w, Number(key));
    if (points > attentionLimit) report(`roles of ${key}: ${points} points of attention`);
  }
  // Nobody run by the game is sent to more boards than one may be: only their own rights take them further.
  const sent: Record<Id, number> = {};
  for (const id of [...w.companyIds, ...w.holdingIds]) {
    for (const seat of w.companies[id]?.board?.seats ?? []) {
      if (seat.holderId !== seat.personId) sent[seat.personId] = (sent[seat.personId] ?? 0) + 1;
    }
  }
  for (const [key, seats] of Object.entries(sent)) {
    if (Number(key) !== w.playerId && seats > w.pack.params.team.board.maxSeats) {
      report(`roles of ${key}: sits on ${seats} boards by no right of their own`);
    }
  }
  if (!isAscending(w.talent)) report('talent is not ascending');
  for (const id of w.talent) {
    if (!isAlive(w, id)) report(`talent: ${id} is dead or missing`);
    else if (id === w.playerId) report(`talent: ${id} is the player`);
  }
}

/** Describes everything wrong with the world; empty if it is healthy. */
export function checkInvariants(w: World): string[] {
  const problems: string[] = [];
  const report: Report = (problem) => problems.push(problem);

  if (!(w.scale > 0 && w.scale <= MAX_SCALE)) report(`the scale of the world is ${w.scale}`);
  checkIdsLeft(w, report);
  checkFinite(report, 'macro', { ...w.macro });
  checkMarkets(w, report);
  checkInvestors(w, report);
  checkCash(w, report);
  checkFamilies(w, report);
  checkMemory(w, report);
  checkFame(w, report);
  checkAbilities(w, report);
  for (const c of Object.values(w.companies)) checkCompany(w, c, report);
  checkCapTables(w, report);
  checkMotions(w, report);
  checkAttention(w, report);
  checkRounds(w, report);
  checkPlayer(w, report);
  checkStories(w, report);
  checkRoles(w, report);
  checkJobs(w, report);
  checkSetbacks(w, report);
  checkFounded(w, report);
  checkBonds(w, report);
  checkLife(w, report);
  checkFamily(w, report);
  checkLegacy(w, report);
  checkHouses(w, report);
  checkPublic(w, report);
  checkTalks(w, report);
  checkHoldings(w, report);
  // Those of holdings are above all the others.
  checkIds(report, 'companyIds', [...w.companyIds, ...w.holdingIds], w.companies);
  checkIds(report, 'motionIds', w.motionIds, w.motions);
  checkIds(report, 'roundIds', w.roundIds, w.rounds);
  const aboutPlayer = w.news.reduce((n, entry) => n + (entry.concernsPlayer ? 1 : 0), 0);
  if (aboutPlayer !== w.playerNewsCount) {
    report(`${aboutPlayer} news about the player, ${w.playerNewsCount} counted`);
  }
  return problems;
}
