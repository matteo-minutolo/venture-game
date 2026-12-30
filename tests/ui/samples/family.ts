/** Samples of the family of the player, on which its pages are built before the engine makes one: see ../samples.test.ts. */
import type { AdoptionView, FamilyAskView, FamilyView, GreatDayView, LifePerson, NewsView, PartnersView, PlacesView, TreeNode, TreeView } from '../../../src/engine/viewTypes';
import { FACES } from './person';

const LOOK = FACES.get(801)!.look!;
const person = (id: number, firstName: string, lastName: string, sex: 'm' | 'f'): LifePerson => ({ id, firstName, lastName, sex });
export const BRUNO = person(950_000_002, 'Bruno', 'Costa', 'm');
export const NINA = person(950_000_006, 'Nina', 'Bruni', 'f');
export const LEO = person(950_000_005, 'Leo', 'Bruni', 'm');
export const ZOE = person(950_000_007, 'Zoe', 'Bruni', 'f');
const UGO = person(950_000_000, 'Ugo', 'Prati', 'm');
const LIA = person(301, 'Lia', 'Sala', 'f');

const GESTURES: NonNullable<FamilyView['spouse']>['gestures'] = [
  { gesture: 'evening', cost: 250_00, attention: 3, block: null }, { gesture: 'trip', cost: 2_000_00, attention: 8, block: 'insufficientCash' },
  { gesture: 'present', cost: 600_00, attention: 0, block: 'enoughThisMonth' }, { gesture: 'relatives', cost: 100_00, attention: 5, block: null },
];

/** One of each thing that may wait for a choice. */
export const FAMILY_ASKS: FamilyAskView[] = [
  { kind: 'cold', person: BRUNO, sinceIso: '2041-02-01', untilIso: '2042-02-01' }, { kind: 'name', person: ZOE, sinceIso: '2041-05-12', untilIso: '2041-07-11' },
  { kind: 'school', person: NINA, sinceIso: '2041-05-20', untilIso: '2041-06-19' }, { kind: 'studies', person: LEO, sinceIso: '2041-05-22', untilIso: '2041-06-21' }, { kind: 'care', person: BRUNO, sinceIso: '2041-06-01', untilIso: '2041-07-01' },
];

/** Married, with a baby, a girl at school and a boy who studies; the other is ill and is thinking of leaving. */
export const FAMILY: FamilyView = {
  name: 'Bruni', courtship: null, arrivals: null,
  spouse: {
    person: BRUNO, age: 41, sinceIso: '2031-06-14', closeness: 'cold', gestures: GESTURES, coldUntilIso: '2042-02-01', worth: { low: 1_900_000_00, high: 2_100_000_00, exact: false },
    separation: { grown: 400_000_00, settlement: 100_000_00, cash: 60_000_00, esteem: -30, hasChildren: true, shares: [{ companyId: 20, companyName: 'Alfa', shares: 400, value: 40_000_00 }] },
  },
  children: [
    {
      person: LEO, relation: 'child', age: 18, otherParent: UGO, words: ['handy'], traits: ['leale', 'metodico'], isHome: true, spouse: null, post: null,
      abilities: (['lead', 'finance', 'operations', 'commercial', 'product'] as const).map((ability) => ({ ability, range: { low: 1.5, high: 3.5 }, at: 2.5, upTo: 3.5, sureness: 'uncertain' })),
      upbringing: {
        school: 'state', sinceIso: '2037-09-01', fromIso: null, mayHaveMentor: false, pays: 'you', mentor: LIA, studies: null, schools: [],
        studiesOffers: [{ level: 'diploma', field: 'finance', years: 0, cost: 0 }, { level: 'degree', field: 'finance', years: 5, cost: 0 }, { level: 'top', field: 'finance', years: 7, cost: 150_000_00 }],
        mentors: [{ mentorId: LIA.id, ability: 'finance', person: LIA }],
      },
    },
    {
      person: NINA, relation: 'child', age: 11, otherParent: BRUNO, words: ['sociable'], traits: ['generoso'], abilities: null, isHome: true, spouse: null, post: null,
      upbringing: { school: 'private', sinceIso: '2036-09-01', fromIso: null, mayHaveMentor: false, pays: 'you', mentor: null, studies: null, schools: [{ school: 'state', costY: 0 }, { school: 'private', costY: 12_000_00 }, { school: 'abroad', costY: 45_000_00 }], studiesOffers: [], mentors: [] },
    },
    { person: ZOE, relation: 'child', age: 0, otherParent: null, words: [], traits: [], abilities: null, isHome: true, spouse: null, post: null, upbringing: { school: 'state', sinceIso: null, fromIso: null, mayHaveMentor: false, pays: 'you', mentor: null, studies: null, schools: [], studiesOffers: [], mentors: [] } },
  ],
  wards: [], found: [],
  child: { wants: true, wishedIso: '2041-01-10', block: null },
  health: [
    { person: BRUNO, relation: 'spouse', conditions: [{ condition: 'serious', sinceIso: '2041-03-01', attention: 0, care: { level: 1, costsM: [0, 3_000_00, 15_000_00], buys: 'odds', attention: null }, rest: null }] },
    { person: person(900, 'Anna', 'Bruni', 'f'), relation: null, conditions: [
      { condition: 'tired', sinceIso: '2041-04-01', attention: 5, care: null, rest: null },
      { condition: 'serious', sinceIso: '2041-05-01', attention: 15, care: { level: 1, costsM: [0, 3_000_00, 15_000_00], buys: 'both', attention: [20, 15, 10] }, rest: { upTo: 40, isResting: false } },
    ] },
  ],
  costs: { own: 4_000_00, spouse: 1_600_00, children: 2_700_00, schools: 1_000_00, care: 3_000_00, house: 0, profile: 0, total: 12_300_00 },
  incomeM: 8_500_00, asks: FAMILY_ASKS, greatDays: [],
};

