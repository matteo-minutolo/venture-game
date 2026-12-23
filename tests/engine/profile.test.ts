/** The profile of a company: what it does, where it comes from and what has happened to it in public. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItProfiles } from '../../src/datapacks/fittizio-it';
import { isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { DataPackError, loadDataPack, loadProfileContent } from '../../src/engine/datapack';
import type { ProfileContent } from '../../src/engine/datapack';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { executeAcquisition } from '../../src/engine/mna';
import { appointNewCeo } from '../../src/engine/people';
import { profileView } from '../../src/engine/profile';
import { recordStory } from '../../src/engine/story';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { mkCompany, mkFund, mkPerson, mkWorld, withPlayer } from './helpers';

const pack = loadDataPack(rawFittizioIt);
const content = loadProfileContent(rawFittizioItProfiles, pack);

describe('the words of the pack about its companies', () => {
  it('have at least eight different lines of business for every sector, and many towns', () => {
    for (const { id } of pack.sectors) {
      const lines = content.lines[id]!;
      expect(new Set(lines.map((l) => l.does)).size, id).toBeGreaterThanOrEqual(8);
      expect(new Set(lines.map((l) => l.did)).size, id).toBe(lines.length);
    }
    expect(Object.keys(content.lines).sort()).toEqual(pack.sectors.map((s) => s.id).sort());
    expect(new Set(content.towns).size).toBe(content.towns.length);
    expect(content.towns.length).toBeGreaterThanOrEqual(50);
  });

  it('are refused when a sector has none, or a phrase would not fit its sentence', () => {
    const raw = structuredClone(rawFittizioItProfiles) as ProfileContent;
    delete raw.lines.moda;
    raw.lines.media![0]!.from = 'con la pubblicità';
    raw.lines.media![1]!.does = 'Produce programmi.';
    let problems: string[] = [];
    try {
      loadProfileContent(raw, pack);
    } catch (error) {
      problems = (error as DataPackError).problems;
    }
    expect(problems).toEqual([
      'profiles.lines.media.0.from: does not begin with «da»',
      'profiles.lines.media.1.does: not a phrase to go inside a sentence',
    ]);
    raw.lines.media = structuredClone((rawFittizioItProfiles as ProfileContent).lines.media!);
    expect(() => loadProfileContent(raw, pack)).toThrow('nothing for sector "moda"');
  });
});

/** A private company with a founder, another holder and a fund; the player holds nothing of it. */
function played(over: Partial<Company> = {}) {
  const w = withPlayer('large');
  const player = w.playerId!;
  const founder = mkPerson(w, { firstName: 'Maria', lastName: 'Rossi' }).id;
  const c = mkCompany(w, {
    name: 'Alfa', ceoId: founder, sectorId: 'industria', stage: 'growth', foundedDay: w.day - 4000,
    revenueM: 80_000_00, costsM: 60_000_00, employees: 37, ...over,
  });
  const today = w.day;
  w.day = c.foundedDay;
  issueShares(w, c.id, founder, 700_000);
  w.day = today - 900;
  const fund = mkFund(w, { name: 'Beta Ventures' }).id;
  issueShares(w, c.id, fund, 300_000);
  w.day = today;
  transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
  return { w, player, founder, fund, c };
}

