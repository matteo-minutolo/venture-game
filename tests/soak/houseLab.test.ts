import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDay, createWorld, loadDataPack } from '../../src/engine';
import { isOfWeight, lab } from '../../src/engine/houses';
import { game } from './games';
import { soakSeeds } from './players';
import { alone } from './family';
import { BEGINNINGS, climbs, rises } from './houseTricks';
const VARIANTS = { 'one,10': ['one', 10], 'one,20': ['one', 20], 'sum,10': ['sum', 10], 'sum,15': ['sum', 15], 'grown,10': ['grown', 10] } as const;
it.each(Object.keys(VARIANTS) as (keyof typeof VARIANTS)[])('lab %s', (name) => {
  const [keep, years] = VARIANTS[name], Y = name === 'one,10' ? 100 : 40;
  const all = soakSeeds(6).flatMap((seed) => game(`lab ${name}, seed ${seed}`, () => {
    lab.keep = keep;
    const raw = structuredClone(rawFittizioIt); raw.params.houses.fall.years = years;
    const w = createWorld(loadDataPack(raw), { seed }), now = () => new Set(Object.keys(w.houses)); const first = now(); let before = first, rose = 0, fell = 0; const out: string[] = [];
    for (let y = 1; y <= Y; y++) { for (let d = 0; d < 365; d++) advanceDay(w); const n = now(); rose += [...n].filter((x) => !before.has(x)).length; fell += [...before].filter((x) => !n.has(x)).length; before = n;
      if (y % 10 === 0) out.push(`${y}:${n.size} +${rose} -${fell} primi ${[...first].filter((x) => n.has(x)).length} spegne ${Object.values(w.houses).filter((h) => h.fadingSince !== undefined).length} pesano ${w.companyIds.filter((id) => w.companies[id]!.holding === undefined && isOfWeight(w, w.companies[id]!)).length} a${w.houseTies.filter((t) => t.kind === 'alliance').length} l${w.houseTies.filter((t) => t.kind === 'feud').length}`); }
    return out.join(' | ');
  }) ?? []);
  lab.keep = 'one';
  if (all.length > 0) console.log(`LAB ${name}\n${all.join('\n')}`);
  expect(1).toBe(1);
}, 6_000_000);
it.each(['from nothing', 'the richest there is'] as const)('lab climbs %s', (from) => {
  rises(`climbs, ${from}`, alone(climbs), BEGINNINGS[from], soakSeeds(12), 60);
}, 6_000_000);
