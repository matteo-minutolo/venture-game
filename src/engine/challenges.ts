/**
 * How a company long at the top is overtaken: `Company.challenge`, from the first public
 * signs to the last customer lost. What it does about it is `answer`, 0..1, which setbacks.ts
 * moves month by month (`answerMonth`).
 */
import { yearsBetween } from './calendar';
import { challengeOnPrice, DAYS_PER_MONTH, emptiness, ramp } from './longRun';
import { give } from './loosen';
import { addNews } from './news';
import { chance, rand, randInt } from './rng';
import { answerMonth } from './setbacks';
import { recordStory } from './story';
import type { Company, World } from './types';
import { companiesById } from './util';
import { trueValuation } from './valuation';

/** Nothing is worse than this. */
const LEAST_QUALITY = 0.02;

/** The chance, this year, that something new begins to overtake the company: more, the more of its market it holds. */
function chanceOfChallenge(w: World, c: Company): number {
  const { afterYears, hazardY, perShare, hazardMax } = w.pack.params.model.long.overtaken;
  if (c.stage !== 'mature' || c.challenge !== undefined || yearsBetween(c.foundedDay, w.day) < afterYears) return 0;
  // Where there is hardly anybody else, there is nobody to be overtaken by.
  return Math.min(hazardMax, hazardY + perShare * c.marketShare) * ramp(w) * (1 - emptiness(w, c.sectorId));
}

/**
 * The stock market reads the news on the day everybody does: the price moves by as much as
 * the company is worth less, or more, than `before`, no matter how far from it it was.
 */
function reprice(w: World, c: Company, before: number): void {
  if (c.listed && c.price !== null && before > 0) c.price = Math.max(1, Math.round((c.price * trueValuation(w, c)) / before));
}

/** Says something of the company to everybody, for good: in the log and in its story. */
function tell(w: World, c: Company, kind: 'challenged' | 'overtaken' | 'heldOff'): void {
  recordStory(w, c.id, kind);
  addNews(w, { kind, companyId: c.id, personId: null, data: { name: c.name } });
}

/**
 * Each month, some of those long established see something new come for their customers;
 * returns them. Everybody can tell; the fall comes a year or two later, if nothing is
 * done. Any month will do: were it always the first of the year, whoever sold the day
 * before and bought back the day after would never be there.
 */
export function stepChallengesMonth(w: World): Company[] {
  if (ramp(w) === 0) return [];
  const { warningMonths, months, keep: [low, high] } = w.pack.params.model.long.overtaken;
  const found: Company[] = [];
  for (const c of companiesById(w)) {
    const yearly = chanceOfChallenge(w, c);
    if (yearly === 0 || !chance(w, 1 - (1 - yearly) ** (1 / 12))) continue;
    const fallsOn = w.day + Math.round(randInt(w, ...warningMonths) * DAYS_PER_MONTH);
    const endsOn = fallsOn + Math.round(randInt(w, ...months) * DAYS_PER_MONTH);
    const before = trueValuation(w, c);
    give(c, 'challenge', { sinceDay: w.day, fallsOn, endsOn, keep: low + rand(w) * (high - low), fallen: false, answer: 0 });
    reprice(w, c, before);
    tell(w, c, 'challenged');
    found.push(c);
  }
  return found;
}

/** The month of a company that is being overtaken: the day its product is no longer the best, and the day it is over. */
export function stepChallengeMonth(w: World, c: Company): void {
  const { challenge } = c;
  if (challenge === undefined) return;
  if (!challenge.fallen) answerMonth(w, c);
  if (w.day < challenge.fallsOn) return;
  if (challenge.answer >= 1) {
    const before = trueValuation(w, c);
    c.challenge = undefined;
    reprice(w, c, before);
    tell(w, c, 'heldOff');
    return;
  }
  if (!challenge.fallen) {
    challenge.fallen = true;
    // Too late to do anything more about it.
    delete challenge.effort;
    // Prices count from the day it is told, never from a day that nobody could know.
    challenge.fallsOn = w.day;
    // The idea has had its day; the work done on it stays, for whoever looks after the product to build on.
    const kept = 1 - (1 - challenge.keep) * (1 - challenge.answer);
    c.quality = Math.max(LEAST_QUALITY, Math.min(c.quality, (c.quality - c.polish) * kept + c.polish));
    tell(w, c, 'overtaken');
  }
  // Nothing changes on the day the last customer leaves: the price has gone back to what the accounts say by itself.
  if (w.day >= challenge.endsOn && challengeOnPrice(w, c) === 1) c.challenge = undefined;
}