const great = (newsId: number, kind: GreatDayView['kind'], who: LifePerson, relation: GreatDayView['relation'], more: Partial<GreatDayView> = {}): GreatDayView =>
  ({ newsId, kind, dateIso: '2041-05-24', person: who, other: null, relation, age: null, how: null, ...more });
/** One of each of the days that one remembers. */
/** The two days of a family on which the great families have a part: a wedding that makes allies of two, and that on which their own becomes one. */
export const GREAT_HOUSE_DAYS: GreatDayView[] = [
  great(8, 'myWedding', BRUNO, 'spouse', { house: { familyId: 77, name: 'Orlandi' }, allianceYears: 15 }), great(9, 'childWedding', LEO, 'child', { other: { id: 640, firstName: 'Zoe', lastName: 'Rocchi', sex: 'f' }, house: { familyId: 78, name: 'Rocchi' }, allianceYears: 15 }),
  great(10, 'greatHouse', { id: 900, firstName: 'Anna', lastName: 'Bruni', sex: 'f' }, 'self', { house: { familyId: 901, name: 'Bruni' }, why: 'rich' }),
];
export const GREAT_DAYS: GreatDayView[] = [
  great(501, 'death', person(901, 'Fulvia', 'Marchetti', 'f'), 'parent', { age: 60 }), great(502, 'myWedding', BRUNO, 'spouse'), great(503, 'birth', ZOE, 'child', { other: BRUNO, how: 'born' }),
  great(504, 'birth', LEO, 'child', { how: 'adopted' }), great(505, 'childWedding', LEO, 'child', { other: LIA }), great(506, 'grandchild', person(77, 'Ingrid', 'Sartori', 'f'), 'grandchild', { other: LEO }),
  great(507, 'death', BRUNO, 'courted', { age: 41 }),
];

/** Alone, and courting somebody who has just proposed. */
export const FAMILY_COURTING: FamilyView = {
  ...FAMILY, spouse: null, children: [], wards: [], child: { wants: false, wishedIso: null, block: 'notWed' }, health: [], costs: { own: 4_000_00, spouse: 0, children: 0, schools: 0, care: 0, house: 0, profile: 0, total: 4_000_00 },
  courtship: { person: BRUNO, age: 33, sinceIso: '2030-02-10', closeness: 'inLove', gestures: GESTURES, hasProposed: true, wedding: { cost: 25_000_00, answer: 'yes', block: null } },
  asks: [{ kind: 'proposal', person: BRUNO, sinceIso: '2030-12-01', untilIso: '2031-12-01' }],
};
/** With nobody, and nothing to decide. */
export const FAMILY_ALONE: FamilyView = { ...FAMILY_COURTING, courtship: null, asks: [] };

