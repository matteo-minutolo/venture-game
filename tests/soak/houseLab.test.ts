import { expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { advanceDay, createWorld, loadDataPack } from '../../src/engine';
import { lab } from '../../src/engine/houses';
import { game } from './games';
import { soakSeeds } from './players';
import { alone } from './family';
import { BEGINNINGS, climbs, rises } from './houseTricks';
const VARIANTS = [[0.005, 0.005, 10, 0.1], [0.005, 0.0025, 10, 0.1], [0.005, 0.001, 10, 0.1], [0.005, 0.0025, 15, 0.1], [0.0025, 0.0025, 10, 0.1], [0.005, 0.0025, 10, 0.01]] as const;
it.each(VARIANTS)('lab %s %s %s %s', (rise, keep, years, votes) => {
  const name = `${rise}/${keep}/${years}/${votes}`;
  const all = soakSeeds(8).flatMap((seed) => game(`lab ${name}, seed ${seed}`, () => {
    Object.assign(lab, { rise, keep, votes });
    const raw = structuredClone(rawFittizioIt); raw.params.houses.fall.years = years;
    const w = createWorld(loadDataPack(raw), { seed }), now = () => new Set(Object.keys(w.houses)); const first = now(); let before = first, rose = 0, fell = 0; const out: string[] = [];
    for (let y = 1; y <= 40; y++) { for (let d = 0; d < 365; d++) advanceDay(w); const n = now(); rose += [...n].filter((x) => !before.has(x)).length; fell += [...before].filter((x) => !n.has(x)).length; before = n;
      if (y % 10 === 0) out.push(`${y}:${n.size} +${rose} -${fell} primi ${[...first].filter((x) => n.has(x)).length} a${w.houseTies.filter((t) => t.kind === 'alliance').length} l${w.houseTies.filter((t) => t.kind === 'feud').length}`); }
    return out.join(' | ');
  }) ?? []);
  if (all.length > 0) console.log(`LAB ${name}\n${all.join('\n')}`);
  expect(1).toBe(1);
}, 6_000_000);
it.each([[0.005, 'from nothing'], [0.0025, 'from nothing'], [0.005, 'the richest there is']] as const)('lab climbs %s %s', (rise, from) => {
  const life: typeof climbs = (seed, cash) => { Object.assign(lab, { rise, keep: 0.0025, votes: 0.1 }); return climbs(seed, cash); };
  rises(`climbs ${rise}, ${from}`, alone(life), BEGINNINGS[from], soakSeeds(12), 60);
}, 6_000_000);
