/**
 * The step to version 17, in which there is public life. In a game begun before, public life is of who is played alone. Frozen once released: it imports nothing, and the numbers it gives old games are
 * written out here.
 */

/** A copy of `src/datapacks/fittizio-it/publicLife.json` as it was when this step was released, but for whom it is for. */
export const PUBLIC_LIFE_FOR_OLD_GAMES = {
  reach: 'none',
  known: {
    company: { sales: [2000000000, 1000000000000], most: 0.93, chair: 0.5, trade: 0.5 },
    fame: 0.6, rich: { first: 100, most: 0.75 }, house: 0.5,
    shown: { reserved: 0, normal: 0.06, bold: 0.15 }, happens: { listing: 0.05, wedding: 0.02, greatHouse: 0.05 },
  },
  followers: [0, 5000, 50000, 500000, 3000000, 15000000],
  presence: { reserved: { follow: 0, talk: 0, attention: 0 }, normal: { follow: 0.5, talk: 0.5, attention: 4 }, bold: { follow: 1, talk: 1, attention: 10 } },
  restMonths: 6,
  care: { costM: [0, 20000, 50000, 200000, 600000, 1500000], attention: 0.25 },
  pace: { growY: 0.45, fadeY: 0.12, popularityY: 0.25 },
  fame: { upY: 0.05, upTo: 0.75 },
  clients: { part: 0.5, sectors: { alimentare: 1, moda: 1, media: 1, distribuzione: 0.8, turismo: 1, automotive: 0.5, software: 0.3 }, others: 0.05, centre: [0.005, 0.09] },
  market: { ofGain: 0.3, ofCash: 0.05, ofSales: 0.01, want: { idea: 0, seed: 0.1, early: 0.2, growth: 0.25, mature: 0.7, decline: 0.3 }, leastStars: 1, spread: 0.25, asks: 0.7, now: 0.1, fit: { good: 1, fair: 0.85, little: 0.65 } },
  credit: { start: 0.7, each: 0.08, clash: 0.15, backY: 0.2 },
  faces: { most: 3, years: 1, again: [1, 0.5, 0.25], own: 0.5, friend: 0.2, scandalMonths: 6 },
  cards: { aYear: 2, offerMonths: 9 },
  talk: { aYear: 1, months: 6, facts: { dismissal: 0.3, bankruptcy: 1, ruinedPartners: 1, highPay: 0.6, feud: 0.4, separation: 0.4, tooHigh: 0.6 }, beyond: 0.25,
    takes: { followers: 0.25, credit: 0.2, fame: 0.03, clientsM: 0.01 }, answers: { sorry: [0.7, 0.45], explains: [0.55, 0.6], denies: [0.25, 0.75], silent: [1, 1] },
    byTrait: {
      carismatico: { explains: 0.1, denies: 0.05 }, schietto: { sorry: 0.1, denies: -0.1 }, diplomatico: { explains: 0.1, sorry: 0.05 }, temerario: { sorry: -0.1, denies: 0.05 }, schivo: { explains: -0.1 },
    },
  },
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

/** The same of `publicEvents.json`: they come only to who has chosen to be known. */
export const PUBLIC_CARDS_FOR_OLD_GAMES: readonly unknown[] = [
  {"id": "unVoltoPerUnAnno", "theme": "public", "who": [], "age": [18, 120], "needs": ["known", "offerWaits"], "everyMonths": 9, "weight": 30, "options": [{"base": 1, "always": [], "good": [], "bad": []}, {"base": 1, "always": [{"k": "face", "how": "talks"}], "good": [], "bad": []}, {"base": 1, "always": [{"k": "face", "how": "signs"}], "good": [], "bad": []}], "prudent": 0},
  {"id": "laFotografiaGiusta", "theme": "public", "who": [], "age": [18, 120], "needs": ["known", "offerWaits"], "everyMonths": 9, "weight": 30, "options": [{"base": 1, "always": [], "good": [], "bad": []}, {"base": 1, "always": [{"k": "face", "how": "talks"}], "good": [], "bad": []}, {"base": 1, "always": [{"k": "face", "how": "signs"}], "good": [], "bad": []}], "prudent": 0},
  {"id": "laPortaDellUfficio", "theme": "public", "who": [], "age": [18, 120], "needs": ["known", "talkedAbout"], "facts": ["dismissal", "tooHigh"], "weight": 1, "options": [{"base": 1, "answer": "silent", "always": [{"k": "harm", "times": 1}], "good": [], "bad": []}, {"base": 0.6, "answer": "sorry", "always": [], "good": [{"k": "harm", "times": 0.5}], "bad": [{"k": "harm", "times": 1}]}, {"base": 0.6, "answer": "explains", "always": [], "good": [{"k": "harm", "times": 0.3}], "bad": [{"k": "harm", "times": 1.2}]}, {"base": 0.5, "answer": "denies", "always": [], "good": [], "bad": [{"k": "harm", "times": 2}]}], "prudent": 0},
  {"id": "iContiInPubblico", "theme": "public", "who": [], "age": [18, 120], "needs": ["known", "talkedAbout"], "facts": ["bankruptcy", "ruinedPartners"], "weight": 1, "options": [{"base": 1, "answer": "silent", "always": [{"k": "harm", "times": 1}], "good": [], "bad": []}, {"base": 0.6, "answer": "sorry", "always": [], "good": [{"k": "harm", "times": 0.5}], "bad": [{"k": "harm", "times": 1}]}, {"base": 0.6, "answer": "explains", "always": [], "good": [{"k": "harm", "times": 0.3}], "bad": [{"k": "harm", "times": 1.2}]}, {"base": 0.5, "answer": "denies", "always": [], "good": [], "bad": [{"k": "harm", "times": 2}]}], "prudent": 0},
  {"id": "quantoGuadagni", "theme": "public", "who": [], "age": [18, 120], "needs": ["known", "talkedAbout"], "facts": ["highPay"], "weight": 1, "options": [{"base": 1, "answer": "silent", "always": [{"k": "harm", "times": 1}], "good": [], "bad": []}, {"base": 0.6, "answer": "sorry", "always": [], "good": [{"k": "harm", "times": 0.5}], "bad": [{"k": "harm", "times": 1}]}, {"base": 0.6, "answer": "explains", "always": [], "good": [{"k": "harm", "times": 0.3}], "bad": [{"k": "harm", "times": 1.2}]}, {"base": 0.5, "answer": "denies", "always": [], "good": [], "bad": [{"k": "harm", "times": 2}]}], "prudent": 0},
  {"id": "fattiDiCasa", "theme": "public", "who": [], "age": [18, 120], "needs": ["known", "talkedAbout"], "facts": ["feud", "separation"], "weight": 1, "options": [{"base": 1, "answer": "silent", "always": [{"k": "harm", "times": 1}], "good": [], "bad": []}, {"base": 0.6, "answer": "sorry", "always": [], "good": [{"k": "harm", "times": 0.5}], "bad": [{"k": "harm", "times": 1}]}, {"base": 0.6, "answer": "explains", "always": [], "good": [{"k": "harm", "times": 0.3}], "bad": [{"k": "harm", "times": 1.2}]}, {"base": 0.5, "answer": "denies", "always": [], "good": [], "bad": [{"k": "harm", "times": 2}]}], "prudent": 0},
];

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toPublicLife(raw: any): any {
  const publicLife = { presence: 'reserved', care: 'self', followers: 0, credit: PUBLIC_LIFE_FOR_OLD_GAMES.credit.start, earned: 0, years: [], told: {} };
  return {
    ...raw,
    pack: { ...raw.pack, params: { ...raw.pack.params, publicLife: structuredClone(PUBLIC_LIFE_FOR_OLD_GAMES) }, lifeEvents: [...raw.pack.lifeEvents, ...structuredClone(PUBLIC_CARDS_FOR_OLD_GAMES)] },
    // Whoever is played stays private until they say otherwise, and goes on as they did.
    player: raw.player === null ? null : { ...raw.player, publicLife },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
