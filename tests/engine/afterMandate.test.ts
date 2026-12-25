/** What the powers of who leads a company ask of its accounts and of the rule on trades. */
import { describe, expect, it } from 'vitest';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { boundUntil } from '../../src/engine/careers';
import { applyCommand } from '../../src/engine/commands';
import { stepCompanyMonth } from '../../src/engine/financials';
import { openMotion } from '../../src/engine/governance';
import { mayTrade } from '../../src/engine/inside';
import { payTerms } from '../../src/engine/mandate';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo, hireExec, vacate } from '../../src/engine/team';
import type { Company, JobOffer, World } from '../../src/engine/types';
import { newWorkId } from '../../src/engine/workIds';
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
    // Of what is about people they are not told.
    openMotion(w, c.id, 'electChair', seated, { personId: seated }, { atNextMeeting: true });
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

/** Whoever leads the company has done so since yesterday, and not since today. */
function beforeToday(w: World, c: Company): void {
  c.ceoSinceDay = w.day - 1;
  w.roles[c.ceoId]!.find((role) => role.kind === 'ceo' && role.companyId === c.id)!.sinceDay = w.day - 1;
}

describe('who is offered to lead or to manage a listed company', () => {
  const offered = (listed: boolean, kind: JobOffer['kind']) => {
    const all = world(listed);
    const { w, c } = all;
    // Whoever leads it was there before, and an executive is offered an empty post.
    if (kind === 'cLevel') vacate(w, c, 'finance', 'resigned');
    beforeToday(w, c);
    const offer = {
      id: newWorkId(w), companyId: c.id, kind, area: kind === 'cLevel' ? 'finance' : null, payM: 1_000_00, sharesPart: 0,
      openedDay: w.day, expiresDay: w.day + 14, why: 'retired',
    } as JobOffer;
    issueShares(w, c.id, all.player, 100);
    w.player!.jobOffers[offer.id] = offer;
    return { ...all, offer };
  };

  it.each(['ceo', 'cLevel'] as const)('knows what the others do not, and may not trade until they have answered (%s)', (kind) => {
    const { w, c, player, offer } = offered(true, kind);
    expect(mayTrade(w, player, c)).toEqual({ ok: false, why: 'jobOffer', left: false, day: offer.expiresDay, dayIs: 'latest' });
    expect(applyCommand(w, { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 1 })).toMatchObject({ ok: false, error: 'insiderPeriod' });
    const again = deserialize(serialize(w));
    expect(mayTrade(again, player, again.companies[c.id]!)).toEqual(mayTrade(w, player, c));
    expect(mayTrade(w, mkPerson(w).id, c)).toEqual({ ok: true });
    // Answered or expired, whoever was to go goes that same day, and it is in the news.
    w.player!.jobOffers = {};
    expect(mayTrade(w, player, c)).toEqual({ ok: true });
  });

  it('not for a private company, nor for a seat on the board', () => {
    for (const [listed, kind] of [[false, 'ceo'], [false, 'cLevel'], [true, 'director'], [true, 'chair']] as const) {
      const { w, c, player } = offered(listed, kind);
      expect(mayTrade(w, player, c), `${kind}, listed ${listed}`).toEqual({ ok: true });
    }
  });

  it('with a post there already, or just left, is told what is sure of the day', () => {
    const { w, c, player, offer } = offered(true, 'ceo');
    vacate(w, c, 'finance', 'resigned');
    hireExec(w, c, 'finance', player, false);
    expect(mayTrade(w, player, c)).toEqual({ ok: false, why: 'jobOffer', left: false, day: null, dayIs: null });
    vacate(w, c, 'finance', 'resigned');
    // The rule on who has left holds on after the answer, and may bind them longer.
    const free = boundUntil(w, w.day);
    expect(free).toBeGreaterThan(offer.expiresDay);
    expect(mayTrade(w, player, c)).toEqual({ ok: false, why: 'jobOffer', left: true, day: free, dayIs: 'latest' });
    // Out of the first days of the quarter the rule on them says more than the offer.
    w.day = dayFromIso('2031-05-20');
    offer.expiresDay = w.day + 14;
    expect(mayTrade(w, player, c)).toMatchObject({ why: 'quarter', left: true, day: dayFromIso('2031-07-01') });
  });
});
