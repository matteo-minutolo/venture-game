/** The great families as the pages read them: everything here is what anybody could tell. What somebody would leave, to whom, and what is hidden of the people is nowhere in it. */
import { controllerOf } from '../board';
import { decidedBy } from '../blocs';
import { addMonths, isoFromDay } from '../calendar';
import { companiesOf } from '../captable';
import { fameOf, fameStars } from '../fame';
import { carriesOn, countsMost, houseName, houseOf, isEstablished, isGreat, isHouse, isOfWeight, membersOf, meritsOf, openToCount, playedHouse } from '../houses';
import { isHolding } from '../holdings';
import { mayAllyNow, partnersOfPlayed, speakerOf, tieBetween, tieTerms, tiesWith, wayInto, weddingTieOf } from '../houseTies';
import type { FeudAhead } from '../houseTies';
import { isMinor, relationOf, spouseOf } from '../kin';
import { estimate, middle, publicNetWorth } from '../knowledge';
import { age } from '../people';
import { couldMeet, mayMarry } from '../marriage';
import { nameLimit, prestigeStars } from '../prestige';
import { WORLD } from '../types';
import type { Cents, Estimate, Id, World } from '../types';
import { companyOf } from '../util';
import type { CompanyRef, DoorView, FeudAheadView, HouseRow, HouseSort, HousesView, HouseTieView, HouseView, WeddingTieView } from '../viewTypes';
import { stateOf } from './common';
import { lifePerson } from './news';

const nameOf = houseName;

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

/** Those of the family of who is played: they pass with it to whoever comes after. */
export const playedTies = (w: World): HouseTieView[] => { const mine = playedHouse(w); return mine === null || w.pack.params.houses.reach !== 'world' ? [] : tieViews(w, mine); };

/** What everybody can tell of each company is worked out once, however many have shares of it. */
type ValueOf = (companyId: Id) => Estimate;
function valuer(w: World): ValueOf {
  const known = new Map<Id, Estimate>();
  return (id) => {
    if (!known.has(id)) known.set(id, estimate(w, WORLD, companyOf(w, id), 'valuation'));
    return known.get(id)!;
  };
}

/** What somebody has by what everybody can tell of companies, their money included: for who may know of it (`PersonView.wealth`). */
export const publicWealth = (w: World, id: Id): Estimate => publicNetWorth(w, id, valuer(w)).value;

function worthOf(w: World, members: readonly Id[], valueOf: ValueOf): { low: Cents; high: Cents } {
  return members.map((id) => publicNetWorth(w, id, valueOf).value).reduce((sum, { low, high }) => ({ low: sum.low + low, high: sum.high + high }), { low: 0, high: 0 });
}

/**
 * Those who are told to be of it: of the family of who is played with who they are married to, even if of another great one, to which they go on belonging (`houseOf`): it is of the same house, and what they have is part of what there
 * is. Nothing that the family is or does goes by it.
 */
function peopleOf(w: World, familyId: Id): Id[] {
  const members = membersOf(w, familyId), spouse = familyId === playedHouse(w) ? spouseOf(w, w.playerId!) : null;
  return spouse === null || members.includes(spouse) ? members : [...members, spouse].sort((a, b) => a - b);
}

function rowOf(w: World, familyId: Id, valueOf = valuer(w), allies: readonly Id[] = mayAllyNow(w)): HouseRow {
  const house = w.houses[familyId]!, members = membersOf(w, familyId), people = peopleOf(w, familyId), head = w.persons[house.headId]!;
  return {
    familyId, name: nameOf(w, familyId), isMine: familyId === playedHouse(w), isGreat: isGreat(w, familyId), sinceIso: isoFromDay(isGreat(w, familyId) ? house.great?.since ?? house.since : house.since), prestige: prestigeStars(w, familyId), isFading: house.fadingSince !== undefined,
    head: { person: lifePerson(w, head.id)!, age: age(w, head), fame: fameStars(fameOf(w, head.id)) }, members: people.length, worth: worthOf(w, people, valueOf),
    companies: companiesLed(w, members).filter((id) => !isHolding(companyOf(w, id))).length, tie: tieViews(w, familyId).find(({ isMine }) => isMine) ?? null, ...(allies.includes(familyId) && { mayAlly: true as const }),
    ...(familyId === playedHouse(w) && { own: worthOf(w, [w.playerId!], valueOf) }),
  };
}

const MOST_ROWS = 100;
const BY: Record<HouseSort, (row: HouseRow) => number> = { prestige: ({ prestige }) => prestige, worth: ({ worth: { low, high } }) => low + high, companies: ({ companies }) => companies, name: () => 0 };

