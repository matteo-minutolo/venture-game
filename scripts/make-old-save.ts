/**
 * Makes a save with the engine of another checkout, for the fixtures of the published
 * versions: `npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.vgsave> [names | <older.vgsave>]`.
 * A year and a bit of a small world, with a player who holds listed shares; the file
 * has the format of `src/storage/file.ts`. With `names`, some of the world is called as in a file
 * of the player's: names made up here, for no real one may be in a fixture. With an older save, it is that game,
 * opened by the engine of the checkout and played for a month more, whose player has come to chair a listed company
 * and may not trade its shares. Fixtures are made this way, never by hand.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const [checkout, out, more] = process.argv.slice(2);
if (checkout === undefined || out === undefined) {
  console.error('usage: npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.vgsave> [names | <older.vgsave>]');
  process.exit(1);
}

const from = (path: string) => import(pathToFileURL(resolve(checkout, path)).href);
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine of another version has no type here */
const engine: any = await from('src/engine/index.ts');
const { rawFittizioIt }: any = await from('src/datapacks/fittizio-it/index.ts');

function newGame(): any {
  const w = engine.createWorld(engine.loadDataPack(rawFittizioIt), { seed: 77, scale: 0.05 });
  if (more === 'names') {
    const numbers = Array.from({ length: 12 }, (_, n) => n);
    engine.overlayIdentities(w, {
      packId: 'mondo-di-prova', title: 'Mondo di prova',
      companies: numbers.map((n) => ({
        id: `zorb-${n}`, name: `Zorblax ${n} S.p.A.`, shortName: `Zorblax ${n}`, sectorId: null, city: 'Vattelapesca',
        logo: n % 2 === 0 ? `logos/zorb-${n}.png` : null,
      })),
      people: numbers.map((n) => ({
        id: `quix-${n}`, firstName: `Quixo${n}`, lastName: `Brambazza${n}`, sex: null, roles: [{ companyId: `zorb-${n}`, kind: 'ceo' }],
      })),
    });
  }
  engine.addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
  const companyId = w.companyIds.find((id: number) => w.companies[id].listed);
  if (companyId === undefined) throw new Error('no listed company to buy shares of');
  const bought = engine.applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares: 100 });
  if (!bought.ok) throw new Error(`the player could not buy: ${bought.error}`);
  engine.advanceDays(w, 400);
  return w;
}

/** That game, a month on, with its player in the chair of the first listed company with a board they can come to have. */
async function chaired(older: string): Promise<any> {
  const { onPlayerPurchase }: any = await from('src/engine/playerBooks.ts');
  const { mayTrade }: any = await from('src/engine/inside.ts');
  const w = engine.deserialize(gunzipSync(readFileSync(older)).toString('utf8'));
  const c = w.companyIds.map((id: number) => w.companies[id]).find((x: any) => x.listed && x.board !== null && x.pendingMotionIds.length === 0);
  if (c === undefined) throw new Error('no listed company with a board to chair');
  let missing = Math.ceil(c.sharesOutstanding * 0.6) - (c.shares[w.playerId] ?? 0);
  for (const { holderId, shares } of engine.holdersOf(w, c.id)) {
    if (holderId === w.playerId || missing <= 0) continue;
    engine.transferShares(w, c.id, holderId, w.playerId, Math.min(missing, shares));
    missing -= shares;
  }
  engine.syncBoard(w, c);
  onPlayerPurchase(w, w.playerId, c.id, 100_000_00);
  if (!engine.setChair(w, c, w.playerId)) throw new Error('the player could not take the chair');
  engine.advanceDays(w, 30);
  if (c.board.chairId !== w.playerId || mayTrade(w, w.playerId, c).ok) throw new Error('no Chair, or one free to trade');
  return w;
}

const w = more === undefined || more === 'names' ? newGame() : await chaired(more);
/* eslint-enable @typescript-eslint/no-explicit-any */

const text: string = engine.serialize(w);
writeFileSync(out, gzipSync(text));
console.log(`version ${JSON.parse(text).version}, day ${w.day}, ${w.companyIds.length} companies -> ${out}`);
