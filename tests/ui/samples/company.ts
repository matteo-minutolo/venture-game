/** Sample companies as whoever has a post there sees them: see ../samples.test.ts. */
import type { CompanyView, InsidePicture } from '../../../src/engine/viewTypes';
import { companyView, governance } from '../helpers';

/** A good product that sells little because nobody sells it well, and that the public has not noticed. */
export const INSIDE: InsidePicture = {
  quality: { low: 3.5, high: 4.5 }, outlook: 'up', brake: 'commercial', opinion: 'below',
};

/** Alfa, private, for one of its directors. */
export const COMPANY_FROM_INSIDE: CompanyView = companyView({
  access: 'insider', governance: governance(), inside: INSIDE,
});

/** The same if it were listed, outside the days in which they may trade. */
export const COMPANY_BLOCKED: CompanyView = companyView({
  access: 'insider', governance: governance(), inside: { ...INSIDE, opinion: null }, price: 12_50,
  tradingBlock: { why: 'quarter', left: false, dayIso: '2027-04-01', dayIs: 'earliest' },
  ifSeatLeft: { block: { why: 'quarter', left: true, dayIso: '2027-04-01', dayIs: 'exact' }, open: null },
});

/** Everybody can see that it may be overtaken: nobody can say until when the block lasts. */
export const COMPANY_BLOCKED_AT_RISK: CompanyView = { ...COMPANY_BLOCKED, tradingBlock: { why: 'atRisk', left: false, dayIso: null, dayIs: null } };

/** Its board is deciding something: that too has no day anybody can count on. */
export const COMPANY_BLOCKED_BY_ITEM: CompanyView = { ...COMPANY_BLOCKED, tradingBlock: { why: 'item', left: false, dayIso: null, dayIs: null } };
