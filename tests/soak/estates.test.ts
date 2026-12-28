/**
 * A founder rich in shares and poor in cash dies, in thirty worlds of full size: whether whoever goes on still decides five years later, if they do nothing and if they do what the page advises; against the
 * same death with no tax, for a company may be lost for a hundred other reasons. And heirs who are children, families with nobody, and wills that divide a company in two.
 */
import { describe, expect, it } from 'vitest';
import { livePassages, SIZES } from './estates';
import type { AfterPassage, Passage, Size } from './estates';
import { median, soakSeeds } from './players';

const LONG = 6_000_000;
const SEEDS = 30;
/** One world in thirty, and no more: all that a tax of five in a hundred may change (R271). */
const LIGHT = 0.05;
const sizes = Object.keys(SIZES) as Size[];
type Play = Omit<Passage, 'seed'>;
type Lives = ReturnType<typeof livePassages>;

const of = (lives: Lives, key: string): AfterPassage[] => lives.map(({ after }) => after[key]!);
const part = <T>(all: readonly T[], is: (one: T) => boolean): number => (all.length === 0 ? NaN : all.filter(is).length / all.length);
/** The company is there, they decided the day after, and do not any more. */
const lost = ({ lostIn }: AfterPassage): boolean => lostIn !== null;
const percent = (x: number): string => `${Math.round(100 * x)}%`;

/** One line for each way of going on. */
function tell(name: string, lives: Lives): void {
  for (const key of Object.keys(lives[0]?.after ?? {})) {
    const all = of(lives, key), begun = all.filter(({ commanded }) => commanded);
    console.log(`${name}, ${key}: decides the day after ${begun.length} of ${all.length}; of these in the end decides ${percent(part(begun, (one) => one.commands))}, has lost it ${percent(part(begun, lost))}, the company sold or ended ${percent(part(begun, ({ goneIn }) => goneIn !== null))};`
      + ` sold in a hurry ${percent(part(all, ({ forced }) => forced > 0))} of the times, median ${percent(median(all.map(({ forced }) => forced)))} of the company; by choice ${percent(median(all.map(({ sold }) => sold)))}; days in the red ${median(all.map(({ inRed }) => inRed))};`
      + ` tax on what they had ${percent(median(all.map(({ tax, part: theirs }) => tax / Math.max(1, theirs))))}; bankrupt ${percent(part(all, ({ bankrupt }) => bankrupt))}; family worth against the day before ${median(all.map(({ net, worth }) => net / worth)).toFixed(2)}`);
  }
}

describe('a founder with shares and little cash', () => {
  for (const size of sizes) {
    it(`leaves a ${size} company to one of the children`, () => {
      const base: Play = { size, cashPart: 0.04, will: 'all', heir: 'still' };
      const lives = livePassages(`${size}, all to one, 4% in cash`, soakSeeds(SEEDS), {
        silent: { ...base, heir: 'silent' }, still: base, advised: { ...base, heir: 'advised' }, 'still, no tax': { ...base, rate: 0 },
      });
      if (lives.length === 0) return;
      tell(size, lives);
      // Whoever does what the page says does no worse than who does nothing, and seldom loses the company for the tax: a company may begin to lose money by itself, and one world is nobody's doing (R272).
      expect(part(of(lives, 'advised'), lost)).toBeLessThanOrEqual(part(of(lives, 'still'), lost) + LIGHT);
      expect(part(of(lives, 'advised'), lost) - part(of(lives, 'still, no tax'), lost)).toBeLessThanOrEqual(LIGHT);
    }, LONG);
  }

  it('keeps it or not by how much of it there was, five and ten years on, with the tax and without', () => {
    const rich = (size: Size, stake: number): Play => ({ size, cashPart: 0.04, will: 'all', heir: 'advised', stake, years: 10 });
    for (const size of ['middle', 'large'] as const) {
      const plays = Object.fromEntries([0.55, 0.7, 0.9].flatMap((stake) => [[percent(stake), rich(size, stake)], [`${percent(stake)}, no tax`, { ...rich(size, stake), rate: 0 }]]));
      const lives = livePassages(`${size}, by how much of it`, soakSeeds(SEEDS), plays);
      if (lives.length === 0) continue;
      tell(`${size}, advised`, lives);
      for (const key of Object.keys(plays)) {
        const all = of(lives, key), is = (year: number, what: 'commands' | 'first') => percent(part(all, ({ at }) => at[year]?.[what] === true));
        console.log(`${size}, ${key} of it: after five years decides ${is(5, 'commands')}, nobody has more votes ${is(5, 'first')}; after ten ${is(10, 'commands')}, ${is(10, 'first')}`);
      }
      // Whoever had just more than half has nothing to spare, and may lose it by one sale; whoever had more does not.
      for (const [stake, most] of [['55%', 0.15], ['70%', LIGHT], ['90%', LIGHT]] as const) {
        const decides = (key: string) => part(of(lives, key), ({ at }) => at[10]?.commands === true);
        expect(decides(`${stake}, no tax`) - decides(stake), `${size}, ${stake}`).toBeLessThanOrEqual(most);
      }
    }
  }, LONG);

  it('with a fifth in cash the tax is paid without selling anything', () => {
    const lives = livePassages('all to one, 25% in cash', soakSeeds(SEEDS), Object.fromEntries(sizes.map((size) => [size, { size, cashPart: 0.25, will: 'all', heir: 'still' } satisfies Play])));
    if (lives.length === 0) return;
    tell('a fifth in cash', lives);
    for (const size of sizes) expect(part(of(lives, size), ({ forced }) => forced > 0)).toBeLessThanOrEqual(LIGHT);
  }, LONG);
});

describe('other heirs', () => {
  const base: Play = { size: 'middle', cashPart: 0.04, will: 'all', heir: 'still' };

  it('a child does not go bankrupt, and the tax waits for them', () => {
    const lives = livePassages('a child of ten', soakSeeds(SEEDS), { 'still, a child': { ...base, children: [10, 7], age: 50 }, 'advised, a child': { ...base, children: [10, 7], age: 50, heir: 'advised' } });
    if (lives.length === 0) return;
    tell('a child', lives);
    for (const key of ['still, a child', 'advised, a child']) expect(part(of(lives, key), ({ bankrupt }) => bankrupt)).toBe(0);
  }, LONG);

  it('with nobody at all there is nobody to go on as', () => {
    const lives = livePassages('nobody', soakSeeds(10), { nobody: { ...base, children: [], age: 90 } });
    if (lives.length === 0) return;
    console.log(`with neither spouse nor children, the dynasty ends: ${percent(part(of(lives, 'nobody'), ({ ended }) => ended))}`);
  }, LONG);

  it('a company divided in two, or by the law among three, is led by nobody', () => {
    const lives = livePassages('divided', soakSeeds(SEEDS), { 'by law': { ...base, will: 'none' }, 'in halves': { ...base, will: 'halves' }, 'by law, advised': { ...base, will: 'none', heir: 'advised' } });
    if (lives.length === 0) return;
    tell('divided', lives);
    for (const key of ['by law', 'in halves']) expect(part(of(lives, key), ({ commanded }) => commanded)).toBeLessThan(0.1);
  }, LONG);
});