export const PARTNERS: PartnersView = {
  quarter: 15_000, untilIso: '2030-03-31',
  offers: [
    { index: 0, id: null, firstName: 'Elio', lastName: 'Neri', sex: 'm', birthDay: 2_000, look: LOOK, traits: ['leale'], cost: 150_00, age: 33, block: null },
    { index: 1, id: 455, firstName: 'Tito', lastName: 'Sala', sex: 'm', birthDay: 1_000, look: LOOK, traits: [], cost: 150_00, age: 36, block: 'insufficientCash' },
    { index: 2, id: null, firstName: 'Ivo', lastName: 'Galli', sex: 'm', birthDay: 3_000, look: LOOK, traits: ['schivo'], cost: 150_00, age: 30, block: 'courtsAlready' },
  ],
};
export const ADOPTION: AdoptionView = { year: 2041, block: null, offers: [{ index: 0, firstName: 'Mina', sex: 'f', birthDay: 13_900, look: LOOK, cost: 6_000_00, age: 3 }] };
export const PLACES: PlacesView = {
  person: LEO, block: null,
  offers: [
    { post: { companyId: 20, kind: 'cLevel', area: 'finance' }, payM: 5_200_00, isEarly: false, isVoted: false, companyName: 'Alfa' },
    { post: { companyId: 20, kind: 'ceo', area: null }, payM: 8_000_00, isEarly: true, isVoted: true, companyName: 'Alfa' },
  ],
  tooGoodFor: [{ post: { companyId: 21, kind: 'cLevel', area: 'finance' }, companyName: 'Beta' }],
};

const node = (who: LifePerson, relation: TreeNode['relation'], generation: number, more: Partial<TreeNode> = {}): TreeNode => ({
  id: who.id, name: `${who.firstName} ${who.lastName}`, sex: who.sex, bornYear: 2041 - 30 * (generation + 1), diedYear: null, relation, generation, parents: [], partners: [], hasMore: false, ...more,
});
const ME = person(900, 'Anna', 'Bruni', 'f'), MOTHER = person(901, 'Rosa', 'Bruni', 'f'), FATHER = person(902, 'Aldo', 'Bruni', 'm');
/** Three generations, somebody remembered, somebody of whom there is more. */
export const TREE: TreeView = {
  rootId: ME.id,
  nodes: [
    node(MOTHER, 'parent', 1, { partners: [FATHER.id] }), node(FATHER, 'parent', 1, { partners: [MOTHER.id], diedYear: 2036 }),
    node(ME, 'self', 0, { parents: [MOTHER.id, FATHER.id], partners: [UGO.id, BRUNO.id] }), node(UGO, 'former', 0, { partners: [ME.id], hasMore: true }), node(BRUNO, 'spouse', 0, { partners: [ME.id] }),
    node(LEO, 'child', -1, { parents: [ME.id, UGO.id] }), node(NINA, 'child', -1, { parents: [ME.id, BRUNO.id] }), node(ZOE, 'child', -1, { parents: [ME.id, BRUNO.id] }),
  ],
};

const MEN = ['Aldo', 'Bruno', 'Carlo', 'Dino', 'Elio', 'Ferdinando', 'Gino', 'Ivo'], WOMEN = ['Ada', 'Bice', 'Clara', 'Dora', 'Elsa', 'Franca', 'Gemma', 'Margherita'], FAMILIES = ['Bruni', 'De Santis', 'Costa', 'Prati', 'Sala', 'Castelnuovo'];
const someone = (id: number, sex: 'm' | 'f', generation: number, relation: TreeNode['relation'], more: Partial<TreeNode> = {}): TreeNode => {
  const born = 2005 - 28 * generation + (id % 5);
  return { id, name: `${(sex === 'm' ? MEN : WOMEN)[id % 8]} ${FAMILIES[id % 6]}`, sex, bornYear: born, diedYear: born < 1962 ? born + 78 : null, relation, generation, parents: [], partners: [], hasMore: false, ...more };
};
/** Four generations of six. */
export const FOUR_BY_SIX: TreeView = {
  rootId: 1,
  nodes: [
    someone(20, 'm', 2, 'grandparent', { partners: [21] }), someone(21, 'f', 2, 'grandparent', { partners: [20] }), someone(22, 'm', 2, 'grandparent', { partners: [23] }), someone(23, 'f', 2, 'grandparent', { partners: [22] }), someone(24, 'm', 2, 'relative', { partners: [25], hasMore: true }), someone(25, 'f', 2, 'relative', { partners: [24] }),
    someone(10, 'm', 1, 'parent', { parents: [20, 21], partners: [11] }), someone(11, 'f', 1, 'parent', { parents: [22, 23], partners: [10] }), someone(12, 'f', 1, 'uncle', { parents: [20, 21], partners: [13] }), someone(13, 'm', 1, 'uncle', { partners: [12], hasMore: true }), someone(14, 'm', 1, 'uncle', { parents: [22, 23] }), someone(15, 'f', 1, 'relative', { parents: [24, 25] }),
    someone(1, 'f', 0, 'self', { parents: [10, 11], partners: [2, 3] }), someone(2, 'm', 0, 'former', { partners: [1] }), someone(3, 'm', 0, 'spouse', { partners: [1], hasMore: true }), someone(4, 'm', 0, 'sibling', { parents: [10, 11] }), someone(5, 'f', 0, 'cousin', { parents: [12, 13] }), someone(6, 'm', 0, 'cousin', { parents: [12, 13] }),
    someone(30, 'm', -1, 'child', { parents: [1, 2] }), someone(31, 'f', -1, 'child', { parents: [1, 3] }), someone(32, 'm', -1, 'child', { parents: [1, 3] }), someone(33, 'f', -1, 'child', { parents: [1, 3] }), someone(34, 'f', -1, 'nephew', { parents: [4] }), someone(35, 'm', -1, 'nephew', { parents: [4] }),
  ],
};
/** So many descendants of one, with who they married. */
export function treeOf(count: number): TreeView {
  const nodes = [someone(1, 'm', 0, 'self')];
  let id = 2;
  for (let i = 0; nodes.length < count; i++) {
    const one = nodes[i]!;
    if (i > 0 && one.parents.length === 0) continue;
    const other = someone(id++, one.sex === 'm' ? 'f' : 'm', one.generation, 'childInLaw', { partners: [one.id] });
    one.partners.push(other.id);
    nodes.push(other);
    for (let k = 0; k < 3 && nodes.length < count; k++) nodes.push(someone(id++, k % 2 === 0 ? 'm' : 'f', one.generation - 1, 'descendant', { parents: [one.id, other.id] }));
  }
  return { rootId: 1, nodes };
}

