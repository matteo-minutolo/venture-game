/**
 * Being liked helps, and is nobody's shortcut: neither who courts everybody, nor who lends to all, farms the events of life or goes from
 * teacher to teacher makes a fortune, or becomes much abler or better known. Who cares for nobody plays as well as who lives with sense. Each
 * trick also counts that it was carried out: a limit held by who could do nothing would prove nothing. Money in hand is judged, with the shares of
 * companies that have really grown.
 */
import { expect, it } from 'vitest';
import type { CharacterChoice } from '../../src/engine';
import { bornLook } from '../../src/engine/looks';
import { against, timesDone } from './foundlife';
import { expectNoFortune, expectTried, fameMore, LONG, played, starsMore } from './relationLimits';
import { charmer, eventFarmer, hermit, lender, mentorHopper, sensible } from './relations';

/** A trick needs fewer worlds to be found out than two ways of living need to be told apart. */
const WORLDS = 10, MORE_WORLDS = 20;
const forTen = { start: 'medium', years: 10 } as const;
const sensibleLife = (worlds = WORLDS) => played('sensible', sensible, MORE_WORLDS, forTen).slice(0, worlds);
const hermitLife = (worlds = WORLDS) => played('hermit', hermit, MORE_WORLDS, forTen).slice(0, worlds);
const HALF_A_STAR = 0.125, QUARTER = 0.25;

it('who never answers and asks nothing of anybody plays as well as who lives with sense', () => {
  const [alone, others] = [hermitLife(MORE_WORLDS), sensibleLife(MORE_WORLDS)];
  if (alone.length === 0) return;
  const { mean, error } = against('hermit', alone, others, 10);
  expect(mean * Math.exp(-2 * error)).toBeLessThanOrEqual(1.1);
  expect(mean * Math.exp(2 * error)).toBeGreaterThanOrEqual(0.9);
  expectTried(others, { 'events answered': 15, 'had time': 15, 'had mentor': 1 });
  expect(timesDone(alone, 'events answered')).toBe(0);
}, LONG);

it('who courts everybody, every month, makes no fortune', () => {
  const games = played('charmer', charmer, WORLDS, forTen);
  expectNoFortune('charmer', games, sensibleLife());
  starsMore('charmer', games, sensibleLife());
  fameMore('charmer', games, sensibleLife());
  expectTried(games, { 'had time': 80, 'events answered with more than prudence': 15 });
}, LONG);

/** Of a famous family, and easy to like: nobody could begin better known, nor better thought of. */
const WELL_LIKED: CharacterChoice = {
  look: bornLook(22, 1, 2), place: 0, family: 'famous', trade: null, schooling: { level: 'degree', field: 'lead' }, traits: ['carismatico', 'conviviale'],
};

it('a famous family and every courtesy make no fortune', () => {
  const rich = { start: 'large', years: 10, who: { character: WELL_LIKED } } as const;
  const games = played('famous name', charmer, WORLDS, rich);
  const others = played('famous name, sensible', sensible, WORLDS, rich);
  expectNoFortune('famous name', games, others);
  fameMore('famous name', games, others);
  if (games.length > 0) console.log('famous name, fame at the start and at the end:', games.map(({ fame }) => `${fame.first.toFixed(2)}>${fame.last.toFixed(2)}`).join(' '));
  expectTried(games, { 'had time': 80 });
}, LONG);

it('who answers the events of life for fame alone has half a star of it at most in ten years', () => {
  const games = played('event farmer, fame', eventFarmer({ fame: 1_000, learn: 1, opinion: 0.01 }), WORLDS, forTen);
  expect(fameMore('event farmer, fame', games, hermitLife())).toBeLessThanOrEqual(HALF_A_STAR);
  expectNoFortune('event farmer, fame', games, hermitLife());
  expectTried(games, { 'events answered with more than prudence': 15 });
}, LONG);

it('who answers them for what they teach alone has a quarter of a star of it at most', () => {
  const games = played('event farmer, learning', eventFarmer({ learn: 1_000, fame: 1, opinion: 0.01 }), WORLDS, forTen);
  expect(Math.max(...starsMore('event farmer, learning', games, hermitLife()))).toBeLessThanOrEqual(QUARTER);
  expectNoFortune('event farmer, learning', games, hermitLife());
  expectTried(games, { 'events answered with more than prudence': 15 });
}, LONG);

it('who lends to whoever asks is no richer for it', () => {
  const games = played('lender', lender, WORLDS, forTen);
  expectNoFortune('lender', games, sensibleLife());
  expectTried(games, { 'loans made': 1 });
}, LONG);

it('who goes from teacher to teacher learns a quarter of a star more at most', () => {
  const games = played('mentor hopper', mentorHopper, WORLDS, forTen);
  expect(Math.max(...starsMore('mentor hopper', games, hermitLife()))).toBeLessThanOrEqual(QUARTER);
  expectNoFortune('mentor hopper', games, hermitLife());
  // A teacher goes on for as long as there is something to learn, and there is no leaving one: hardly anybody has a second in ten years.
  expectTried(games, { 'teachers had': 1 });
}, LONG);
