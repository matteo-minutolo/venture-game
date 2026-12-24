// A player who controls companies: ends a giant and holds its rivals; and an offer agreed before the signs.
import { smallWorld, PLAYER, mkFund } from '../tests/engine/helpers';
import * as e from '../src/engine';
import { endCompany } from '../src/engine/lifecycle';
import { openMotion } from '../src/engine/governance';
import { trueValuation, trueValuePerShare } from '../src/engine/valuation';
import { stepChallengesMonth } from '../src/engine/challenges';
const w = smallWorld(703, 0.2); e.advanceDays(w, e.addMonths(w.startDay, 12 * 63) + 19 - w.day);
const bySector = (id: string) => w.companyIds.map((x) => w.companies[x]!).filter((c) => c.sectorId === id).sort((a, b) => b.marketShare - a.marketShare);
for (const { id } of w.pack.sectors) {
  const v = e.deserialize(e.serialize(w)), n = e.deserialize(e.serialize(w)); const [g, ...rest] = bySector(id); const riv = rest.filter((c) => c.listed && c.stage === 'mature').slice(0, 8).map((c) => c.id);
  if (!g || riv.length === 0) continue;
  endCompany(v, g.id, 'liquidated'); for (const x of [v, n]) e.advanceDays(x, 20);
  const cap = (x: typeof w) => riv.reduce((s, r) => s + (x.companies[r] ? e.marketValue(x, x.companies[r]!) : 0), 0);
  const gv = trueValuation(w, g), cash = e.balance(w, g.id);
  console.log(id, 'giant share', g.marketShare.toFixed(3), 'sold', w.markets[id]!.sold!.toFixed(3), 'its rivals', (cap(n) / 1e14).toFixed(2), 'tn; gain', (cap(v) / cap(n)).toFixed(2), 'x =', ((cap(v) - cap(n)) / gv).toFixed(2), 'of the giant, which loses', ((gv - cash) / gv).toFixed(2));
}
