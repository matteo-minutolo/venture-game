/**
 * How the player and somebody else come to terms, whatever it is for. One thing of its own: whoever has something to agree on says what the other first asks, and what is worth as much to them (`Matter`); from there on it is the same
 * for all. It takes no time, and no draw of the world: how much they would give up is of `hash01`, by who they are, the company it is for and the season, so that asking again finds out nothing. What comes of it is signed by the
 * command of the thing itself, which asks here what the terms are.
 */
import { abilityOf } from './abilities';
import { note, opinionOf } from './bonds';
import { addMonths, ymd } from './calendar';
import type { BargainKind, BargainParams } from './bargainPack';
import type { Lever } from './characterPack';
import type { Gone } from './jobs';
import { BARGAIN_OF_BEFORE } from './migrations/bargain';
import { hash01 } from './rng';
import { seatOf } from './roles';
import type { RiskWord } from './setbacks';
import { matterOf } from './sought';
import { foretelling, leverOf } from './traits';
import type { AskTerms, BargainCommand, CommandResult, Day, Id, SoughtPost, Talks, World } from './types';

/** The numbers of bargaining; those of a game begun before there was any, or before there were them all, are not in its pack, and are read from a copy that never changes. */
export const bargainRules = (w: World): Omit<Required<BargainParams>, 'leaves'> => ({ ...BARGAIN_OF_BEFORE, ...w.pack.params.bargain });

const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

/** Tells how much somebody would give up from the other draws about them. */
const MIND_DRAW = 52;
/** Pays go by steps of so much, as they are asked. */
const PAY_STEP = 50_00;
/** Of what they first ask, by how much two terms may differ and be worth the same: the part goes by thousandths of the company. */
const AS_GOOD = 0.005;
/** The part of what a hard deal weighs, to whoever has left, and to whoever came to it after having been asked too much. */
const LEFT = 0.5, PUSHED = 0.25;
/** It is risky where so many would leave. */
const RISKY = 0.25;

/** What makes somebody give up more or less of what they ask, but for what is drawn (`BargainParams.moves`). */
export type BargainWhy = 'opinion' | 'character' | 'others' | 'skill';
export interface BargainWhys { helps: BargainWhy[]; hinders: BargainWhy[] }

/** What whoever has something to agree on must say; nothing else is asked here. */
export interface Matter {
  kind: BargainKind;
  post: SoughtPost;
  otherId: Id;
  /** What they ask before anybody has said anything. */
  first: AskTerms;
  /** What terms are worth to them, 1 for those they first ask: what is given on one is had back on the other. */
  worth(terms: AskTerms): number;
  /** How well they could do elsewhere, 0..1, as everybody sees it. */
  others: number;
  /** The day they began to talk about it: today, if they have not. */
  since: Day;
  /** It is the player who is paid (`post` is of kind `face`, and `otherId` who answers for the company): the other goes up from what they first offer, and not down. */
  isPaid?: true;
}

// ---- What is kept of it (`PlayerState.talks`)

/** The company it is for; 0 for one still to be founded. */
export const companyOfPost = (post: SoughtPost): Id => ('companyId' in post ? post.companyId : 0);
const isSamePost = (a: SoughtPost, b: SoughtPost): boolean => a.kind === b.kind && companyOfPost(a) === companyOfPost(b)
  && (a.kind !== 'founding' || b.kind !== 'founding' || a.sectorId === b.sectorId) && (a.kind !== 'cLevel' || b.kind !== 'cLevel' || a.area === b.area);

/** Which of the two things that are bargained about it is. */
export const kindOf = (post: SoughtPost): BargainKind => (post.kind === 'face' ? 'advert' : 'hire');

/** What is being talked about with them, for that; null for nothing. */
export const talksOf = (w: World, post: SoughtPost, personId: Id): Talks | null =>
  w.player?.talks?.find((one) => one.how === undefined && one.personId === personId && isSamePost(one.post, post)) ?? null;
/** What came to nothing with them about something of that company, whatever it was, for as long as they will hear of it no more; null for nothing. */
export const shutWith = (w: World, post: SoughtPost, personId: Id): Talks | null =>
  w.player?.talks?.find((one) => one.how === 'over' && one.personId === personId && companyOfPost(one.post) === companyOfPost(post) && w.day <= one.until) ?? null;
