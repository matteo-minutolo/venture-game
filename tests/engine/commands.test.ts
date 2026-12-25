import { expect, it } from 'vitest';
import { applyCommand } from '../../src/engine/commands';
import { applyCommand as fromPlayer } from '../../src/engine/player';

it('is one function, wherever it is taken from', () => {
  expect(fromPlayer).toBe(applyCommand);
});
