import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, dayFromIso, ymd } from '../../src/engine/calendar';
import { setExtra, unpackColumns } from '../../src/engine/columns';
import { personCame } from '../../src/engine/beside';
import { syncBoard } from '../../src/engine/board';
import { holdersOf, issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import type { DataPack, SetbackDef } from '../../src/engine/datapack';
import { refreshAttention, stepMotionsDay } from '../../src/engine/governance';
import { HOLDING_FROM } from '../../src/engine/holdingIds';
import { GREAT_FROM } from '../../src/engine/kinIds';
import { makeTie } from '../../src/engine/houseTies';
import { initialMarkets } from '../../src/engine/macro';
import { salaryFor } from '../../src/engine/pay';
import { seedRng } from '../../src/engine/rng';
import { note } from '../../src/engine/bonds';
import { bornLook } from '../../src/engine/looks';
import { beginWedding, endWedding } from '../../src/engine/household';
import { kinOf } from '../../src/engine/kin';
import { FAMILIES_FOR_OLD_GAMES, NOTES_OF_FAMILIES } from '../../src/engine/migrations/family';
import { ESTATES_FOR_OLD_GAMES, NOTES_OF_ESTATES } from '../../src/engine/migrations/estate';
import { HOLDINGS_FOR_OLD_GAMES, NOTES_OF_HOLDINGS } from '../../src/engine/migrations/holding';
import { HOUSES_FOR_OLD_GAMES } from '../../src/engine/migrations/houses';
import { PUBLIC_CARDS_FOR_OLD_GAMES, PUBLIC_LIFE_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { TALK_CARDS_FOR_OLD_GAMES, toTalk } from '../../src/engine/migrations/talk';
import type { PublicParams } from '../../src/engine/publicPack';
import { bringKin } from '../../src/engine/people';
import type { NewKin } from '../../src/engine/people';
import { TRAIT_CHOICES_FOR_OLD_GAMES } from '../../src/engine/migrations/character';
import { addRole } from '../../src/engine/roles';
import { SAVE_VERSION } from '../../src/engine/save';
import { stepRoundsDay } from '../../src/engine/rounds';
import { addPlayer } from '../../src/engine/player';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { appointCeo } from '../../src/engine/team';
import { insertAscending } from '../../src/engine/util';
import { newWorkId } from '../../src/engine/workIds';
import { createWorld } from '../../src/engine/worldgen';
import { transfer } from '../../src/engine/ledger';
import { isToCome } from '../../src/engine/loosen';
import { bornHolding } from '../../src/engine/lifecycle';
import { rememberThoseWhoDied } from '../../src/engine/memory';
import { buryDead } from '../../src/engine/tick';
import { ABILITIES, PUBLIC, WORLD } from '../../src/engine/types';
import type {
  Company, ExecArea, Fund, Holding, Id, InvestorProfile, Motion, Person, PlayerSetup, Round, World,
} from '../../src/engine/types';

/** Checked once: some tests make thousands of worlds, and there are more cards to check than anything else. Each world has a copy of its own. */
const CHECKED = loadDataPack(rawFittizioIt);

/** An empty but valid world, whose sectors have no cycles and where trading listed shares is free, so that sums are round ones. */
export function mkWorld(seed: number): World {
  const start = dayFromIso('2027-01-01');
  const pack = structuredClone(CHECKED);
  pack.params.model.cycle.on = false;
  Object.assign(pack.params.model, { matureFloor: 0, floorsMeet: false });
  pack.params.model.stockMarket = { halfLifeDays: 60, dealingCost: 0, view: { perStar: 0, reversion: 0, sd: 0 } };
  return {
    version: SAVE_VERSION,
    seed,
    scale: 1,
    pack,
    day: start,
    startDay: start,
    rng: seedRng(seed),
    nextId: 10,
    cash: {},
    persons: {},
    families: {},
    past: {},
    careers: {},
    roles: {},
    talent: [],
    companies: {},
    companyIds: [],
    tombstones: {},
    holdings: {},
    playerId: null,
    player: null,
    motions: {},
    motionIds: [],
    funds: {},
    investorProfiles: {},
    rounds: {},
    roundIds: [],
    news: [],
    stories: {},
    playerNewsCount: 0,
    heldSince: {},
    tradedToday: {},
    macro: { sentiment: 0, growth: 0, rate: 0.03 },
    markets: initialMarkets(pack, start),
    settings: { autoPauseOnDecision: true, pauseThreshold: 0.01 },
    attention: { motionIds: [], bidIds: [] },
    nextWorkId: 1,
    setbacks: {},
    bonds: {},
    dynasty: null,
    holdingIds: [],
    nextHoldingId: HOLDING_FROM,
    wills: {},
    gifts: [],
    taxDue: [],
    pacts: {},
    passing: null,
    houses: {},
    houseTies: [], houseNews: [],
    nextHouseKinId: GREAT_FROM,
    holdingCash: {},
  };
}

/** The pack of a world in which nobody but the player has a holding, nor is there a great family but theirs, nor is anybody known by everybody, as before those of the world: for saves of versions that knew none, and for worlds that are to be as they were. */
export function withoutGroups(pack: DataPack): DataPack {
  const copy = structuredClone(pack);
  copy.params.holding.reach = 'player';
  copy.params.houses.reach = 'player';
  copy.params.estate.reach = 'player';
  copy.params.publicLife.reach = 'none';
  return copy;
}

/** A world, or a game, in which there is no public life: nobody is known by everybody. */
export function withoutPublicLife(w: World, reach: 'none' | 'player' = 'none'): World {
  w.pack.params.publicLife.reach = reach;
  for (const person of Object.values(w.persons)) person.repPublic = 0;
  return w;
}

/**
 * The pack with abilities as they were before traits, for the fingerprints of worlds without a player: they show that nothing but traits has
 * moved those worlds, and are taken again once, with the calibration of delivery 3B (Task 13), which takes this away.
 */
export function withoutTraits(pack: DataPack): DataPack {
  const copy = structuredClone(pack);
  copy.params.traits.reach = 'player';
  return copy;
}

/**
 * A world that is small through and through: as many companies as `scale` says, born at that
 * pace, in markets of that size. It lives long lives in seconds.
 */
export function smallWorld(seed: number, scale: number): World {
  const raw = structuredClone(rawFittizioIt);
  for (const sector of raw.sectors as { marketSize: number }[]) sector.marketSize = Math.round(sector.marketSize * scale);
  return createWorld(loadDataPack(raw), { seed, scale });
}

/** A sound face, of nobody. */
export const LOOK = bornLook(717, 1, 2);

export const PLAYER: PlayerSetup = {
  firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'medium',
};

/** A world (an empty one, unless given) with the player in it. */
export function withPlayer(
  start: PlayerSetup['start'],
  opts: Partial<Omit<PlayerSetup, 'start'>> & { world?: World } = {},
): World {
  const { world = mkWorld(1), ...setup } = opts;
  addPlayer(world, { ...PLAYER, ...setup, start });
  return world;
}

/** The setbacks of an old save as version 11 has them: with the choices of a character after the others. */
export const withTraitChoices = (setbacks: SetbackDef[]): unknown[] =>
  setbacks.map((def) => ({ ...def, options: [...def.options, ...(TRAIT_CHOICES_FOR_OLD_GAMES[def.id] ?? [])] }));

/** Makes of a game with a player one begun before characters: theirs is not written anywhere, and traits count for them alone. */
export function asBeforeCharacters(w: World): World {
  const me = w.persons[w.playerId!]!;
  w.pack.params.traits.reach = 'player';
  for (const key of ['look', 'traits', 'kin', 'origin'] as const) setExtra(me, key, undefined);
  w.player!.knownTraits = {};
  return w;
}

/** Nobody has heard of the player: no company asks for them of its own accord. */
export function asUnknown(w: World): World {
  w.persons[w.playerId!]!.repIndustry = w.pack.params.fame.initial[0];
  return w;
}

/** What a world has of holdings that has never had any. */
export const NO_HOLDINGS = { holdingIds: [], nextHoldingId: HOLDING_FROM, holdingCash: {} };
/** Of what people leave, what a world has where nobody has thought of it. */
export const NO_LEGACY = { wills: {}, gifts: [], taxDue: [], pacts: {}, passing: null };
/** The same of the great families, but for that of who is played, which there always is. */
export const HOUSE_FIELDS = ['houses', 'houseTies', 'houseNews', 'nextHouseKinId'];
export const NO_OTHER_HOUSES = { houseTies: [], houseNews: [], nextHouseKinId: GREAT_FROM };

/** Inserts a minimal valid company, with no shares issued, and returns it; whoever leads it, if a person already there, has the post. */
export function mkCompany(w: World, overrides: Partial<Company> = {}): Company {
  const id = overrides.id ?? w.nextId;
  w.nextId = Math.max(w.nextId, id + 1);
  const company: Company = {
    id,
    name: `Company ${id}`,
    sectorId: w.pack.sectors[0]!.id,
    country: 'IT',
    currency: 'EUR',
    stage: 'seed',
    foundedDay: w.day,
    employees: 0,
    revenueM: 0,
    costsM: 0,
    debt: 0,
    quality: 0.5,
    polish: 0,
    nameFactor: 1,
    marketView: 1,
    maturity: overrides.stage === 'mature' || overrides.stage === 'decline' ? 1 : 0,
    marketShare: 0,
    ceoId: 0,
    ceoSinceDay: overrides.foundedDay ?? w.day,
    ceoPayM: 0,
    course: 'balance',
    courseSinceDay: overrides.foundedDay ?? w.day,
    grants: [],
    execs: { finance: null, operations: null, commercial: null, product: null },
    board: null,
    shares: {},
    sharesOutstanding: 0,
    listed: false,
    price: null,
    distressMonths: 0,
    badYears: 0,
    roundsClosed: 0,
    lastFailedRoundDay: null,
    seekingSaleUntil: null,
    pendingMotionIds: [],
    lastRoundId: null,
    history: [],
    ...overrides,
  };
  w.companies[id] = company;
  insertAscending(w.companyIds, id);
  if (w.persons[company.ceoId] !== undefined) {
    addRole(w, { personId: company.ceoId, companyId: id, kind: 'ceo', area: null, sinceDay: company.ceoSinceDay });
  }
  return company;
}

/** Makes somebody as good as that at everything, 0..1, with nothing more to come. */
export function setSkill(person: Person, skill: number): void {
  if (person.flat !== undefined) person.flat = skill;
  else person.abilities = ABILITIES.flatMap(() => [skill, skill]);
}

/**
 * Inserts a minimal valid person, with a family if theirs is missing, and returns it: as good at
 * everything as `skill` says, and average without; with no character unless the test
 * gives them one (`traits: undefined` for the one they would be born with).
 */
export function mkPerson(w: World, { skill = 0.5, ...overrides }: Partial<Person> & { skill?: number } = {}): Person {
  const id = overrides.id ?? w.nextId;
  w.nextId = Math.max(w.nextId, id + 1);
  const person: Person = {
    id,
    firstName: 'Name',
    lastName: `Surname ${id}`,
    sex: 'f',
    birthDay: dayFromIso('1985-01-01'),
    deathDay: null,
    familyId: 0,
    country: 'IT',
    currency: 'EUR',
    repIndustry: 0.5,
    repPublic: 0,
    isPlayer: false,
    ...(w.pack.params.abilities.grows ? {} : { flat: skill }),
    ...overrides,
  };
  if (person.abilities === undefined) setSkill(person, skill);
  if (!('traits' in overrides)) setExtra(person, 'traits', []);
  w.persons[id] = person;
  personCame(w, person);
  w.families[person.familyId] ??= { id: person.familyId, name: person.lastName, memberIds: [] };
  if (person.deathDay === null) insertAscending(w.families[person.familyId]!.memberIds, id);
  return person;
}

/**
 * Fills the four first-level posts of the company with new people of that skill, paid
 * nothing: with average ones, the company runs as if nobody's skill counted.
 */
export function mkTeam(w: World, c: Company, skill = 0.5): Person[] {
  return (['finance', 'operations', 'commercial', 'product'] as const).map((area) => {
    const person = mkPerson(w, { skill });
    c.execs[area] = { personId: person.id, sinceDay: w.day, salaryM: 0 };
    addRole(w, { personId: person.id, companyId: c.id, kind: 'cLevel', area, sinceDay: w.day });
    return person;
  });
}

/**
 * Gives the company a board of those people, who sit by nobody's right, in that order;
 * `chair`, one of them, chairs it. As large as they are, and never smaller than three.
 */
export function mkBoard(w: World, c: Company, persons: Id[], chair?: Id): void {
  const size = Math.min(w.pack.params.team.board.maxSize, Math.max(3, persons.length));
  c.board = { size, seats: [], chairId: chair ?? null, chairSinceDay: chair === undefined ? null : w.day, investorRights: [] };
  for (const personId of persons) {
    c.board.seats.push({ personId, kind: 'independent', holderId: null, sinceDay: w.day });
    const kind = personId === chair ? 'chair' : 'director';
    addRole(w, { personId, companyId: c.id, kind, area: null, sinceDay: w.day });
  }
}

/**
 * Pays whoever leads the company and its executives what the engine would have each of
 * them paid: the figure of the stage, more or less by the stars everybody gives them.
 */
export function payTeam(w: World, c: Company): void {
  c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
  for (const [area, exec] of Object.entries(c.execs) as [ExecArea, Company['execs'][ExecArea]][]) {
    if (exec !== null) exec.salaryM = salaryFor(w, c, exec.personId, area);
  }
}

/** Inserts a fund with no cash and no investor profile, and returns it. */
export function mkFund(w: World, overrides: Partial<Fund> = {}): Fund {
  const id = overrides.id ?? w.nextId;
  w.nextId = Math.max(w.nextId, id + 1);
  const fund: Fund = {
    id, name: `Fund ${id}`, kind: 'vc', familyId: null, country: 'IT', currency: 'EUR', ...overrides,
  };
  w.funds[id] = fund;
  return fund;
}

/** Gives a holder an investor profile that accepts every stage and sector. */
export function mkInvestor(
  w: World,
  holderId: Id,
  overrides: Partial<Omit<InvestorProfile, 'holderId'>> = {},
): InvestorProfile {
  const profile: InvestorProfile = {
    holderId,
    kind: w.funds[holderId]?.kind ?? 'angel',
    stages: ['idea', 'seed', 'early', 'growth', 'mature', 'decline'],
    sectors: null,
    ticketMin: 10_000_00,
    ticketMax: 100_000_00,
    ...overrides,
  };
  w.investorProfiles[holderId] = profile;
  return profile;
}

/**
 * Gives the people in the parsed JSON of a world of today the one ability they had before version 8, and
 * takes from it all that came with the five: a hand-made save of version 7 or before starts from here.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- an old shape has no type
export function withOneAbility(raw: any): any {
  unpackColumns(raw);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
  for (const person of Object.values<any>(raw.persons)) {
    person.skill = person.flat ?? person.abilities?.[0] ?? 0.5;
    for (const field of ['schooling', 'flat', 'abilities', 'raises']) delete person[field];
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
  for (const point of (raw.player?.careerHistory ?? []) as any[]) {
    point.skill = point.abilities[0];
    delete point.abilities;
  }
  const { params } = raw.pack;
  delete params.abilities;
  delete params.team.board.betterCeoStars;
  for (const field of ['postsSeeWithin', 'postStarsHalfWidth', 'potentialExtraHalfWidth']) delete params.knowledge[field];
  return raw;
}

/**
 * Takes from the parsed JSON of a world of today everything that teams added to its
 * shape, as in a save made just before them: a hand-made old save starts from here.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- an old shape has no type
export function withoutTeams(raw: any): any {
  withOneAbility(raw);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
  raw.roles = Object.values<any[]>(raw.roles).flat()
    // Nobody was an executive then, and no company had a board.
    .filter(({ kind }) => kind === 'ceo')
    .map(({ personId, companyId, kind, sinceDay }) => ({ personId, companyId, kind, sinceDay }));
  delete raw.talent;
  delete raw.pack.params.team;
  delete raw.pack.params.fame;
  const drop = (records: Record<string, Record<string, unknown>>, fields: string[]) => {
    for (const record of Object.values(records)) for (const field of fields) delete record[field];
  };
  drop(raw.companies, ['course', 'courseSinceDay', 'grants', 'ceoSinceDay', 'ceoPayM', 'execs', 'board']);
  drop(raw.motions, ['body', 'votingFromDay', 'deferredOnce', 'backers', 'order']);
  drop(raw.rounds, ['seatOffered', 'seatRequests']);
  if (raw.player !== null) delete raw.player.careerHistory;
  return raw;
}

/** Prices follow the true value alone, whatever the stars, so that sums are round ones. */
export function ignoreReputation(w: World): void {
  w.pack.params.model.reputation = {
    perQualityStar: 0, perCeoStar: 0, band: [1, 1], fadesFromRevenueY: 1_000_000_00, monthlyStep: 0.02, crowding: 0,
  };
}

/** Forgets every motion, as if none had been opened. */
export function dropMotions(w: World): void {
  w.motions = {};
  w.motionIds = [];
  for (const c of Object.values(w.companies)) c.pendingMotionIds = [];
}

/** Jumps to the round's closing day and runs the round step. */
export function closeNow(w: World, round: Round): void {
  w.day = round.closesDay;
  stepRoundsDay(w);
}

/** Lets `n` days pass for the open motions only; returns those resolved along the way. */
export function runDays(
  w: World,
  n: number,
  aiVote: (m: Motion, holderId: Id) => 'yes' | 'no' | null = () => null,
): Motion[] {
  const resolved: Motion[] = [];
  for (let i = 0; i < n; i++) {
    w.day++;
    resolved.push(...stepMotionsDay(w, aiVote));
  }
  return resolved;
}

/** Something that may happen, for the tests of those who only keep it. */
export const FERMO: SetbackDef = {
  id: 'fermo', area: 'operations', stages: ['growth', 'mature'], needs: [], weight: 1, prudent: 0,
  options: [
    { base: 0.7, always: [{ k: 'cash', monthsOfCosts: -0.5 }], good: [], bad: [{ k: 'growth', monthly: -0.01, months: 3 }] },
    { base: 0.4, always: [], good: [{ k: 'quality', delta: 0.01 }], bad: [{ k: 'costs', factor: 1.05, months: 6 }] },
  ],
};

/** The world as a save has it: without the empty places its companies keep for what they may come to have (loosen.ts). Of anything else that is undefined it says so. */
export const asWritten = (w: World): World => ({
  ...w, companies: Object.fromEntries(Object.entries(w.companies).map(([id, c]) => [id, Object.fromEntries(Object.entries(c).filter(([key, value]) => value !== undefined || !isToCome(key))) as unknown as Company])),
});

/**
 * One of everything that the working life of the player may leave in a world, as it is kept: the
 * player leads the first company, which may be overtaken; an offer and two applications are about others.
 */
export function addWork(w: World): Company {
  const [led, other, third] = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.ceoId !== w.playerId);
  const { day } = w;
  w.pack.setbacks.push(FERMO);
  appointCeo(w, led!, w.playerId!, 'dismissed');
  led!.challenge = { sinceDay: day, fallsOn: day + 400, endsOn: day + 900, keep: 0.5, fallen: false, answer: 0.1, effort: 1 };
  led!.effects = [{ from: day, until: day + 60, growthM: -0.01 }, { from: day, until: day + 90, costs: 1.05 }];
  const setback = { id: newWorkId(w), companyId: led!.id, def: FERMO.id, openedDay: day, deadlineDay: day + 14 };
  w.setbacks[setback.id] = setback;
  const player = w.player!;
  const offer = { id: newWorkId(w), companyId: other!.id, kind: 'ceo', area: null, payM: 5_000_00, sharesPart: 0.01, openedDay: day, expiresDay: day + 14, why: 'retired' } as const;
  player.jobOffers[offer.id] = offer;
  const asked = { id: newWorkId(w), companyId: third!.id, kind: 'ceo', area: null, sinceDay: day, answersDay: day + 365 } as const;
  const refused = { ...asked, id: newWorkId(w), companyId: other!.id, answersDay: day, refused: { day, why: 'notHiring' } } as const;
  for (const application of [asked, refused]) player.applications[application.id] = application;
  player.delegated[led!.id] = { hiring: false, funding: true };
  return led!;
}

/** A company of the player's own, as if they had founded it today with somebody at its head and shares kept for executives. */
export function addFounded(w: World): Company {
  const player = w.playerId!;
  const c = mkCompany(w, { stage: 'idea', ceoId: mkPerson(w).id });
  issueShares(w, c.id, player, 10_000);
  onPlayerPurchase(w, player, c.id, 47_500_00);
  (w.player!.founded ??= {})[c.id] = {
    id: c.id, day: w.day, sectorId: c.sectorId, logo: [2, 'linea', 100, 'ff0000', [['c', 50, 50, [1, 2]]]], pool: 1_000,
    lead: { personId: c.ceoId, payM: 2_000_00, sharesDue: 500 }, paidIn: 47_500_00, own: 47_500_00, taken: 0, worked: 0,
  };
  w.player!.earlyBuyers = { year: ymd(w.day).y, ids: [mkPerson(w).id] };
  return c;
}

/** The player has all that a character may have, and a parent who thinks something of them and of whom they know something. */
export function addCharacter(w: World): { parent: Id } {
  const me = w.persons[w.playerId!]!;
  const mine = { parents: [] as Id[], partners: [], children: [] };
  const extras: Partial<Person> = {
    look: LOOK, traits: ['prudente', 'leale', 'temprato'], kin: mine, origin: { family: 'business', trade: 'finance', place: 4, points: 45 },
    study: { courseId: 'breve', ability: 'finance', sectorId: null, from: w.day, until: w.day + 90 },
    studied: [{ courseId: 'settore', ability: null, sectorId: w.pack.sectors[0]!.id, day: w.day - 30 }, { courseId: 'breve', ability: 'lead', sectorId: null, day: w.day - 5 }],
  };
  for (const key of Object.keys(extras) as (keyof typeof extras & 'look')[]) setExtra(me, key, extras[key]);
  const mother = mkPerson(w, { familyId: me.familyId });
  const parent = mother.id;
  setExtra(mother, 'look', bornLook(717, 3, 4));
  setExtra(mother, 'traits', ['avido', 'paziente']);
  setExtra(mother, 'kin', { parents: [], partners: [], children: [me.id] });
  mine.parents.push(parent);
  note(w, parent, me.id, 'savedCompany', w.companyIds[0]);
  note(w, parent, me.id, 'familyFriend');
  Object.assign(w.bonds[parent]![0]!, { tie: 'mentor', tieSince: w.day });
  w.player!.knownTraits[parent] = 1;
  return { parent };
}

/** What a player has of all that before anything has happened. */
/** Of public life: private. */
export const NO_PUBLIC = { publicLife: { presence: 'reserved', care: 'self', followers: 0, credit: 0.7, earned: 0, years: [], told: {} } };
export const NO_LIFE = { lifeCards: {}, lifeLast: {}, favours: {}, lifeLoans: {}, lifeBusy: [], courtship: null, ...NO_PUBLIC };

/** What versions 17 and 18 add to the numbers of an old game, and to its cards (see migrations/publicLife.ts and talk.ts). */
export const PUBLIC_NUMBERS: { publicLife: PublicParams } = toTalk({ pack: { params: { publicLife: PUBLIC_LIFE_FOR_OLD_GAMES }, lifeEvents: [] } }).pack.params;
export const PUBLIC_CARDS: readonly unknown[] = [...PUBLIC_CARDS_FOR_OLD_GAMES, ...TALK_CARDS_FOR_OLD_GAMES];

type WithNotes = { bonds: { weights: object; years: object } };
const noted = <P extends WithNotes>({ bonds }: P, { weights, years }: P['bonds']) => ({ ...bonds, weights: { ...bonds.weights, ...weights }, years: { ...bonds.years, ...years } });

/** The parameters of an old game with those of what people leave, as version 15 gives them (see migrations/estate.ts). */
export const withEstates = <P extends WithNotes>(params: P) => ({ ...params, estate: ESTATES_FOR_OLD_GAMES, houses: HOUSES_FOR_OLD_GAMES, ...PUBLIC_NUMBERS, bonds: noted(params, NOTES_OF_ESTATES) });
/** The same with those of holdings too, as version 14 gives them (see migrations/holding.ts). */
export const withHoldings = <P extends WithNotes>(params: P) => withEstates({ ...params, holding: HOLDINGS_FOR_OLD_GAMES, bonds: noted(params, NOTES_OF_HOLDINGS) });
/** The same with those of families too, as version 13 gives them (see migrations/family.ts). */
export const withFamilies = <P extends WithNotes>(params: P) => withHoldings({
  ...params, ...FAMILIES_FOR_OLD_GAMES, bonds: { ...noted(params, NOTES_OF_FAMILIES), kin: NOTES_OF_FAMILIES.kin, childhood: NOTES_OF_FAMILIES.childhood },
});

/**
 * The player has a family: somebody they have married, who has come into the world for it, and with whom they want another child; a daughter of eight at school, taught by
 * nobody, and a son of nineteen, by somebody they are no more married to, who studies; and something of each of them is open.
 */
export function addFamily(w: World): { spouse: Id; former: Id; daughter: Id; son: Id } {
  const me = w.persons[w.playerId!]!;
  const years = (n: number) => w.day - Math.ceil(n * 365.2425) - 3;
  const bring = (firstName: string, lastName: string, sex: 'm' | 'f', age: number, more: Partial<NewKin> = {}) =>
    bringKin(w, { firstName, lastName, sex, birthDay: years(age), familyId: null, ...more }).id;
  const former = bring('Ugo', 'Prati', 'm', 44, { look: bornLook(1, 5, 6) });
  const spouse = bring('Bruno', 'Costa', 'm', 41, { look: bornLook(1, 2, 3), traits: ['leale'] });
  beginWedding(w, me.id, former);
  endWedding(w, me.id, 'parted');
  beginWedding(w, me.id, spouse, { ownWorth: 90_000_00, warmth: 62 });
  const child = (firstName: string, sex: 'm' | 'f', age: number, other: Id) => {
    const id = bring(firstName, me.lastName, sex, age, { familyId: me.familyId, gifts: [0.5, 0.55, 0.45, 0.5, 0.6], traits: ['prudente'], kin: { parents: [me.id, other], partners: [], children: [] } });
    for (const parent of [me.id, other]) setExtra(w.persons[parent]!, 'kin', { ...kinOf(w, parent), children: [...kinOf(w, parent).children, id] });
    return id;
  };
  const [son, daughter] = [child('Leo', 'm', 19, former), child('Nina', 'f', 8, spouse)];
  setExtra(w.persons[daughter]!, 'upbringing', { school: 'private', since: years(2), named: true, mentorId: null, years: [1, 1, 0], asks: w.day });
  setExtra(w.persons[son]!, 'upbringing', { school: 'state', since: years(5), named: true, mentorId: null, years: [13, 0, 0], studies: { level: 'degree', field: 'finance', until: w.day + 900 } });
  setExtra(w.persons[spouse]!, 'ills', [{ id: 'serious', since: w.day - 20, until: w.day + 400, care: 1, chosen: true }]);
  setExtra(me, 'ills', [{ id: 'ailment', since: w.day - 100, until: null, care: 0 }]);
  Object.assign(w.player!, { wantsChild: w.day - 50, parted: { [former]: w.day - 700 }, strain: { inARow: 2, inAll: 9 } });
  return { spouse, former, daughter, son };
}

/**
 * With a family like that, one of everything that somebody leaves or agrees: a will of the player's; a gift to the son, of shares, and one of cash; a tax he still owes on what his grandfather left (in a game that knows of none, on what somebody did); and a pact
 * between him and the player on the company of which both have shares.
 */
export function addLegacy(w: World): ReturnType<typeof addFamily> & { companyId: Id; pact: Id } {
  const me = w.playerId!, family = addFamily(w), { son, daughter, spouse } = family;
  const [grandfather] = kinOf(w, me).parents;
  const c = w.companies[w.companyIds.find((id) => w.companies[id]!.listed && w.companies[id]!.sharesOutstanding > 5_000)!]!;
  for (const [holderId, shares] of [[me, 300], [son, 200]] as const) transferShares(w, c.id, holdersOf(w, c.id).find((one) => one.holderId !== me)!.holderId, holderId, shares);
  onPlayerPurchase(w, me, c.id, 3_000_00);
  setExtra(w.persons[son]!, 'basis', { [c.id]: 1_500_00 });
  w.wills[me] = { day: w.day - 40, heirId: daughter, shares: { [c.id]: [[daughter, 600], [son, 400]] }, cash: [[spouse, 1000]], rest: [] };
  w.gifts.push({ from: me, to: son, day: w.day - 400, companyId: c.id, shares: 200, value: 2_000_00, tax: 200_00 }, { from: me, to: son, day: w.day - 30, companyId: null, shares: 0, value: 5_000_00, tax: 0 });
  w.taxDue.push({ personId: son, fromId: grandfather ?? me, left: 30_000_00, parts: 3, nextDay: w.day + 100 });
  const pact = newWorkId(w);
  w.pacts = { ...w.pacts, [pact]: { id: pact, companyId: c.id, leadId: me, memberIds: [me, son].sort((a, b) => a - b), since: w.day - 200, until: w.day + 1_600 } };
  refreshAttention(w);
  return { ...family, companyId: c.id, pact };
}

/**
 * Two great families of the world beside that of the player, as houses.ts will leave them: each led by who has more than half of a listed company, who is married and has two children, one of age; the first an
 * ally of the player's, the second at feud with it. In a world begun with them.
 */
export function addHouses(w: World): { ally: Id; foe: Id; heads: [Id, Id]; children: [[Id, Id], [Id, Id]]; companyIds: [Id, Id] } {
  const mine = w.dynasty!.familyId, years = (n: number) => w.day - Math.ceil(n * 365.2425);
  const listed = w.companyIds.map((id) => w.companies[id]!).filter((c) => c.listed && w.persons[c.ceoId]?.kin === undefined && c.ceoId !== w.playerId);
  const [first, second] = [listed[0]!, listed.find((c) => c.ceoId !== listed[0]!.ceoId && w.persons[c.ceoId]!.familyId !== w.persons[listed[0]!.ceoId]!.familyId)!];
  const found = [first, second].map((c) => {
    const head = w.persons[c.ceoId]!, { familyId, lastName } = head;
    if (years(55) < head.birthDay) head.birthDay = years(55);
    let missing = Math.floor(c.sharesOutstanding * 0.6) - (c.shares[head.id] ?? 0);
    for (const { holderId, shares } of holdersOf(w, c.id)) {
      const n = Math.min(shares, missing);
      if (holderId === head.id || n <= 0) continue;
      transferShares(w, c.id, holderId, head.id, n);
      missing -= n;
    }
    syncBoard(w, c);
    const spouse = bringKin(w, { of: 'house', firstName: head.sex === 'm' ? 'Nora' : 'Nico', lastName: 'Valli', sex: head.sex === 'm' ? 'f' : 'm', birthDay: years(50), familyId: null }).id;
    beginWedding(w, head.id, spouse);
    const children = ['Pia', 'Ugo'].map((firstName, i) => {
      const { id } = bringKin(w, { of: 'house', firstName, lastName, sex: i === 0 ? 'f' : 'm', birthDay: years(i === 0 ? 24 : 9), familyId, kin: { parents: [head.id, spouse], partners: [], children: [] } });
      for (const parent of [head.id, spouse]) w.persons[parent]!.kin!.children.push(id);
      return id;
    }) as [Id, Id];
    w.houses[familyId] = { headId: head.id, since: years(20), prestige: 0.6 };
    return { familyId, headId: head.id, children, companyId: c.id };
  });
  const [ally, foe] = [found[0]!, found[1]!];
  makeTie(w, mine, ally.familyId, 'alliance', 'partners', [w.playerId!, ally.headId]);
  makeTie(w, mine, foe.familyId, 'feud', 'takeover', [w.playerId!, foe.headId]);
  refreshAttention(w);
  return { ally: ally.familyId, foe: foe.familyId, heads: [ally.headId, foe.headId], children: [ally.children, foe.children], companyIds: [ally.companyId, foe.companyId] };
}

/** The player has died today, and it waits to be said as whom to go on: the son has had all there was. As tick.ts leaves it, but for what succession.ts will do. */
export function addPassing(w: World): ReturnType<typeof addLegacy> {
  const scene = addLegacy(w), { son, daughter } = scene;
  const me = w.playerId!, player = w.player!;
  const cash = w.cash[me]!, shares = (w.holdings[me] ?? []).map((id): [Id, number] => [id, w.companies[id]!.shares[me]!]);
  w.persons[me]!.deathDay = w.day;
  rememberThoseWhoDied(w, [me]);
  buryDead(w, me);
  Object.assign(player, { costBasis: {}, costDay: {}, received: {}, insiderSince: {}, listings: {}, offers: {}, bids: {} });
  w.passing = { deadId: me, day: w.day, parts: [{ personId: son, cash, shares, value: cash + 3_000_00, tax: 0 }], playable: [son, daughter] };
  refreshAttention(w);
  return scene;
}

/**
 * Something of each kind is open in the life of the player: a friend, of whom they asked something, a card about them, money lent to them, and
 * time that it takes. Ids of what is open, and of the friend.
 */
export function addLife(w: World): { friend: Id; card: Id; loan: Id } {
  const player = w.player!;
  const { id: friend } = mkPerson(w);
  note(w, friend, w.playerId!, 'hired', w.companyIds[0]);
  note(w, friend, w.playerId!, 'event', undefined, { weight: 12, cardId: 'nuovaAmicizia' });
  Object.assign(w.bonds[friend]![0]!, { tie: 'friend', tieSince: w.day });
  const [card, loan] = [newWorkId(w), newWorkId(w)];
  player.lifeCards[card] = { id: card, defId: 'prestitoAmico', personId: friend, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 80_000_00 };
  player.lifeLoans[loan] = { id: loan, defId: 'prestitoAmico', option: 1, personId: friend, companyId: null, sum: 1_000_00, openedDay: w.day, endDay: w.day + 300 };
  player.lifeLast = { nuovaAmicizia: w.day, [`prestitoAmico:${friend}`]: w.day };
  player.favours = { [friend]: w.day };
  player.lifeBusy = [{ points: 5, until: w.day + 20, defId: null, personId: friend }];
  return { friend, card, loan };
}

/** A holding with those shares given to those holders, and what each of its owners has of those companies: its part of each, 0..1, taken from who has most of it. */
export function mkHolding(
  w: World, { name = `Holding ${w.nextHoldingId}`, ceoId, holders, owns = [], cash = 0 }:
  { name?: string; ceoId: Id; holders: [holderId: Id, shares: number][]; owns?: [companyId: Id, part: number][]; cash?: number },
): Company & { holding: Holding } {
  const c = bornHolding(w, { name, ceoId });
  for (const [holderId, shares] of holders) issueShares(w, c.id, holderId, shares);
  if (cash > 0) {
    transfer(w, WORLD, c.id, cash, 'seed');
    c.holding.paidIn = cash;
  }
  for (const [companyId, part] of owns) {
    const other = w.companies[companyId]!;
    let missing = Math.floor(part * other.sharesOutstanding);
    for (const { holderId, shares } of holdersOf(w, companyId)) {
      const taken = Math.min(shares, missing);
      if (taken > 0) transferShares(w, companyId, holderId, c.id, taken);
      missing -= taken;
      if (holderId === w.playerId && (other.shares[holderId] ?? 0) === 0) for (const list of ['costBasis', 'costDay', 'received'] as const) delete w.player![list][companyId];
    }
    syncBoard(w, other);
  }
  syncBoard(w, c);
  return c;
}

/**
 * Twenty holdings, over companies of the world that work: five in a line whose highest is all the player's; one that the player has by halves with somebody, one of which they have a
 * few shares, and one that is listed; and the others in twos and threes of owners of the world.
 */
export function addGroups(w: World): { line: Id[]; halved: Id; small: Id; listed: Id; all: Id[] } {
  const me = w.playerId!, own = w.holdingIds.length;
  const isFree = (c: Company) => w.player!.founded?.[c.id] === undefined && c.stage !== 'idea' && c.pendingMotionIds.length === 0;
  const free = w.companyIds.filter((id) => isFree(w.companies[id]!));
  const owners = free.map((id) => w.companies[id]!.ceoId).filter((id) => id !== me);
  let next = 0;
  const under = (n: number, part: number): [Id, number][] => Array.from({ length: n }, () => [free[next++ % free.length]!, part]);
  // Five in a line, from the lowest up: each has a little more than half of the one below, and a company of its own.
  const line: Id[] = [];
  const friend = w.companies[free[0]!]!.ceoId;
  for (let level = 0; level < 5; level++) {
    const below: [Id, number][] = level === 0 ? [] : [[line[0]!, 0.51]];
    const c = mkHolding(w, { ceoId: me, holders: level === 4 ? [[me, 10_000]] : [[friend, 10_000]], owns: [...below, ...under(level === 0 ? 4 : 1, 0.6)], cash: 100_000_00 });
    line.unshift(c.id);
  }
  const other = w.companies[free.at(-1)!]!.ceoId;
  const halved = mkHolding(w, { ceoId: other, holders: [[me, 5_000], [other, 5_000]], owns: under(2, 0.55), cash: 50_000_00 });
  const small = mkHolding(w, { ceoId: other, holders: [[other, 8_000], [me, 2_000]], owns: under(2, 0.7), cash: 50_000_00 });
  const listed = mkHolding(w, { ceoId: other, holders: [[other, 60_000], [PUBLIC, 40_000]], owns: under(3, 0.8), cash: 500_000_00 });
  Object.assign(listed, { listed: true, price: 20_00 });
  listed.holding.listedOn = w.day;
  let lowest: Id | null = null;
  // Besides those that the world has made by itself.
  while (w.holdingIds.length < own + 20) {
    const [a, b] = [owners[next % owners.length]!, owners[(next + 1) % owners.length]!];
    const holders: [Id, number][] = a === b ? [[a, 1_000]] : [[a, 700], [b, 300]];
    // Every third one is above the one before.
    const top: [Id, number][] = lowest !== null && (w.holdingIds.length - own) % 3 === 0 ? [[lowest, 0.6]] : [];
    lowest = mkHolding(w, { ceoId: a, holders, owns: [...top, ...under(1, 0.5)], cash: 80_000_00 }).id;
  }
  return { line, halved: halved.id, small: small.id, listed: listed.id, all: w.holdingIds.slice(own) };
}

/** The holders of the company have said yes to the motion, however each of them would have voted: it is no more among those that wait, and is to be carried out. */
export function passed(w: World, motion: Motion): Motion {
  const c = w.companies[motion.companyId]!;
  Object.assign(motion, { status: 'passed', reported: true });
  c.pendingMotionIds = c.pendingMotionIds.filter((id) => id !== motion.id);
  refreshAttention(w);
  return motion;
}

/** A company that has sold so much a month for two years, with a tenth of it left: everybody can tell about what it is worth. */
export function mkEarning(w: World, revenueM: number, overrides: Partial<Company> = {}): Company {
  const history = Array.from({ length: 24 }, (_, i) => ({ day: addMonths(w.day, i - 24), revenue: revenueM, profit: Math.round(revenueM / 10), cash: 0, valuation: 0 }));
  return mkCompany(w, { stage: 'growth', foundedDay: w.day - 4_000, employees: 20, revenueM, costsM: Math.round(0.9 * revenueM), ceoId: mkPerson(w).id, history, ...overrides });
}
