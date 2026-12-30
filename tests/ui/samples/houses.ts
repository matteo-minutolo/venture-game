/** Samples of the great families, on which the pages are built before the engine makes them live: see ../samples.test.ts. The families are nobody's. */
import type { HouseNews } from '../../../src/engine/types';
import type { HouseRow, HousesView, HouseView, LifePerson } from '../../../src/engine/viewTypes';
import { BRUNO, LEO } from './family';

const ANNA: LifePerson = { id: 900, firstName: 'Anna', lastName: 'Bruni', sex: 'f' };
const DINO: LifePerson = { id: 410, firstName: 'Dino', lastName: 'Serpieri', sex: 'm' }, NORA: LifePerson = { id: 1_000_000_000, firstName: 'Nora', lastName: 'Valli', sex: 'f' };
const PIA: LifePerson = { id: 3_500_000_002, firstName: 'Pia', lastName: 'Serpieri', sex: 'f' }, IVO: LifePerson = { id: 512, firstName: 'Ivo', lastName: 'Morandi', sex: 'm' };

const MINE: HouseRow = {
  familyId: 901, name: 'Bruni', isMine: true, isGreat: false, sinceIso: '2027-01-01', prestige: 2.5, isFading: false, head: { person: ANNA, age: 61, fame: 3.5 }, members: 5, worth: { low: 90_000_000_00, high: 140_000_000_00 }, own: { low: 85_000_000_00, high: 135_000_000_00 }, companies: 3, tie: null,
};
const ALLY: HouseRow = {
  familyId: 77, name: 'Serpieri', isMine: false, isGreat: true, sinceIso: '1998-06-01', prestige: 4, isFading: false, head: { person: DINO, age: 66, fame: 4 }, members: 4, worth: { low: 800_000_000_00, high: 1_100_000_000_00 }, companies: 6,
  tie: { familyId: 901, name: 'Bruni', kind: 'alliance', why: 'wedding', sinceIso: '2055-05-12', untilIso: '2070-05-12', isMine: true },
};
/** At feud with that of the player, and with nothing left to hold it up. */
const FOE: HouseRow = {
  familyId: 88, name: 'Morandi', isMine: false, isGreat: true, sinceIso: '2031-01-01', prestige: 1.5, isFading: true, head: { person: IVO, age: 43, fame: 1.5 }, members: 1, worth: { low: 0, high: 2_000_000_00 }, companies: 0,
  tie: { familyId: 901, name: 'Bruni', kind: 'feud', why: 'takeover', sinceIso: '2058-02-01', untilIso: '2073-02-01', isMine: true },
};

/** That of the player is no great one, and stands apart. */
export const HOUSES: HousesView = { total: 2, areThereOthers: true, mine: MINE, rows: [ALLY, FOE] };
/** Once it is: among the others, where what it has puts it. */
export const HOUSES_GREAT: HousesView = { total: 3, areThereOthers: true, mine: { ...MINE, isGreat: true, sinceIso: '2044-03-01' }, rows: [ALLY, { ...MINE, isGreat: true, sinceIso: '2044-03-01' }, FOE] };
/** As many as a world has: with nothing between them and the player but for the first two. */
export const HOUSES_MANY: HousesView = {
  ...HOUSES, total: 20, rows: [ALLY, FOE, ...['Aldrovandi', 'Bentivegna Corsi', 'Carminati', 'Donadoni', 'Emiliani', 'Fornasari', 'Garavaglia', 'Imperiali', 'Lanfranchi', 'Malaspina', 'Nardini', 'Orsolini', 'Pallavicini', 'Quarantotti', 'Randazzo', 'Sommariva', 'Torriani', 'Vendramin'].map((name, i): HouseRow => ({
    familyId: 200 + i, name, isMine: false, isGreat: true, sinceIso: `${1996 + i}-04-01`, prestige: 4.5 - (i % 8) / 2, isFading: i % 7 === 6, head: { person: { id: 600 + i, firstName: ['Elsa', 'Dario', 'Ines', 'Remo'][i % 4]!, lastName: name, sex: i % 2 === 0 ? 'f' : 'm' }, age: 38 + 2 * i, fame: 1 + (i % 9) / 2 },
    members: 1 + (i % 8), worth: { low: (18 - i) * 90_000_000_00, high: (18 - i) * 120_000_000_00 }, companies: i % 5, tie: null,
  }))],
};
/** A game begun before them. */
export const HOUSES_ALONE: HousesView = { total: 1, areThereOthers: false, mine: { ...MINE, prestige: 1 }, rows: [] };

