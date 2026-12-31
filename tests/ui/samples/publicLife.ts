/** Samples of public life, true to the contract (viewTypes.ts), see ../samples.test.ts for the first. */
import type { Command, Id } from '../../../src/engine/types';
import type { FaceDealView, PopularPage, PopularRow, PublicLifeView, SoughtView, TalksView } from '../../../src/engine/viewTypes';
import type { CompanyFacesView, FaceOfferView, PopularityMove } from '../../../src/engine/viewTypes';

export const ME = { id: 1, name: 'Anna Bruni', fameStars: 2.5 };

/** The numbers of the data pack, for somebody of two stars. */
const CHOICES: PublicLifeView['choices'] = [
  { presence: 'reserved', attention: 0, attentionPaid: 0, costM: 0 },
  { presence: 'normal', attention: 4, attentionPaid: 1, costM: 500_00 },
  { presence: 'bold', attention: 10, attentionPaid: 3, costM: 500_00 },
];

/** Nobody has asked for anything yet: where every game begins, those begun before too. */
export const PRIVATE_LIFE: PublicLifeView = {
  isOpen: true, popularity: 1, followers: 0, years: [], presence: 'reserved', care: 'self', changesIso: null, choices: CHOICES, belief: 'high', deals: [], earned: 0,
  moves: [], towards: { reserved: 0, normal: 2_500, bold: 5_000 }, restMonths: 6, offers: [], listening: [], listensIso: null, clients: null, hasHadOffers: false, talk: null,
};
export const NO_PUBLIC_LIFE: PublicLifeView = { ...PRIVATE_LIFE, isOpen: false, popularity: 0 };

const deal = (companyId: Id, companyName: string, sectorId: string, feeM: number, change: Partial<FaceDealView> = {}): FaceDealView =>
  ({ companyId, companyName, sectorId, person: ME, feeM, paid: 7 * feeM, sinceIso: '2030-08-04', untilIso: '2031-08-04', renews: false, isRepriced: true, ...change });

const YEARS_ON = {
  isOpen: true, popularity: 2.5, followers: 148_000,
  years: [
    { iso: '2026-01-01', popularity: 0.5, followers: 1_200 }, { iso: '2027-01-01', popularity: 1, followers: 6_400 }, { iso: '2028-01-01', popularity: 1.5, followers: 21_000 },
    { iso: '2029-01-01', popularity: 2, followers: 58_000 }, { iso: '2030-01-01', popularity: 2.5, followers: 97_000 }, { iso: '2031-01-01', popularity: 2.5, followers: 139_000 },
  ],
  presence: 'normal' as const, care: 'self' as const, changesIso: null, choices: CHOICES, belief: 'fair' as const,
  deals: [deal(90, 'Sarvuna Moda', 'moda', 2_400_00), deal(91, 'Fornace Lieta', 'alimentare', 1_150_00, { paid: 2_300_00, sinceIso: '2031-01-10', untilIso: '2032-01-10', renews: true })],
  earned: 52_300_00,
};

const offer = (companyId: Id, companyName: string, sectorId: string, payM: number, change: Partial<FaceOfferView> = {}): FaceOfferView =>
  ({ companyId, companyName, sectorId, payM, years: 1, untilIso: '2031-04-02', clash: null, beliefAfter: 'fair', ...change });
export const OFFER = offer(92, 'Viaggi Mirto', 'turismo', 1_900_00);
export const OFFER_CLASHING = offer(93, 'Codice Aperto', 'software', 2_600_00, { clash: { companyId: 20, companyName: 'Alfa' }, beliefAfter: 'low', untilIso: '2031-03-20' });
/** One that has come as a card of their life. */
export const OFFER_ON_CARD: PublicLifeView['offers'][number] = { ...OFFER, cardId: 77 };
export const LISTENING = [offer(94, 'Onda Media', 'media', 1_700_00, { untilIso: null }), offer(95, 'Mercati Riuniti', 'distribuzione', 1_300_00, { untilIso: null })];

