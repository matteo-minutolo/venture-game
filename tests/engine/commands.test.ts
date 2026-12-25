import { expect, it } from 'vitest';
import { applyCommand } from '../../src/engine/commands';
import { applyCommand as fromPlayer } from '../../src/engine/player';
import type { Command } from '../../src/engine/types';
import { mkBoard, mkCompany, mkPerson, withPlayer } from './helpers';

it('is one function, wherever it is taken from', () => {
  expect(fromPlayer).toBe(applyCommand);
});

// Each leaves this list with the task that brings it (Task 7).
it('refuses what a Chair will be able to do, and changes nothing', () => {
  const w = withPlayer('large');
  const player = w.playerId!;
  const c = mkCompany(w);
  mkBoard(w, c, [player, mkPerson(w).id, mkPerson(w).id]);
  const before = JSON.stringify(w);
  const commands: Command[] = [
    { c: 'standForChair', companyId: c.id },
    { c: 'leaveSeat', companyId: c.id, what: 'seat' },
    { c: 'leaveSeat', companyId: c.id, what: 'chair' },
    { c: 'deferItem', motionId: 1 },
    { c: 'orderItems', companyId: c.id, motionIds: [] },
  ];
  for (const command of commands) expect(applyCommand(w, command)).toEqual({ ok: false, error: 'notAllowed' });
  expect(JSON.stringify(w)).toBe(before);
});
