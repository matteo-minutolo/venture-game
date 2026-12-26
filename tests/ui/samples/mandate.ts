/** Samples of a company led by the player, or where they have another post: see ../samples.test.ts. */
import { POWERS } from '../../../src/engine/types';
import type { PowerBlock } from '../../../src/engine/types';
import type { CompanyView } from '../../../src/engine/viewTypes';
import { governance } from '../helpers';
import { COMPANY_FROM_INSIDE } from './company';

type Mandate = NonNullable<CompanyView['mandate']>;

const every = (block: PowerBlock | null) => Object.fromEntries(POWERS.map((power) => [power, block])) as Mandate;

/** Where a board sits. */
const DECIDERS: NonNullable<CompanyView['deciders']> = {
  hire: 'leader', dismiss: 'leader', delegate: 'leader', course: 'board', round: 'board', dividend: 'board', purchase: 'board', ownPay: 'board',
  seekSale: 'shareholders', listing: 'shareholders',
};
const ROUND_TERMS: CompanyView['roundTerms'] = {
  estimate: 10_00, isUrgent: false, minPrice: 8_00, maxPrice: 16_00, minTarget: 50_000_00, maxTarget: 1_000_000_00,
  usual: { target: 400_000_00, months: 20, restDays: 90 },
};

/** Leads Alfa, which hires by itself and has asked them to look after its rounds; no profit to share, and it is too young to be listed. */
export const COMPANY_LED: CompanyView = {
  ...COMPANY_FROM_INSIDE,
  mandate: { ...every(null), dividend: 'noProfit', listing: 'notReady', course: 'cooldown' },
  deciders: DECIDERS, roundTerms: ROUND_TERMS, payTerms: { usual: 14_000_00, min: 7_000_00, max: 17_500_00 },
  delegation: { hiring: true, funding: false },
};

/** Its head of finance. */
export const COMPANY_AS_FINANCE: CompanyView = {
  ...COMPANY_FROM_INSIDE, mandate: { ...every('noPost'), round: null, dividend: null }, deciders: DECIDERS,
  roundTerms: ROUND_TERMS, delegation: null,
};

const { finance, commercial } = governance().execs;
/** Led by the player, and about to be overtaken: something is being done, and it does not look enough. Who works there does well. */
export const COMPANY_ANSWERING: CompanyView = {
  ...COMPANY_LED, challengeAnswer: { effort: 1, outlook: 'poor' },
  governance: { ...COMPANY_LED.governance!, execs: { ...COMPANY_LED.governance!.execs, finance: { ...finance!, noCause: true }, commercial: { ...commercial!, noCause: true } } },
};
