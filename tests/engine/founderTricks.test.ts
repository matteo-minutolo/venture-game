/** By commands alone, in worlds of the game: raise, spend, buy back and close, in any order, and the founder never takes home more than they put in (R144). */
import { expect, it } from 'vitest';
import { ymd } from '../../src/engine/calendar';
import { closingOf, minCapital } from '../../src/engine/founding';
import { isByIdea } from '../../src/engine/ideaWorth';
import { runwayMonths } from '../../src/engine/financials';
import { checkInvariants } from '../../src/engine/invariants';
import { balance } from '../../src/engine/ledger';
import { powerBlock, roundTerms } from '../../src/engine/mandate';
import { taxOn } from '../../src/engine/playerBooks';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { EXEC_AREAS } from '../../src/engine/pay';
import { hash01 } from '../../src/engine/rng';
import { candidatesFor } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import type { Command, World } from '../../src/engine/types';
import { foundedView } from '../../src/engine/views/founding';
import { PLAYER, smallWorld } from './helpers';

/** What a founder of great name does in two years with one company; what they are left with beyond what they had, own pay apart, and what came of the company. */
function play(seed: number, talent: number) {
  const w: World = smallWorld(seed, 0.1);
  const me = addPlayer(w, { ...PLAYER, start: 'large' });
  const p = w.persons[me]!;
  p.abilities = Array.from({ length: 10 }, () => talent);
  p.repIndustry = talent;
  w.player!.salaryM = 0;
  w.pack.params.lifestyles = [0, 0, 0];
  const u = (...key: number[]) => hash01(seed, 4411, ...key);
  const done: string[] = [];
  const run = (cmd: Command) => {
    const { ok } = applyCommand(w, cmd);
    if (ok) done.push(cmd.c);
    return ok;
  };
  const start = balance(w, me);
  const { id: sectorId } = w.pack.sectors[Math.floor(u(1) * w.pack.sectors.length)]!;
  const capital = Math.round(minCapital(w, sectorId) * (1 + (u(2) < 0.5 ? 0 : u(3))));
  run({ c: 'foundCompany', sectorId, name: 'Prova Fondata', capital, lead: null, poolPermille: u(4) < 0.5 ? 0 : 100, logo: null });
  const id = w.companyIds.at(-1)!;
  // How this one plays: whether they hire at once, how much they offer for what others paid, how often they try to close.
  const [hires, premium, closesEvery, adds] = [u(5) < 0.6, 1 + 0.5 * u(6), 5 + Math.floor(60 * u(7)), u(8) < 0.3];
  // Or they buy nobody out, and ask to close as soon as the investors would rather have something than nothing.
  const waits = u(10) < 0.5;
  let pay = 0;
  let raised = 0;
  for (let day = 1; day <= 730; day++) {
    advanceDay(w);
    const c = w.companies[id];
    if (c === undefined) break;
    if (ymd(w.day).d === 1 && c.ceoId === me) pay += c.ceoPayM - taxOn(w, c.ceoPayM);
    raised = Object.values(w.rounds).filter((r) => r.companyId === id).reduce((sum, r) => sum + r.raised, 0);
    for (const m of Object.values(w.motions)) {
      if (m.companyId === id && m.status === 'open' && m.votes[me] === undefined) run({ c: 'castVote', motionId: m.id, vote: 'yes' });
    }
    if (!isByIdea(w, c)) return { gain: null, raised, done, w };
    if (powerBlock(w, me, id, 'round') === null) {
      const { target, price } = roundTerms(w, me, c);
      run({ c: 'askRound', companyId: id, targetAmount: target[1], pricePerShare: price[1] });
    }
    if (hires && raised > 0) {
      for (const area of EXEC_AREAS) {
        const personId = c.execs[area] === null ? candidatesFor(w, c, area, me)[0] : undefined;
        if (personId !== undefined) run({ c: 'hireExec', companyId: id, area, personId });
      }
      run({ c: 'setCourse', companyId: id, course: 'growth' });
    }
    if (adds && u(day, 9) < 0.02) run({ c: 'addOwnMoney', companyId: id, amount: 20_000_00 });
    if (raised > 0 && !waits && day % 7 === 0) {
      for (const { holderId, pricePerShare } of foundedView(w, me, c)!.paidBy ?? []) {
        run({ c: 'offerBuyPrivate', companyId: id, sellerId: holderId, shares: c.shares[holderId]!, pricePerShare: Math.ceil(pricePerShare * (day % 14 === 0 ? 0.6 : premium)) });
      }
    }
    if (raised === 0 || (waits ? runwayMonths(w, c) >= 3 : day % closesEvery !== 0)) continue;
    if (closingOf(w, me, c) === 'now') run({ c: 'closeCompany', companyId: id });
    else if (closingOf(w, me, c) === 'vote') run({ c: 'proposeMotion', companyId: id, kind: 'liquidation' });
  }
  expect(checkInvariants(w)).toEqual([]);
  // What is still waiting comes back.
  for (const { id: offerId } of Object.values(w.player!.offers)) run({ c: 'cancelOffer', offerId });
  return { gain: w.companies[id] === undefined ? balance(w, me) - start - pay : null, raised, done, w, fate: w.tombstones[id]?.fate };
}

it('no order of raising, spending, buying back and closing pays the founder', () => {
  const games = Array.from({ length: 80 }, (_, i) => play(900 + i, i % 2 === 0 ? 0.9 : 0.7));
  const closed = games.filter(({ gain, raised }) => gain !== null && raised > 0);
  for (const { gain } of closed) expect(gain).toBeLessThanOrEqual(0);
  // It was tried in earnest: money raised, bought back, and closed.
  expect(closed.filter(({ fate }) => fate === 'liquidated').length).toBeGreaterThan(5);
  expect(games.some(({ done }) => done.includes('offerBuyPrivate'))).toBe(true);
}, 300_000);
