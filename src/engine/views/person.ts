/**
 * The card of a person and the faces of many: what `teamViews.ts` tells of anybody, with whom they come from, what they own, what
 * they are thought to be worth and the story of their life. The world keeps no such story: it is put together from what it keeps for
 * other reasons, and what cannot be known is left out, never guessed.
 */
import { dayFromIso, ymd } from '../calendar';
import { isFamilyFriend } from '../bonds';
import { companiesOf, isFounder, stake } from '../captable';
import { eachOnce, isNoted } from '../careers';
import { fameStars } from '../fame';
import { greatDayOf } from '../greatDays';
import { kinOf, relationOf, relativesOf, spouseOf } from '../kin';
import { publicStakes } from '../knowledge';
import { lifeDefOf } from '../lifeEvents';
import { lookOf } from '../looks';
import { age, personName, whoIs } from '../people';
import { hasFoundedIn, isInReign, isLeftThatDay, reignsOf } from '../reigns';
import type { Reign } from '../reigns';
import { rolesOf } from '../roles';
import { traitsSeen } from '../traits';
import { beganFor, personFacts, realNameOf } from '../teamViews';
import type { Day, Id, LostWhy, Past, PastPost, Person, Relation, Tie, World } from '../types';
import type { FacesView, LifeKind, LifeLine, PersonView } from '../viewTypes';
import { byItalian, publicValue, stateOf } from './common';
import { gestureViews, loanViews, momentViews, opinionView } from './life';
import { knownNetWorth } from './player';
import { houseRefOf, publicWealth } from './houses';
import { rowInTable } from './rankings';
import { playedHouse } from '../houses';

export const MAX_FACES = 200;

export function facesView(w: World, ids: readonly Id[]): FacesView {
  return ids.slice(0, MAX_FACES).flatMap((id): FacesView => {
    const person = whoIs(w, id);
    if (person === null) return [];
    const look = realNameOf(w, person) === 'whole' ? null : lookOf(w, id);
    return [[id, look, person.sex, person.birthDay, person.deathDay]];
  });
}

export function personView(w: World, obs: Id, id: Id): PersonView | null {
  const person = whoIs(w, id);
  const facts = personFacts(w, obs, id);
  if (person === null || facts === null) return null;
  const isTold = person.deathDay === null && realNameOf(w, person) !== 'whole';
  const owes = loanViews(w, obs, id);
  const relation = stateOf(w, obs) === null || realNameOf(w, person) === 'whole' ? null : relationOf(w, obs, id);
  const house = person.deathDay === null ? houseRefOf(w, id) : null;
  const { known, more } = isTold ? traitsSeen(w, obs, id) : { known: [], more: false };
  return {
    ...facts, family: familyOf(w, person), owns: ownsOf(w, person), ...wealthOf(w, obs, person), life: lifeOf(w, obs, person),
    ...(relation !== null && { relation }), traits: known, moreTraits: more, origin: originOf(w, person),
    ...(obs === w.playerId && isFamilyFriend(w, id, obs) && { familyFriend: true as const }), ...(house !== null && house.familyId !== playedHouse(w) && { house }),
    opinion: opinionView(w, obs, id), gestures: gestureViews(w, obs, id), moments: momentViews(w, obs, id), ...(owes.length > 0 && { owes }),
  };
}

function originOf(w: World, person: Person | Past): PersonView['origin'] {
  if (!('origin' in person) || person.origin === undefined) return null;
  const { family, trade, place } = person.origin;
  return { family, trade, place: w.pack.params.creation.places[place]! };
}

/** The nearest first, and of the others who has the same family. */
const NEAREST: readonly Relation[] = ['spouse', 'child', 'parent', 'sibling', 'grandchild', 'grandparent', 'stepChild', 'childInLaw', 'nephew', 'uncle', 'cousin', 'parentInLaw', 'siblingInLaw', 'stepParent', 'descendant', 'ancestor', 'former', 'relative'];
/** So many steps from somebody, by blood or by a wedding, whoever is there is a relative worth telling. */
const TOLD_STEPS = 2;

