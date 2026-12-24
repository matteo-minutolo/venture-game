/**
 * Teams, boards and fame in worlds left alone for 30 years: what a world should look
 * like at its top. The bands are proposals, to be confirmed with the owner
 * (docs/calibrazione-strato-2a.md); minutes long, run by `npm run test:soak`.
 */
import { beforeAll, expect, it } from 'vitest';
import { advanceDays, stats } from '../../scripts/soak';
import type { TeamStats } from '../../scripts/soak';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { checkInvariants, createWorld, loadDataPack } from '../../src/engine';
import { game } from './games';
import { soakSeeds } from './players';

const pack = loadDataPack(rawFittizioIt);
const teams: TeamStats[] = [];

beforeAll(() => {
  for (const seed of soakSeeds(3)) {
    teams.push(game(`teams of a world left alone for 30 years, seed ${seed}`, () => {
      const w = createWorld(pack, { seed });
      for (let month = 0; month < 30 * 12; month++) {
        advanceDays(w, 30);
        expect(checkInvariants(w)).toEqual([]);
      }
      return stats(w).team;
    })!);
    console.log(`seed ${seed}:`, JSON.stringify(teams.at(-1)));
  }
}, 1_500_000);

const within = (value: number, low: number, high: number) => {
  expect(value).toBeGreaterThanOrEqual(low);
  expect(value).toBeLessThanOrEqual(high);
};

it('most companies have the people their stage wants, and nobody of the world has more to do than one can', () => {
  for (const t of teams) {
    // Not all of them: a post is free now and then, for whoever is looking for one.
    within(t.fullTeamShare.growth!, 0.45, 0.97);
    within(t.fullTeamShare.mature!, 0.45, 0.97);
    // One post.
    within(t.fullTeamShare.seed!, 0.3, 0.9);
    // No post wanted.
    expect(t.fullTeamShare.idea).toBeUndefined();
    expect(t.maxAttentionOfWorldPeople).toBeLessThanOrEqual(100);
  }
});

it('CEOs change now and then, seldom by a vote, and shareholders seldom ask for a sale, a closure or a new CEO', () => {
  for (const t of teams) {
    within(t.ceoChangesPerCompanyYear, 0.03, 0.12);
    // R71: a dismissal is an event, not a habit.
    expect(t.ceoDismissalsPerCompanyYear).toBeLessThanOrEqual(0.02);
    within(t.holderProposalsPerCompanyYear, 0.002, 0.05);
  }
});

it('companies beyond the idea have a board, small ones mostly, and investors come to lead some of those they funded', () => {
  for (const t of teams) {
    // Every company has one from its first shareholder who is not a founder: nearly all beyond the idea.
    within(t.boardShare, 0.6, 1);
    expect(Object.keys(t.boardSizes).sort()).toEqual(['3', '4', '5', '6', '7']);
    expect(t.boardSizes[7]).toBeLessThan(0.5);
    expect(t.boardSizes[3]).toBeGreaterThan(0.1);
    within(t.investorMajorityShare, 0.15, 0.7);
    // A board formed, or left by its Chair, in the middle of a quarter elects one at its next meeting.
    expect(t.chairlessShare).toBeLessThanOrEqual(0.15);
  }
});

it('few are famous, and those who lead companies are better known than the others', () => {
  for (const t of teams) {
    within(t.fame.median, 0.2, 0.4);
    // Of those who lead a company: among all the living, nine in ten never led anything.
    expect(t.fame.leadersP90).toBeGreaterThanOrEqual(0.42);
    expect(t.fame.leadersP90).toBeGreaterThan(t.fame.p90);
    within(t.fame.shareAbove4Stars, 0.001, 0.05);
    // The owner asked for five stars to be very hard to reach: after 30 years 1 to 6 of over 30,000 people, in twelve worlds.
    expect(t.famous.five).toBeLessThanOrEqual(10);
  }
});