const MOVES: PopularityMove[] = [{ why: 'company', way: 'up', companyName: 'Alfa' }, { why: 'shown', way: 'up' }];
const TOWARDS = { reserved: 0, normal: 180_000, bold: 360_000 };
const PUBLIC_MORE = {
  moves: MOVES, towards: TOWARDS, restMonths: 6, offers: [OFFER], listening: LISTENING, listensIso: null, clients: { companyId: 20, companyName: 'Alfa', partY: 0.021 }, hasHadOffers: true, talk: null,
};
/** Some years on, and known by many: two contracts, and a company that wants a third. */
export const PUBLIC_LIFE: PublicLifeView = { ...YEARS_ON, ...PUBLIC_MORE };

// ---- Who is known by everybody

const known = (id: Id, name: string, popularity: number, followers: number, post: PopularRow['post'] = null): PopularRow => ({ person: { id, name, fameStars: 3 }, popularity, followers, post });
export const POPULAR: PopularPage = {
  total: 214, mine: 131,
  rows: [
    known(801, 'Livia Serra', 5, 12_400_000, { kind: 'ceo', companyId: 88, companyName: 'Sarvuna Tech' }), known(802, 'Bruno Alteri', 4.5, 7_900_000, { kind: 'chair', companyId: 90, companyName: 'Sarvuna Moda' }),
    known(803, 'Carla Venosta', 4.5, 6_200_000), known(804, 'Tito Marangoni', 4, 3_300_000, { kind: 'ceo', companyId: 96, companyName: 'Officine Marangoni' }), known(805, 'Rita Mori', 4, 2_900_000, { kind: 'cLevel', companyId: 91, companyName: 'Fornace Lieta' }),
    known(806, 'Ugo Berti', 3.5, 1_800_000), ...Array.from({ length: 94 }, (_, i) => known(810 + i, `Persona ${i + 7}`, 3.5 - Math.floor(i / 25) / 2, 1_500_000 - i * 15_000)),
  ],
};

// ---- Whoever may lend their face to a company of the player's

type Face = NonNullable<SoughtView['face']>;
/** Of no use to a face, but every row of a search has one. Not from ../helpers.ts, so that a browser can load these too. */
const ABILITY: SoughtView['ability'] = { ability: 'commercial', range: { low: 1.5, high: 4.5 }, at: 3, upTo: 4, sureness: 'uncertain' };
const face = (id: Id, name: string, payM: number, of: Face, change: Partial<SoughtView> = {}): SoughtView => ({
  person: { id, name, fameStars: 3 }, age: 41, ability: ABILITY, payM, sharesPermille: 0, opinion: null, tie: null, post: null, answer: { comes: true, leaves: null, seats: 0 }, face: of, ...change,
});
/** The best known, a friend who asks less, one with a real name, and those who say no. */
export const FACES_SOUGHT: SoughtView[] = [
  face(801, 'Livia Serra', 38_000_00, { popularity: 5, followers: 12_400_000, belief: 'high', fit: 'good', more: { low: 0.03, high: 0.08 }, left: { low: 90_000_00, high: 240_000_00 } }, { age: 52, post: { kind: 'ceo', companyId: 88, companyName: 'Sarvuna Tech' }, answer: { comes: false, why: 'worksForRival', unless: {} } }),
  face(803, 'Carla Venosta', 21_000_00, { popularity: 4.5, followers: 6_200_000, belief: 'fair', fit: 'good', more: { low: 0.02, high: 0.06 }, left: { low: 60_000_00, high: 180_000_00 } }, { opinion: 4 }),
  face(804, 'Tito Marangoni', 9_500_00, { popularity: 4, followers: 3_300_000, belief: 'high', fit: 'fair', more: { low: 0.015, high: 0.04 }, left: { low: 45_000_00, high: 120_000_00 } }, { age: 58, opinion: 61, tie: 'friend', post: { kind: 'ceo', companyId: 96, companyName: 'Officine Marangoni' } }),
  face(806, 'Ugo Berti', 7_000_00, { popularity: 3.5, followers: 1_800_000, belief: 'low', fit: 'little', more: { low: 0, high: 0.01 }, left: { low: 0, high: 30_000_00 } }),
  face(805, 'Rita Mori', 12_000_00, { popularity: 4, followers: 2_900_000, belief: 'high', fit: 'fair', more: { low: 0.01, high: 0.03 }, left: { low: 30_000_00, high: 90_000_00 } }, { opinion: -40, tie: 'rival', post: { kind: 'cLevel', companyId: 91, companyName: 'Fornace Lieta' }, answer: { comes: false, why: 'dislikes', unless: {} } }),
];

