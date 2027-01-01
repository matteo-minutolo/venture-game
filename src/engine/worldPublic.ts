/**
 * The public life of the others, so that the world goes on by itself: now and then somebody known lends their face to a company, has a prize for what the company they lead has done, or is criticised for what has happened to it. Each of
 * them once every so many months, and so many a year at most (`PublicParams.news`); of the best known alone, and always something that has really happened and that everybody may know: from the log, or from the accounts of a listed company.
 *
 * Only among people and companies the world has made up: nobody with a real name, nor a company with one, is in any of it, not even beside somebody who is not (`isReal`, `isRealCompany`). Nor is the player, a relative of theirs or a company
 * of theirs: but for a face of a company of theirs who comes to be criticised, which is told to them, and costs it customers for some months. Nothing of it in a game begun before (`reach`).
 */
import { everyPerson } from './beside';
import { addMonths, ymd } from './calendar';
import { bumpFame } from './fame';
import { endBySaid, facedBy, isOurs, signOfWorld } from './faces';
import { isHolding } from './holdings';
import { houseName, houseOf } from './houses';
import { isReal, isRealCompany } from './identities';
import { isMinor, relationOf } from './kin';
import { personName } from './people';
import { loseKnown, moreKnown, popularityOf, popularityStars, sellsToPublic, tellPublic } from './publicLife';
import type { PublicParams } from './publicPack';
import { hash01 } from './rng';
import { rolesOf } from './roles';
import { leaveBehind } from './setbacks';
import { hasLed } from './talk';
import type { Company, Day, Id, OtherFactKind, World } from './types';
import { annualProfit, annualRevenue } from './valuation';

/** What tells these draws from the others; and which is which. */
const WORLD_DRAW = 54, WHAT = 0, WHO = 1, FEE = 2, SAID = 3, PRIZE = 4, TURN = 5;
const rules = (w: World): PublicParams => w.pack.params.publicLife;

/** Something that has happened to somebody known, and may be said of them; `def`: which setback it was. */
export interface OtherFact { kind: OtherFactKind; day: Day; whoId: Id; companyId: Id | null; name: string; def?: string }

// ---- When, and of whom

/** Whether on this month, 0..11, something may be told, where there may be so many things a year: as far from each other as they can be. */
const isTurn = (aYear: number, m: number): boolean => Math.floor((m * aYear) / 12) !== Math.floor(((m - 1) * aYear) / 12);
/** The first day of the last month before this one on which something might have been told: what has happened since then is new. */
function sinceLastTurn(w: World): Day {
  const { m, d } = ymd(w.day), { aYear } = rules(w).news;
  for (let back = 1; back < 12; back++) if (isTurn(aYear, (m - 1 - back + 12) % 12)) return addMonths(w.day - d + 1, -back);
  return addMonths(w.day - d + 1, -12);
}

/** Whether the world may make something up about them: alive, of age, nobody with a real name, nor with the surname of one; and neither the player nor of their family. */
const isFree = (w: World, id: Id): boolean => w.persons[id]?.deathDay === null && id !== w.playerId && !isMinor(w, id) && !isReal(w, id)
  && (w.playerId === null || (relationOf(w, w.playerId, id) === null && w.player?.courtship?.withId !== id));
/** The same of a company, and of who leads it. */
const isFreeCompany = (w: World, c: Company | undefined): c is Company => c !== undefined && !isHolding(c) && !isRealCompany(w, c.id) && !isReal(w, c.ceoId) && !isOurs(w, c);

/**
 * The best known of those the world has made up, the best first: never who is hardly known. Nor who is in the advertising of a company with a real name, as only one that the player leads may have them:
 * what is said of them would be told as what it does to that company, and nothing of the kind is made up about it.
 */
export function bestKnown(w: World): Id[] {
  const { news: { first }, doors: { stars } } = rules(w);
  const besideReal = new Set(w.identities === undefined ? [] : w.companyIds.filter((id) => isRealCompany(w, id)).flatMap((id) => (w.companies[id]!.faces ?? []).map(({ personId }) => personId)));
  return everyPerson(w).filter(({ id, repPublic }) => repPublic > 0 && popularityStars(repPublic) >= stars && !besideReal.has(id) && isFree(w, id))
    .sort((a, b) => b.repPublic - a.repPublic || a.id - b.id).slice(0, first).map(({ id }) => id);
}

