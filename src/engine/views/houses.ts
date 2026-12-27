/** The great families as the pages read them: everything here is what anybody could tell. What somebody would leave, to whom, and what is hidden of the people is nowhere in it. */
import { controllerOf } from '../board';
import { decidedBy } from '../blocs';
import { isoFromDay } from '../calendar';
import { companiesOf } from '../captable';
import { fameOf, fameStars } from '../fame';
import { countsMost, houseOf, isHouse, membersOf, playedHouse } from '../houses';
import { isHolding } from '../holdings';
import { speakerOf, tieTerms, tiesWith } from '../houseTies';
import { isMinor, relationOf } from '../kin';
import { estimate, publicNetWorth } from '../knowledge';
import { age } from '../people';
import { prestigeStars } from '../prestige';
import { WORLD } from '../types';
import type { Cents, Estimate, Id, World } from '../types';
import { companyOf } from '../util';
import type { CompanyRef, HouseRow, HouseSort, HousesView, HouseTieView, HouseView } from '../viewTypes';
import { stateOf } from './common';
import { lifePerson } from './news';

const nameOf = (w: World, familyId: Id): string => w.families[familyId]?.name ?? '';

/** Each company where nobody has more votes than the family has together, themselves or through holdings, and theirs are enough to count (`countsMost`), and each holding of which somebody of theirs has more than half; ascending. */
function companiesLed(w: World, members: readonly Id[]): Id[] {
  const held = new Set(members.flatMap((id) => companiesOf(w, id)));
  for (const id of held) if (isHolding(companyOf(w, id))) for (const under of companiesOf(w, id)) held.add(under);
  return [...held].filter((id) => {
    const c = companyOf(w, id);
    return isHolding(c) ? controllerOf(Object.fromEntries(members.map((one) => [one, decidedBy(w, c, one)])), c.sharesOutstanding) !== null : countsMost(w, c, members);
  }).sort((a, b) => a - b);
}

const knownName = (w: World, companyId: Id): string | null => (w.companies[companyId] ?? w.tombstones[companyId])?.name ?? null;

const tieViews = (w: World, familyId: Id): HouseTieView[] => tiesWith(w, familyId).map(({ withId, tie: { kind, since, until, why, market } }) => (
  { ...(market !== undefined && { market: { sectorId: market.sectorId, taker: knownName(w, market.companyId), loser: knownName(w, market.lostId), isFirst: market.isFirst } }), familyId: withId, name: nameOf(w, withId), kind, why, sinceIso: isoFromDay(since), untilIso: isoFromDay(until), isMine: withId === playedHouse(w) }));

/** What everybody can tell of each company is worked out once, however many have shares of it. */
type ValueOf = (companyId: Id) => Estimate;
function valuer(w: World): ValueOf {
  const known = new Map<Id, Estimate>();
  return (id) => {
    if (!known.has(id)) known.set(id, estimate(w, WORLD, companyOf(w, id), 'valuation'));
    return known.get(id)!;
  };
}

function worthOf(w: World, members: readonly Id[], valueOf: ValueOf): { low: Cents; high: Cents } {
  return members.map((id) => publicNetWorth(w, id, valueOf).value).reduce((sum, { low, high }) => ({ low: sum.low + low, high: sum.high + high }), { low: 0, high: 0 });
}

function rowOf(w: World, familyId: Id, valueOf = valuer(w)): HouseRow {
  const house = w.houses[familyId]!, members = membersOf(w, familyId), head = w.persons[house.headId]!;
  return {
    familyId, name: nameOf(w, familyId), isMine: familyId === playedHouse(w), sinceIso: isoFromDay(house.since), prestige: prestigeStars(w, familyId), isFading: house.fadingSince !== undefined,
    head: { person: lifePerson(w, head.id)!, age: age(w, head), fame: fameStars(fameOf(w, head.id)) }, members: members.length, worth: worthOf(w, members, valueOf),
    companies: companiesLed(w, members).filter((id) => !isHolding(companyOf(w, id))).length, tie: tieViews(w, familyId).find(({ isMine }) => isMine) ?? null,
  };
}

const MOST_ROWS = 100;
const BY: Record<HouseSort, (row: HouseRow) => number> = { prestige: ({ prestige }) => prestige, worth: ({ worth: { low, high } }) => low + high, companies: ({ companies }) => companies, name: () => 0 };

/** Of who watches nobody's family is theirs. In a game begun before the great families there is that of the player alone. */
export function housesView(w: World, obs: Id, sort: HouseSort = 'prestige', offset = 0, limit = MOST_ROWS): HousesView {
  const by = Object.hasOwn(BY, sort) ? BY[sort] : BY.prestige;
  const valueOf = valuer(w);
  const rows = Object.keys(w.houses).map((id) => rowOf(w, Number(id), valueOf)).sort((a, b) => by(b) - by(a) || a.name.localeCompare(b.name, 'it') || a.familyId - b.familyId);
  const from = Math.max(0, Math.floor(offset) || 0), mine = stateOf(w, obs) === null ? null : playedHouse(w);
  return { total: rows.length, areThereOthers: w.pack.params.houses.reach === 'world', mine: rows.find(({ familyId }) => familyId === mine) ?? null, rows: rows.slice(from, from + Math.min(MOST_ROWS, Math.max(0, Math.floor(limit) || 0))) };
}

/** Null for a family that is no great one, or no more. The tree is that of any person (`treeView`), from its head. */
export function houseView(w: World, obs: Id, familyId: Id): HouseView | null {
  if (!isHouse(w, familyId)) return null;
  const members = membersOf(w, familyId), { headId } = w.houses[familyId]!, speaker = speakerOf(w, familyId);
  const refs = companiesLed(w, members).map((id): CompanyRef & { isHolding: boolean } => ({ id, name: companyOf(w, id).name, isHolding: isHolding(companyOf(w, id)) }));
  return {
    ...rowOf(w, familyId), countsFrom: w.pack.params.houses.rise.votes, ties: tieViews(w, familyId), led: refs,
    people: members.map((id) => ({ person: lifePerson(w, id)!, age: age(w, w.persons[id]!), relation: id === headId ? 'self' : relationOf(w, headId, id) ?? 'relative', isMinor: isMinor(w, id), isHead: id === headId })),
    ...(isMinor(w, headId) && { speaker: speaker === null ? null : lifePerson(w, speaker) }),
    may: stateOf(w, obs) === null ? { alliance: 'notAHouse', peace: null } : tieTerms(w, obs, familyId),
  };
}

/** For the page of a person: the great family they are of, if any. */
export function houseRefOf(w: World, personId: Id): { familyId: Id; name: string; prestige: number } | null {
  const familyId = houseOf(w, personId);
  return familyId === null ? null : { familyId, name: nameOf(w, familyId), prestige: prestigeStars(w, familyId) };
}
