import { smallWorld, PLAYER } from '../tests/engine/helpers';
import * as e from '../src/engine';
const w = smallWorld(709, 0.08); e.addPlayer(w, { ...PLAYER, start: 'large' }); 
e.advanceDays(w, e.addMonths(w.startDay, 12 * 60) + 9 - w.day);
const c = w.companyIds.map((id) => w.companies[id]!).find((x) => x.challenge)!; const id = w.pack.sectors[0]!.id;
const raw = e.serialize(w);
const tries: [string, (r: any) => void][] = [
  ...['sinceDay', 'fallsOn', 'endsOn', 'keep', 'answer', 'fallen'].flatMap((k) => [null, 'x', -1e9, 1e12].map((v) => [`${k}=${v}`, (r: any) => { r.companies[c.id].challenge[k] = v; }] as [string, (r: any) => void])),
  ...[null, 'x', -5, -1e6, 1e12].map((v) => [`sold=${v}`, (r: any) => { r.markets[id].sold = v; }] as [string, (r: any) => void]), ['sold gone', (r) => { delete r.markets[id].sold; }],
  ['foreseen gone', (r) => { delete r.pack.params.model.long.room.foreseen; }], ['foreseen=null', (r) => { r.pack.params.model.long.room.foreseen = null; }],
];
for (const [name, f] of tries) { const r = JSON.parse(raw); f(r); let out; try { const o = e.deserialize(JSON.stringify(r)); out = 'opens'; try { e.advanceDays(o, 900); out += ', 900 days: ' + e.checkInvariants(o).slice(0, 1) + ' save ' + (() => { try { e.deserialize(e.serialize(o)); return 'ok'; } catch { return 'REFUSED'; } })(); } catch (x) { out += ' THEN CRASH ' + String(x).slice(0, 90); } } catch (x) { out = 'refused'; } console.log(name, out); }
// Every view: does anything hidden come out?
const me = w.playerId!; const views = [e.headerView(w, me), e.sectorsView(w), e.companiesView(w, me, {}, { by: 'valuation', dir: 'desc' }, 0, 1e9), ...w.companyIds.map((x) => e.companyView(w, me, x)), e.newsView(w, me, 0, 1e9, false), e.portfolioView(w, me), e.dealsView(w, me), e.decisionsView(w, me)];
const t = JSON.stringify(views); console.log('views', t.length, ['"sold"', 'fallsOn', 'endsOn', '"keep"', '"answer"', 'fallen', 'foreseen', '"challenge"', '"sinceDay"', 'NaN'].filter((k) => t.includes(k)));