/** Of who watches nobody's family is theirs. In a game begun before the great families there is that of the player alone. */
export function housesView(w: World, obs: Id, sort: HouseSort = 'worth', offset = 0, limit = MOST_ROWS): HousesView {
  const by = Object.hasOwn(BY, sort) ? BY[sort] : BY.worth;
  const valueOf = valuer(w), allies = mayAllyNow(w);
  const all = Object.keys(w.houses).map((id) => rowOf(w, Number(id), valueOf, allies));
  const rows = all.filter((row) => row.isGreat).sort((a, b) => by(b) - by(a) || a.name.localeCompare(b.name, 'it') || a.familyId - b.familyId);
  const from = Math.max(0, Math.floor(offset) || 0), mine = stateOf(w, obs) === null ? null : playedHouse(w);
  return { total: rows.length, areThereOthers: w.pack.params.houses.reach === 'world', mine: all.find(({ familyId }) => familyId === mine) ?? null, rows: rows.slice(from, from + Math.min(MOST_ROWS, Math.max(0, Math.floor(limit) || 0))) };
}

/** What a family has to be to be a great one, and what of it that of the player is. */
function riseView(w: World, familyId: Id): Pick<HouseView, 'rise' | 'begin' | 'nameLimit'> {
  const { reach, rise: { votes, weight, richest, stars }, ties: { partnersPart, partnersYears } } = w.pack.params.houses, { headId, great } = w.houses[familyId]!;
  if (reach !== 'world') return {};
  const { counts, known } = meritsOf(w, headId);
  return { rise: { votes, weight, richest, stars, counts, known: known !== null, fame: fameStars(fameOf(w, headId)), lost: great?.until !== undefined, ...nearestToCount(w) }, begin: { part: partnersPart, years: partnersYears, ...nearestDoor(w, familyId) }, nameLimit: nameLimit(w, membersOf(w, familyId)) };
}

/** Where it costs least to come to count in a company of weight, by what anybody could tell of what it is worth. */
function nearestToCount(w: World): Pick<NonNullable<HouseView['rise']>, 'nearest'> {
  const all = openToCount(w).map(({ companyId, part }) => {
    const c = companyOf(w, companyId), worth = c.listed && c.price !== null ? c.price * c.sharesOutstanding : middle(estimate(w, WORLD, c, 'valuation'));
    return { company: { id: companyId, name: c.name }, part, cost: Math.round(part * worth), isListed: c.listed };
  });
  const [nearest] = all.sort((a, b) => a.cost - b.cost || a.company.id - b.company.id);
  return nearest === undefined ? {} : { nearest };
}

/** Still so small that it may fail, or have others put money in: a part of it may not last. */
const isYoung = (w: World, companyId: Id): boolean => ['idea', 'seed', 'early'].includes(companyOf(w, companyId).stage);

/**
 * The door that costs least, of the families with which there is nothing yet; if that is of a company still small, the cheapest of one that has grown; and if neither is of a family with somebody to marry, the cheapest that is, if there
 * is one.
 */
function nearestDoor(w: World, mine: Id): Pick<NonNullable<HouseView['begin']>, 'nearest' | 'grown' | 'free'> {
  const partners = partnersOfPlayed(w);
  const doors = Object.keys(w.houses).map(Number).filter((id) => id !== mine && tieBetween(w, mine, id) === null).flatMap((familyId) => wayInto(w, familyId, partners).companies.map((one) => ({ familyId, ...one }))).sort((a, b) => a.cost - b.cost || a.familyId - b.familyId);
  const viewOf = ({ familyId, companyId, cost, isListed }: typeof doors[number]): DoorView => ({
    familyId, name: nameOf(w, familyId), company: { id: companyId, name: companyOf(w, companyId).name }, cost, isListed, ...(isYoung(w, companyId) && { isYoung: true as const }),
    ...(mayMarry(w) && { hasFree: membersOf(w, familyId).some((id) => couldMeet(w, id)) }),
  });
  const [first] = doors, grown = first === undefined || !isYoung(w, first.companyId) ? undefined : doors.find(({ companyId }) => isEstablished(companyOf(w, companyId)));
  if (first === undefined) return {};
  const named = { nearest: viewOf(first), ...(grown !== undefined && { grown: viewOf(grown) }) }, isShut = mayMarry(w) && !Object.values(named).some(({ hasFree }) => hasFree === true);
  const free = !isShut ? undefined : doors.find(({ familyId }) => membersOf(w, familyId).some((id) => couldMeet(w, id)));
  return { ...named, ...(free !== undefined && { free: viewOf(free) }) };
}

/** So many companies are named: one to begin with, and another. */
const MOST_WAYS = 2;

