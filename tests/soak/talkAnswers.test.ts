/**
 * The four answers to what is said of who is played: always the same one is never the best thing to do. Of each of the seven kinds of fact, true or told as more than it is, what each costs on average, and how often each is the best. The
 * limits were written before anything was measured.
 */
import { describe, expect, it } from 'vitest';
import { PUBLIC_FACTS } from '../../src/engine/types';
import type { AnswerHow, PublicFactKind, TraitId } from '../../src/engine/types';
import { withPlayer } from '../engine/helpers';
import { anyCharacter } from './characters';
import { game } from './games';
import { median, soakSeeds } from './players';
import { ANSWERS, chanceOf, costsIn, timesOf } from './talkCosts';
import type { Case } from './talkCosts';

const LONG = 3_000_000, WORLDS = 8;
/** No answer is the best in more than half of the cases, as often as they come; nor for more than so many of the characters. */
const MOST = 0.5;

const w = withPlayer('large'), { beyond } = w.pack.params.publicLife.talk;
const cases = PUBLIC_FACTS.flatMap((kind) => [{ kind, isBeyond: false, weight: (1 - beyond) / PUBLIC_FACTS.length }, { kind, isBeyond: true, weight: beyond / PUBLIC_FACTS.length }]);
/** Of so many characters that anybody might come up with. */
const CHARACTERS = Array.from({ length: 200 }, (_, i) => anyCharacter(i).traits);
const bestOf = (kind: PublicFactKind, isBeyond: boolean, traits: readonly TraitId[]): AnswerHow => ANSWERS.reduce((a, b) => (timesOf(w, kind, b, isBeyond, traits) < timesOf(w, kind, a, isBeyond, traits) - 1e-9 ? b : a));
/** In what part of the cases each is the best. */
const sharesOf = (traits: readonly TraitId[]): Record<AnswerHow, number> => cases.reduce((all, { kind, isBeyond, weight }) => { const best = bestOf(kind, isBeyond, traits); return { ...all, [best]: all[best] + weight }; }, { silent: 0, sorry: 0, explains: 0, denies: 0 });

describe('by the numbers of the pack', () => {
  it('no answer is the best in most cases, whatever they are like', () => {
    for (const { kind, isBeyond } of cases) console.log(`${kind}${isBeyond ? ', more than true' : ''}: ${ANSWERS.map((how) => `${how} ${timesOf(w, kind, how, isBeyond, []).toFixed(2)} (goes well ${(100 * chanceOf(w, how, isBeyond, [])).toFixed(0)}%)`).join(', ')}`);
    const everybody = [[], ...CHARACTERS], shares = everybody.map(sharesOf);
    for (const how of ANSWERS) {
      const all = shares.map((one) => one[how]);
      console.log(`${how}: the best in ${(100 * shares[0]![how]).toFixed(0)}% of the cases for anybody; for ${everybody.length - 1} characters in ${(100 * Math.min(...all)).toFixed(0)}% to ${(100 * Math.max(...all)).toFixed(0)}%`);
      expect(shares[0]![how], how).toBeLessThanOrEqual(MOST);
      expect(all.filter((share) => share > MOST).length / all.length, how).toBeLessThanOrEqual(0.2);
    }
  });

  it('to deny what is true costs more than to say nothing, whoever they are; and what is more than true, less', () => {
    for (const traits of [[], ...CHARACTERS]) for (const kind of PUBLIC_FACTS) expect(timesOf(w, kind, 'denies', false, traits), `${kind}, ${traits.join(' ')}`).toBeGreaterThan(1);
    for (const kind of PUBLIC_FACTS) expect(timesOf(w, kind, 'denies', true, [])).toBeLessThan(1);
  });

  it('always the same answer costs more than the one that fits', () => {
    const fits = cases.reduce((sum, { kind, isBeyond, weight }) => sum + weight * timesOf(w, kind, bestOf(kind, isBeyond, []), isBeyond, []), 0);
    for (const how of ANSWERS) {
      const always = cases.reduce((sum, { kind, isBeyond, weight }) => sum + weight * timesOf(w, kind, how, isBeyond, []), 0);
      console.log(`always ${how}: ${always.toFixed(2)} times what silence takes, against ${fits.toFixed(2)} for the one that fits`);
      expect(always, how).toBeGreaterThan(1.1 * fits);
    }
  });
});

it('in the game, what they cost goes as the pack says, in followers, in what companies pay for their face and in what the companies they lead are worth; and an answer gone badly may cost a contract', () => {
  const all = soakSeeds(WORLDS).flatMap((seed) => game(`what each answer costs, seed ${seed}`, () => costsIn(seed)) ?? []);
  if (all.length === 0) return;
  const money = ({ before, after }: Case) => ({
    followers: 1 - after.followers / before.followers, companies: (before.companies - after.companies) / before.companies,
    // A year of what they were paid for their face, and what their part of the companies is worth less.
    all: before.feesY - after.feesY + before.companies - after.companies,
  });
  for (const kind of PUBLIC_FACTS) {
    const silent = median(all.filter((one) => one.kind === kind && one.how === 'silent').map((one) => money(one).all));
    for (const how of ANSWERS) for (const went of ['good', 'bad'] as const) {
      const these = all.filter((one) => one.kind === kind && one.how === how && one.went === went), told = these.map(money);
      if (these.length === 0) continue;
      const of = (what: keyof ReturnType<typeof money>) => median(told.map((one) => one[what]));
      console.log(`${kind}, ${how}${how === 'silent' ? '' : `, ${went}`}: followers -${(100 * of('followers')).toFixed(1)}%, belief -${median(these.map(({ before, after }) => before.credit - after.credit)).toFixed(3)}, fame -${median(these.map(({ before, after }) => before.fame - after.fame)).toFixed(4)},`
        + ` contracts lost ${these.reduce((sum, { before, after }) => sum + before.contracts - after.contracts, 0)} of ${these.reduce((sum, { before }) => sum + before.contracts, 0)}, companies led -${(100 * of('companies')).toFixed(2)}%; thousands of euros in all ${(of('all') / 100_000).toFixed(0)}, ${(of('all') / silent).toFixed(2)} times silence`);
    }
  }
  // Nobody comes out of it richer.
  for (const one of all) expect(one.after.followers, `${one.kind}, ${one.how}`).toBeLessThanOrEqual(one.before.followers);
  const lost = (how: AnswerHow, went: 'good' | 'bad') => all.filter((one) => one.how === how && one.went === went).reduce((sum, { before, after }) => sum + before.contracts - after.contracts, 0);
  expect(lost('denies', 'bad')).toBeGreaterThanOrEqual(lost('silent', 'good'));
  expect(lost('denies', 'good')).toBe(0);
}, LONG);
