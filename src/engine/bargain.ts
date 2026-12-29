/**
 * How the player and somebody else come to terms, whatever it is for: who is to lead a company, or an area of one, found by the search or among the month's few; who is to lend their face to one; or a company that would pay the player for
 * theirs. One thing of its own: whoever has something to agree on says what the other first asks or offers, and what is worth it to them; from there on it is the same for all. It takes no time, and no draw of the world: the figures in
 * mind are of `hash01`, by who the two are, what it is for and the season. What comes of it is signed by the command of the thing itself, which asks here what the terms are.
 */
import type { Gone } from './jobs';
import type { BargainCommand, CommandResult, Id, SoughtPost, Talks, AskTerms, World } from './types';

/** The company it is for; 0 for one still to be founded. */
export const companyOfPost = (post: SoughtPost): Id => ('companyId' in post ? post.companyId : 0);
const isSamePost = (a: SoughtPost, b: SoughtPost): boolean => a.kind === b.kind && companyOfPost(a) === companyOfPost(b)
  && (a.kind !== 'founding' || b.kind !== 'founding' || a.sectorId === b.sectorId) && (a.kind !== 'cLevel' || b.kind !== 'cLevel' || a.area === b.area);
const shutKey = (post: SoughtPost, personId: Id): string => `${companyOfPost(post)}:${personId}`;

/** What is being talked about with them, for that; null for nothing. */
export const talksOf = (w: World, post: SoughtPost, personId: Id): Talks | null => w.player?.talks.find((one) => one.personId === personId && isSamePost(one.post, post)) ?? null;
/** Whether they have talked about something of that company, and nobody hears of it any more today. */
export const areTalksShut = (w: World, post: SoughtPost, personId: Id): boolean => (w.player?.talksShut[shutKey(post, personId)] ?? w.day) > w.day;

/** Something is on the table, at what the other says; nothing if there is already. */
export function beginTalks(w: World, post: SoughtPost, personId: Id, theirs: AskTerms): void {
  if (talksOf(w, post, personId) !== null) return;
  w.player!.talks.push({ post, personId, theirs, rounds: 0, since: w.day, until: w.day + w.pack.params.bargain.days });
}
/** It is signed, or left there. */
export function endTalks(w: World, post: SoughtPost, personId: Id): void {
  const over = talksOf(w, post, personId);
  if (over !== null) w.player!.talks = w.player!.talks.filter((one) => one !== over);
}

/** Until Task 2 of the plan of layer 5 nobody bargains: what they ask is what they have. */
export const carryOutBargain: (w: World, playerId: Id, cmd: BargainCommand) => CommandResult = () => ({ ok: false, error: 'noTalks' });

/** Whether it is still for the player to agree on: a face of theirs, or a company they lead, have founded or have a say in, as whoever answers the command asks again. */
const isTheirs = (w: World, { post, personId }: Talks): boolean => post.kind === 'founding' || (w.companies[post.companyId] !== undefined && (post.kind !== 'face' || personId === w.playerId || w.companies[post.companyId]!.ceoId === w.playerId));

/** After each command and each day: nothing stays on the table beyond its day, nor once it is of the player no more; and what has been shut for long enough is forgotten. */
export function tidyTalks(w: World): void {
  const { player } = w;
  if (player == null) return;
  if (player.talks.length > 0) {
    const goesOn = (one: Talks) => !player.gameOver && w.day <= one.until && isTheirs(w, one);
    if (!player.talks.every(goesOn)) player.talks = player.talks.filter(goesOn);
  }
  for (const key in player.talksShut) if (player.talksShut[key]! <= w.day) delete player.talksShut[key];
}

/** Nobody talks any more with who has died, nor about a company that is no more. */
export function closeTalksOf(w: World, gone: Gone): void {
  if (w.player == null) return;
  const isOfIt = (companyId: Id, personId: Id) => ('personId' in gone ? personId === gone.personId : companyId === gone.companyId);
  if (w.player.talks.some(({ post, personId }) => isOfIt(companyOfPost(post), personId))) w.player.talks = w.player.talks.filter(({ post, personId }) => !isOfIt(companyOfPost(post), personId));
  for (const key in w.player.talksShut) {
    const [companyId, personId] = key.split(':').map(Number) as [Id, Id];
    if (isOfIt(companyId, personId)) delete w.player.talksShut[key];
  }
}

/** Whom what is on the table needs to find. */
export const namedByTalks = (w: World): Id[] => (w.player?.talks ?? []).map(({ personId }) => personId);

/** One for each thing and person, in order; with who is alive and about a company that is there; and named no more times than one may. */
export function checkTalks(w: World, report: (problem: string) => void): void {
  const { talks } = w.player ?? { talks: [] };
  talks.forEach((one, i) => {
    const { post, personId, since, until, rounds } = one, what = `talks with ${personId} for ${post.kind} of ${companyOfPost(post)}`;
    if (w.persons[personId]?.deathDay !== null || (post.kind !== 'founding' && w.companies[post.companyId] === undefined)) report(`${what}: one of them is no more`);
    if (talks.findIndex((other) => other.personId === personId && isSamePost(other.post, post)) !== i) report(`${what}: twice`);
    if (rounds > w.pack.params.bargain.rounds || until < since || (i > 0 && since < talks[i - 1]!.since)) report(`${what}: out of order, or longer than they may be`);
  });
}