/** The living first, then those who are remembered; the nearest, then by name. */
function familyOf(w: World, person: Person | Past): PersonView['family'] {
  const { id } = person;
  const { id: familyId, name } = w.families[person.familyId] ?? { id: person.familyId, name: person.lastName };
  if (realNameOf(w, person) === 'whole') return { id: familyId, name, relatives: [] };
  const ofName = [...(w.families[familyId]?.memberIds ?? []), ...Object.values(w.past).filter((other) => other.familyId === familyId).map((other) => other.id)];
  const relatives = [...new Set([...ofName, ...relativesOf(w, id, TOLD_STEPS), ...kinOf(w, id).partners])].flatMap((otherId) => {
    const other = whoIs(w, otherId);
    if (otherId === id || other === null || realNameOf(w, other) === 'whole') return [];
    return [{ id: otherId, name: `${other.firstName} ${other.lastName}`, sex: other.sex, tie: relationOf(w, id, otherId) ?? 'relative' as const, ...(other.deathDay !== null && { isDead: true as const }) }];
  });
  relatives.sort((a, b) => Number('isDead' in a) - Number('isDead' in b) || NEAREST.indexOf(a.tie) - NEAREST.indexOf(b.tie) || byItalian(a.name, b.name) || a.id - b.id);
  return { id: familyId, name, relatives };
}

/**
 * What happened in their family, of whom it is written: children born, or adopted, on the day they came; and from what the player was told, weddings and separations, and an illness of the
 * player's own that was serious. Those of the others pass after some years, and a line would go with them.
 */
function ofFamily(w: World, person: Person | Past, reigns: readonly Reign[]): Fact[] {
  const { id } = person;
  const named = (day: Day, kind: LifeKind, personId: Id, name = personName(w, personId)): Fact => ({ day, kind, personId, name: name ?? undefined });
  const adopted = new Map<Id, Day>();
  const facts: Fact[] = [];
  let reign = 0;
  for (const [i, { kind, day, personId, data }] of w.news.entries()) {
    while (reign < reigns.length - 1 && i >= reigns[reign]!.end) reign++;
    if (personId === null) continue;
    // Who was played when it was told: to them, and of them, it was said.
    const playedId = reigns[reign]?.personId ?? w.playerId!, isPlayer = id === playedId;
    if (kind === 'childCame' && data.how === 'adopted') adopted.set(personId, day);
    if (kind === 'healthChanged' && isPlayer && data.mine === 1 && data.how === 'began' && data.condition === 'serious') facts.push({ day, kind: 'ill' });
    // Of the others the player reads the great days, by what somebody was to them; whom they courted was nothing yet that has a name.
    const great = isPlayer ? greatDayOf({ kind, data }) : null;
    if (great === 'death' && kind === 'relativeDied') facts.push({ ...named(day, 'lost', personId), relation: data.relation as Relation, sex: whoIs(w, personId)?.sex, n: Number(data.age) });
    if (great === 'greatHouse') facts.push({ day, kind: 'greatHouse', name: String(data.house) });
    if (kind === 'spouseInherited' && data.large === 1) {
      const sum = Number(data.sum);
      if (id === personId) facts.push({ ...named(day, 'heir', Number(data.fromId), String(data.from)), sum });
      else if (isPlayer) facts.push({ ...named(day, 'spouseHeir', personId), relation: 'spouse', sex: whoIs(w, personId)?.sex, sum });
    }
    if (great === 'childWedding' || great === 'grandchild') facts.push({ ...named(day, great === 'grandchild' ? 'grandchild' : 'childWed', personId), relation: data.relation as Relation, sex: whoIs(w, personId)?.sex });
    if (kind !== 'married' && kind !== 'parted') continue;
    const told: LifeKind = kind === 'married' ? 'wed' : 'parted';
    // Of a relative with whom it was is in the line; of the player it is who the line is about.
    const [one, other] = data.by === 'relative' ? [personId, Number(data.otherId)] : [playedId, personId];
    if (id === one) facts.push(named(day, told, other, data.by === 'relative' && typeof data.other === 'string' ? data.other : undefined));
    else if (id === other) facts.push(named(day, told, one));
  }
  for (const childId of kinOf(w, id).children) {
    const child = whoIs(w, childId);
    if (child !== null) facts.push(named(adopted.get(childId) ?? child.birthDay, 'child', childId));
  }
  return facts;
}

