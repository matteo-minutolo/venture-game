import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { advanceDays, checkInvariants, deserialize, serialize, totalCash, ramp, headerView, whoIs, personView } from '../src/engine';
const files = process.argv.slice(2);
for (const f of files) {
  const buf = readFileSync(f); const text = f.endsWith('.json') ? buf.toString() : gunzipSync(buf).toString('utf8');
  const raw = JSON.parse(text); const w = deserialize(text);
  const L = w.pack.params.model.long;
  const t1 = serialize(w); const again = serialize(deserialize(serialize(deserialize(t1))));
  const mine = raw.news.filter((n: any) => n.concernsPlayer);
  const people = new Map<number, string>();
  for (const n of mine) { if (n.personId != null) people.set(n.personId, n.kind); }
  for (const n of mine) if (n.kind === 'playerTrade' && n.data.side === 'sell') { const b = mine.find((x: any) => x.kind === 'bidReceived' && x.companyId === n.companyId && x.data.pricePerShare === n.data.pricePerShare && n.day - x.day <= 14 && n.day >= x.day); if (b) people.set(b.data.buyerId, 'buyer'); }
  people.delete(raw.playerId);
  let living = 0, notMet = 0, dead = 0, noRecord = 0, funds = 0;
  for (const [id, why] of people) { const p = raw.persons[id]; if (!p) { funds++; continue; } if (p.deathDay === null) { living++; if (w.player!.met[id] === undefined) { notMet++; console.log('  not met', id, why); } } else { dead++; if (w.past[id] === undefined) { noRecord++; console.log('  no record', id, why); } } }
  // Living former CEOs of large companies of today
  let former = 0, untold = 0;
  for (const id of w.companyIds) { const c = w.companies[id]!; const ch = (raw.stories[id] ?? []).filter((s: any) => s.kind === 'ceo' && s.ref !== null); for (const s of ch) { if (s.ref === c.ceoId || raw.persons[s.ref]?.deathDay !== null) continue; if (!(c.listed || c.stage === 'mature')) continue; former++; if (!(w.careers[s.ref] ?? []).some((p) => p.companyId === id)) untold++; } }
  const sums = `${raw.persons ? Object.keys(raw.persons).length : 0} -> ${Object.keys(w.persons).length} + ${Object.keys(w.past).length}`;
  console.log(f.split('/').at(-1), 'age', ((raw.day - raw.startDay) / 365.25).toFixed(1), 'fromDay - day', L.fromDay! - w.day, 'ramp', L.ramp, L.marketsFade, 'push', L.room.push, 'cashMonths', L.money.cashMonths, 'notice', headerView(w, w.playerId!).newRules, '| reopened same', again === t1, '| people', people.size, 'living', living, 'not met', notMet, 'dead', dead, 'no record', noRecord, 'not persons', funds, '| former CEOs', former, 'untold', untold, '| persons', sums);
  let b = deserialize(t1); let same = true;
  for (let i = 0; i < 14; i++) { advanceDays(w, 97); advanceDays(b, 97); b = deserialize(serialize(b)); same &&= serialize(b) === serialize(w) && b.pack.params.model.long.fromDay === L.fromDay; }
  for (const id of people.keys()) if (raw.persons[id] && whoIs(w, id) === null) console.log('  forgotten two years on', id);
  for (const id of Object.keys(w.past).slice(0, 300)) personView(w, w.playerId!, Number(id));
  console.log('   two years on: same', same, 'cash', totalCash(w), 'problems', checkInvariants(w).length, 'ramp', ramp(w).toFixed(3));
}
