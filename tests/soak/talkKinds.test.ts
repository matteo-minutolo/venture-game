/**
 * Each of the seven things that may be said of who is played, begun as it begins in a game and then lived with, day by day, for a whole year after it has been said, by somebody who does a bit of everything: it is said once, answered once,
 * leaves the accounts of a company alone when its months are over, and nothing of it is made up.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { addMonths } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { makeTie } from '../../src/engine/houseTies';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { separationTerms } from '../../src/engine/marriage';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import { answerOf, placeIn } from '../../src/engine/sought';
import { factsOf } from '../../src/engine/talk';
import { appointCeo, hireExec } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { PUBLIC_FACTS, WORLD } from '../../src/engine/types';
import type { Command, Company, PublicFactKind, World } from '../../src/engine/types';
import { annualProfit, annualRevenue } from '../../src/engine/valuation';
import { addFamily, addHouses, mkBoard, mkEarning, mkPerson, setSkill, smallWorld, withPlayer } from '../engine/helpers';
import { moves as estates } from '../engine/fuzz/estate';
import { moves as family } from '../engine/fuzz/family';
import { moves as houses } from '../engine/fuzz/houses';
import { moves as jobs } from '../engine/fuzz/jobs';
import { moves as life } from '../engine/fuzz/life';
import { moves as mandate } from '../engine/fuzz/mandate';
import { moves as publicLife } from '../engine/fuzz/publicLife';
import { moves as trades } from '../engine/fuzz/trades';

const M = 1_000_000_00;
const run = (w: World, cmd: Command) => expect(applyCommand(w, cmd), JSON.stringify(cmd)).toMatchObject({ ok: true });
/** A grown company that they lead, and of which they have nearly all. */
function led(w: World): Company {
  const c = mkEarning(w, 7 * M, { sectorId: 'moda', ceoId: w.playerId!, stage: 'mature' });
  transfer(w, WORLD, c.id, 20 * M, 'seed');
  issueShares(w, c.id, w.playerId!, 1_000);
  return c;
}
/** How each of them begins, by what they do or by what happens to them; `c` is the company they lead. */
const BEGINS: Record<PublicFactKind, (w: World, c: Company) => void> = {
  dismissal: (w, c) => { hireExec(w, c, 'finance', mkPerson(w).id, false); run(w, { c: 'dismissExec', companyId: c.id, area: 'finance' }); },
  bankruptcy: (w) => { endCompany(w, led(w).id, 'bankrupt'); },
  ruinedPartners: (w) => {
    run(w, { c: 'foundCompany', sectorId: 'moda', name: 'Verde Oro', capital: 100_000_00, lead: null, poolPermille: 0, logo: null });
    const mine = Object.values(w.companies).find(({ name }) => name === 'Verde Oro')!, partner = mkPerson(w).id;
    issueShares(w, mine.id, partner, 100);
    w.player!.founded![mine.id]!.payers = { [partner]: { shares: 100, paid: 50_000_00 } };
    endCompany(w, mine.id, 'bankrupt');
  },
  // They come to lead one that loses money, more than any other, and are paid as if it did not.
  highPay: (w) => {
    const grown = w.companyIds.map((id) => w.companies[id]!).filter(({ stage, history, ceoId }) => stage !== 'idea' && stage !== 'seed' && history.length >= 12 && ceoId !== w.playerId);
    const c = grown.sort((a, b) => annualProfit(a) / annualRevenue(a) - annualProfit(b) / annualRevenue(b))[0]!;
    appointCeo(w, c, w.playerId!, 'retired');
    if (c.board === null) mkBoard(w, c, [1, 2, 3].map(() => mkPerson(w).id));
    transfer(w, WORLD, c.id, 100 * M, 'seed');
    c.ceoPayM = 90_000_00;
  },
  feud: (w) => { makeTie(w, w.dynasty!.familyId, addHouses(w).foe, 'feud', 'slight'); },
  separation: (w) => {
    addFamily(w);
    const terms = separationTerms(w)!;
    run(w, { c: 'separate', settlement: terms.settlement, shares: terms.shares.map(({ companyId }) => companyId) });
  },
  // A child of theirs, of age and who can do nothing yet.
  tooHigh: (w, c) => {
    const { son } = addFamily(w), leo = w.persons[son]!;
    leo.birthDay = w.day - 21 * 366;
    setExtra(leo, 'upbringing', undefined);
    setSkill(leo, 0.02);
    const { payM, comes } = answerOf(w, placeIn(w, c, 'finance'), son);
    expect(comes).toBe(true);
    run(w, { c: 'hireExec', companyId: c.id, area: 'finance', personId: son, payM });
  },
};