/** Whoever has died leaves everything to others on that day. */
function ownsOf(w: World, person: Person | Past): PersonView['owns'] {
  if (person.deathDay !== null) return [];
  return companiesOf(w, person.id)
    .map((companyId) => ({ companyId, companyName: w.companies[companyId]!.name, stake: stake(w, companyId, person.id) }))
    .sort((a, b) => b.stake - a.stake || a.companyId - b.companyId);
}

/**
 * What they are worth is told of who is in the league table, as it stands there. Of the others nobody knows the cash, which would tell
 * what they are paid too: only what their shares are worth, if they have any. But of who they are married to the player knows it: all that they have, as it counts in what their family has (`publicWealth`).
 */
function wealthOf(w: World, obs: Id, person: Person | Past): Pick<PersonView, 'wealth' | 'wealthOf'> {
  if (person.deathDay !== null) return { wealth: null, wealthOf: 'all' };
  if (person.id === obs) return { wealth: knownNetWorth(w, obs), wealthOf: 'all' };
  if (stateOf(w, obs) !== null && spouseOf(w, obs) === person.id) return { wealth: publicWealth(w, person.id), wealthOf: 'spouse' };
  const shown = rowInTable(w, person.id);
  if (shown !== null) return { wealth: shown, wealthOf: 'all' };
  if (companiesOf(w, person.id).length === 0) return { wealth: null, wealthOf: 'all' };
  return { wealth: publicStakes(w, person.id, (companyId) => publicValue(w, w.companies[companyId]!)), wealthOf: 'shares' };
}

/** In which order things of one day are told. */
const IN_A_DAY: LifeKind[] = ['born', 'founded', 'foundedLed', 'bought', 'ceo', 'led', 'chair', 'director', 'exec', 'listed', 'fame', 'peace', 'friend', 'rival', 'mentor', 'pupil', 'event', 'wed', 'childWed', 'child', 'grandchild', 'parted', 'ill', 'lost', 'heir', 'spouseHeir', 'greatHouse', 'sold', 'soldOut', 'takenOver', 'bankrupt', 'closed', 'left', 'leftSeat', 'studied', 'trait', 'died'];

interface Fact extends Pick<LifeLine, 'n' | 'post' | 'course' | 'trait' | 'cardId' | 'relation' | 'sex' | 'sum'> { day: Day; kind: LifeKind; companyId?: Id; name?: string; personId?: Id }

/** A time at the head of a company or among its executives; `to` is null while it lasts. */
type Stretch = Pick<PastPost, 'companyId' | 'companyName' | 'kind' | 'area' | 'from'> & { to: Day | null };

/**
 * When they led a company or were among its executives. Only what the world goes on remembering once it is over, or the line would
 * vanish on that day: of the living, posts in companies whose posts are noted. Plain seats are left out, the first to be forgotten.
 */
function stretchesOf(w: World, person: Person | Past): Stretch[] {
  const past = 'posts' in person ? person.posts : w.careers[person.id] ?? [];
  const held = rolesOf(w, person.id).flatMap(({ companyId, kind, area, sinceDay }): Stretch[] => {
    const company = w.companies[companyId];
    return company === undefined || !isNoted(w, company) ? [] : [{ companyId, companyName: company.name, kind, area, from: sinceDay, to: null }];
  });
  return [...eachOnce(past), ...held].filter(({ kind }) => kind === 'ceo' || kind === 'cLevel');
}

/** The name of a company that is there, or ended and is remembered. */
const nameIn = (w: World, companyId: Id): string | undefined => w.companies[companyId]?.name ?? w.tombstones[companyId]?.name;

