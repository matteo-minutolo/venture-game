/**
 * Making the engine faster must not change a single number: the worlds below are
 * compared with what the engine gave before its loops were shortened, and each
 * shortcut with the plain rule it stands for.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import {
  byTaste, chooseTicket, considersToday, lookersToday, matchingInvestors,
} from '../../src/engine/investors';
import { dropTombstone, endCompany, foundCompany } from '../../src/engine/lifecycle';
import { advanceDays } from '../../src/engine/tick';
import type { InvestorProfile, Round, Stage, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { withoutGroups, withoutTraits } from './helpers';
import { withoutLastPosts } from './playOn';

const pack = () => withoutGroups(withoutTraits(loadDataPack(rawFittizioIt)));

/**
 * Everything that happens in the world: all of it but the data pack and the number
 * of the shape of a save (parameters added later change the pack of a new game,
 * not a world that does not use them), what waits for a player who is not there,
 * and the log and the stories of the companies, which nothing in the world reads.
 * The stories were added after these fingerprints were taken: with them left out
 * like the log, the fingerprints are the same as before, so nothing else has moved.
 */
const fingerprint = (w: World) => createHash('sha256')
  .update(JSON.stringify({ ...w, pack: null, version: 0, scale: undefined, attention: null, news: null, stories: undefined, nextWorkId: undefined, setbacks: undefined, bonds: undefined, dynasty: undefined, holdingIds: undefined, nextHoldingId: undefined, holdingCash: undefined, wills: undefined, gifts: undefined, taxDue: undefined, pacts: undefined, passing: undefined, houses: undefined, houseTies: undefined, houseNews: undefined, nextHouseKinId: undefined }, withoutLastPosts))
  .digest('hex');

/**
 * First taken at commit b4a22bf, before investors were sorted by day and names
 * counted, and found the same after. Taken again since, only when prices and the
 * numbers of the economy were changed on purpose: at the end of delivery 2A,
 * when every company of the world got a team and a board and the economy was
 * calibrated again with them (docs/calibrazione-strato-2a.md). And again after delivery
 * 2A, for four changes on purpose: more than half of the shares gives the majority of the
 * board (R81: other people sit, from the day a world is made); directors ask for what a
 * Chair would put off; the work on a product is kept apart and fades (R82: `Company.polish`,
 * other sales and qualities); fame sells by a table and grows less towards the top (R84);
 * with the numbers of young companies calibrated after them. And last with the rules for
 * games that last for centuries, which change who is there and no number of a company: no heir for an empty estate,
 * idle people leave the scene, names of ended companies are not given again, dear shares
 * are split; a small world, besides, has the births of its size, and all of them keep the
 * dead and the careers elsewhere. With those four rules switched off three full worlds
 * came out the same as before for thirty years, every account and price of every company
 * and the generator; with them, 24 worlds were compared with 24 of before.
 * Taken once for all of it, after the two were put together: with those four rules switched
 * off, the worlds of seeds 1 (400 days) and 7 (ten years), at full size, are the ones the
 * calibrated engine gave without them, every account, share, board and post of every
 * company, the markets, the ids and the generator. Real names change nothing here: these
 * worlds have none.
 */
const BEFORE = [
  {
    seed: 7, scale: 0.3, days: 1200,
    created: '17ff7322a4619325832086e00f17b9b635e07ce9b69dc7927b7b81e38fb8ee18',
    later: '0681664097000d134cf071f7f9797e4f00375f138b21222a523252bc123f2ee3',
  },
  {
    seed: 1, scale: 1, days: 400,
    created: '49246cf50058fbd52a7ac26a3d402a97ff6e627230aaf41254677890987849c5',
    later: '9c3f1ff72b0586bd61021eb2582b59a0fe802458f263be6d176ee05b7f7342e7',
  },
];

