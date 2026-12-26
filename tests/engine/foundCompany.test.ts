/** Founding for real: what moves, what is refused, who gets shares the day after, the logo and the end. */
import { describe, expect, it } from 'vitest';
import { issueShares, transferShares } from '../../src/engine/captable';
import { leadersFor, closingOf, ideaQuality, mayChangeLogo, minCapital, outsideInvestors } from '../../src/engine/founding';
import { checkInvariants } from '../../src/engine/invariants';
import { matchingInvestors } from '../../src/engine/investors';
import { balance, totalCash } from '../../src/engine/ledger';
import { bornCompany } from '../../src/engine/lifecycle';
import { applyCommand } from '../../src/engine/player';
import { giveBackShares, realise, saleBlock } from '../../src/engine/playerBooks';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import type { Company, FoundingCommand, SavedShape, World } from '../../src/engine/types';
import { addFounded, mkFund, mkInvestor, mkPerson, smallWorld, withPlayer } from './helpers';

type Founding = Extract<FoundingCommand, { c: 'foundCompany' }>;
const LOGO: SavedShape = [2, 'linea', 100, 'ff0000', [['c', 50, 50, [1, 2]]]];
const me = (w: World) => w.playerId!;
/** What it takes in that sector, and something more. */
const CAPITAL = minCapital(withPlayer('medium'), 'software') + 15_000_00;
/** Opening costs a twentieth. */
const SPENT = CAPITAL / 20;
const game = (seed = 3) => withPlayer('medium', { world: smallWorld(seed, 0.05) });
const order = (changes: Partial<Founding> = {}): Founding => ({
  c: 'foundCompany', sectorId: 'software', name: 'Prova Nuova', capital: CAPITAL, lead: null, poolPermille: 0, logo: null, ...changes,
});
function found(w: World, changes: Partial<Founding> = {}): Company {
  const result = applyCommand(w, order(changes));
  if (!result.ok) throw new Error(result.error);
  return w.companies[result.companyId!]!;
}
/** Leaders are not there every month in a small world. */
function leaderOf(w: World) {
  for (let i = 0; i < 400; i++) {
    const [first] = leadersFor(w, me(w), 'software');
    if (first !== undefined) return first;
    advanceDay(w);
  }
  throw new Error('nobody would lead it');
}

