// A bid made in December and accepted on 1 January, after the signs.
import { smallWorld } from '../tests/engine/helpers';
import { addMonths, addPlayer, advanceDay, advanceDays, applyCommand, dealsView, decisionsView, transferShares, holdersOf, newsView } from '../src/engine';
import { trueValuePerShare } from '../src/engine/valuation';
const w = smallWorld(655, 0.1);
advanceDays(w, addMonths(w.startDay, 12 * 65) - 40 - w.day);
const me = addPlayer(w, { firstName: 'A', lastName: 'B', sex: 'f', age: 30, start: 'large' });
const o = w.pack.params.model.long.overtaken; Object.assign(o, { hazardY: 1, hazardMax: 1 });
w.pack.params.model.bids.perYear = 12; // a bid a month, to see one
const cs = w.companyIds.map((id) => w.companies[id]!).filter((c) => !c.listed && c.stage !== 'idea' && c.stage !== 'seed');
w.pack.params.model.mna.ipoQuarterlyProbability = 0;
for (const c of cs) { c.foundedDay = w.day - 40 * 366; }
for (const c of cs) { const h = holdersOf(w, c.id)[0]!; transferShares(w, c.id, h.holderId, me, Math.floor(h.shares / 3)); }
console.log('mature private old', cs.length, 'listed old', w.companyIds.filter((id) => w.companies[id]!.listed).length);
while (w.day < addMonths(w.startDay, 12 * 65)) {
  if (w.day === addMonths(w.startDay, 12 * 65) - 1) for (const c of cs) { c.stage = 'mature'; c.maturity = 1; }

  if (w.day === addMonths(w.startDay, 12 * 65) - 1) { for (const b of Object.values(w.player!.bids)) console.log('before', b.companyId, 'bid', b.pricePerShare, 'worth', trueValuePerShare(w, w.companies[b.companyId]!)); }
  advanceDay(w);
}
for (const b of Object.values(w.player!.bids)) { const c = w.companies[b.companyId]!; const worth = trueValuePerShare(w, c); if (b.openedDay === w.day) { console.log('new today, signs', c.challenge !== undefined, b.companyId, 'bid', b.pricePerShare, 'worth', worth, 'accept ->', applyCommand(w, { c: 'acceptBid', bidId: b.id, shares: b.shares })); continue; } console.log('after', b.companyId, 'signs', c.challenge !== undefined, 'bid', b.pricePerShare, 'worth', worth, 'accept ->', applyCommand(w, { c: 'acceptBid', bidId: b.id, shares: b.shares })); }