describe('the profile of a company', () => {
  it('says when and where it was founded and by whom, what it does and how large it is', () => {
    const { w, player, c } = played();
    const p = profileView(w, player, c.id, content);
    expect(p).toMatchObject({
      status: 'live', name: 'Alfa', sectorId: 'industria', foundedYear: Number(isoFromDay(c.foundedDay).slice(0, 4)),
      founders: ['Maria Rossi'], stage: 'growth', listed: false, listedYear: null, size: 'small', ageYears: 10,
      fate: null, endedYear: null, acquirer: null,
    });
    expect(content.towns).toContain(p.town);
    expect(content.lines.industria).toContainEqual(p.line);
    expect(Number.isInteger(p.variant) && p.variant >= 0).toBe(true);
  });

  it('never changes its line of business, its town or its wording, whatever happens to the company', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 11, scale: 0.1 });
    const before = w.companyIds.map((id) => profileView(w, WORLD, id, content));
    advanceDays(w, 400);
    let compared = 0;
    for (const old of before) {
      if (w.companies[old.id] === undefined) continue;
      const now = profileView(w, WORLD, old.id, content);
      expect([now.line, now.town, now.variant]).toEqual([old.line, old.town, old.variant]);
      compared++;
    }
    expect(compared).toBeGreaterThan(50);
    // Companies of a sector do not all do the same thing, nor are they all in one town.
    const software = before.filter((p) => p.sectorId === 'software');
    expect(new Set(software.map((p) => p.line!.does)).size).toBeGreaterThanOrEqual(6);
    expect(new Set(before.map((p) => p.town)).size).toBeGreaterThan(30);
  }, 30_000);

  it('tells its story in order of time, from the foundation, without a single amount', () => {
    const { w, player, c, fund } = played();
    const today = w.day;
    w.day = today - 2000;
    recordStory(w, c.id, 'round', { label: 'seed' });
    w.day = today - 700;
    const ceo = appointNewCeo(w, c);
    w.day = today - 300;
    recordStory(w, c.id, 'doubled');
    recordStory(w, c.id, 'takenOver', { ref: fund });
    w.day = today;
    const { story } = profileView(w, player, c.id, content);
    expect(story).toEqual([
      { dateIso: isoFromDay(c.foundedDay), kind: 'founded', label: null, name: null, companyId: null },
      { dateIso: isoFromDay(today - 2000), kind: 'round', label: 'seed', name: null, companyId: null },
      { dateIso: isoFromDay(today - 700), kind: 'ceo', label: null, name: `${ceo.firstName} ${ceo.lastName}`, companyId: null },
      { dateIso: isoFromDay(today - 300), kind: 'doubled', label: null, name: null, companyId: null },
      { dateIso: isoFromDay(today - 300), kind: 'takenOver', label: null, name: 'Beta Ventures', companyId: null },
    ]);
  });

  it('says since when a listed company has been on the market, and links what it bought', () => {
    const { w, player, c } = played({ listed: true, price: 12_00 });
    const today = w.day;
    w.day = today - 1500;
    recordStory(w, c.id, 'ipo');
    w.day = today;
    const target = mkCompany(w, { name: 'Gamma', stage: 'early', revenueM: 1_000_00, costsM: 700_00, employees: 9 });
    issueShares(w, target.id, mkPerson(w).id, 1_000);
    expect(executeAcquisition(w, target.id, c.id, 100)).toBe(true);
    const p = profileView(w, player, c.id, content);
    expect(p).toMatchObject({ listed: true, listedYear: Number(isoFromDay(today - 1500).slice(0, 4)) });
    expect(p.story.at(-1)).toEqual({ dateIso: isoFromDay(today), kind: 'bought', label: null, name: 'Gamma', companyId: target.id });
  });

  it('is still there for a company that is no more, with how it ended', () => {
    const { w, player, c } = played();
    const live = profileView(w, player, c.id, content);
    const buyer = mkCompany(w, { name: 'Delta', stage: 'growth', revenueM: 900_000_00, costsM: 700_000_00, employees: 400 });
    issueShares(w, buyer.id, mkPerson(w).id, 1_000);
    transfer(w, WORLD, buyer.id, 900_000_000_00, 'seed');
    w.day += 100;
    expect(executeAcquisition(w, c.id, buyer.id, 50)).toBe(true);
    const p = profileView(w, player, c.id, content);
    expect(p).toMatchObject({
      status: 'ended', name: 'Alfa', town: live.town, line: live.line, variant: live.variant, founders: [],
      stage: null, size: null, fate: 'acquired', endedYear: Number(isoFromDay(w.day).slice(0, 4)),
      acquirer: { id: buyer.id, name: 'Delta', isCompany: true },
    });
    expect(p.story).toEqual([
      { dateIso: isoFromDay(c.foundedDay), kind: 'founded', label: null, name: null, companyId: null },
      { dateIso: isoFromDay(w.day), kind: 'acquired', label: null, name: 'Delta', companyId: buyer.id },
    ]);
    const other = mkCompany(w, { name: 'Zeta' });
    issueShares(w, other.id, mkPerson(w).id, 10);
    endCompany(w, other.id, 'bankrupt');
    expect(profileView(w, player, other.id, content).story.at(-1)).toMatchObject({ kind: 'bankrupt', name: null });
    expect(() => profileView(w, player, 999_999, content)).toThrow('unknown company');
  });

  it('has no line of business where the pack has none for the sector', () => {
    const { w, player, c } = played();
    expect(profileView(w, player, c.id, { towns: ['Roma'], lines: {} })).toMatchObject({ line: null, town: 'Roma' });
  });
});