export const areTalksShut = (w: World, post: SoughtPost, personId: Id): boolean => shutWith(w, post, personId) !== null;
/** Whether it may still be signed today. */
export const isOnTable = (w: World, { how, until }: Talks): boolean => how === undefined && w.day <= until;
/** The terms on which they have said they would come, since the player has bargained with them; null if they have not, and then they are what is asked of anybody. */
export function agreedWith(w: World, post: SoughtPost, personId: Id): AskTerms | null {
  const talks = talksOf(w, post, personId);
  return talks !== null && isOnTable(w, talks) ? talks.theirs : null;
}

/** The player and somebody else are to agree on a face, theirs or the player's, at what the other first says: a company that has made an offer waits for an answer so many days, whatever the month. Nothing if there is something on the table. */
export function beginTalks(w: World, companyId: Id, personId: Id, first: AskTerms): void {
  const post: SoughtPost = { kind: 'face', companyId };
  if (talksOf(w, post, personId) === null) (w.player!.talks ??= []).push({ post, personId, first, theirs: first, rounds: 0, since: w.day, until: w.day + bargainRules(w).days });
}

function keep(w: World, talks: Talks[]): void {
  if (talks.length > 0) w.player!.talks = talks;
  else delete w.player!.talks;
}
/** The last day of the month, or of that so many months later. */
const monthEnd = (day: Day, later = 0): Day => addMonths(day - ymd(day).d + 1, later + 1) - 1;

/**
 * To be told that they have come, or are to be voted, on the terms agreed. `leads`: the company they are to lead, where what was agreed goes on holding for as long as they do (`settledPart`). Nothing if there was nothing to agree on.
 */
export function signTalks(w: World, post: SoughtPost, personId: Id, leads: Id | null): void {
  const over = talksOf(w, post, personId);
  if (over === null) return;
  const rest = w.player!.talks!.filter((one) => one !== over), { isPushed, ...signed } = over;
  if (leads !== null && over.theirs.payM < over.first.payM) rest.push({ ...signed, post: { kind: 'ceo', companyId: leads }, how: 'signed' });
  keep(w, rest.sort((a, b) => a.since - b.since));
  const otherId = personId !== w.playerId ? personId : w.companies[companyOfPost(post)]?.ceoId;
  if (isPushed === true && otherId !== undefined && otherId !== w.playerId) note(w, otherId, w.playerId!, 'hardDeal', leads ?? (companyOfPost(post) || undefined), undefined, PUSHED);
}

// ---- What they would do

/** Which way a lever of somebody pulls, -1..1: once for each trait. */
function pullOf(w: World, personId: Id, lever: Lever, post: SoughtPost): number {
  const most = w.pack.params.traits.levers[lever];
  return most === 0 ? 0 : clamp(leverOf(w, personId, lever, companyOfPost(post) || null, true) / most, -1, 1);
}

/** Each of the things that make them give up something, but for what is drawn, 0..1: what they think of the player, what they are like, how they could do elsewhere and how the player deals. Told as `foretelling` says, as far as the player knows. */
function leanings(w: World, { post, otherId, others }: Matter): Record<BargainWhy, number> {
  const me = w.playerId!;
  return {
    opinion: (1 + opinionOf(w, otherId, me) / 100) / 2,
    character: clamp(0.5 - (pullOf(w, otherId, 'greed', post) + pullOf(w, otherId, 'bargain', post)) / 2, 0, 1),
    others: 1 - others,
    skill: clamp(abilityOf(w, me, 'commercial').now + pullOf(w, me, 'bargain', post) / 4, 0, 1),
  };
}
const WHYS: readonly BargainWhy[] = ['opinion', 'character', 'others', 'skill'];

/** The part of the room there is that they would give up whatever is drawn. */
function inclined(w: World, matter: Matter): number {
  const { moves } = bargainRules(w), of = leanings(w, matter);
  return moves.opinion * of.opinion + moves.character * of.character + moves.others * of.others + moves.skill * of.skill;
}