/** Whether it is a year in which that may happen to them: one of so many, or it would be of the same few people year after year. */
const isTheirYear = (w: World, id: Id, every: number): boolean => Math.floor(every * hash01(w.seed, WORLD_DRAW, id, TURN)) === ymd(w.day).y % every;

// ---- What has happened

/** The companies they lead of which something may be said. */
const ledBy = (w: World, id: Id): Company[] => rolesOf(w, id).flatMap(({ kind, companyId }) => { const c = w.companies[companyId]; return kind === 'ceo' && isFreeCompany(w, c) ? [c] : []; });

/** How much more, or less, than in the year before the company sold in the one that ended so many months ago: 0.1 for a tenth more; null if it is not that old. */
function grewBy({ history }: Company, monthsAgo = 0): number | null {
  const end = history.length - monthsAgo, year = (from: number, to: number) => history.slice(from, to).reduce((sum, { revenue }) => sum + revenue, 0);
  const before = end < 24 ? 0 : year(end - 24, end - 12);
  return before <= 0 ? null : year(end - 12, end) / before - 1;
}

/** What may be said of the best known, of all that has happened after that day: whose company has gone broke, or has come badly out of a setback that was in the news; whose family has come to be at feud; and whose company has begun to sell much less, by its public accounts. */
export function factsOfOthers(w: World, since: Day, who = bestKnown(w)): OtherFact[] {
  const found: OtherFact[] = [], led = new Map(who.map((id) => [id, ledBy(w, id)]));
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day > since; i--) {
    const { kind, day, companyId, data } = w.news[i]!;
    if (kind === 'bankrupt' && companyId !== null && w.tombstones[companyId] !== undefined && !isRealCompany(w, companyId) && data.others !== 1) {
      const whoId = who.find((id) => hasLed(w, id, companyId, day));
      if (whoId !== undefined) found.push({ kind: 'bankruptcy', day, whoId, companyId, name: String(data.name ?? '') });
    }
    if (kind === 'setbackSettled' && data.result === 'bad' && data.by === 'ceo') {
      const c = companyId === null ? undefined : w.companies[companyId], whoId = c === undefined || !c.listed ? undefined : who.find((id) => c.ceoId === id && led.get(id)!.includes(c) && hasLed(w, id, c.id, day));
      if (whoId !== undefined) found.push({ kind: 'badChoice', day, whoId, companyId, name: c!.name, def: String(data.def) });
    }
    if (kind === 'feudBegun') {
      const [one, other] = [Number(data.houseId), Number(data.withId)], mine = w.playerId === null ? null : houseOf(w, w.playerId);
      if ([one, other].some((id) => id === mine || w.identities?.familyIds.includes(id) === true)) continue;
      const whoId = who.find((id) => [one, other].includes(houseOf(w, id)!));
      if (whoId !== undefined) { const theirs = houseOf(w, whoId) === one ? other : one; found.push({ kind: 'feud', day, whoId, companyId: null, name: houseName(w, theirs) }); }
    }
  }
  // Once, as it happens, and not for as long as it lasts.
  const { others: { fell } } = rules(w), { y, m } = ymd(w.day), from = ymd(since), months = 12 * (y - from.y) + m - from.m;
  for (const [whoId, all] of led) for (const c of all) {
    const [now, then] = [grewBy(c), grewBy(c, months)];
    if (c.listed && now !== null && then !== null && now <= -fell && then > -fell && hasLed(w, whoId, c.id, addMonths(w.day, -12))) found.push({ kind: 'fallingSales', day: w.day, whoId, companyId: c.id, name: c.name });
  }
  return found;
}

// ---- What comes of it

