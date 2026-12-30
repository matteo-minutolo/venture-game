/**
 * Whoever leaves the scene is named by nothing that a save has to find: a relative of the player, too far for there to be room, who owed a tax, or had money of theirs on loan, went away all the same on a 1 January, and
 * the game could not be saved nor opened any more. Here is every field that may name a person, with what keeps whoever is named there; whoever adds one has to say it.
 */
import { describe, expect, it } from 'vitest';
import { issueShares } from '../../src/engine/captable';
import { addMonths } from '../../src/engine/calendar';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { openMotion, refreshAttention } from '../../src/engine/governance';
import { beginWedding, stepFamilyYear } from '../../src/engine/household';
import { newWorkId } from '../../src/engine/workIds';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { boundPeople, tidyMemory } from '../../src/engine/memory';
import { commit, openRound } from '../../src/engine/rounds';
import { deserialize, serialize } from '../../src/engine/save';
import { leaveTalent } from '../../src/engine/team';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Bid, Company, Id, World } from '../../src/engine/types';
import { estateView, familyView, headerView, storyView } from '../../src/engine/views';
import { addLife, mkBoard, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';
import { savedRecords } from './savedRecords';

/** `far`: two steps from the player and more; `wed`: somebody of the world, married to a child of a child of theirs. */
interface Scene { w: World; me: Id; far: Id; wed: Id }
type Names = (scene: Scene) => Id;
/**
 * `none`: it is never a person. `part`: whoever is there has a post, or shares, or puts money in companies, and so never leaves (`mayLeave`). `bound`: something is open, or owed, and they stay until it is over
 * (`boundPeople`): with a way to have them named there, or why there is none. `gone`: it goes with them. `said`: it says what was, and may name who is no more.
 */
type How = 'none' | 'part' | 'gone' | 'said' | ['gone' | 'said', Names] | ['bound', Names | string];

const inWill: Names = ({ w, me, far }) => { w.wills[me] = { day: w.day, heirId: far, shares: {}, cash: [], rest: [[far, 1000]] }; return far; };
const inTax: Names = ({ w, me, far }) => { w.taxDue.push({ personId: far, fromId: me, left: 1_000_00, parts: 5, nextDay: addMonths(w.day, 12) }); return far; };
const inGift: Names = ({ w, me, far }) => { w.gifts.push({ from: me, to: far, day: w.day - 40, companyId: null, shares: 0, value: 1_000_00, tax: 0 }); return far; };
const ofLife = (what: 'lifeCards' | 'lifeLoans'): Names => ({ w, far }) => {
  addLife(w);
  w.player!.lifeBusy = [];
  w.player!.favours = {};
  const all = { lifeCards: w.player!.lifeCards, lifeLoans: w.player!.lifeLoans };
  Object.assign(w.player!, { lifeCards: {}, lifeLoans: {}, [what]: all[what] });
  for (const one of Object.values(w.player![what])) one.personId = far;
  return far;
};
/** With one holder, who leads it. */
const led = (w: World, stage: Company['stage'] = 'growth'): Company => {
  const founder = mkPerson(w).id, c = mkCompany(w, { stage, ceoId: founder });
  issueShares(w, c.id, founder, 100_000);
  return c;
};
const inVote = (how: 'proposerId' | 'votes' | 'payload' | 'askedBy'): Names => ({ w, far }) => {
  const c = led(w);
  if (how === 'votes') {
    // Whoever has voted as a shareholder may sell before it is over.
    openMotion(w, c.id, 'liquidation', c.ceoId).votes[far] = 'yes';
    return far;
  }
  mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id]);
  openMotion(w, c.id, 'replaceCeo', how === 'proposerId' ? far : c.board!.seats[0]!.personId, { personId: how === 'payload' ? far : c.board!.seats[1]!.personId, ...(how === 'askedBy' && { askedBy: far }) });
  return far;
};
const inRound = (how: 'commitments' | 'seatRequests' | 'askedBelow'): Names => ({ w, far }) => {
  const c = led(w, 'seed');
  const round = openRound(w, c.id, 500_000_00);
  transfer(w, WORLD, far, round.minTicket, 'seed');
  if (how !== 'askedBelow') expect(commit(w, round.id, far, round.minTicket)).toBe('ok');
  if (how === 'seatRequests') round.seatRequests = [far];
  if (how === 'askedBelow') round.askedBelow = far;
  return far;
};
const asBuyer: Names = ({ w, far }) => {
  const id = newWorkId(w), companyId = w.companyIds.find((one) => !w.companies[one]!.listed)!;
  w.player!.bids[id] = { id, companyId, buyerId: far, shares: 1, pricePerShare: 100, expiresDay: w.day + 90 } as Bid;
  refreshAttention(w);
  return far;
};

