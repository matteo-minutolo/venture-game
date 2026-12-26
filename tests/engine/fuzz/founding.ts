/**
 * The player as a founder: now and then a company of their own, led by them or by somebody who asks for shares, with a part kept
 * for its executives and with or without a logo; logos changed and taken away, and in the end the company closed, at once or by a vote.
 */
import { closingOf, leadersFor, mayChangeLogo, minCapital } from '../../../src/engine/founding';
import type { Command, World } from '../../../src/engine/types';

/** Few enough to fit beside everything else the player does. */
const MOST_AT_ONCE = 3;

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  const player = w.playerId!;
  const alive = Object.keys(w.player!.founded ?? {}).map(Number).filter((id) => w.companies[id] !== undefined);
  if (alive.length < MOST_AT_ONCE && u(801) < 0.05) {
    const { id: sectorId } = w.pack.sectors[Math.floor(u(802) * w.pack.sectors.length)]!;
    const leaders = leadersFor(w, player, sectorId);
    const lead = u(803) < 0.5 ? leaders[Math.floor(u(804) * leaders.length)] ?? null : null;
    const least = minCapital(w, sectorId);
    run({
      c: 'foundCompany', sectorId, name: `Bottega ${w.day}`, capital: least + Math.floor(u(805) * 5 * least), lead,
      poolPermille: Math.floor(u(806) * 250), logo: u(807) < 0.5 ? [2, 'linea', 100, 'ff0000', [['c', 50, 50, [1, 2]]]] : null,
    });
  }
  for (const id of alive) {
    const c = w.companies[id];
    if (c === undefined) continue;
    if (u(id, 811) < 0.02) run({ c: 'setLogo', companyId: id, logo: mayChangeLogo(w, player, c) && u(id, 812) < 0.5 ? null : [2, 'linea', 90, '00ff00', []] });
    if (u(id, 814) < 0.03) run({ c: 'addOwnMoney', companyId: id, amount: Math.floor(u(id, 815) * 100_000_00) });
    const closing = closingOf(w, player, c);
    // All theirs only until somebody is hired or comes in: more often then, or it would hardly happen.
    if (u(id, 813) >= (closing === 'now' ? 0.25 : 0.006)) continue;
    if (closing === 'vote') run({ c: 'proposeMotion', companyId: id, kind: 'liquidation' });
    else run({ c: 'closeCompany', companyId: id });
  }
}
