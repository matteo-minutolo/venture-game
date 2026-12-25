/** Samples of a company led by the player, or where they have another post: see ../samples.test.ts. */
import { POWERS } from '../../../src/engine/types';
import type { PowerBlock } from '../../../src/engine/types';
import type { CompanyView } from '../../../src/engine/viewTypes';
import { COMPANY_FROM_INSIDE } from './company';

type Mandate = NonNullable<CompanyView['mandate']>;

const every = (block: PowerBlock | null) => Object.fromEntries(POWERS.map((power) => [power, block])) as Mandate;

/** Leads Alfa, which hires by itself and has asked them to look after its rounds; no profit to share, and it is too young to be listed. */
export const COMPANY_LED: CompanyView = {
  ...COMPANY_FROM_INSIDE,
  mandate: { ...every(null), dividend: 'noProfit', listing: 'notReady', course: 'cooldown' },
  delegation: { hiring: true, funding: false },
};

/** Its head of finance. */
export const COMPANY_AS_FINANCE: CompanyView = {
  ...COMPANY_FROM_INSIDE, mandate: { ...every('noPost'), round: null, dividend: null }, delegation: null,
};

/** Led by the player, and about to be overtaken: something is being done, and it does not look enough. */
export const COMPANY_ANSWERING: CompanyView = { ...COMPANY_LED, challengeAnswer: { effort: 1, outlook: 'poor' } };
