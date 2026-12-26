/** Samples of a company the player has founded, and of its logo: see ./founding.ts. */
import type { CompanyView, MarksView } from '../../../src/engine/viewTypes';
import type { SavedShape } from '../../../src/engine/types';
import { generateLogo } from '../../../src/logos/v2/generate';
import { saveLogo } from '../../../src/logos/v2/save';
import { position } from '../helpers';
import { COMPANY_LED } from './mandate';

const ALONE = COMPANY_LED.row!;

/** Alfa, an idea of the player's, who leads it and has all of it: this year nobody asks for its shares. */
export const COMPANY_FOUNDED: CompanyView = {
  ...COMPANY_LED,
  row: { ...ALONE, stage: 'idea', myStake: 1 },
  position: position({ shares: 100_000, cost: 30_000_00 }),
  founded: { close: 'now', mayChangeLogo: true, byIdea: true, interest: { idea: 'ordinary', expected: 'few', why: 'notYet' }, addMoney: { pricePerShare: 30, burnM: 6_000_00, costsAhead: Array.from({ length: 48 }, (_, i) => 6_000_00 * (i + 1)), cash: 60_000_00, block: null }, closeAsks: 'nobody', hire: { gives: 'pool', startsBoard: true }, pool: { shares: 10_000, stake: 0.1 } },
};

/** After a round, still a seed: a fifth is of investors, and closing it takes their vote. */
export const COMPANY_FOUNDED_WITH_OTHERS: CompanyView = {
  ...COMPANY_FOUNDED,
  row: { ...ALONE, stage: 'seed', myStake: 0.8 }, sharesOutstanding: 125_000,
  founded: { close: 'vote', closeAsks: 'payers', mayChangeLogo: true, hire: { gives: 'pool', startsBoard: false }, pool: { shares: 6_000, stake: 0.048 } },
};

/** Grown up, led by somebody else, with little left to the player: they may sell, and neither close it nor touch its logo. */
export const COMPANY_FOUNDED_LONG_AGO: CompanyView = {
  ...COMPANY_FOUNDED, mandate: null, deciders: null, roundTerms: null, payTerms: null, delegation: null,
  row: { ...ALONE, stage: 'growth', myStake: 0.08 }, sharesOutstanding: 1_250_000,
  position: position({ shares: 100_000, cost: 30_000_00 }),
  founded: { close: null, mayChangeLogo: false, hire: { gives: 'maybe', startsBoard: false }, pool: { shares: 0, stake: 0 } },
};

/** One that the editor can open again. */
export const PLAYER_LOGO: SavedShape = saveLogo(generateLogo(2027, 1, 'Alfa', 'software'));
/** Of the right shape, and still unreadable: the automatic logo shows. */
export const UNREADABLE_LOGO: SavedShape = [2, 'linea', 100, 'ff0000', [['y', 'nessuna.linea', 50, 50, 60, '0']]];

/** Alfa has the logo of the player, Beta one that nobody can read, Gamma its automatic one. */
export const MARKS_WITH_LOGOS: MarksView = {
  seed: 2027, sectors: ['software'], companies: [[20, 0, 'Alfa', PLAYER_LOGO], [30, 0, 'Beta', UNREADABLE_LOGO], [40, 0, 'Gamma']],
};
