/** How a player can start, for the interface to show before there is a world to ask. */
import { lifestyles, starts } from '../datapacks/fittizio-it/params.json';
import type { Cents, PlayerSetup } from '../engine/types';

export interface StartOption {
  start: PlayerSetup['start'];
  cash: Cents;
  salaryM: Cents;
  livingM: Cents;
}

/** Of a player at the start; the engine refuses any other. */
export const AGE = { min: 18, max: 70 };

/** Poorest first. */
export const START_OPTIONS: StartOption[] = (['modest', 'medium', 'large'] as const).map((start) => ({
  start,
  cash: starts[start].cash,
  salaryM: starts[start].salary,
  livingM: lifestyles[starts[start].lifestyle]!,
}));