/** From the middle, how far one of those things has to be to be worth telling. */
const WORTH_TELLING = 0.1;
/** What the player can tell of why they would give up something, or would not: what counts most first. Nothing of a trait not discovered. */
export function whysOf(w: World, matter: Matter): BargainWhys {
  const { moves } = bargainRules(w), of = foretelling(w.playerId!, () => leanings(w, matter));
  const told = WHYS.map((why) => ({ why, by: of[why] - 0.5 })).filter(({ by }) => Math.abs(by) >= WORTH_TELLING).sort((a, b) => moves[b.why] * Math.abs(b.by) - moves[a.why] * Math.abs(a.by));
  return { helps: told.filter(({ by }) => by > 0).map(({ why }) => why), hinders: told.filter(({ by }) => by < 0).map(({ why }) => why) };
}

/** What is drawn of them for that company, in that season: `which`, 0 for what they have in mind and 1 for how much they bear. */
function drawnOf(w: World, { otherId, post, since }: Matter, which: 0 | 1): number {
  const { y, m } = ymd(since), season = 4 * y + Math.floor((m - 1) / 3);
  return which === 0 ? hash01(w.seed, otherId, MIND_DRAW, companyOfPost(post), season) : hash01(w.seed, otherId, MIND_DRAW, companyOfPost(post), season, which);
}

/** How much they would give up of what they first ask, 0..1 of the room there is (`BargainParams.room`). It is theirs alone: no page may tell it. */
export function mindOf(w: World, matter: Matter): number {
  return clamp(bargainRules(w).moves.drawn * drawnOf(w, matter, 0) + inclined(w, matter), 0, 1);
}
/** How far beyond that one may ask before they leave, in the same measure: theirs alone too. */
export function patienceOf(w: World, matter: Matter): number {
  const [least, most] = bargainRules(w).patience;
  return least + (most - least) * drawnOf(w, matter, 1);
}

/** By how much `x`, of what was 1, asks for more than that: less of what they ask, or more of what they offer. */
const given = (x: number, isPaid: boolean): number => (isPaid ? x - 1 : 1 - x);
/** How much those terms ask them to give up, in the same measure: over 1 nobody says yes, as when one of the two alone is cut by more than the room there is, whatever is given on the other: it is asked too much by as much as that one counts for. */
function askedToGive(w: World, { kind, first, worth, ...rest }: Matter, terms: AskTerms): number {
  const room = bargainRules(w).room[kind], isPaid = rest.isPaid === true;
  const cut = (what: keyof AskTerms) => (first[what] === 0 ? 0 : given(terms[what] / first[what], isPaid));
  // A figure is rounded to what can be paid, or given.
  const beyond = Math.max(cut('payM'), cut('sharesPermille') - (first.sharesPermille === 0 ? 0 : 0.5 / first.sharesPermille)) - room;
  const counts = first.payM > 0 && first.sharesPermille > 0 ? 0.5 : 1;
  return Math.max(given(worth(terms), isPaid) / room, beyond > 1e-9 ? 1 + (counts * beyond) / room : 0);
}

/** What may be drawn of them, in as many parts as tell one word from another. */
const SAMPLES = Array.from({ length: 20 }, (_, i) => (i + 0.5) / 20);

/** How it looks before those terms are named, by what the player may know alone: likely if most who look so would say yes, risky if not a few would leave. */
export function likelyOf(w: World, matter: Matter, terms: AskTerms): RiskWord {
  const { moves: { drawn }, patience: [least, most] } = bargainRules(w), [, likely] = w.pack.params.setbacks.words;
  const wanted = askedToGive(w, matter, terms), sure = foretelling(w.playerId!, () => inclined(w, matter));
  /** How many of those who look so would give up less than that. */
  const under = (part: number) => (part <= 0 ? 0 : part > 1 ? 1 : drawn === 0 ? Number(sure < part) : clamp((part - sure) / drawn, 0, 1));
  if (1 - under(wanted) >= likely) return 'likely';
  // Whatever they have in mind, and whatever they bear.
  const leave = SAMPLES.reduce((sum, u) => sum + clamp((wanted - clamp(drawn * u + sure, 0, 1) - least) / (most - least), 0, 1), 0) / SAMPLES.length;
  return leave >= RISKY ? 'risky' : 'open';
}

