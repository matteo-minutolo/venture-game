/**
 * No trait is worth much more than another: each on its own, on a character who has nothing else to say, against the same with none and in the
 * same worlds. In two lives, for a trait shows only where it has something to do: at the head of companies, and among investments. Two games of
 * one world drift apart as soon as anything differs, so that what is judged is only what the worlds together leave no doubt of.
 */
import { expect, it } from 'vitest';
import { leader, pairs, PLAIN, playedBy, quietly } from './characters';
import type { FounderRule } from './founders';
import { against, headOfThree, playFounders } from './foundlife';
import type { FounderGame } from './foundlife';
import { game } from './games';
import { lab, setsOf } from './leadership';
import { careful, median, soakSeeds } from './players';

const LONG = 3_000_000;

/** The traits of who leads that move most what a company comes to be worth, up and down. */
const STRONGEST = [['visionario', 'metodico'], ['avido', 'generoso'], ['schietto', 'diplomatico'], ['ambizioso', 'appagato'], ['perfezionista', 'pragmatico'], ['delegante', 'accentratore'], ['creativo', 'analitico']] as const;

it('whoever leads a company is worth to it, for their character alone, no more than a twelfth for one trait and a fifth for any four', () => {
  const sets = ([0, 1] as const).flatMap((side) => setsOf(4, STRONGEST).filter((set) => set.every((id) => STRONGEST.some((pair) => pair[side] === id))));
  const worlds = soakSeeds(6).flatMap((seed) => game(`traits.test.ts of who leads, seed ${seed}`, () => {
    const { of, pairs: all } = lab(seed);
    return [...all.flat().map((id) => [id]), ...sets].map((set) => [set.join('+'), of(set).total] as const);
  }) ?? []);
  if (worlds.length === 0) return;
  const worth = [...new Set(worlds.map(([name]) => name))].map((name) => [name, median(worlds.flatMap(([other, x]) => (other === name ? [x] : [])))] as const);
  const told = [...worth].sort((a, b) => b[1] - a[1]);
  console.log('worth to a company in five years, by the character of who leads:', [...told.slice(0, 40), ...told.slice(-20)].map(([name, x]) => `${name} ${x.toFixed(3)}`).join(', '));
  const most = (alone: boolean) => Math.max(...worth.filter(([name]) => name.includes('+') !== alone).map(([, x]) => x));
  expect(most(true)).toBeLessThanOrEqual(1.08);
  expect(most(false)).toBeLessThanOrEqual(1.2);
  expect(Math.min(...worth.map(([, x]) => x))).toBeGreaterThanOrEqual(0.85);
}, LONG);
const SEEDS = 30, YEARS = 5;

type Life = 'at the head of companies' | 'among investments';
const LIVES: Record<Life, [FounderRule, Partial<Parameters<typeof playFounders>[3]>]> = {
  'at the head of companies': [leader(), { arrange: headOfThree }], 'among investments': [quietly(() => careful()), {}],
};
/** Where what somebody does by themself comes to the same, whatever they are like. */
const ONLY_AT_THE_HEAD = ['visionario', 'carismatico', 'leale', 'generoso', 'diplomatico', 'ambizioso', 'instancabile', 'perfezionista', 'accentratore', 'creativo'];

const play = (life: Life, traits: string[]) => playFounders(
  `${traits[0] ?? 'no trait'}, ${life}`, LIVES[life][0], soakSeeds(SEEDS), { years: YEARS, ...playedBy({ ...PLAIN, traits }), ...LIVES[life][1] });
const none: Partial<Record<Life, FounderGame[]>> = {};

it.each(pairs().flatMap(([one, other]) => (Object.keys(LIVES) as Life[])
  .filter((life) => life === 'at the head of companies' || !ONLY_AT_THE_HEAD.includes(one))
  .map((life) => ({ one, other, life }))))('$one and $other are each worth about as much as neither, $life', ({ one, other, life }) => {
  const plain = none[life] ??= play(life, []);
  for (const id of [one, other]) {
    const games = play(life, [id]);
    if (games.length === 0) continue;
    const { mean, error } = against(`${id}, ${life}`, games, plain, YEARS);
    expect(mean * Math.exp(-2 * error)).toBeLessThanOrEqual(1.15);
    expect(mean * Math.exp(2 * error)).toBeGreaterThanOrEqual(0.85);
  }
}, LONG);
