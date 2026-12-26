/** Sample characters being made, on which the five steps are built before the engine works them out: see ../samples.test.ts. */
import type { CharacterPreview, CreationProblem } from '../../../src/engine/creation';
import type { PlayerSetup } from '../../../src/engine/types';
import { LOOK, PLAYER } from '../../engine/helpers';

/** Anna Bruni, 35, of a family with a trade. */
export const SETUP: PlayerSetup = {
  ...PLAYER,
  character: { place: 4, look: LOOK, family: 'business', trade: 'finance', schooling: { level: 'degree', field: 'lead' }, traits: ['prudente', 'leale'] },
};

export const PREVIEW: CharacterPreview = {
  abilities: [
    { ability: 'lead', at: 2, upTo: 4 }, { ability: 'finance', at: 2.5, upTo: 4 }, { ability: 'operations', at: 1.5, upTo: 3 },
    { ability: 'commercial', at: 1.5, upTo: 3 }, { ability: 'product', at: 2, upTo: 3.5 },
  ],
  fameStars: 2, cash: 300_000_00, salaryM: 4_000_00, livingM: 4_000_00, contacts: 6, difficulty: 'normal', points: 45,
};

/** One of each. */
export const PROBLEMS: CreationProblem[] = [
  { why: 'name' }, { why: 'sex' }, { why: 'place' }, { why: 'look' }, { why: 'age', least: 18, most: 70 }, { why: 'tooYoung', level: 'top', minAge: 25 },
  { why: 'cannotPay', level: 'top', cost: 150_000_00, cash: 50_000_00 }, { why: 'trade' }, { why: 'howManyTraits', least: 2, most: 4 },
  { why: 'opposites', traits: ['prudente', 'temerario'] }, { why: 'trait', id: 'temprato' },
];
