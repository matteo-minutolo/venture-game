/** Samples of offers, applications and posts to ask for: see ../samples.test.ts. */
import type { ApplicationView, CareerView, JobOfferView, JobPreviewView, OpenPostView, PostPreviewView } from '../../../src/engine/viewTypes';
import type { TickNotice } from '../../../src/worker/protocol';
import { CAREER } from './career';

/** The head of finance of Delta, for who already has 15 points of attention taken. */
export const PREVIEW: JobPreviewView = { attention: 40, after: 55, limit: 100, focus: 1, focusAfter: 1, salaryLost: 3_000_00 };
/** One post too many for who already has 55 points taken: what they do would be worth less. */
export const PREVIEW_TOO_MUCH: JobPreviewView = { attention: 70, after: 125, limit: 100, focus: 1, focusAfter: 0.8, salaryLost: 0 };

/** The same post looked at by itself, before asking for it. */
export const POST_PREVIEW: PostPreviewView = { ...PREVIEW, payM: 6_000_00, netM: 4_440_00, block: null, limits: null, rivals: null, money: null };

export const OFFER: JobOfferView = {
  id: 900, companyId: 50, companyName: 'Delta', kind: 'cLevel', area: 'finance', payM: 6_000_00, netM: 4_440_00, sharesPart: 0.005, sharesLockedUntilIso: '2031-02-03',
  why: 'vacant', expiresIso: '2030-02-15', daysLeft: 12, preview: PREVIEW,
  sectorId: 'software', stage: 'growth', listed: false, limits: null, rivals: null, money: null,
};
/** Whoever leads Omega has been voted out, and stays until the player has answered. For who has 15 points taken, as all of these. */
export const OFFER_TO_LEAD: JobOfferView = {
  ...OFFER, id: 901, companyId: 60, companyName: 'Omega', kind: 'ceo', area: null, payM: 14_000_00, netM: 10_360_00, sharesPart: 0, sharesLockedUntilIso: null,
  why: 'dismissed', expiresIso: '2030-02-05', daysLeft: 2, preview: { attention: 70, after: 85, limit: 100, focus: 1, focusAfter: 1, salaryLost: 3_000_00 },
  stage: 'mature', listed: true, limits: 'window', rivals: 3, money: null,
};
export const OFFER_OF_SEAT: JobOfferView = {
  ...OFFER, id: 902, companyId: 70, companyName: 'Sigma', kind: 'director', area: null, payM: 400_00, netM: 296_00, sharesPart: 0, sharesLockedUntilIso: null,
  preview: { attention: 5, after: 20, limit: 100, focus: 1, focusAfter: 1, salaryLost: 0 },
};

/** One that waits for its answer, one for whoever leads the company to go, one that was refused. */
export const APPLICATIONS: ApplicationView[] = [
  {
    id: 910, companyId: 50, companyName: 'Delta', kind: 'cLevel', area: 'product', sinceIso: '2030-02-01', answersIso: '2030-02-12', refused: null, rivals: 2, money: null,
  },
  { id: 911, companyId: 80, companyName: 'Kappa', kind: 'ceo', area: null, sinceIso: '2030-01-10', answersIso: null, refused: null, rivals: null, money: null },
  {
    id: 912, companyId: 90, companyName: 'Lambda', kind: 'director', area: null, sinceIso: '2029-12-01', answersIso: '2029-12-15',
    refused: { why: 'betterCandidate', againIso: '2030-12-15' }, rivals: null, money: null,
  },
];

/** Anna Bruni with three offers, one about to expire, and what she has asked for. */
export const CAREER_WITH_OFFERS: CareerView = {
  ...CAREER, offers: [OFFER_TO_LEAD, OFFER, OFFER_OF_SEAT], applications: APPLICATIONS, warnings: ['offerExpiring'],
};

/** Paid for two posts, and with more to do than anybody can: no salary of the game any more. */
export const CAREER_PAID: CareerView = {
  ...CAREER,
  posts: [
    {
      companyId: 50, companyName: 'Delta', kind: 'ceo', area: null, sinceIso: '2029-01-01', attention: 80, payM: 14_000_00,
      resign: {
        fameLost: 0.2, leftEarly: false, inCrisis: true, sharesBack: 0,
        trades: { block: { why: 'quarter', left: true, dayIso: '2030-04-01', dayIs: 'exact' }, open: null },
      },
    },
    {
      companyId: 20, companyName: 'Alfa', kind: 'cLevel', area: 'finance', sinceIso: '2028-04-01', attention: 40, payM: 6_000_00,
      resign: { fameLost: 0, leftEarly: false, inCrisis: false, sharesBack: 0, trades: { block: null, open: null } },
    },
  ],
  attention: 120, focus: 0.83, salaryM: { gross: 20_000_00, net: 14_800_00, generic: null }, warnings: ['overloaded'],
};

export const OPEN_POSTS: OpenPostView[] = [
  {
    companyId: 50, companyName: 'Delta', kind: 'cLevel', area: 'product', sectorId: 'software', stage: 'growth', listed: false, payM: 6_000_00,
    netM: 4_440_00, block: 'pending', rivals: null, money: null,
  },
  {
    companyId: 95, companyName: 'Tau', kind: 'director', area: null, sectorId: 'software', stage: 'mature', listed: true, payM: 400_00,
    netM: 296_00, block: null, rivals: null, money: null,
  },
];

export const JOB_NOTICES: TickNotice[] = [
  { kind: 'jobOffer', stops: true, offers: [{ offerId: 900, companyId: 50, companyName: 'Delta', post: 'cLevel', area: 'finance' }] },
  { kind: 'postLost', posts: [{ companyId: 20, companyName: 'Alfa', post: 'ceo', area: null, how: 'dismissed', why: null }] },
  {
    kind: 'applicationAnswered',
    answers: [{ companyId: 90, companyName: 'Lambda', post: 'director', area: null, outcome: 'refused', why: 'betterCandidate' }],
  },
  { kind: 'overload', focus: 0.83 },
];