/** What they did beside working (see deeds.ts). Who has shares since the first day is a founder still, and it is written nowhere else. */
function ofDeeds(w: World, person: Person | Past): Fact[] {
  const written = (person.deeds ?? []).flatMap(([kind, day, companyId]): Fact[] => {
    if (kind === 'led') return [{ day, kind }];
    return kind !== 'founded' && kind !== 'listed' ? [] : [{ day, kind, companyId, name: nameIn(w, companyId!) }];
  });
  const held = person.deathDay !== null ? [] : companiesOf(w, person.id).flatMap((companyId): Fact[] => {
    const c = w.companies[companyId]!;
    // It may have been written down when they put what they have in a holding of theirs, and be in their own hands again.
    const isWritten = written.some((fact) => fact.kind === 'founded' && fact.companyId === companyId);
    return isFounder(w, c, person.id) && isNoted(w, c) && !isWritten && !isLeftThatDay(w, c) ? [{ day: c.foundedDay, kind: 'founded', companyId, name: c.name }] : [];
  });
  return [...written, ...held];
}

/** Each time they were elected to chair a board; nothing where the day was not written down, as in games of before. */
function ofChairs(w: World, person: Person | Past): Fact[] {
  const past = 'posts' in person ? person.posts : w.careers[person.id] ?? [];
  const over = past.flatMap(({ companyId, companyName: name, chairSince: day }): Fact[] => (day === undefined ? [] : [{ day, kind: 'chair', companyId, name }]));
  const held = rolesOf(w, person.id).flatMap(({ companyId, kind }): Fact[] => {
    const c = w.companies[companyId];
    const day = c?.board?.chairId === person.id ? c.board.chairSinceDay : null;
    return c === undefined || kind !== 'chair' || day === null || !isNoted(w, c) ? [] : [{ day, kind: 'chair', companyId, name: c.name }];
  });
  return [...over, ...held];
}

/** How they came to each of those posts, and left it. */
function ofWork(w: World, person: Person | Past): Fact[] {
  const posts = stretchesOf(w, person);
  return posts.flatMap(({ companyId, companyName: name, kind, from, to }): Fact[] => {
    const came: Fact = { day: from, kind: kind === 'ceo' ? 'ceo' : 'exec', companyId, name };
    // Whoever dies leaves nothing, and whoever goes on there in another of these posts has not left.
    const goesOn = to === null || to === person.deathDay
      || posts.some((other) => other.companyId === companyId && other.from <= to && (other.to === null || other.to > to));
    if (goesOn) return [came];
    const end = w.tombstones[companyId];
    const hasFailed = end?.fate === 'bankrupt' && end.endedDay === to;
    return [came, { day: to, companyId, name, ...(hasFailed ? { kind: 'bankrupt' } : { kind: 'left', post: kind === 'ceo' ? 'ceo' : 'cLevel' }) }];
  });
}

/** The companies whose end, or whose sale, is told of a post that ended with it. */
const ENDED_WITH: Partial<Record<LostWhy, LifeKind>> = { bankrupt: 'bankrupt', liquidated: 'closed', acquired: 'takenOver' };

/** How a company comes to its end. */
const ENDS: readonly LifeKind[] = ['takenOver', 'bankrupt', 'closed'];

/**
 * The life of who is played, or was, as the player reads it, for the days in which they were (`reign`): from what they founded, from their fame each year, and from those of their news
 * that are kept for ever (see `foldPlayerNews`). Sales are told by the year, for after ten years that is all the news says. The news
 * says that they were hired as an executive only where they held shares: the posts themselves, and what is written of them, tell the rest.
 */
