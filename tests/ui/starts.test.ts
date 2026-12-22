import { expect, test } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import { addPlayer } from '../../src/engine/player';
import { AGE, START_OPTIONS } from '../../src/worker/starts';
import { PLAYER, mkWorld } from '../engine/helpers';

test('the starts shown before a game are those of the loaded data pack', () => {
  const { starts, lifestyles } = loadDataPack(rawFittizioIt).params;
  expect(START_OPTIONS.map((o) => o.start)).toEqual(Object.keys(starts));
  for (const { start, cash, salaryM, livingM } of START_OPTIONS) {
    const s = starts[start];
    expect({ cash, salaryM, livingM }).toEqual({
      cash: s.cash, salaryM: s.salary, livingM: lifestyles[s.lifestyle],
    });
  }
});

test('the ages the form accepts are those the engine accepts', () => {
  const start = (age: number) => () => addPlayer(mkWorld(1), { ...PLAYER, age });
  expect(start(AGE.min)).not.toThrow();
  expect(start(AGE.max)).not.toThrow();
  expect(start(AGE.min - 1)).toThrow(RangeError);
  expect(start(AGE.max + 1)).toThrow(RangeError);
});