describe('a world without a player', () => {
  for (const { seed, scale, days, created, later } of BEFORE) {
    // Taken on 25 December 2026 with the calibration of the whole of delivery 2B (docs/calibrazione-strato-2b.md): new people have
    // five abilities, boards are paid, setbacks and whoever may overtake a company are answered in every world, player or not.
    it(`is the one it has always been (seed ${seed}, scale ${scale}, ${days} days)`, () => {
      const w = createWorld(pack(), { seed, scale });
      expect(fingerprint(w)).toBe(created);
      advanceDays(w, days);
      expect(fingerprint(w)).toBe(later);
    }, 120_000);
  }

  it('is the same world twice', () => {
    const live = () => {
      const w = createWorld(pack(), { seed: 7, scale: 0.3 });
      advanceDays(w, 400);
      return fingerprint(w);
    };
    expect(live()).toBe(live());
  }, 120_000);

  it('goes on the same from a copy that has lost what is kept beside it', () => {
    const a = createWorld(pack(), { seed: 5, scale: 0.2 });
    advanceDays(a, 45);
    // Rounds are open, and the copy knows nothing of who looks at them when.
    expect(a.roundIds.some((id) => a.rounds[id]!.status === 'open')).toBe(true);
    const b = JSON.parse(JSON.stringify(a)) as World;
    advanceDays(a, 200);
    // Nor does it matter if the lists it was made from are replaced by others.
    Object.assign(a, JSON.parse(JSON.stringify(a)));
    advanceDays(a, 200);
    advanceDays(b, 400);
    expect(fingerprint(b)).toBe(fingerprint(a));
  }, 60_000);

  it('goes back in time on the spot without remembering the future', () => {
    const a = createWorld(pack(), { seed: 5, scale: 0.2 });
    const then = JSON.stringify(a);
    advanceDays(a, 300);
    const later = fingerprint(a);
    Object.assign(a, JSON.parse(then));
    advanceDays(a, 300);
    expect(fingerprint(a)).toBe(later);
  }, 60_000);
});

describe('lookersToday', () => {
  const sorted = (w: World) =>
    Object.values(w.investorProfiles).sort((a, b) => a.holderId - b.holderId);
  /** Everyone whose day it is to look at the round. */
  const everyone = (w: World, round: Round) =>
    sorted(w).filter(({ holderId }) => considersToday(w, holderId)(round));
  /** Those of them who look for such companies, or hold shares of this one. */
  const byRule = (w: World, round: Round) => {
    const company = w.companies[round.companyId]!;
    const suited = matchingInvestors(w, company);
    return everyone(w, round)
      .filter((p) => suited.includes(p) || (company.shares[p.holderId] ?? 0) > 0);
  };

  it('finds whom the rule finds, every day of every round', () => {
    const w = createWorld(pack(), { seed: 3, scale: 0.4 });
    const seen = { lookers: 0, holdersOnly: 0, everyone: 0 };
    for (let day = 0; day < 120; day++) {
      advanceDays(w, 1);
      const lookingAt = lookersToday(w, sorted(w));
      for (const id of w.roundIds) {
        const round = w.rounds[id]!;
        if (round.status !== 'open') continue;
        const company = w.companies[round.companyId]!;
        const lookers = lookingAt(round);
        expect(lookers).toEqual(byRule(w, round));
        seen.lookers += lookers.length;
        seen.holdersOnly += lookers.filter((p) => !matchingInvestors(w, company).includes(p)).length;
        // A round that asks for no least amount is everybody's business.
        const free = { ...round, minTicket: 0 };
        expect(lookingAt(free)).toEqual(everyone(w, free));
        seen.everyone += everyone(w, free).length;
      }
    }
    expect(seen.lookers).toBeGreaterThan(1000);
    expect(seen.holdersOnly).toBeGreaterThan(5);
    expect(seen.everyone).toBeGreaterThan(seen.lookers);
  }, 60_000);

  it('leaves out only those for whom chooseTicket says no', () => {
    const w = createWorld(pack(), { seed: 3, scale: 0.4 });
    let left = 0;
    for (let day = 0; day < 60; day++) {
      advanceDays(w, 1);
      const lookingAt = lookersToday(w, sorted(w));
      for (const id of w.roundIds) {
        const round = w.rounds[id]!;
        if (round.status !== 'open') continue;
        const lookers = new Set(lookingAt(round));
        for (const profile of everyone(w, round)) {
          if (lookers.has(profile)) continue;
          left += 1;
          expect(chooseTicket(w, profile, round, 0)).toBeNull();
        }
      }
    }
    expect(left).toBeGreaterThan(1000);
  }, 60_000);

  it('notices when investors, or the days of a round, are no longer the same', () => {
    const w = createWorld(pack(), { seed: 3, scale: 0.2 });
    advanceDays(w, 20);
    const round = w.roundIds.map((id) => w.rounds[id]!).find((r) => r.status === 'open')!;
    lookersToday(w, sorted(w))(round);

    const [first, second] = sorted(w);
    delete w.investorProfiles[first!.holderId];
    w.investorProfiles[second!.holderId] = { ...second!, ticketMax: second!.ticketMax + 1 };
    for (const shift of [0, 3, -5]) {
      round.openedDay += shift;
      for (let day = round.openedDay; day <= round.closesDay; day++) {
        w.day = day;
        const lookers = lookersToday(w, sorted(w))(round);
        expect(lookers).toEqual(byRule(w, round));
        // The profiles of today, not those remembered.
        for (const looker of lookers) expect(looker).toBe(w.investorProfiles[looker.holderId]);
      }
    }
  });

  it('follows the rule for a round with no days at all', () => {
    const w = createWorld(pack(), { seed: 3, scale: 0.1 });
    const round = { ...w.rounds[w.roundIds[0]!]!, openedDay: w.day - 1, closesDay: w.day - 1 };
    expect(lookersToday(w, sorted(w))(round)).toEqual(everyone(w, round));
    expect(everyone(w, round)).toEqual(sorted(w));
  });
});