const played: Record<string, number> = {};
describe.each(PUBLIC_FACTS)('%s', (kind) => {
  it.each([11, 12, 13])('is said once, and lived with for a year (world %i)', (seed) => {
    const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), { publicLife: rules } = w.pack.params, { publicLife: profile } = w.player!;
    w.day += 1;
    rules.reach = 'world';
    // Of all there may be to say, this alone: the others are of the other worlds.
    for (const other of PUBLIC_FACTS) rules.talk.facts[other] = other === kind ? 1 : 0;
    Object.assign(profile, { presence: 'bold', followers: 3_000_000 });
    w.player!.lifeSince = w.day - 400;
    transfer(w, WORLD, w.playerId!, 50 * M, 'seed');
    const c = led(w);
    BEGINS[kind](w, c);
    expect(factsOf(w).map((fact) => fact.kind)).toContain(kind);
    const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 4_443), at = () => w.news.filter((entry) => entry.kind === 'publicTalk' && entry.data.who === undefined);
    let saidOn: number | null = null, key = '';
    // It has a year to be said, for it is of the last one: and a year follows.
    for (let day = 0; day < 800; day++) {
      // As known as anybody is, until it is said: whether it is, is not what is tried here.
      if (saidOn === null) w.persons[w.playerId!]!.repPublic = 1;
      advanceDay(w);
      if (saidOn === null && at().length > 0) {
        saidOn = w.day;
        expect(at()).toHaveLength(1);
        expect(at()[0]!.data.fact).toBe(kind);
        [key] = Object.keys(profile.told) as [string];
      }
      if (saidOn !== null && w.day >= saidOn + 365) break;
      // Half of the times nobody answers, and the card is settled by itself.
      const moves = saidOn === null ? [family, trades] : [jobs, mandate, family, estates, houses, trades, publicLife, ...(seed % 2 === 0 ? [life] : [])];
      if (w.day % 10 === 0) for (const one of moves) if (!w.player!.gameOver) one(w, (cmd) => void applyCommand(w, cmd), u);
      if (w.day % 30 === 0) expect(checkInvariants(w)).toEqual([]);
    }
    expect(saidOn, 'never said').not.toBeNull();
    expect(w.player!.gameOver).toBe(false);
    expect(w.day - saidOn!).toBeGreaterThanOrEqual(365);
    // Once, and there was an answer, or none in time, once; unless something else has taken it back.
    expect(at().filter(({ data, day }) => data.fact === kind && day < addMonths(saidOn!, 12))).toHaveLength(1);
    expect(profile.told[key]).toBe(saidOn);
    expect(w.news.filter((entry) => entry.kind === 'publicAnswer' && entry.day < addMonths(saidOn!, 12))).toHaveLength(1);
    // What it did to the companies is over: nothing lasts beyond the months the pack says.
    expect(addMonths(saidOn!, Math.max(rules.talk.months, rules.faces.scandalMonths) + 1)).toBeLessThanOrEqual(w.day);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
    played[kind] = (played[kind] ?? 0) + 1;
  }, 600_000);
});
afterAll(() => {
  process.stderr.write(`whole years lived with each: ${JSON.stringify(played)}\n`);
  expect(PUBLIC_FACTS.every((kind) => (played[kind] ?? 0) >= 1)).toBe(true);
});