export const HOUSE: HouseView = {
  ...ALLY, countsFrom: 0.2, ties: [{ ...ALLY.tie!, familyId: 901, name: 'Bruni' }, { familyId: 88, name: 'Morandi', kind: 'feud', why: 'slight', sinceIso: '2049-01-01', untilIso: '2064-01-01', isMine: false }],
  led: [{ id: 20, name: 'Alfa', isHolding: false }, { id: 2_000_000_004, name: 'Serpieri Holding', isHolding: true }],
  people: [
    { person: DINO, age: 66, relation: 'self', isMinor: false, isHead: true }, { person: NORA, age: 61, relation: 'spouse', isMinor: false, isHead: false }, { person: PIA, age: 34, relation: 'child', isMinor: false, isHead: false, hasLeft: true },
    { person: { ...PIA, id: 3_500_000_009, firstName: 'Ugo', sex: 'm' }, age: 9, relation: 'grandchild', isMinor: true, isHead: false },
  ],
  may: { alliance: 'houseTied', peace: null },
};
/** With nothing between them, but a wedding that would be a reason for more. */
export const HOUSE_FREE: HouseView = { ...HOUSE, familyId: 200, name: 'Aldrovandi', tie: null, ties: [], may: { alliance: null, peace: null } };
/** With nothing in common yet, and two doors to them. */
export const HOUSE_FAR: HouseView = {
  ...HOUSE_FREE, may: { alliance: 'nothingInCommon', peace: null }, past: { kind: 'feud', how: 'peace', dateIso: '2041-06-02' },
  way: { part: 0.05, years: 10, companies: [{ id: 20, name: 'Alfa', cost: 4_300_000_00, isListed: false }, { id: 21, name: 'Beta', cost: 61_000_000_00, isListed: true }], partner: null },
};
/** That of the player. */
export const HOUSE_MINE: HouseView = {
  ...MINE, countsFrom: 0.2, ties: [{ ...ALLY.tie!, familyId: 77, name: 'Serpieri', isMine: false }], led: [{ id: 21, name: 'Beta', isHolding: false }],
  people: [{ person: ANNA, age: 61, relation: 'self', isMinor: false, isHead: true }, { person: LEO, age: 26, relation: 'child', isMinor: false, isHead: false }], may: { alliance: 'notAHouse', peace: null },
  rise: { votes: 0.2, weight: 0.0025, richest: 500, stars: 3, counts: true, known: false, fame: 2.5, lost: false, nearest: { company: { id: 21, name: 'Beta' }, part: 0.2, cost: 61_000_000_00, isListed: true } }, nameLimit: 3, begin: { part: 0.05, years: 10, nearest: { familyId: 200, name: 'Aldrovandi', company: { id: 20, name: 'Alfa' }, cost: 37_000_00, isListed: false, hasFree: true } },
};
export const HOUSE_AT_FEUD: HouseView = {
  ...FOE, countsFrom: 0.2, ties: [FOE.tie!], led: [], people: [{ person: IVO, age: 43, relation: 'self', isMinor: false, isHead: true }], may: { alliance: 'houseTied', peace: { cost: 300_000_00, block: null } },
};

/** An entry of each kind, and of each way it may be told. */
const FAMILIES = { houseId: 77, house: 'Serpieri' }, TWO = { ...FAMILIES, withId: 88, with: 'Morandi' };
/** A market for which the two of them have fought. */
const A_MARKET = { sectorId: 'moda', takerId: 21, taker: 'Tessuti Alba', loserId: 20, loser: 'Alfa' };
export const HOUSE_TOLD: { kind: HouseNews; about: LifePerson | null; data: Record<string, string | number> }[] = [
  { kind: 'houseRose', about: null, data: { why: 'rich', ...FAMILIES } }, { kind: 'houseRose', about: null, data: { why: 'name', ...FAMILIES } },
  { kind: 'houseFell', about: null, data: { why: 'faded', ...FAMILIES } }, { kind: 'houseFell', about: null, data: { why: 'died', ...FAMILIES } },
  ...(['rich', 'name'] as const).map((why) => ({ kind: 'houseRose' as const, about: null, data: { why, ours: 1, first: 1, ...FAMILIES } })), { kind: 'houseFell', about: null, data: { why: 'faded', ours: 1, ...FAMILIES } },
  { kind: 'houseWedding', about: PIA, data: { otherId: BRUNO.id, other: 'Bruno Costa', ...TWO } }, { kind: 'houseHead', about: PIA, data: { how: 'died', ...FAMILIES } },
  { kind: 'houseDivided', about: null, data: { n: 1, ...FAMILIES } }, { kind: 'houseDivided', about: null, data: { n: 3, ...FAMILIES } },
  ...(['wedding', 'partners', 'asked', 'card'] as const).map((why) => ({ kind: 'allianceMade' as const, about: LEO, data: { why, ...TWO } })),
  ...(['takeover', 'dismissal', 'separation', 'slight', 'card'] as const).map((why) => ({ kind: 'feudBegun' as const, about: null, data: { why, ...TWO } })),
  ...([{ first: 1 }, {}] as Record<string, number>[]).map((how) => ({ kind: 'feudBegun' as const, about: null, data: { why: 'market', ...TWO, ...A_MARKET, ...how } })),
  { kind: 'mayAlly', about: null, data: { ...TWO, company: 'Alfa' } },
  ...([{ over: 1 }, { first: 1 }] as Record<string, number>[]).map((how) => ({ kind: 'allianceWorn' as const, about: null, data: { ...TWO, ...A_MARKET, ...how } })),
  ...(['time', 'peace', 'gone'] as const).flatMap((how) => (['alliance', 'feud'] as const).map((tie) => ({ kind: 'houseTieOver' as const, about: null, data: { tie, how, ...TWO } }))),
  { kind: 'prestigeChanged', about: null, data: { stars: 3, way: 'up', ...FAMILIES } }, { kind: 'prestigeChanged', about: null, data: { stars: 1.5, way: 'down', ...FAMILIES } },
];