function ofThePlayer(w: World, person: Person | Past, reign: Reign): Fact[] {
  const { id } = person;
  const { founded = {}, careerHistory = [] } = w.player ?? {};
  const { deeds = [] } = person;
  // Of a small company they never held only this keeps the name.
  const nameOf = (companyId: Id) => nameIn(w, companyId) ?? deeds.find(([, , id, name]) => id === companyId && name !== undefined)?.[3];
  const facts: Fact[] = Object.values(founded).filter((one) => hasFoundedIn(w, reign, one)).map(({ id: companyId, day, lead }) =>
    ({ day, kind: lead === undefined ? 'foundedLed' : 'founded', companyId, name: nameOf(companyId) }));
  const bought = new Set<Id>(facts.map(({ companyId }) => companyId!));
  const sold = new Set<Id>();
  /** The area is null where only the day was written. */
  let hirings: { day: Day; companyId: Id; area: unknown }[] = [];
  const soldOut = new Map<Id, Day>();
  for (const [kind, day, companyId] of deeds) {
    if (companyId === undefined || kind === 'founded' || !isInReign(reign, day)) continue;
    facts.push({ day, kind: kind === 'hired' ? 'exec' : kind, companyId, name: nameOf(companyId) });
    if (kind === 'hired') hirings.push({ day, companyId, area: null });
    if (kind === 'soldOut') soldOut.set(companyId, day);
  }
  for (const { companyId, companyName: name, kind, area, from: day } of stretchesOf(w, person)) {
    if (kind !== 'cLevel' || !isInReign(reign, day)) continue;
    facts.push({ day, kind: 'exec', companyId, name });
    hirings.push({ day, companyId, area });
  }
  for (const { day, courseId, ability, sectorId } of 'studied' in person ? person.studied ?? [] : []) if (isInReign(reign, day)) facts.push({ day, kind: 'studied', course: { courseId, ability, sectorId } });
  for (const { day, kind, companyId, personId, data, concernsPlayer } of w.news.slice(reign.start, reign.end)) {
    // As with the rest, that it is over later does not take it back.
    if (kind === 'tieChanged' && data.how === 'made' && personId !== null) facts.push({ day, kind: data.tie as Tie, personId, name: personName(w, personId) ?? undefined });
    // Of who has died it is no peace.
    if (kind === 'tieChanged' && data.how === 'ended' && data.tie === 'rival' && data.why !== 'died' && personId !== null) facts.push({ day, kind: 'peace', personId, name: personName(w, personId) ?? undefined });
    if (kind === 'traitGained' && personId === id) facts.push({ day, kind: 'trait', trait: String(data.trait) });
    if (kind === 'lifeSettled' && lifeDefOf(w, { defId: String(data.def) })?.once === true) facts.push({ day, kind: 'event', cardId: String(data.def) });
    if (!concernsPlayer || companyId === null) continue;
    const tell = (told: LifeKind, on = day) =>
      facts.push({ day: on, kind: told, companyId, name: nameOf(companyId) ?? (typeof data.name === 'string' ? data.name : undefined) });
    const isBought = (kind === 'playerTrade' && data.side === 'buy') || (kind === 'playerAllotment' && Number(data.shares) > 0);
    if (isBought && !bought.has(companyId)) {
      bought.add(companyId);
      tell('bought');
    }
    const isSold = (kind === 'playerTrade' && data.side === 'sell') || kind === 'playerForcedSale' || (kind === 'playerYear' && (data.sold ?? data.forced) !== undefined);
    if (isSold && !sold.has(companyId)) {
      sold.add(companyId);
      // That they were left with none says it all, if it was the same year.
      const last = soldOut.get(companyId);
      if (last === undefined || ymd(last).y !== ymd(day).y) tell('sold', dayFromIso(`${ymd(day).y}-12-31`));
    }
    if (kind === 'acquired') tell('takenOver');
    if (kind === 'bankrupt') tell('bankrupt');
    if (kind === 'liquidated') tell('closed');
    if (kind === 'ipo') tell('listed');
    if (kind === 'seatChanged') {
      const { change, seats, from = Number(seats) + (change === 'gained' ? -1 : 1) } = data;
      if (from === 0) tell('director');
      else if (seats === 0) tell('leftSeat');
    }
    if (personId !== id) continue;
    if (kind === 'ceoChanged') tell('ceo');
    if (kind === 'chairElected') tell('chair');
    if (kind === 'execHired') {
      tell('exec');
      hirings.push({ day, companyId, area: data.area });
    }
    if (kind === 'postLost' && data.kind === 'cLevel') {
      // Where nothing says that they came, that they left is not told either; and each time they came accounts for one.
      const others = hirings.filter((hiring) => hiring.companyId !== companyId || (hiring.area !== null && hiring.area !== data.area) || hiring.day > day);
      if (others.length === hirings.length) continue;
      hirings = others;
    }
    if (kind === 'postLost') {
      tell(ENDED_WITH[data.why as LostWhy] ?? (data.kind === 'director' || data.kind === 'chair' ? 'leftSeat' : 'left'));
      const told = facts.at(-1)!;
      if (told.kind === 'left' && (data.kind === 'ceo' || data.kind === 'cLevel')) told.post = data.kind;
    }
  }
  // Whatever they sold of a company that ended in that year, they sold before.
  for (const sale of facts) {
    const end = sale.kind !== 'sold' ? undefined : facts.find(({ kind, companyId, day }) =>
      companyId === sale.companyId && ENDS.includes(kind) && ymd(day).y === ymd(sale.day).y);
    if (end !== undefined) sale.day = end.day;
  }
  const mine = careerHistory.filter(({ personId, day }) => personId === id && isInReign(reign, day)).map(({ day, fame }) => ({ day, stars: Math.floor(fameStars(fame)) }));
  let most = mine[0]?.stars ?? 0;
  for (const { day, stars } of mine) {
    if (stars > most) facts.push({ day, kind: 'fame', n: stars });
    most = Math.max(most, stars);
  }
  return facts;
}