describe('byTaste', () => {
  it('finds the investors that suit each stage and sector, in the same order', () => {
    const w = createWorld(pack(), { seed: 4, scale: 0.2 });
    // A taste written twice.
    const odd = Object.values(w.investorProfiles)[0]!;
    odd.stages = [...odd.stages, ...odd.stages];
    odd.sectors = [w.pack.sectors[0]!.id, w.pack.sectors[0]!.id];
    const find = byTaste(w, Object.values(w.investorProfiles), (p: InvestorProfile) => p);
    const stages: Stage[] = ['idea', 'seed', 'early', 'growth', 'mature', 'decline'];
    for (const stage of stages) {
      for (const { id: sectorId } of w.pack.sectors) {
        const company = { ...w.companies[w.companyIds[0]!]!, stage, sectorId };
        expect(find(stage, sectorId)).toEqual(matchingInvestors(w, company));
      }
    }
  });
});

describe('company names', () => {
  it('are never those of a company alive or remembered, and are free again once it is forgotten', () => {
    const w = createWorld(pack(), { seed: 6, scale: 0.05 });
    // Two words only, so that names soon run out.
    w.pack.names.companyPrefix = ['Alfa', 'Beta'];
    w.pack.names.companySuffix = ['Uno'];
    const founder = Number(Object.keys(w.persons)[0]);
    const found = () => foundCompany(w, w.pack.sectors[0]!.id, [founder]);
    const names = [found(), found(), found(), found()].map((c) => c.name);
    expect(new Set(names).size).toBe(4);
    expect(names.filter((name) => / \d+$/.test(name))).toHaveLength(2);

    const living = () => w.companyIds.map((id) => w.companies[id]!.name);
    const gone = w.companyIds.find((id) => w.companies[id]!.name === 'Alfa Uno')!;
    endCompany(w, gone, 'liquidated');
    for (let i = 0; i < 6; i++) found();
    expect(living()).not.toContain('Alfa Uno');
    dropTombstone(w, gone);
    for (let i = 0; i < 6; i++) found();
    expect(living()).toContain('Alfa Uno');
    expect(new Set(living()).size).toBe(living().length);

    // A copy starts counting again from its own companies.
    const copy = JSON.parse(JSON.stringify(w)) as World;
    foundCompany(copy, copy.pack.sectors[0]!.id, [founder]);
    const inCopy = copy.companyIds.map((id) => copy.companies[id]!.name);
    expect(new Set(inCopy).size).toBe(inCopy.length);
  });
});
