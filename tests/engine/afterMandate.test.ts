/** What the powers of who leads a company ask of its accounts and of the rule on trades. */
import { describe, expect, it } from 'vitest';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { applyCommand } from '../../src/engine/commands';
import { stepCompanyMonth } from '../../src/engine/financials';
import { openMotion } from '../../src/engine/governance';
import { mayTrade } from '../../src/engine/inside';
import { payTerms } from '../../src/engine/mandate';
import { appointCeo, hireExec, vacate } from '../../src/engine/team';
import { mkCompany, mkPerson, mkTeam, withPlayer } from './helpers';

function world(listed: boolean) {
  const w = withPlayer('large');
  const player = w.playerId!;
  w.day = dayFromIso('2031-04-05');
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, revenueM: 100_000_00, costsM: 80_000_00, listed, price: listed ? 1_00 : null });
  mkTeam(w, c);
  issueShares(w, c.id, mkPerson(w).id, 1_000);
  w.player!.everHeld[c.id] = w.day;
  return { w, c, player };
}

describe('the pay that who leads a company with no board gives themself', () => {
  it('is that of the next months too, and of nobody after them', () => {
    const { w, c, player } = world(false);
    c.board = null;
    appointCeo(w, c, player, 'dismissed');
    const [, most] = payTerms(w, player, c).band;
    const payM = Math.round(0.9 * most);
    expect(applyCommand(w, { c: 'askOwnPay', companyId: c.id, payM })).toEqual({ ok: true });
    for (let month = 0; month < 3; month++) {
      w.day = addMonths(w.day, 1);
      stepCompanyMonth(w, c);
      expect(c.ceoPayM).toBe(payM);
    }
    const next = mkPerson(w).id;
    appointCeo(w, c, next, 'dismissed');
    stepCompanyMonth(w, c);
    expect(c.ceoPayM).toBe(payTerms(w, next, c).usual);
  });
});

describe('who works in a listed company without a seat', () => {
  it.each(['ceo', 'finance'] as const)('may not trade while what they have asked for is not decided (%s)', (post) => {
    const { w, c, player } = world(true);
    const seated = mkPerson(w).id;
    c.board = { seats: [{ personId: seated, kind: 'independent', holderId: null, sinceDay: w.day }], chairId: seated } as unknown as typeof c.board;
    if (post === 'ceo') appointCeo(w, c, player, 'dismissed');
    else {
      vacate(w, c, 'finance', 'resigned');
      hireExec(w, c, 'finance', player, false);
    }
    c.board!.seats = c.board!.seats.filter(({ personId }) => personId !== player);
    // What others have asked for they are not told.
    openMotion(w, c.id, 'dividend', seated, { total: 1_000 }, { atNextMeeting: true });
    expect(mayTrade(w, player, c)).toEqual({ ok: true });
    const m = openMotion(w, c.id, 'capitalIncrease', player, { targetAmount: 1_000_00, pricePerShare: 1_00 }, { atNextMeeting: true });
    expect(mayTrade(w, player, c)).toMatchObject({ ok: false, why: 'item', left: false });
    // Nor once they have left, as long as it is there.
    if (post === 'ceo') appointCeo(w, c, mkPerson(w).id, 'resigned');
    else vacate(w, c, 'finance', 'resigned');
    expect(mayTrade(w, player, c)).toMatchObject({ ok: false, why: 'item', left: true });
    c.pendingMotionIds = c.pendingMotionIds.filter((id) => id !== m.id);
    expect(mayTrade(w, player, c)).toEqual({ ok: true });
  });
});
