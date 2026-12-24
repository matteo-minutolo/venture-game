// Real old saves: open, save, open again; mid-ramp; what is met.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { advanceDays, checkInvariants, deserialize, serialize, totalCash, ramp, headerView, personView, personsView } from '../src/engine';
for (const f of ['v1-eaf46b6', 'v2-7c29552', 'v4-5237c85', 'v5-f7bf1d2', 'v6-f0413f1']) {
  const raw = JSON.parse(gunzipSync(readFileSync(`tests/fixtures/${f}.vgsave`)).toString('utf8'));
  const w = deserialize(JSON.stringify(raw));
  const L = () => w.pack.params.model.long;
  const from = L().fromDay, t1 = serialize(w), w2 = deserialize(t1), t2 = serialize(w2), w3 = deserialize(t2);
  const same = JSON.stringify(w) === JSON.stringify(w3);
  const rules = headerView(w, w.playerId ?? 0).newRules;
  // Opened, played two years, saved, opened, twice
  let a = w, b = deserialize(t1); const seen: number[] = [];
  for (let i = 0; i < 3; i++) { advanceDays(a, 700); advanceDays(b, 700); b = deserialize(serialize(b)); seen.push(b.pack.params.model.long.fromDay!); }
  const met = Object.keys(w.player!.met).length;
  const named = new Set(raw.news.filter((n: any) => n.concernsPlayer && n.personId != null).map((n: any) => n.personId));
  const lost = [...named].filter((id: any) => id !== raw.playerId && raw.persons[id]?.deathDay == null && w2.player!.met[id as number] === undefined);
  const dead = [...named].filter((id: any) => raw.persons[id]?.deathDay != null && w2.past[id as number] === undefined);
  console.log(f, 'start', raw.startDay, 'day', raw.day, 'from', from, L().ramp, 'stable', same, 'notice', rules, 'from later', seen, 'continuous = resumed', JSON.stringify(a) === JSON.stringify(b), 'ramp', ramp(a).toFixed(3), 'cash', totalCash(a), checkInvariants(a).length, 'met', met, 'named', named.size, 'living named not met', lost.length, 'dead named without record', dead.length, 'careers', Object.keys(w2.careers).length);
}
