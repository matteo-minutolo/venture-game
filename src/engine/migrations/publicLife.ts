/**
 * The step to version 17, in which there is public life, and prices are bargained about. In a game begun before, public life is of who is played alone. Frozen once released: it imports nothing, and the numbers it gives old games are
 * written out here.
 */

/** A copy of `src/datapacks/fittizio-it/publicLife.json` as it was when this step was released, but for whom it is for. */
export const PUBLIC_LIFE_FOR_OLD_GAMES = {
  reach: 'none',
  followers: [0, 5000, 50000, 500000, 3000000, 15000000],
  presence: { reserved: { follow: 0, talk: 0, attention: 0 }, normal: { follow: 0.5, talk: 0.5, attention: 4 }, bold: { follow: 1, talk: 1, attention: 10 } },
  restMonths: 6,
  care: { costM: [0, 20000, 50000, 200000, 600000, 1500000], attention: 0.25 },
  pace: { growY: 0.45, fadeY: 0.12, popularityY: 0.25 },
  fame: { upY: 0.05, upTo: 0.75 },
  clients: { part: 0.5, sectors: { alimentare: 1, moda: 1, media: 1, distribuzione: 0.8, turismo: 1, automotive: 0.5, software: 0.3 }, others: 0.05 },
  market: { ofGain: 0.4, ofCash: 0.05, ofSales: 0.01, want: { idea: 0, seed: 0.3, early: 0.8, growth: 1, mature: 0.7, decline: 0.3 }, leastStars: 1, spread: 0.25, asks: 0.7 },
  credit: { start: 0.7, each: 0.08, clash: 0.15, backY: 0.2 },
  faces: { most: 3, years: 1, again: [1, 0.5, 0.25], own: 0.5, friend: 0.2, scandalMonths: 6 },
  cards: { aYear: 2, offerMonths: 9 },
  talk: { aYear: 1, months: 6, facts: { dismissal: 0.3, bankruptcy: 1, ruinedPartners: 1, highPay: 0.6, feud: 0.4, separation: 0.4, tooHigh: 0.6 } },
  doors: { hiring: 0.0125, wedding: 3 },
  traits: {
    carismatico: { follow: 0.3, talk: 0 },
    conviviale: { follow: 0.15, talk: 0 },
    schivo: { follow: -0.3, talk: -0.2 },
    schietto: { follow: 0.1, talk: 0.3 },
    diplomatico: { follow: 0, talk: -0.3 },
    temerario: { follow: 0.1, talk: 0.2 },
  },
  heir: 0.33,
  news: { aYear: 6, first: 20 },
};

/** And of `bargain.json`. */
export const BARGAIN_FOR_OLD_GAMES = {
  rounds: 2,
  days: 30,
  shutMonths: { advert: 6, hire: 1 },
  halfway: 0.5,
  leaves: 0.35,
  room: { advert: 0.35, hire: 0.12 },
  moves: { drawn: 0.4, opinion: 0.2, character: 0.2, others: 0.2, skill: 0.2 },
};

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toPublicLife(raw: any): any {
  const publicLife = { presence: 'reserved', care: 'self', followers: 0, credit: PUBLIC_LIFE_FOR_OLD_GAMES.credit.start, earned: 0, years: [], told: {} };
  return {
    ...raw,
    pack: { ...raw.pack, params: { ...raw.pack.params, publicLife: structuredClone(PUBLIC_LIFE_FOR_OLD_GAMES), bargain: structuredClone(BARGAIN_FOR_OLD_GAMES) } },
    // Whoever is played stays private until they say otherwise, and goes on as they did.
    player: raw.player === null ? null : { ...raw.player, talks: [], talksShut: {}, publicLife },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