describe('founding a company', () => {
  it('founding moves the money, a twentieth is spent, and nothing else in the world changes', () => {
    const w = game();
    const before = structuredClone(w);
    const quality = ideaQuality(w, me(w), 'software');
    const c = found(w, { name: '  Prova Nuova ', poolPermille: 100, logo: LOGO });
    expect(c).toMatchObject({ name: 'Prova Nuova', sectorId: 'software', stage: 'idea', ceoId: me(w), quality, sharesOutstanding: 10_000, shares: { [me(w)]: 10_000 } });
    expect(balance(w, me(w))).toBe(balance(before, me(w)) - CAPITAL);
    expect(balance(w, c.id)).toBe(CAPITAL - SPENT);
    expect(totalCash(w)).toBe(totalCash(before));
    expect(w.player!.founded).toEqual({
      [c.id]: { id: c.id, day: w.day, sectorId: 'software', logo: LOGO, pool: 1_000, paidIn: CAPITAL - SPENT, own: CAPITAL - SPENT, taken: 0, worked: 0, cost: SPENT, lean: true },
    });
    expect(w.player!.costBasis[c.id]).toBe(CAPITAL - SPENT);
    expect(w.news.at(-1)).toMatchObject({ kind: 'founded', companyId: c.id, concernsPlayer: true });
    expect(checkInvariants(w)).toEqual([]);
    // Everything that is not theirs is as it was, the generator included.
    expect(w.rng).toEqual(before.rng);
    for (const id of before.companyIds) expect(w.companies[id]).toEqual(before.companies[id]);
    expect(w.persons).toEqual(before.persons);
    expect(w.talent).toEqual(before.talent);
    expect(w.motions).toEqual(before.motions);
    expect(w.rounds).toEqual(before.rounds);
  });

  it('whoever leads it leaves those open to a post, and is paid what they asked', () => {
    const w = game();
    const lead = leaderOf(w);
    const c = found(w, { lead });
    expect(c.ceoId).toBe(lead.personId);
    expect(c.ceoPayM).toBe(lead.payM);
    expect(w.talent).not.toContain(lead.personId);
    expect(w.player!.founded![c.id]!.lead).toEqual({ personId: lead.personId, payM: lead.payM, sharesDue: lead.sharesPermille * 10 });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('counts its name among those the game may not give', () => {
    const w = game();
    const { companyPrefix, companySuffix } = w.pack.names;
    const name = `${companyPrefix[0]} ${companySuffix[0]}`;
    w.pack.names.companyPrefix = [companyPrefix[0]!];
    w.pack.names.companySuffix = [companySuffix[0]!];
    if (Object.values(w.companies).some((c) => c.name === name)) return;
    found(w, { name });
    for (let i = 0; i < 200; i++) advanceDay(w);
    const known = [...Object.values(w.companies), ...Object.values(w.tombstones)];
    expect(known.length).toBeGreaterThan(1);
    expect(known.filter((c) => c.name === name)).toHaveLength(1);
  });
});

describe('what is refused', () => {
  const refused = (w: World, changes: Partial<Founding>, error: string) => {
    const before = serialize(w);
    expect(applyCommand(w, order(changes))).toEqual({ ok: false, error });
    expect(serialize(w)).toEqual(before);
  };

  it.each<[string, Partial<Founding>, string]>([
    ['a sector that does not exist', { sectorId: 'magia' }, 'notFound'],
    ['no name', { name: '  ' }, 'invalidName'],
    ['cents that are not whole', { capital: CAPITAL + 0.5 }, 'invalidAmount'],
    ['too little', { capital: 1_000_00 }, 'belowMinCapital'],
    ['more than they have', { capital: 900_000_000_00 }, 'insufficientCash'],
    ['too much kept for executives', { poolPermille: 201 }, 'invalidAmount'],
    ['less than nothing kept', { poolPermille: -1 }, 'invalidAmount'],
    ['a drawing that is none', { logo: ['x'] as unknown as SavedShape }, 'invalidLogo'],
    ['a leader who would not come', { lead: { personId: 1, payM: 1, sharesPermille: 1 } }, 'candidateGone'],
  ])('%s', (_, changes, error) => refused(game(), changes, error));

  it('refused for a name taken this morning, a candidate who died, cash spent meanwhile: nothing changed', () => {
    const w = game();
    const lead = leaderOf(w);
    bornCompany(w, { sectorId: 'software', name: 'Presa Oggi', quality: 0.5, ceoId: mkPerson(w).id });
    refused(w, { name: 'presa oggi' }, 'nameTaken');
    w.persons[lead.personId]!.deathDay = w.day;
    refused(w, { lead }, 'candidateGone');
    w.cash[me(w)] = minCapital(w, 'software');
    refused(w, { capital: minCapital(w, 'software') + 1 }, 'insufficientCash');
  });

  it('terms that have changed since they were shown are refused, and nothing changes', () => {
    const w = game();
    const lead = leaderOf(w);
    refused(w, { lead: { ...lead, payM: lead.payM - 1 } }, 'termsChanged');
    refused(w, { lead: { ...lead, sharesPermille: lead.sharesPermille - 1 } }, 'termsChanged');
  });
});

describe('the shares of who leads', () => {
  it('are theirs the day after, with a board, and what they cost stays on those the player keeps', () => {
    const w = game();
    const lead = leaderOf(w);
    const c = found(w, { lead, poolPermille: 200 });
    const due = lead.sharesPermille * 10;
    // Promised: the player may not sell them meanwhile.
    expect(saleBlock(w, c, 10_000 - due + 1)).toBe('insufficientShares');
    const { lossCarry } = w.player!;
    advanceDay(w);
    expect(c.shares).toEqual({ [me(w)]: 10_000 - due, [lead.personId]: due });
    expect(w.heldSince[`${lead.personId}:${c.id}`]).toBe(c.foundedDay + 1);
    expect(c.board).not.toBeNull();
    expect(w.player!.founded![c.id]!.lead).toEqual({ personId: lead.personId, payM: lead.payM });
    expect(w.player!.costBasis[c.id]).toBe(CAPITAL - SPENT);
    expect(w.player!.lossCarry).toBe(lossCarry);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('stay the player\'s if that person is gone by then', () => {
    const w = game();
    const lead = leaderOf(w);
    const c = found(w, { lead });
    w.persons[lead.personId]!.deathDay = w.day;
    c.ceoId = me(w);
    const kept = w.player!.founded![c.id]!;
    try { advanceDay(w); } catch { /* A world broken on purpose. */ }
    expect(c.shares).toEqual({ [me(w)]: 10_000 });
    expect(kept.lead!.sharesDue).toBeUndefined();
  });
});

describe('the shares kept for executives', () => {
  it('are never more than the player has left', () => {
    const w = withPlayer('medium');
    const c = addFounded(w);
    const buyer = mkPerson(w).id;
    realise(w, c.id, 9_000, 0);
    transferShares(w, c.id, me(w), buyer, 9_000);
    expect(w.player!.founded![c.id]!.pool).toBe(500);
    giveBackShares(w, c.id, 400);
    expect(w.player!.founded![c.id]!.pool).toBe(100);
  });
});

describe('the logo', () => {
  it('is changed by who leads the company or has more than half, and taken away with null', () => {
    const w = game();
    const c = found(w);
    expect(applyCommand(w, { c: 'setLogo', companyId: c.id, logo: LOGO })).toEqual({ ok: true });
    expect(w.player!.founded![c.id]!.logo).toEqual(LOGO);
    expect(applyCommand(w, { c: 'setLogo', companyId: c.id, logo: [] as unknown as SavedShape })).toEqual({ ok: false, error: 'invalidLogo' });
    expect(applyCommand(w, { c: 'setLogo', companyId: c.id, logo: null })).toEqual({ ok: true });
    expect(w.player!.founded![c.id]).not.toHaveProperty('logo');
    const other = w.companyIds.find((id) => id !== c.id)!;
    expect(applyCommand(w, { c: 'setLogo', companyId: other, logo: LOGO })).toEqual({ ok: false, error: 'notAllowed' });
    expect(applyCommand(w, { c: 'setLogo', companyId: 999_999, logo: LOGO })).toEqual({ ok: false, error: 'notFound' });
  });

  it('is not theirs to change once others lead it and hold half', () => {
    const w = withPlayer('medium');
    const c = addFounded(w);
    expect(mayChangeLogo(w, me(w), c)).toBe(true);
    issueShares(w, c.id, mkPerson(w).id, 10_000);
    expect(mayChangeLogo(w, me(w), c)).toBe(false);
  });
});

describe('closing', () => {
  it('a sole owner closes at once: what is left comes back, and the world remembers it', () => {
    const w = game();
    const cash = balance(w, me(w));
    const c = found(w, { poolPermille: 100, logo: LOGO });
    expect(closingOf(w, me(w), c)).toBe('now');
    expect(applyCommand(w, { c: 'closeCompany', companyId: c.id })).toEqual({ ok: true });
    expect(w.companies[c.id]).toBeUndefined();
    expect(w.tombstones[c.id]).toMatchObject({ fate: 'liquidated', name: 'Prova Nuova' });
    // Opening and closing is never free.
    expect(balance(w, me(w))).toBe(cash - SPENT);
    expect(w.player!.founded![c.id]).toMatchObject({ logo: LOGO });
    expect(w.player!.founded![c.id]).not.toHaveProperty('pool');
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toEqual(serialize(w));
  });

  it('where others hold shares it takes a vote, and the command does nothing', () => {
    const w = withPlayer('medium');
    const c = addFounded(w);
    issueShares(w, c.id, mkPerson(w).id, 100);
    expect(closingOf(w, me(w), c)).toBe('vote');
    expect(applyCommand(w, { c: 'closeCompany', companyId: c.id })).toEqual({ ok: false, error: 'notAllowed' });
    expect(w.companies[c.id]).toBeDefined();
  });

  it('is not for whom the company is not', () => {
    const w = game();
    const other = w.companies[w.companyIds[0]!]!;
    expect(closingOf(w, me(w), other)).toBeNull();
    expect(applyCommand(w, { c: 'closeCompany', companyId: other.id })).toEqual({ ok: false, error: 'notAllowed' });
  });
});

it('outside investors are those who look for such companies and are in nobody\'s hands of the player\'s', () => {
  const w = withPlayer('medium');
  const c = addFounded(w);
  const stranger = mkInvestor(w, mkPerson(w).id).holderId;
  const kin = mkInvestor(w, mkPerson(w, { familyId: w.persons[me(w)]!.familyId }).id).holderId;
  const family = mkInvestor(w, mkFund(w, { kind: 'familyHolding', familyId: w.persons[me(w)]!.familyId }).id).holderId;
  const own = mkInvestor(w, addFounded(w).id).holderId;
  expect(matchingInvestors(w, c).map(({ holderId }) => holderId)).toEqual([stranger, kin, family, own]);
  expect(outsideInvestors(w, c).map(({ holderId }) => holderId)).toEqual([stranger]);
});