const NAMES: Record<string, Record<string, How>> = {
  World: {
    nextId: 'none', cash: ['gone', ({ far }) => far], holdingCash: 'none', persons: ['gone', ({ far }) => far], families: 'none', past: 'said', careers: ['gone', ({ w, far }) => { w.careers[far] = []; return far; }], roles: 'part',
    talent: ['bound', ({ w, wed }) => { leaveTalent(w, w.talent.at(-1)!); w.talent.push(wed); return wed; }], companies: 'none', companyIds: 'none', tombstones: 'none', holdings: 'part', playerId: 'part', motions: 'none', motionIds: 'none',
    funds: 'none', investorProfiles: 'part', rounds: 'none', roundIds: 'none', stories: 'none', nextWorkId: 'none', nextHouseKinId: 'none', houses: 'none', setbacks: 'none', bonds: ['gone', ({ w, far }) => { w.bonds[far] = [{ to: mkPerson(w).id, since: w.day, notes: [['hired', w.day, 10, null]] }]; return far; }],
    holdingIds: 'none', nextHoldingId: 'none', wills: ['bound', 'only who is played writes one here, and whoever does is alive'], pacts: 'none',
  },
  Person: { id: ['gone', ({ far }) => far], familyId: 'none', placed: 'none', basis: 'none' },
  Kin: { parents: ['said', ({ far }) => far], partners: ['said', ({ far }) => far], children: ['said', ({ far }) => far], former: 'said', from: 'said' },
  Wedding: { to: ['gone', ({ wed }) => wed] },
  Upbringing: { mentorId: ['bound', ({ w, me, wed }) => { const child = w.persons[bearChild(w, [me], w.day - 16 * 366)]!; setExtra(child, 'upbringing', { school: 'state', since: w.day, mentorId: wed, years: [0, 0, 0] } as never); return wed; }] },
  Family: { id: 'none', memberIds: ['gone', ({ far }) => far] },
  Past: { id: 'said', familyId: 'none', parentIds: 'said', spouseIds: 'said', childIds: 'said', formerIds: 'said', fromId: 'said' },
  PastPost: { companyId: 'none', card: 'none' }, Role: { personId: 'part', companyId: 'none' },
  LastingEffect: { saidOf: ['said', ({ w, far }) => { led(w).effects = [{ from: w.day, until: w.day + 90, growthM: -0.01, saidOf: far }]; return far; }] },
  FaceDeal: { personId: ['bound', ({ w, far }) => { led(w).faces = [{ personId: far, feeM: 100, since: w.day, until: w.day + 400, paid: 0 }]; return far; }] },
  PublicYear: { personId: 'said' }, PublicFact: { aboutId: 'said' },
  Company: { id: 'none', ceoId: 'part', grants: 'part', shares: 'part', savedByVote: 'none', pendingMotionIds: 'none', lastRoundId: 'none' },
  Holding: { dealt: 'none', votedIn: 'part' }, Books: { costBasis: 'none', costDay: 'none' }, Buyout: { byId: 'part', toId: 'part' }, OwnDeal: { companyId: 'none', withId: 'said', who: 'said' }, Exec: { personId: 'part' },
  Board: { chairId: 'part' }, Seat: { personId: 'part', holderId: ['bound', ({ w, far }) => { const c = led(w); mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id]); Object.assign(c.board!.seats[0]!, { kind: 'stake', holderId: far }); openMotion(w, c.id, 'replaceCeo', c.board!.seats[1]!.personId, { personId: c.board!.seats[2]!.personId }); return far; }] },
  InvestorRight: { holderId: ['bound', ({ w, far }) => { const c = led(w); mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id]); c.board!.investorRights = [{ holderId: far, roundId: 1, shares: 10, sinceDay: w.day }]; return far; }], roundId: 'none' },
  Tombstone: { id: 'none', acquirerId: 'none' },
  PlayerState: {
    costBasis: 'none', costDay: 'none', listings: 'none', offers: 'none', bids: 'none', insiderSince: 'none', met: ['gone', ({ w, far }) => { w.player!.met[far] = w.day; return far; }], everHeld: 'none', received: 'none', careerHistory: 'said', jobOffers: 'none',
    applications: 'none', delegated: 'none', inRed: 'none', founded: 'none', earlyBuyers: ['said', ({ w, far }) => { w.player!.earlyBuyers = { year: 2026, ids: [far] }; return far; }], knownTraits: ['gone', ({ w, far }) => { w.player!.met[far] = w.day; w.player!.knownTraits[far] = 1; return far; }],
    lifeCards: 'none', moments: ['said', ({ w, me, far }) => { void me; w.player!.moments = { [far]: [[w.day - 400, 'wedding', '', 1, 0, 40, null]] }; return far; }], favours: ['gone', ({ w, far }) => { w.player!.favours[far] = w.day; return far; }], lifeLoans: 'none', traitYears: 'said',
    parted: ['bound', ({ w, far }) => { w.player!.parted = { [far]: w.day }; return far; }], pactsLeft: ['said', ({ w, far }) => { w.player!.pactsLeft = { [far]: w.day }; return far; }],
  },
  Listing: { id: 'none', companyId: 'none', via: 'none' }, BuyOffer: { id: 'none', companyId: 'none', sellerId: 'part', via: 'none' }, Bid: { id: 'none', companyId: 'none', buyerId: ['bound', asBuyer], via: 'none' }, JobOffer: { id: 'none', companyId: 'none' }, Application: { id: 'none', companyId: 'none' },
  FoundedCompany: { id: 'none', lead: 'said', payers: 'part' },
  LifeCard: { id: 'none', personId: ['bound', ofLife('lifeCards')], companyId: 'none' }, LifeLoan: { id: 'none', personId: ['bound', ofLife('lifeLoans')], companyId: 'none' },
  LifeBusy: { personId: ['bound', ({ w, far }) => { w.player!.lifeBusy = [{ points: 5, until: w.day + 20, defId: null, personId: far }]; return far; }] },
  Talks: { personId: ['bound', ({ w, far }) => { const terms = { payM: 100, sharesPermille: 0 }; w.player!.talks = [{ post: { kind: 'ceo', companyId: led(w).id }, personId: far, first: terms, theirs: terms, rounds: 1, since: w.day, until: w.day + 900 }]; return far; }] },
  Courtship: { withId: ['bound', 'whom one may court is no relative'] },
  Motion: { id: 'none', companyId: 'none', proposerId: ['bound', inVote('proposerId')], backers: 'part', votes: ['bound', inVote('votes')] }, Lean: { who: 'said', towards: 'said' },
  Fund: { id: 'none', familyId: 'none' }, InvestorProfile: { holderId: 'part' },
  Round: { id: 'none', companyId: 'none', commitments: ['bound', inRound('commitments')], seatRequests: ['bound', inRound('seatRequests')], askedBelow: ['said', inRound('askedBelow')] },
  News: { id: 'none', companyId: 'none', personId: ['said', ({ w, far }) => { w.news.at(-1)!.personId = far; return far; }] }, StoryEvent: { ref: ['said', ({ w, far }) => { w.stories[w.companyIds[0]!] = [{ day: w.day, kind: 'ceo', ref: far, label: null }]; return far; }] },
  Attention: { motionIds: 'none', bidIds: 'none' }, Setback: { id: 'none', companyId: 'none' }, Bond: { to: ['gone', ({ w, far }) => { w.bonds[mkPerson(w).id] = [{ to: far, since: w.day, notes: [['hired', w.day, 10, null]] }]; return far; }] },
  Dynasty: { familyId: 'none', founderId: 'said', nextKinId: 'none' }, Head: { personId: ['bound', ({ w, me, far }) => { w.dynasty!.heads.unshift({ personId: far, from: w.startDay - 10, to: w.day - 10, why: 'founded' }); w.dynasty!.heads[1]!.why = 'retired'; w.dynasty!.founderId = far; void me; return far; }], heirs: ['said', ({ w, far }) => { w.dynasty!.heads[0]!.heirs = [far]; return far; }], moments: 'said' },
  House: { headId: ['bound', ({ w, wed }) => { const { familyId } = w.persons[wed]!; w.houses[familyId] = { headId: wed, since: w.day, prestige: 0.3 }; return wed; }] }, HouseMarket: { companyId: 'none', lostId: 'none' },
  HouseTie: { a: 'none', b: 'none', personIds: ['said', ({ w, far }) => { const [a, b] = Object.keys(w.houses).map(Number); w.houseTies.push({ a: a!, b: b!, kind: 'alliance', since: w.day, until: w.day + 900, why: 'asked', personIds: [far] }); return far; }] },
  Will: { heirId: ['bound', inWill], shares: ['bound', ({ w, me, far }) => { w.wills[me] = { day: w.day, heirId: null, shares: { [w.companyIds[0]!]: [[far, 1000]] }, cash: [], rest: [] }; return far; }] },
  Gift: { from: ['bound', ({ w, me, far }) => { w.gifts.push({ from: far, to: me, day: w.day - 40, companyId: null, shares: 0, value: 1_000_00, tax: 0 }); return far; }], to: ['bound', inGift], companyId: 'none' },
  TaxDue: { personId: ['bound', inTax], fromId: ['bound', ({ w, me, far }) => { w.taxDue.push({ personId: me, fromId: far, left: 1_000_00, parts: 5, nextDay: addMonths(w.day, 12) }); return far; }] },
  Pact: { id: 'none', companyId: 'none', leadId: 'part', memberIds: 'part' },
  Passing: { deadId: ['bound', 'from a death to the choice no year turns'], playable: ['bound', 'the same'] }, EstatePart: { personId: ['bound', 'the same'], shares: 'none' },
  Identities: { companies: 'none', personIds: ['gone', ({ w, far }) => { w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [far], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } }; return far; }], hired: ['gone', ({ w, far }) => { w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [far], hired: [far], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } }; return far; }], familyIds: 'none', drawnNames: 'none' },
  type: { Deed: 'none', CardMoment: 'none', DayMoment: 'said', Note: 'none', SoughtPost: 'none', Bequest: ['bound', inWill] },
  /** Where an id stands in the text of a key, or among numbers: no type says so. */
  untold: { 'Motion.payload': ['bound', inVote('payload')], 'Motion.payload.askedBy': ['bound', inVote('askedBy')], 'World.heldSince': 'part', 'World.tradedToday': 'said', 'PlayerState.lifeLast': ['gone', ({ w, far }) => { w.player!.lifeLast = { [`prestitoAmico:${far}`]: w.day }; return far; }], 'News.data': ['said', ({ w, far }) => { w.news.at(-1)!.data = { ...w.news.at(-1)!.data, otherId: far }; return far; }] },
};