/** What they come down to, or up to, going some of the way to what was named and never beyond what they have in mind. */
function someOfTheWay(w: World, matter: Matter, theirs: AskTerms, named: AskTerms, mind: number): AskTerms {
  const at = (part: number): AskTerms => ({
    payM: Math.ceil((theirs.payM + part * (named.payM - theirs.payM)) / PAY_STEP) * PAY_STEP,
    sharesPermille: Math.ceil(theirs.sharesPermille + part * (named.sharesPermille - theirs.sharesPermille)),
  });
  const STEPS = 100;
  for (let step = STEPS; step > 0; step--) {
    const terms = at((bargainRules(w).halfway * step) / STEPS);
    if (askedToGive(w, matter, terms) <= mind && given(matter.worth(terms), matter.isPaid === true) > given(matter.worth(theirs), matter.isPaid === true)) return terms;
  }
  return theirs;
}

/** Whether those are terms at all: less than what they say now of something, and not worth more than what they first asked; nobody pays, or gives, a good deal more of one thing for the sake of the other. */
export function areTerms(w: World, matter: Matter, theirs: AskTerms, terms: AskTerms): boolean {
  const { payM, sharesPermille } = terms, most = 1 + bargainRules(w).room[matter.kind];
  if (!Number.isSafeInteger(payM) || !Number.isInteger(sharesPermille) || payM < 0 || sharesPermille < 0 || sharesPermille > 1000) return false;
  // Who is paid asks for more than is offered: as much as they like, at their own risk.
  if (matter.isPaid === true) return payM > theirs.payM && sharesPermille === 0;
  if (payM >= theirs.payM && sharesPermille >= theirs.sharesPermille) return false;
  return payM <= Math.ceil(matter.first.payM * most) && sharesPermille <= Math.ceil(matter.first.sharesPermille * most) && matter.worth(terms) <= 1 + AS_GOOD;
}

/** Why the player may not name terms, to that person for that, today; null if they may. */
export function bargainBlock(w: World, post: SoughtPost, personId: Id, matter: Matter | null): 'noTalks' | 'talksShut' | 'talksSpent' | null {
  if (areTalksShut(w, post, personId)) return 'talksShut';
  if (matter === null || (matter.first.payM === 0 && matter.first.sharesPermille === 0)) return 'noTalks';
  return (talksOf(w, post, personId)?.rounds ?? 0) >= bargainRules(w).rounds ? 'talksSpent' : null;
}

/** It came to nothing: they hear no more of it for so long. */
function shut(w: World, talks: Talks, kind: BargainKind): void {
  talks.how = 'over';
  delete talks.isPushed;
  talks.until = monthEnd(w.day, bargainRules(w).shutMonths[kind] - 1);
}

/** They will not hear of it again for so long, whatever had been said: who has ended a contract with them. */
export function shutOff(w: World, post: SoughtPost, personId: Id): void {
  if (w.persons[personId]?.deathDay !== null || areTalksShut(w, post, personId)) return;
  let talks = talksOf(w, post, personId);
  if (talks === null) {
    const nothing: AskTerms = { payM: 0, sharesPermille: 0 };
    (w.player!.talks ??= []).push(talks = { post, personId, first: nothing, theirs: nothing, rounds: 0, since: w.day, until: w.day });
  }
  shut(w, talks, kindOf(post));
}

function nameTerms(w: World, { post, personId, payM, sharesPermille }: Extract<BargainCommand, { c: 'nameTerms' }>): CommandResult {
  const matter = matterOf(w, post, personId), block = bargainBlock(w, post, personId, matter);
  if (block !== null) return { ok: false, error: block };
  const { first, kind } = matter!, named: AskTerms = { payM, sharesPermille }, before = talksOf(w, post, personId);
  if (!areTerms(w, matter!, before?.theirs ?? first, named)) return { ok: false, error: 'invalidAmount' };
  const { days } = bargainRules(w);
  const talks: Talks = before ?? { post: structuredClone(post), personId, first, theirs: first, rounds: 0, since: w.day, until: Math.min(w.day + days, monthEnd(w.day)) };
  if (before === null) (w.player!.talks ??= []).push(talks);
  talks.rounds += 1;
  talks.mine = named;
  const wanted = askedToGive(w, matter!, named), mind = mindOf(w, matter!);
  if (wanted <= mind) talks.theirs = { ...named };
  else if (wanted - mind > patienceOf(w, matter!)) {
    shut(w, talks, kind);
    note(w, matter!.otherId, w.playerId!, 'hardDeal', companyOfPost(post) || undefined, undefined, LEFT);
  } else {
    talks.theirs = someOfTheWay(w, matter!, talks.theirs, named, mind);
    talks.isPushed = true;
  }
  return { ok: true };
}