/** Every number in the profile, wherever it is. */
function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(numbersIn);
}

describe('the profile of a private company, for whoever holds no share of it', () => {
  /** Twelve months of accounts, so that the count of its staff from outside is a rough one. */
  function withAccounts() {
    const s = played();
    const { w, c } = s;
    for (let ago = 14; ago >= 1; ago--) {
      c.history.push({ day: w.day - ago * 30, revenue: 80_000_00, profit: 20_000_00, cash: 5_000_000_00, valuation: 9_000_000_00 });
    }
    return s;
  }

  it('is the same whatever the hidden truth is: quality, cash, debts, today’s accounts, the true staff', () => {
    const { w, player, c } = withAccounts();
    const before = profileView(w, player, c.id, content);
    c.quality = 0.99;
    c.nameFactor = 3;
    c.marketView = 2;
    c.maturity = 0.7;
    c.marketShare = 0.4;
    c.revenueM *= 37;
    c.costsM *= 5;
    c.debt = 123_456_789_00;
    c.employees = 4_321;
    c.distressMonths = 5;
    c.badYears = 2;
    transfer(w, WORLD, c.id, 777_777_777_00, 'seed');
    w.persons[c.ceoId]!.skill = 0.01;
    expect(profileView(w, player, c.id, content)).toEqual(before);
  });

  it('holds no figure but years, the company it bought and the number of its wording', () => {
    const { w, player, c } = withAccounts();
    const p = profileView(w, player, c.id, content);
    const { id, foundedYear, ageYears, variant, listedYear, endedYear, ...rest } = p;
    expect([id, listedYear, endedYear]).toEqual([c.id, null, null]);
    expect([foundedYear, ageYears, variant].every(Number.isInteger)).toBe(true);
    expect(numbersIn(rest)).toEqual([]);
    // Its size in words is that of the rough count everybody has, not of the true one.
    c.employees = 4_321;
    expect(profileView(w, player, c.id, content).size).toBe(p.size);
    expect(profileView(w, WORLD, c.id, content)).toEqual(p);
  });

  it('gives a shareholder the size by the true staff, which they know', () => {
    const { w, player, c } = withAccounts();
    issueShares(w, c.id, player, 10);
    c.employees = 4_321;
    expect(profileView(w, player, c.id, content).size).toBe('group');
  });
});

it('a world of the game has a profile for every company, alive or not', () => {
  const w: World = createWorld(loadDataPack(rawFittizioIt), { seed: 3, scale: 0.05 });
  advanceDays(w, 200);
  for (const id of [...w.companyIds, ...Object.keys(w.tombstones).map(Number)]) {
    const p = profileView(w, WORLD, id, content);
    expect(p.line).not.toBeNull();
    expect(p.story[0]!.kind).toBe('founded');
  }
  expect(mkWorld(1).stories).toEqual({});
});