/** It is said of them: they are a little less well known, and thought a little less of; a company of the player's that has them in its advertising loses customers for some months, and is told; another ends the contract, if it is not worth it any more. */
function say(w: World, { kind, whoId, companyId, name, def }: OtherFact): void {
  const { talk: { takes }, faces: { scandalMonths }, others } = rules(w), size = others.facts[kind] * popularityOf(w, whoId), who = personName(w, whoId) ?? '';
  const told = { fact: kind, name, who, ...(def !== undefined && { def }) };
  bumpFame(w, whoId, -takes.fame * size);
  loseKnown(w, whoId, others.loses * size);
  const lent = facedBy(w, whoId);
  // Told once: where it is something to the player, as what it is to them.
  if (!lent.some((c) => isOurs(w, c))) tellPublic(w, 'publicTalk', told, { personId: whoId, companyId, isOurs: false });
  for (const c of lent) {
    if (!isOurs(w, c)) { endBySaid(w, c, whoId); continue; }
    leaveBehind(w, c, scandalMonths, { growthM: -takes.clientsM * size * sellsToPublic(w, c), saidOf: whoId });
    tellPublic(w, 'publicTalk', { ...told, ...(companyId !== null && { company: name }), face: 1 }, { personId: whoId, companyId: c.id });
  }
}

/** Whoever leads the company that has grown well has a prize for it: one of those whose company has, and it makes them a little more known. */
function giveAPrize(w: World, who: readonly Id[], u: number): boolean {
  const { others: { grew, every } } = rules(w);
  const all = who.filter((id) => isTheirYear(w, id, every.prize)).flatMap((id) => ledBy(w, id).filter((c) => (c.listed ? grewBy(c) ?? 0 : 0) >= grew && annualProfit(c) > 0 && hasLed(w, id, c.id, addMonths(w.day, -12))).map((c) => ({ id, c })));
  const one = all[Math.floor(u * all.length)];
  if (one === undefined) return false;
  moreKnown(w, one.id, rules(w).known.happens.prize);
  tellPublic(w, 'publicPrize', { name: personName(w, one.id) ?? '' }, { personId: one.id, companyId: one.c.id, isOurs: false });
  return true;
}

/** Somebody known who is in no advertising yet comes to be in that of a large company: the first of them, in an order drawn, whom one would have and who would. */
function signSomebody(w: World, who: readonly Id[], draw: (...key: number[]) => number): boolean {
  const { others: { companies } } = rules(w);
  // One face each, so that there is room for whoever the player would have there one day.
  const buyers = w.companyIds.flatMap((id) => { const c = w.companies[id]!; return (c.faces ?? []).length === 0 && isFreeCompany(w, c) ? [{ c, sales: annualRevenue(c) }] : []; })
    .sort((a, b) => b.sales - a.sales || a.c.id - b.c.id).slice(0, companies).map(({ c }) => c);
  const inOrder = [...who].sort((a, b) => draw(WHO, a) - draw(WHO, b) || a - b).slice(0, TRIED);
  return inOrder.some((id) => signOfWorld(w, id, buyers, draw(FEE, id)));
}
/** What happens to somebody so seldom that it is always of their year. */
const IS_RARE: readonly OtherFactKind[] = ['bankruptcy', 'feud'];
/** So many of them are asked at most. */
const TRIED = 5;

/** The first of some months of the year, at most one thing: the prize of the year, on one of them; or else the gravest thing that is said of somebody; or else a contract. */
export function stepWorldPublicMonth(w: World): void {
  const { reach, news: { aYear }, others } = rules(w), { y, m } = ymd(w.day);
  if (reach !== 'world' || w.day <= w.startDay || !isTurn(aYear, m - 1)) return;
  const who = bestKnown(w), draw = (...key: number[]) => hash01(w.seed, WORLD_DRAW, 12 * y + m, ...key);
  if (who.length === 0) return;
  if (Math.floor(((m - 1) * aYear) / 12) === Math.floor(hash01(w.seed, WORLD_DRAW, y, PRIZE) * aYear) && giveAPrize(w, who, draw(PRIZE))) return;
  const said = factsOfOthers(w, sinceLastTurn(w), who).filter(({ kind, whoId, companyId }) => (IS_RARE.includes(kind) || isTheirYear(w, whoId, others.every.said)) && draw(SAID, whoId, companyId ?? 0) < others.facts[kind] * popularityOf(w, whoId))
    .sort((a, b) => others.facts[b.kind] - others.facts[a.kind] || b.day - a.day || a.whoId - b.whoId);
  if (said.length > 0) say(w, said[0]!);
  else if (draw(WHAT) < others.contracts) signSomebody(w, who, draw);
}
