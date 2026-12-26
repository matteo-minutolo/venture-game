/**
 * The step to version 11, in which people have a character. In a game begun before, traits count for the player alone (`reach`), and
 * nobody's abilities come from them: as long as the player chooses none it goes on exactly as it would have.
 * Frozen once released: it imports nothing, and the numbers it gives old games are written out here.
 */

/**
 * A copy of `src/datapacks/fittizio-it/traits.json` (`traits`, `catalogue`) and `creation.json` as they were when this step was released, but
 * for `reach`.
 */
export const CHARACTER_FOR_OLD_GAMES = {
  traits: {
    reach: 'player',
    howMany: [0.35, 0.45, 0.2],
    family: { chance: 0.33, pool: 3 },
    levers: {
      risk: 0.08,
      patience: 0.08,
      loyalty: 0.3,
      greed: 0.1,
      bargain: 0.25,
      learning: 0.15,
      fameUp: 0.2,
      fameDown: 0.2,
      youngGrowth: 0.028,
      costs: 0.015,
      product: 0.04,
      team: 0.01,
      attention: 0.1,
      warmth: 0.15,
      fade: 1,
    },
    gainsMost: 2,
    seen: { fameStars: 3.5, daysEach: 365 },
  },
  creation: {
    age: [18, 70],
    traits: [2, 4],
    families: {
      unknown: { cash: 5000000, salary: 250000, lifestyle: 0, fameStars: 1, contacts: 0, tradeStars: 0, points: 0 },
      comfortable: { cash: 50000000, salary: 400000, lifestyle: 1, fameStars: 1.5, contacts: 3, tradeStars: 0, points: 40 },
      business: { cash: 30000000, salary: 400000, lifestyle: 1, fameStars: 2, contacts: 6, tradeStars: 0.25, points: 35 },
      famous: { cash: 500000000, salary: 0, lifestyle: 2, fameStars: 3, contacts: 10, tradeStars: 0, points: 100 },
    },
    schools: {
      basic: { minAge: 18, cost: 0, points: 0 },
      diploma: { minAge: 18, cost: 0, points: 5 },
      degree: { minAge: 23, cost: 0, points: 10 },
      top: { minAge: 25, cost: 15000000, points: 30 },
    },
    pointsPerYear: 0.5,
    byAge: [[18, 0.22], [25, 0.34], [30, 0.44], [35, 0.52], [40, 0.55], [60, 0.6]],
    leftByAge: [[30, 1], [40, 0.7], [50, 0.45], [60, 0.25]],
    difficulty: { hardUpTo: 30, easyFrom: 80 },
    parents: { olderBy: [24, 38], rememberedFrom: 85 },
    places: [
      'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna', 'Friuli-Venezia Giulia', 'Lazio', 'Liguria', 'Lombardia', 'Marche', 'Molise',
      'Piemonte', 'Puglia', 'Sardegna', 'Sicilia', 'Toscana', 'Trentino-Alto Adige', 'Umbria', 'Valle d’Aosta', 'Veneto',
    ],
    ready: {
      modest: { place: 3, family: 'unknown', trade: null, schooling: { level: 'degree', field: 'lead' }, traits: ['istintivo', 'instancabile'] },
      medium: { place: 4, family: 'comfortable', trade: null, schooling: { level: 'degree', field: 'lead' }, traits: ['metodico', 'generoso'] },
      large: { place: 8, family: 'famous', trade: null, schooling: { level: 'degree', field: 'lead' }, traits: ['carismatico', 'avido'] },
    },
  },
  study: {
    courses: [
      {
        id: 'breve',
        months: 3,
        cost: 300000,
        attention: 30,
        teaches: ['lead', 'finance', 'operations', 'commercial', 'product'],
        lesson: 0.02,
        potentialStars: 0,
        raisesLevel: false,
      },
      {
        id: 'specializzazione',
        months: 9,
        cost: 1500000,
        attention: 45,
        teaches: ['lead', 'finance', 'operations', 'commercial', 'product'],
        lesson: 0.045,
        potentialStars: 0,
        raisesLevel: false,
      },
      {
        id: 'master',
        months: 18,
        cost: 4500000,
        attention: 55,
        teaches: ['lead', 'finance', 'operations', 'commercial', 'product'],
        lesson: 0.11,
        potentialStars: 0.25,
        raisesLevel: false,
      },
      {
        id: 'serale',
        months: 36,
        cost: 1200000,
        attention: 45,
        teaches: ['lead', 'finance', 'operations', 'commercial', 'product'],
        lesson: 0.085,
        potentialStars: 0.25,
        raisesLevel: true,
      },
      { id: 'coach', months: 6, cost: 6000000, attention: 30, teaches: ['lead'], lesson: 0.045, potentialStars: 0, raisesLevel: false },
      { id: 'settore', months: 4, cost: 800000, attention: 30, teaches: 'sector', lesson: 0, potentialStars: 0, raisesLevel: false },
    ],
    sectorYears: 1,
    parts: [1],
    raiseUntilAge: 40,
    lateFromAge: 60,
    latePart: 0.5,
  },
  catalogue: [
    { id: 'visionario', opposite: 'metodico', ability: {}, levers: { youngGrowth: 1, costs: 1 }, points: 0 },
    { id: 'metodico', opposite: 'visionario', ability: {}, levers: { youngGrowth: -1, costs: -1 }, points: 0 },
    { id: 'prudente', opposite: 'temerario', ability: { finance: 0.25, commercial: -0.25 }, levers: { risk: -1 }, points: 0 },
    { id: 'temerario', opposite: 'prudente', ability: { finance: -0.25, commercial: 0.25 }, levers: { risk: 1 }, points: 0 },
    { id: 'carismatico', opposite: 'schivo', ability: {}, levers: { fameUp: 1, fameDown: 1 }, points: 0 },
    { id: 'schivo', opposite: 'carismatico', ability: {}, levers: { fameUp: -1, fameDown: -1 }, points: 0 },
    { id: 'studioso', opposite: 'istintivo', ability: {}, levers: { learning: 1, bargain: -1 }, points: 0 },
    { id: 'istintivo', opposite: 'studioso', ability: {}, levers: { learning: -1, bargain: 1 }, points: 0 },
    { id: 'leale', opposite: 'spregiudicato', ability: { commercial: -0.25 }, levers: { loyalty: 1, fade: 1 }, points: 0 },
    { id: 'spregiudicato', opposite: 'leale', ability: { commercial: 0.25 }, levers: { loyalty: -1, fade: -1 }, points: 0 },
    { id: 'paziente', opposite: 'impaziente', ability: { operations: 0.25, product: -0.25 }, levers: { patience: 1 }, points: 0 },
    { id: 'impaziente', opposite: 'paziente', ability: { operations: -0.25, product: 0.25 }, levers: { patience: -1 }, points: 0 },
    { id: 'generoso', opposite: 'avido', ability: {}, levers: { greed: -1, warmth: 1, costs: 1 }, points: 0 },
    { id: 'avido', opposite: 'generoso', ability: {}, levers: { greed: 1, warmth: -1, costs: -1 }, points: 0 },
    { id: 'diplomatico', opposite: 'schietto', ability: { lead: -0.05, commercial: 0.25 }, levers: { warmth: 1 }, points: 0 },
    { id: 'schietto', opposite: 'diplomatico', ability: { lead: 0.05, commercial: -0.25 }, levers: { warmth: -1 }, points: 0 },
    { id: 'ambizioso', opposite: 'appagato', ability: { lead: 0.05 }, levers: { loyalty: -1, greed: 1 }, points: 0 },
    { id: 'appagato', opposite: 'ambizioso', ability: { lead: -0.05 }, levers: { loyalty: 1, greed: -1 }, points: 0 },
    { id: 'instancabile', opposite: 'conviviale', ability: {}, levers: { attention: -1, warmth: -1 }, points: 0 },
    { id: 'conviviale', opposite: 'instancabile', ability: {}, levers: { attention: 1, warmth: 1 }, points: 0 },
    { id: 'perfezionista', opposite: 'pragmatico', ability: {}, levers: { product: 1, costs: 1 }, points: 0 },
    { id: 'pragmatico', opposite: 'perfezionista', ability: {}, levers: { product: -1, costs: -1 }, points: 0 },
    { id: 'negoziatore', opposite: 'accomodante', ability: {}, levers: { bargain: 1, warmth: -1 }, points: 0 },
    { id: 'accomodante', opposite: 'negoziatore', ability: {}, levers: { bargain: -1, warmth: 1 }, points: 0 },
    { id: 'accentratore', opposite: 'delegante', ability: { operations: 0.25 }, levers: { team: -1 }, points: 0 },
    { id: 'delegante', opposite: 'accentratore', ability: { operations: -0.25 }, levers: { team: 1 }, points: 0 },
    { id: 'creativo', opposite: 'analitico', ability: { product: 0.5, commercial: 0.25, finance: -0.5 }, levers: {}, points: 0 },
    { id: 'analitico', opposite: 'creativo', ability: { finance: 0.5, operations: 0.25, commercial: -0.5 }, levers: {}, points: 0 },
    { id: 'temprato', opposite: null, ability: { lead: 0.25, commercial: -0.25 }, levers: { fameUp: -1, fameDown: -1 }, points: 0 },
    { id: 'disilluso', opposite: null, ability: { finance: 0.25, lead: -0.25 }, levers: { bargain: 1, team: -1 }, points: 0 },
    { id: 'ispirato', opposite: null, ability: { product: 0.25, operations: -0.25 }, levers: { learning: 1, youngGrowth: 1, attention: 1 }, points: 0 },
  ],
};

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toCharacters(raw: any): any {
  const { catalogue, ...numbers } = structuredClone(CHARACTER_FOR_OLD_GAMES);
  return {
    ...raw,
    player: raw.player === null ? null : { ...raw.player, knownTraits: {} },
    pack: { ...raw.pack, params: { ...raw.pack.params, ...numbers }, traits: catalogue },
    bonds: {},
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