function wayView(w: World, familyId: Id): Pick<HouseView, 'way'> {
  const { partnersPart: part, partnersYears: years } = w.pack.params.houses.ties, { companies, partner } = wayInto(w, familyId);
  const refOf = (id: Id): CompanyRef => ({ id, name: companyOf(w, id).name });
  return { way: {
    part, years, companies: companies.slice(0, MOST_WAYS).map(({ companyId, cost, isListed }) => ({ ...refOf(companyId), cost, isListed })),
    partner: partner === null ? null : { ...refOf(partner.companyId), sinceIso: isoFromDay(partner.since), allyFromIso: isoFromDay(partner.allyFrom) },
  } };
}

/** What there was between that family and the player's before there was nothing, as the log has it: it keeps all that concerns the player. */
function pastView(w: World, familyId: Id): Pick<HouseView, 'past'> {
  const mine = playedHouse(w);
  if (mine === null) return {};
  // The oldest of them are kept apart (`World.houseNews`).
  const told = [...w.houseNews, ...w.news.filter(({ kind }) => kind === 'houseTieOver' || kind === 'allianceWorn')].sort((a, b) => a.day - b.day);
  for (let i = told.length - 1; i >= 0; i--) {
    const { kind, day, data } = told[i]!;
    if ((kind !== 'houseTieOver' && !(kind === 'allianceWorn' && data.over === 1)) || !(data.houseId === familyId ? data.withId === mine : data.withId === familyId && data.houseId === mine)) continue;
    return { past: kind === 'allianceWorn' ? { kind: 'alliance', how: 'worn', dateIso: isoFromDay(day) } : { kind: data.tie === 'feud' ? 'feud' : 'alliance', how: data.how as 'time' | 'peace' | 'gone', dateIso: isoFromDay(day) } };
  }
  return {};
}

/** With their names; nothing where there would be none. */
export const feudView = (w: World, ahead: FeudAhead | null): FeudAheadView | null =>
  ahead && { names: ahead.familyIds.map((id) => nameOf(w, id)), isSure: ahead.isSure, tie: ahead.tie, years: w.pack.params.houses.ties.feudYears };

/** What a wedding, or a separation, with that person does between the families; nothing for who is of none. */
export function weddingTieView(w: World, personId: Id): { house?: WeddingTieView } {
  const tie = weddingTieOf(w, personId);
  return tie === null ? {} : { house: { ...tie, name: nameOf(w, tie.familyId), prestige: prestigeStars(w, tie.familyId) } };
}

/** What may be asked of them; and from when, where it is only too soon. */
function mayView(w: World, obs: Id, familyId: Id): HouseView['may'] {
  const { alliance, peace } = tieTerms(w, obs, familyId), tie = tieBetween(w, playedHouse(w) ?? -1, familyId);
  return { alliance, peace: peace === null || tie === null || peace.block !== 'feudFresh' ? peace : { ...peace, fromIso: isoFromDay(addMonths(tie.since, w.pack.params.houses.ties.restMonths)) } };
}

/** Null for a family that is no great one, or no more. The tree is that of any person (`treeView`), from its head. */
export function houseView(w: World, obs: Id, familyId: Id): HouseView | null {
  if (!isHouse(w, familyId)) return null;
  const members = membersOf(w, familyId), { headId } = w.houses[familyId]!, speaker = speakerOf(w, familyId);
  const refs = companiesLed(w, members).map((id): HouseView['led'][number] => { const c = companyOf(w, id); return { id, name: c.name, isHolding: isHolding(c), ...(familyId === playedHouse(w) && !isHolding(c) && !isOfWeight(w, c, isGreat(w, familyId) ? 'fall' : 'rise') && { isLight: true as const }) }; });
  return {
    ...rowOf(w, familyId), countsFrom: w.pack.params.houses.rise.votes, ties: tieViews(w, familyId), led: refs,
    people: peopleOf(w, familyId).map((id) => ({ person: lifePerson(w, id)!, age: age(w, w.persons[id]!), relation: id === headId ? 'self' : relationOf(w, headId, id) ?? 'relative', isMinor: isMinor(w, id), isHead: id === headId, ...(familyId !== playedHouse(w) && !carriesOn(w, familyId, id) && { hasLeft: true as const }) })),
    ...(isMinor(w, headId) && { speaker: speaker === null ? null : lifePerson(w, speaker) }),
    ...(stateOf(w, obs) !== null && (familyId === playedHouse(w) ? riseView(w, familyId) : tieBetween(w, playedHouse(w) ?? -1, familyId) === null ? { ...wayView(w, familyId), ...pastView(w, familyId) } : {})),
    may: stateOf(w, obs) === null ? { alliance: 'notAHouse', peace: null } : mayView(w, obs, familyId),
  };
}

/** For the page of a person: the great family they are of, if any. */
export function houseRefOf(w: World, personId: Id): { familyId: Id; name: string; prestige: number; part: number } | null {
  const familyId = houseOf(w, personId);
  return familyId === null ? null : { familyId, name: nameOf(w, familyId), prestige: prestigeStars(w, familyId), part: w.pack.params.houses.ties.partnersPart };
}