/** More relatives than there is room for: a child, a child of theirs, and who these have married; the two last are far, and have nothing in the world. */
function scene(): Scene {
  const w = withPlayer('large', { world: smallWorld(794, 0.05) }), me = w.playerId!;
  const child = bearChild(w, [me], w.day - 62 * 366), far = bearChild(w, [child], w.day - 34 * 366), other = bearChild(w, [child], w.day - 32 * 366), wed = mkPerson(w).id;
  beginWedding(w, other, wed);
  for (const id of [far, other, wed]) if (balance(w, id) > 0) transfer(w, id, WORLD, balance(w, id), 'living');
  w.pack.params.dynasty.living = 1;
  return { w, me, far, wed };
}

describe('who leaves the scene', () => {
  it('has a line for every field that holds an id, and for nothing else', () => {
    const { records, types } = savedRecords(), holdsId = (type: string) => /\bId\b/.test(type);
    const found = [...records].flatMap(([name, fields]) => [...fields].flatMap(([field, type]) => (holdsId(type) ? [`${name}.${field}`] : [])));
    found.push(...[...types].flatMap(([name, type]) => (holdsId(type) ? [`type.${name}`] : [])));
    const told = Object.entries(NAMES).flatMap(([name, fields]) => (name === 'untold' ? [] : Object.keys(fields).map((field) => `${name}.${field}`)));
    expect(found.filter((one) => !told.includes(one))).toEqual([]);
    expect(told.filter((one) => !found.includes(one))).toEqual([]);
  });

  /** As on each 1 January (`stepYear`, tick.ts). */
  const turns = (w: World): void => { stepFamilyYear(w); tidyMemory(w); };

  it('are all of them, where nothing names them', () => {
    const { w, far, wed } = scene();
    turns(w);
    expect([w.persons[far], w.persons[wed]]).toEqual([undefined, undefined]);
    expect(checkInvariants(w)).toEqual([]);
  });

  const ways = Object.entries(NAMES).flatMap(([name, fields]) => Object.entries(fields).flatMap(([field, how]) => (typeof how === 'string' || typeof how[1] === 'string' ? [] : [[`${name}.${field}`, how[0], how[1]] as [string, 'bound' | 'gone' | 'said', Names]])));
  it.each(ways)('%s (%s): the game is whole on the day after, opens again and goes on', (where, how, names) => {
    const made = scene(), { w, me } = made, one = names(made);
    if (how === 'bound') expect(boundPeople(w), where).toContain(one);
    turns(w);
    if (how === 'bound') expect(w.persons[one], where).toBeDefined();
    else expect(w.persons[one], where).toBeUndefined();
    expect(checkInvariants(w), where).toEqual([]);
    for (const view of [headerView, estateView, familyView, storyView]) expect(() => view(w, me), where).not.toThrow();
    const again = deserialize(serialize(w));
    advanceDays(again, 40);
    expect(checkInvariants(again), where).toEqual([]);
  });
});