/** What the day of a death, or on which they retire, does with what they had: it is no deed of theirs. */
const OF_A_DEATH: readonly LifeKind[] = ['sold', 'soldOut', 'left', 'leftSeat'];

/** Each line is told once, and stays as it is: what the world will not remember is left out from the start. */
function lifeOf(w: World, obs: Id, person: Person | Past): LifeLine[] {
  const { id, birthDay, deathDay } = person;
  const from = beganFor(w, person), reigns = reignsOf(w), reign = obs !== w.playerId ? undefined : reigns.find(({ personId }) => personId === id) ?? (id === obs ? { personId: id, from: -Infinity, to: null, isFirst: true, start: 0, end: w.news.length } : undefined);
  const asOthers = [...ofWork(w, person), ...ofChairs(w, person), ...ofDeeds(w, person)];
  const facts: Fact[] = [
    { day: birthDay, kind: 'born' },
    // Before they were played, and after, what everybody knows; of who began the story what came before is not the game’s to say.
    ...(reign === undefined ? asOthers : [...ofThePlayer(w, person, reign), ...asOthers.filter(({ day }) => (!reign.isFirst && day <= reign.from) || (reign.to !== null && day > reign.to))]),
    ...ofFamily(w, person, reigns),
    ...(deathDay === null ? [] : [{ day: deathDay, kind: 'died' as const, n: age(w, person) }]),
  ];
  const seen = new Set<string>();
  return facts
    .filter(({ day, kind, companyId, personId, cardId }) => {
      const key = [day, kind, companyId, personId, cardId].join();
      // A company they led and held shares of fails once.
      return (from === null || day >= from) && !((day === deathDay || day === reign?.to) && OF_A_DEATH.includes(kind)) && !seen.has(key) && seen.add(key);
    })
    .sort((a, b) => a.day - b.day || IN_A_DAY.indexOf(a.kind) - IN_A_DAY.indexOf(b.kind) || (a.companyId ?? 0) - (b.companyId ?? 0))
    .map(({ day, kind, companyId = null, name = null, n, post, course, trait, personId, cardId, relation, sex, sum }) => ({
      year: ymd(day).y, kind,
      companyId: companyId !== null && (w.companies[companyId] !== undefined || w.tombstones[companyId] !== undefined) ? companyId : null,
      name, ...(n !== undefined && { n }), ...(post !== undefined && { post }), ...(course !== undefined && { course }), ...(trait !== undefined && { trait }), ...(cardId !== undefined && { cardId }),
      ...(relation !== undefined && { relation }), ...(sex !== undefined && { sex }), ...(sum !== undefined && { sum }),
      ...(personId !== undefined && whoIs(w, personId) !== null && { personId }),
    }));
}