/** Of a company of the player's that sells to the public, with nobody yet. */
export const NO_FACES: CompanyFacesView = { sells: 'fair', most: 3, years: 1, deals: [], drawn: 0, said: [], block: null, own: { most: 900_00, more: { low: 0.002, high: 0.008 }, left: { low: 6_000_00, high: 24_000_00 }, isVoted: true } };
export const WITH_FACE: CompanyFacesView = {
  ...NO_FACES, deals: [{ ...deal(20, 'Alfa', 'software', 9_500_00), person: { id: 804, name: 'Tito Marangoni', fameStars: 3 }, paid: 66_500_00, more: { low: 0.015, high: 0.04 } }],
};

/** What the engine would answer after those commands, for whoever begins from `life`: enough of it to go through the pages. */
export function publicIn(commands: readonly Command[], life: PublicLifeView = PUBLIC_LIFE, faces: CompanyFacesView = NO_FACES) {
  const publicLife = (): PublicLifeView => {
    let now = life;
    for (const cmd of commands) {
      if (cmd.c === 'setProfile') now = { ...now, presence: cmd.presence, care: cmd.care, ...(cmd.presence !== now.presence && { changesIso: '2031-09-01' }) };
      if (cmd.c === 'leaveTalks' && cmd.post.kind === 'face') { const { companyId } = cmd.post; now = { ...now, offers: now.offers?.filter((one) => one.companyId !== companyId) }; }
      if (cmd.c === 'answerLife') {
        const from = now.offers.find(({ cardId }) => cardId === cmd.cardId), offers = now.offers.filter((one) => one !== from);
        // Refused, on the table, or signed.
        if (from !== undefined) now = { ...now, offers: cmd.option === 1 ? [...offers, { ...from, cardId: undefined }] : offers, ...(cmd.option === 2 && { deals: [...now.deals, deal(from.companyId, from.companyName, from.sectorId, from.payM, { paid: 0, sinceIso: '2031-03-04', untilIso: '2032-03-04' })] }) };
      }
      if (cmd.c === 'leaveFace') now = { ...now, deals: now.deals.filter((one) => one.companyId !== cmd.companyId) };
      if (cmd.c === 'keepFace') now = { ...now, deals: now.deals.map((one) => (one.companyId === cmd.companyId ? { ...one, renews: cmd.renews } : one)) };
      if (cmd.c === 'signFace' && cmd.personId === ME.id) {
        const from = [...now.offers ?? [], ...now.listening ?? []].find((one) => one.companyId === cmd.companyId);
        if (from !== undefined) now = { ...now, offers: now.offers?.filter((one) => one !== from), deals: [...now.deals, deal(from.companyId, from.companyName, from.sectorId, cmd.feeM, { paid: 0, sinceIso: '2031-03-04', untilIso: '2032-03-04' })] };
      }
    }
    return now;
  };
  const companyFaces = (): CompanyFacesView => {
    let now = faces;
    for (const cmd of commands) {
      if (cmd.c === 'signFace') {
        const found = FACES_SOUGHT.find(({ person }) => person.id === cmd.personId), more = cmd.personId === ME.id ? now.own?.more : found?.face?.more;
        if (more !== undefined) now = { ...now, ...(cmd.personId === ME.id && { own: null }), deals: [...now.deals, { ...deal(20, 'Alfa', 'software', cmd.feeM, { paid: 0, sinceIso: '2031-03-04', untilIso: '2032-03-04' }), person: found?.person ?? ME, more }] };
      }
      if (cmd.c === 'leaveFace') now = { ...now, deals: now.deals.filter(({ person }) => person.id !== cmd.personId) };
      if (cmd.c === 'keepFace') now = { ...now, deals: now.deals.map((one) => (one.person.id === cmd.personId ? { ...one, renews: cmd.renews } : one)) };
    }
    return now.deals.length >= now.most ? { ...now, block: 'facesFull', own: null } : now;
  };
  return { publicLife, faces: companyFaces, popular: POPULAR, talks: [] as TalksView[] };
}
