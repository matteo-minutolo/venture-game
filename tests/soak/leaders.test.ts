/**
 * What a company makes of who leads it, side by side: the same companies, in copies of the same world, go on
 * for two years with who leads them, with who would be chosen in their place, and with the player, who does the
 * job well or not at all. One company decides nothing, as luck weighs more than anybody: in each copy the player
 * leads all of them at once, and none takes any of their attention.
 */
import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import {
  ABILITIES, addPlayer, advanceDays, applyCommand, companyView, createWorld, deserialize, holdersOf, loadDataPack, serialize, trueValuation,
} from '../../src/engine';
import { abilityOf } from '../../src/engine/abilities';
import { syncBoard } from '../../src/engine/board';
import { transferShares } from '../../src/engine/captable';
import { tidyWork } from '../../src/engine/commands';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { attentionOf } from '../../src/engine/roles';
import { appointCeo } from '../../src/engine/team';
import type { Company, Id, World } from '../../src/engine';
import { game } from './games';
import { soakSeeds } from './players';
import { answerCards, daring, hireTheBest } from './work';

/** Part of a full world, days, and part of each company that the player has in every copy. */
const SCALE = 0.3, DAYS = 730, STAKE = 0.55;
/** Of the companies of a world, the most valuable: who goes for them is better than most. */
const LARGEST = 12;
/** Growth counted for a company at most: one that takes off must not speak for all the others. */
const TOP_GROWTH = 3;

/**
 * `stays`: whoever led it. `chosen`: who the company takes instead. The others are the player: `alike` as able as those
 * who led, `begins` as they are at 35, `young` much less, `strong` much more, all doing the job; `tired` with half as
 * much again to do as anybody can; `absent`, who does nothing at all.
 */
const WAYS = ['stays', 'chosen', 'alike', 'begins', 'young', 'strong', 'tired', 'absent'] as const;
type Way = (typeof WAYS)[number];
/** How each company has grown in each way: null if it was bought. */
type Row = Record<Way, number | null> & { isLarge: boolean };

const setAll = (w: World, me: Id, now: number) => {
  const person = w.persons[me]!;
  person.abilities = [...ABILITIES.map(() => now), ...ABILITIES.map((_, i) => Math.max(now, person.abilities![ABILITIES.length + i]!))];
};

function sideBySide(seed: number): Row[] {
  const pack = loadDataPack(rawFittizioIt);
  Object.assign(pack.params.team.attention, { ceo: 0 });
  pack.params.team.attentionPerVacantPost = 0;
  const w = createWorld(pack, { seed, scale: SCALE });
  const me = addPlayer(w, { firstName: 'Prova', lastName: 'Prova', sex: 'f', age: 35, start: 'large' });
  advanceDays(w, 400);
  // None of a group: shares are moved by hand here, and a holding has books that would not know.
  const inGroup = (c: Company) => w.holdingIds.includes(c.id) || w.holdingIds.some((id) => c.shares[id] !== undefined);
  const companies = Object.values(w.companies).filter((c) => (c.stage === 'mature' || c.stage === 'growth') && !c.listed && c.board !== null && c.revenueM > 0 && !inGroup(c));
  for (const c of companies) {
    let missing = Math.ceil(STAKE * c.sharesOutstanding);
    for (const { holderId, shares } of holdersOf(w, c.id)) {
      const some = holderId === me ? 0 : Math.min(missing, shares);
      if (some > 0) transferShares(w, c.id, holderId, me, some);
      missing -= some;
    }
    syncBoard(w, c);
    onPlayerPurchase(w, me, c.id, 1);
  }
  // As after any command: a seat that was offered may have gone with the shares.
  tidyWork(w);
  const ids = companies.map(({ id }) => id);
  const worth = new Map(ids.map((id) => [id, trueValuation(w, w.companies[id]!)]));
  const led = companies.reduce((sum, { ceoId }) => sum + abilityOf(w, ceoId, 'lead').now, 0) / companies.length;
  const large = new Set([...ids].sort((a, b) => worth.get(b)! - worth.get(a)!).slice(0, LARGEST));
  const start = serialize(w);

  const grown = (way: Way): Map<Id, number | null> => {
    const copy = deserialize(start);
    if (way === 'alike') setAll(copy, me, led);
    if (way === 'young') setAll(copy, me, 0.35);
    if (way === 'strong') setAll(copy, me, 0.8);
    // Everybody pays a little of it, but only the player leads dozens.
    if (way === 'tired') copy.pack.params.team.attention.ceo = (1.5 * copy.pack.params.team.attentionLimit) / ids.length;
    if (way !== 'stays') for (const id of ids) appointCeo(copy, copy.companies[id]!, way === 'chosen' ? null : me, 'resigned');
    if (way === 'tired') expect(attentionOf(copy, me)).toBeGreaterThan(copy.pack.params.team.attentionLimit);
    const works = way !== 'stays' && way !== 'chosen' && way !== 'absent';
    for (let day = 0; day < DAYS; day += 7) {
      if (works) {
        answerCards(copy, me, daring);
        // People come and go by the month, and signs of a fall last for years.
        for (const companyId of day % 28 === 0 ? ids : []) {
          if (copy.companies[companyId]?.ceoId !== me) continue;
          const view = companyView(copy, me, companyId);
          hireTheBest(copy, me, view);
          if (view.challengeAnswer !== null) applyCommand(copy, { c: 'answerChallenge', companyId, effort: 2 });
        }
      }
      advanceDays(copy, Math.min(7, DAYS - day));
    }
    return new Map(ids.map((id) => {
      const c = copy.companies[id];
      if (c !== undefined) return [id, trueValuation(copy, c) / worth.get(id)!];
      return [id, copy.tombstones[id]?.fate === 'acquired' ? null : 0];
    }));
  };
  const ways = WAYS.map((way) => [way, grown(way)] as const);
  return ids.map((id) => ({ ...Object.fromEntries(ways.map(([way, all]) => [way, all.get(id)!])) as Record<Way, number | null>, isLarge: large.has(id) }));
}

it('a company goes as well as who leads it: like before with who is as able, better with who is better, worse with who is never there', () => {
  const rows = soakSeeds(24).flatMap((seed) => game(`leaders side by side, seed ${seed}`, () => sideBySide(seed)) ?? [])
    .filter((row) => WAYS.every((way) => row[way] !== null));
  const mean = (some: Row[]) => Object.fromEntries(WAYS.map((way) =>
    [way, some.reduce((sum, row) => sum + Math.min(TOP_GROWTH, row[way]!), 0) / Math.max(1, some.length)])) as Record<Way, number>;
  const [all, large] = [mean(rows), mean(rows.filter(({ isLarge }) => isLarge))];
  for (const [name, m, n] of [['all', all, rows.length], ['the largest', large, rows.filter(({ isLarge }) => isLarge).length]] as const) {
    console.log(`leaders, ${name}, ${n} companies, growth in two years against who led it before:`,
      WAYS.map((way) => `${way} ${(m[way] / m.stays).toFixed(2)}`).join(', '), `(stays ${m.stays.toFixed(2)})`);
  }
  expect(rows.length).toBeGreaterThan(500);
  expect(all.alike / all.stays).toBeGreaterThanOrEqual(0.95);
  expect(all.begins / all.stays).toBeGreaterThanOrEqual(0.95);
  expect(all.young / all.stays).toBeGreaterThanOrEqual(0.85);
  expect(all.strong / all.stays).toBeGreaterThan(1);
  expect(all.tired).toBeLessThan(all.begins);
  expect((all.begins - all.absent) / all.stays).toBeGreaterThanOrEqual(0.1);
}, 3_000_000);