/** To name one's terms, or to leave it there: who has talked about it does not begin again as if nothing had been said. */
export function carryOutBargain(w: World, _playerId: Id, cmd: BargainCommand): CommandResult {
  if (cmd.c === 'nameTerms') return nameTerms(w, cmd);
  const talks = talksOf(w, cmd.post, cmd.personId);
  if (talks === null) return { ok: false, error: 'noTalks' };
  shut(w, talks, kindOf(cmd.post));
  return { ok: true };
}

// ---- What becomes of it

/** Whether it is still worth keeping: what is on the table, up to its day and while the player has a say there; who will hear no more of it, up to theirs; and what was agreed with who leads a company, or is being voted, as long as that is so. */
function goesOn(w: World, { how, post, personId, until }: Talks): boolean {
  const c = w.companies[companyOfPost(post)], me = w.playerId!;
  if (w.persons[personId]?.deathDay !== null || (personId === me && post.kind !== 'face') || (post.kind !== 'founding' && c === undefined)) return false;
  if (how === 'signed') return c!.ceoId === personId || c!.pendingMotionIds.some((id) => w.motions[id]!.payload.successorId === personId && w.motions[id]!.payload.payM !== undefined);
  return w.day <= until && (how === 'over' || c === undefined || c.ceoId === me || personId === me || (post.kind === 'ceo' && (seatOf(c, me) !== null || (c.shares[me] ?? 0) > 0)));
}

/** After each command and each day. */
export function tidyTalks(w: World): void {
  if (w.player?.talks === undefined) return;
  const left = w.player.gameOver ? [] : w.player.talks.filter((one) => goesOn(w, one));
  if (left.length < w.player.talks.length) keep(w, left);
}

/** Nobody talks any more with who has died, nor about a company that is no more. */
export function closeTalksOf(w: World, gone: Gone): void {
  if (w.player?.talks === undefined) return;
  const left = w.player.talks.filter(({ post, personId }) => ('personId' in gone ? personId !== gone.personId : companyOfPost(post) !== gone.companyId));
  if (left.length < w.player.talks.length) keep(w, left);
}

/** To be told when somebody else comes to be played: what was agreed with who leads a company holds for the company; nobody waits for an answer. */
export function passTalksOn(w: World, heirId: Id): void {
  if (w.player?.talks !== undefined) keep(w, w.player.talks.filter(({ how, personId }) => how === 'signed' && personId !== heirId));
}

/** Whom what is on the table needs to find. */
export const namedByTalks = (w: World): Id[] => (w.player?.talks ?? []).map(({ personId }) => personId);

/** One for each thing and person, in order; with who is alive and about a company that is there; and named no more times than one may. */
export function checkTalks(w: World, report: (problem: string) => void): void {
  const { talks } = w.player ?? {};
  if (talks?.length === 0) report('talks: none, and written');
  talks?.forEach((one, i) => {
    const { post, personId, first, theirs, since, until, rounds, how } = one, what = `talks with ${personId} for ${post.kind} of ${companyOfPost(post)}`;
    if (w.persons[personId]?.deathDay !== null || (personId === w.playerId && post.kind !== 'face') || (post.kind !== 'founding' && w.companies[post.companyId] === undefined)) report(`${what}: one of them is no more`);
    if (talks.findIndex((other) => other.personId === personId && other.how === how && isSamePost(other.post, post)) !== i) report(`${what}: twice`);
    // An offer is there before the player has said anything.
    if ((rounds < 1 && post.kind !== 'face') || rounds > bargainRules(w).rounds || until < since || since > w.day || (i > 0 && since < talks[i - 1]!.since)) report(`${what}: out of order, or longer than they may be`);
    if (how === 'signed' && !(post.kind === 'ceo' && theirs.payM < first.payM)) report(`${what}: signed, and nothing holds of it`);
  });
}
