/**
 * Which company the player of the tests in the browser will see fail: the same
 * seed gives the same world, so it is enough to run it here first.
 */
import { execFileSync } from 'node:child_process';
import { PLAYER, SEED } from './helpers';

/** Private, with somebody to make an offer to, and alive for at least a month. */
const FIND = `
import { rawFittizioIt } from './src/datapacks/fittizio-it/index.ts';
import { addPlayer, advanceDay, companyView, createWorld, loadDataPack } from './src/engine/index.ts';
const w = createWorld(loadDataPack(rawFittizioIt), { seed: ${SEED} });
const player = addPlayer(w, { ...${JSON.stringify(PLAYER)}, start: 'medium' });
for (let i = 0; i < 31; i++) advanceDay(w);
const names = new Map(w.companyIds
  .filter((id) => companyView(w, player, id).position.sellers.length > 0)
  .map((id) => [id, w.companies[id].name]));
for (;;) {
  advanceDay(w);
  const ended = Object.values(w.tombstones).find((t) => names.has(t.id));
  if (ended !== undefined) { process.stdout.write(ended.name); break; }
}`;

export function nextToFail(): string {
  return execFileSync('npx', ['tsx', '--input-type=module', '-e', FIND], { encoding: 'utf8' }).trim();
}
