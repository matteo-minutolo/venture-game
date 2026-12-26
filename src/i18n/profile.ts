/**
 * The profile of a company in words. The engine says who the company is; here it
 * becomes two to four sentences, built in one of many ways that is always the same
 * for a company, so that the pages of two companies seldom read alike.
 */
import type { ProfileView, StoryItem } from '../engine/viewTypes';
import { fmtNames } from './format';
import { fill as fillWords, it } from './it';

const t = it.profile;

/** What a company that is no more was to the player, which only the news of its end tells: its founder, and who closed it with no other shareholder. */
export interface Mine {
  founded: boolean;
  closedAlone: boolean;
}
export const NOT_MINE: Mine = { founded: false, closedAlone: false };

/** Fills in the words in {braces}; without a town, the sentence does without the words around it too. */
function fill(template: string, words: Record<string, string>): string {
  const placeless = words.inTown === '' ? template.replace('ha sede {inTown} ed ', '').replace(' {inTown}', '') : template;
  return fillWords(placeless, words);
}

/** «a» before a place or a kind of customer, «ad» if it begins with an a. */
const toward = (what: string) => `${/^a/i.test(what) ? 'ad' : 'a'} ${what}`;

const capitalised = (text: string) => text.charAt(0).toLocaleUpperCase('it') + text.slice(1);

/** One of the ways of saying something, by a number that is the company's own. */
const way = <T,>(ways: readonly T[], n: number): T => ways[n % ways.length]!;

const counted = (n: number, { none, one, many }: { none: string; one: string; many: string }) =>
  n === 0 ? none : n === 1 ? one : fill(many, { n: String(n) });

/** Which way each part of the summary is said: taken from different bits, so that the parts vary apart. */
function waysOf(variant: number) {
  return {
    origin: variant % 4,
    activity: Math.floor(variant / 4) % 2,
    money: Math.floor(variant / 8) % 4,
    today: Math.floor(variant / 32),
  };
}

/** The words that are the company's own. */
function wordsOf(p: ProfileView): Record<string, string> {
  const { line } = p;
  return {
    name: p.name,
    year: String(p.foundedYear),
    inTown: p.town === '' ? '' : toward(p.town),
    founders: fmtNames(p.founders),
    ...(line !== null && {
      does: line.does, Does: capitalised(line.does), did: line.did, clients: line.clients,
      toClients: toward(line.clients), from: line.from,
    }),
  };
}

function today(p: ProfileView, n: number): string {
  const which = !p.listed ? 'no' : p.listedYear === null ? 'yes' : 'since';
  const year = { year: String(p.listedYear) };
  const listed = fill(t.listing[which], year);
  return fill(way(t.today, n), {
    size: t.size[p.size!],
    stage: t.stage[p.stage!],
    listing: listed,
    Listing: capitalised(listed),
    andListing: fill(t.andListing[which], year),
    age: counted(p.ageYears, t.age),
  });
}

function liveSummary(p: ProfileView): string[] {
  const words = wordsOf(p);
  const ways = waysOf(p.variant);
  const isIdea = p.starting;
  const founders = p.founders.length === 0 ? 'none' : p.founders.length === 1 ? 'one' : 'many';
  const sentences: string[] = [];
  // What it does goes with where it comes from, unless it is still to do it.
  if (ways.origin === 1 && p.line !== null && !isIdea) {
    sentences.push(fill(t.originWithActivity[founders === 'none' ? 'none' : 'some'], words));
  } else {
    sentences.push(fill(way(t.origin, ways.origin)[founders], words));
    if (p.line !== null) sentences.push(fill(way(isIdea ? t.activityIdea : t.activity, ways.activity), words));
  }
  if (p.line !== null) sentences.push(fill(way(isIdea ? t.moneyIdea : t.money, ways.money), words));
  sentences.push(today(p, ways.today));
  return sentences;
}

/** A company that lived less than this many years had hardly begun to do what it set out to. */
const YOUNG_YEARS = 2;

function endedSummary(p: ProfileView, mine: Mine): string[] {
  const words = wordsOf(p);
  const fate = mine.closedAlone ? 'closedAlone' : p.fate === 'acquired' && p.acquirer === null ? 'acquiredByUnknown' : p.fate!;
  const origin = p.line === null ? t.endedPlain : p.ageYears < YOUNG_YEARS ? t.endedYoung : t.ended;
  return [
    fill(way(origin, p.variant), words),
    fill(way(t.fate[fate], Math.floor(p.variant / 2)), {
      end: String(p.endedYear), life: counted(p.ageYears, t.life), acquirer: p.acquirer?.name ?? '',
    }),
  ];
}

/** Who the company is, in two to four sentences. */
export function profileSummary(p: ProfileView, mine = NOT_MINE): string[] {
  return p.status === 'live' ? liveSummary(p) : endedSummary(p, mine);
}

/** A line of the story, with the name of another company or person apart: it may be a link. */
export function storyParts(item: StoryItem, p: ProfileView, mine = NOT_MINE): { before: string; name: string | null; after: string } {
  const { story } = t;
  const { kind, name } = item;
  const n = { n: String(item.ordinal) };
  const whole = (text: string) => ({ before: text, name: null, after: '' });
  const named = (template: string, unknown: string) => {
    if (name === null) return whole(unknown);
    const [before, after] = template.split('{name}') as [string, string];
    return { before, name, after };
  };
  switch (kind) {
    case 'founded':
      return whole(fill(mine.founded ? story.foundedByYou : p.founders.length === 0 ? story.founded : story.foundedBy, wordsOf(p)));
    case 'round':
      return whole(item.ordinal === null ? story.roundUnknown : fill(story.round, n));
    case 'roundFailed':
      return whole(item.ordinal === null ? story.roundFailedUnknown : fill(story.roundFailed, n));
    case 'ceo':
      return named(story.ceo, story.ceoUnknown);
    case 'challenged':
    case 'overtaken':
    case 'heldOff':
      return whole(story[kind]);
    case 'takenOver':
      return named(story.takenOver, story.takenOverUnknown);
    case 'bought':
      return named(story.bought, story.boughtUnknown);
    case 'acquired':
      return named(story.acquired, story.acquiredUnknown);
    case 'ipo':
    case 'doubled':
    case 'bankrupt':
      return whole(story[kind]);
    case 'liquidated':
      return whole(mine.closedAlone ? story.closedAlone : story.liquidated);
  }
}
