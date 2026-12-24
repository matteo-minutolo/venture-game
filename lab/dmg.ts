import { smallWorld } from '../tests/engine/helpers';
import { advanceDays, checkInvariants, deserialize, serialize } from '../src/engine';
const w = smallWorld(709, 0.05);
const { long } = w.pack.params.model;
w.pack.params.model.long = { ...long, ramp: [0, 1], overtaken: { ...long.overtaken, hazardY: 0.5, hazardMax: 0.5 } };
advanceDays(w, 365 * 12 + 20);
const c = w.companyIds.map((id) => w.companies[id]!).find((x) => x.challenge )!;
for (const bad of [{ keep: NaN }, { fallsOn: NaN }, { endsOn: NaN }, { answer: NaN }, null, 'x', {}]) {
  const v = structuredClone(w); const d = v.companies[c.id]!;
  (d as any).challenge = bad !== null && typeof bad === 'object' && Object.keys(bad).length ? { ...d.challenge!, ...bad } : bad;
  let r = `invariants ${checkInvariants(v).length}`;
  try { const o = deserialize(serialize(v)); r += ' opens'; advanceDays(o, 800); r += `, after 800 days: ${checkInvariants(o).slice(0, 1)} quality ${o.companies[c.id]?.quality} price ${o.companies[c.id]?.price} ${JSON.stringify(o.companies[c.id]?.challenge)}`; } catch (e) { r += ' -> ' + String(e).slice(0, 160); }
  console.log(JSON.stringify(bad), bad && typeof bad === 'object' ? Object.keys(bad) : '', r);
}
