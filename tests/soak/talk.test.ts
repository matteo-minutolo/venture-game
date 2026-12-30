/** A hundred years of who is known by everybody and tries everything: of nothing it is ever said that the log, or the accounts, do not say too. */
import { expect, it } from 'vitest';
import { checkInvariants } from '../../src/engine/invariants';
import { popularityWith } from '../../src/engine/publicLife';
import { hash01 } from '../../src/engine/rng';
import { applyCommand } from '../../src/engine/player';
import { factsOf } from '../../src/engine/talk';
import { advanceDay } from '../../src/engine/tick';
import { transfer } from '../../src/engine/ledger';
import { WORLD } from '../../src/engine/types';
import type { Command, News, NewsKind, PublicFactKind, World } from '../../src/engine/types';
import { addLegacy, smallWorld, withPlayer } from '../engine/helpers';
import { moves as estates } from '../engine/fuzz/estate';
import { moves as family } from '../engine/fuzz/family';
import { moves as founding } from '../engine/fuzz/founding';
import { moves as houses } from '../engine/fuzz/houses';
import { moves as jobs } from '../engine/fuzz/jobs';
import { moves as life } from '../engine/fuzz/life';
import { moves as mandate } from '../engine/fuzz/mandate';
import { moves as publicLife } from '../engine/fuzz/publicLife';
import { moves as trades } from '../engine/fuzz/trades';

const YEARS = Number(process.env.TALK_YEARS ?? 100);
/** The entry that says each of them; of too high a pay, the accounts. */
const SAYS: Record<PublicFactKind, readonly NewsKind[]> = {
  dismissal: ['execLeft'], bankruptcy: ['bankrupt'], ruinedPartners: ['bankrupt'], highPay: [], feud: ['feudBegun'], separation: ['parted'], tooHigh: ['execHired', 'ceoChanged'],
};

it.each([1, 2, 3])('world %i', (seed) => {
  const w: World = withPlayer('large', { world: smallWorld(seed, 0.05) });
  w.pack.params.publicLife.reach = 'world';
  addLegacy(w);
  // Every third of them has a real name, and so has every third company.
  const third = (ids: readonly number[]) => ids.filter((id) => id % 3 === 0 && id !== w.playerId);
  w.identities = {
    packId: 'x', title: 'x', companies: Object.fromEntries(third(w.companyIds).map((id) => [id, { name: w.companies[id]!.name }])), personIds: third(Object.keys(w.persons).map(Number)), familyIds: [], drawnNames: {}, taken: { companies: [], people: [] },
  } as unknown as World['identities'];
  const others: News[] = [], said: { kind: PublicFactKind; day: number; beyond: boolean }[] = [], seen = new Set<string>();
  const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 4_441);
  const run = (cmd: Command) => void applyCommand(w, cmd);
  for (let day = 0; day < YEARS * 365 && !w.player!.gameOver; day++) {
    if (day % 365 === 0 && w.passing === null) {
      transfer(w, WORLD, w.playerId!, 20_000_000_00, 'seed');
      w.persons[w.playerId!]!.repPublic = Math.max(w.persons[w.playerId!]!.repPublic, 0.8);
      w.player!.publicLife.followers = 3_000_000;
      expect(popularityWith(w.pack.params.publicLife, 3_000_000)).toBeCloseTo(0.8);
    }
    const before = new Set(w.news.filter(({ kind, data }) => kind === 'publicTalk' && data.who === undefined).map(({ id }) => id));
    advanceDay(w);
    // Of the others, six a year at most, and never who, or what, has a real name; and of what is said of them there is an entry, or the accounts.
    for (const entry of w.news.filter(({ kind, day: on, concernsPlayer, data }) => on === w.day && (data.who !== undefined || (!concernsPlayer && (kind === 'publicPrize' || kind === 'faceSigned'))))) {
      const { personId, companyId, data } = entry;
      others.push(entry);
      const { personIds, companies } = w.identities!;
      expect(personIds).not.toContain(personId);
      if (companyId !== null) expect(companies[companyId]).toBeUndefined();
      if (data.who === undefined) continue;
      expect(personId).not.toBe(w.playerId);
      const told = { bankruptcy: 'bankrupt', feud: 'feudBegun', badChoice: 'setbackSettled' }[String(data.fact)];
      if (told !== undefined) expect(w.news.some((one) => one.kind === told && one.day <= w.day && one.day > w.day - 63 && (data.face === 1 || one.companyId === companyId)), `${String(data.fact)} of ${String(data.name)}`).toBe(true);
    }
    for (const entry of w.news.filter(({ kind, id, data }) => kind === 'publicTalk' && data.who === undefined && !before.has(id))) {
      const kind = entry.data.fact as PublicFactKind, about = Object.values(w.player!.lifeCards).find(({ fact }) => fact !== undefined)?.fact;
      said.push({ kind, day: w.day, beyond: entry.data.beyond === 1 });
      // Who was played has died that very day: nobody is asked any more.
      if (about === undefined) {
        expect(w.passing !== null || entry.personId !== w.playerId).toBe(true);
        continue;
      }
      const { aboutId, day: when, name } = about;
      const key = `${w.playerId}:${kind}:${aboutId}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      expect(w.identities!.personIds).not.toContain(aboutId);
      expect(w.identities!.companies[aboutId]).toBeUndefined();
      if (kind === 'highPay') expect(w.companies[aboutId]!.ceoId).toBe(w.playerId);
      else expect(w.news.some((one) => SAYS[kind].includes(one.kind) && one.day === when && (kind === 'feud' || one.personId === aboutId || one.companyId === aboutId)), `${kind} of ${name}`).toBe(true);
    }
    if (day % 20 === 0) for (const moves of [jobs, mandate, founding, family, estates, houses, trades, life, publicLife]) if (!w.player!.gameOver) moves(w, run, u);
    if (day % 1_000 === 0) expect(checkInvariants(w)).toEqual([]);
  }
  expect(factsOf(w).length).toBeGreaterThanOrEqual(0);
  // Counted where a contract of two others is told, and not one of a company of the player's.
  const days = others.map(({ day }) => day);
  expect(days.every((from) => days.filter((day) => day >= from && day < from + 365).length <= 6)).toBe(true);
  // Never more than once a year.
  expect(said.every(({ day }, i) => i === 0 || day - said[i - 1]!.day >= 360)).toBe(true);
  const count = (key: (one: (typeof said)[number]) => string) => JSON.stringify(said.reduce<Record<string, number>>((all, one) => ({ ...all, [key(one)]: (all[key(one)] ?? 0) + 1 }), {}));
  process.stderr.write(`${seed}: ${said.length} times, ${w.dynasty!.heads.length} heads, over ${w.player!.gameOver}: ${count(({ kind }) => kind)} beyond ${count(({ beyond }) => String(beyond))}; of the others ${others.length}: ${JSON.stringify(others.reduce<Record<string, number>>((all, { kind, data }) => { const key = String(data.fact ?? kind); return { ...all, [key]: (all[key] ?? 0) + 1 }; }, {}))}\n`);
  expect(said.length).toBeGreaterThan(YEARS / 20);
}, 3_600_000);