const line = (id: number, kind: NewsView['kind'], about: LifePerson, data: NewsView['data'] = {}): NewsView => ({
  id, dateIso: '2041-05-20', kind, companyId: null, companyName: null, personId: about.id, personName: `${about.firstName} ${about.lastName}`, founders: [], acquirer: null, data, about, concernsPlayer: true,
});
const health = (['tired', 'ailment', 'mild', 'serious', 'lastStretch'] as const).flatMap((condition, i) => (['began', 'over'] as const).flatMap((how, j) => [
  line(-100 - 4 * i - j, 'healthChanged', NINA, { condition, how }), line(-102 - 4 * i - j, 'healthChanged', ME, { condition, how, mine: 1 }),
]));
/** One of each thing that is told, whichever way it went. */
export const FAMILY_TOLD: NewsView[] = [
  ...(['player', 'them', 'married', 'died'] as const).map((why, i) => line(-10 - i, 'courtshipEnded', BRUNO, { why })),
  line(-20, 'proposalReceived', BRUNO), line(-21, 'married', BRUNO, { by: 'player' }), line(-22, 'married', LEO, { by: 'relative', otherId: 9, other: 'Ada Neri' }), line(-23, 'married', LEO, { by: 'relative' }),
  line(-24, 'marriageCold', BRUNO), line(-25, 'parted', BRUNO, { by: 'player', paid: 60_000_00, shares: 2 }), line(-26, 'parted', BRUNO, { by: 'them', shares: 1 }), line(-27, 'parted', BRUNO, { by: 'player' }),
  line(-28, 'parted', LEO, { by: 'relative', otherId: 9, other: 'Ada Neri' }), line(-29, 'parted', NINA, { by: 'relative' }),
  line(-30, 'childCame', NINA, { how: 'born', otherId: BRUNO.id, other: 'Bruno Costa' }), line(-31, 'childCame', LEO, { how: 'adopted' }), line(-32, 'childCame', ZOE, { how: 'relative', otherId: LEO.id, other: 'Leo Bruni' }),
  line(-33, 'cameOfAge', LEO), line(-36, 'studiesOver', LEO), line(-34, 'relativeDied', MOTHER, { relation: 'parent', age: 84 }), line(-35, 'relativeDied', FATHER, { relation: 'boh', age: 84 }), ...health,
];

/** Who is played is fourteen, and has come after their mother: they go to school, and so does a brother, on what he was left. */
export const FAMILY_YOUNG: FamilyView = {
  ...FAMILY_ALONE,
  wards: [
    { ...FAMILY.children[1]!, person: person(900, 'Anna', 'Bruni', 'f'), relation: 'self', otherParent: null },
    { ...FAMILY.children[1]!, person: ZOE, relation: 'sibling', otherParent: null, upbringing: { ...FAMILY.children[1]!.upbringing!, pays: 'them' } },
  ],
  asks: [{ kind: 'school', person: person(900, 'Anna', 'Bruni', 'f'), sinceIso: '2041-05-20', untilIso: '2041-06-19', mine: true }],
};
