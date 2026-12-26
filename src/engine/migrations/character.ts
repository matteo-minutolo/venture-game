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
    byAge: [[18, 0.22], [25, 0.34], [30, 0.44], [35, 0.7], [45, 0.74], [60, 0.78]],
    leftByAge: [[18, 1.2], [25, 1.15], [35, 1], [45, 0.6], [55, 0.35], [65, 0.2]],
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
    { id: 'diplomatico', opposite: 'schietto', ability: { operations: -0.25, commercial: 0.25 }, levers: { warmth: 1 }, points: 0 },
    { id: 'schietto', opposite: 'diplomatico', ability: { operations: 0.25, commercial: -0.25 }, levers: { warmth: -1 }, points: 0 },
    { id: 'ambizioso', opposite: 'appagato', ability: { commercial: 0.25 }, levers: { loyalty: -1, greed: 1 }, points: 0 },
    { id: 'appagato', opposite: 'ambizioso', ability: { commercial: -0.25 }, levers: { loyalty: 1, greed: -1 }, points: 0 },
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

/** The choices open only to who has a certain trait, by setback: a copy of those of `src/datapacks/fittizio-it/setbacks.json`, where they are the last. */
export const TRAIT_CHOICES_FOR_OLD_GAMES: Record<string, unknown[]> = {
  clienteInFuga: [
    { trait: 'leale', base: 0.5, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'growth', monthly: 0.007, months: 7 }, { k: 'quality', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.011, months: 7 }] },
    { trait: 'spregiudicato', base: 0.45, always: [], good: [{ k: 'growth', monthly: 0.013, months: 7 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'growth', monthly: -0.014, months: 8 }, { k: 'fame', delta: -0.015 }] },
    { trait: 'analitico', base: 0.55, always: [{ k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'growth', monthly: 0.008, months: 6 }, { k: 'quality', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.016, months: 6 }] },
  ],
  concorrenteOffre: [
    { trait: 'leale', base: 0.54, always: [{ k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.004, months: 6 }], bad: [{ k: 'execLeaves' }] },
    { trait: 'negoziatore', base: 0.51, always: [{ k: 'execPay', factor: 1.2 }], good: [{ k: 'growth', monthly: 0.007, months: 6 }], bad: [{ k: 'execLeaves' }] },
    { trait: 'spregiudicato', base: 0.42, always: [], good: [{ k: 'growth', monthly: 0.01, months: 6 }], bad: [{ k: 'fame', delta: -0.025 }, { k: 'growth', monthly: -0.009, months: 6 }] },
  ],
  prodottoDifettoso: [
    { trait: 'perfezionista', base: 0.5, always: [{ k: 'growth', monthly: -0.006, months: 5 }, { k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'quality', delta: 0.045 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }] },
    { trait: 'schietto', base: 0.49, always: [{ k: 'fame', delta: -0.01 }], good: [{ k: 'growth', monthly: 0.008, months: 6 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.014, months: 6 }] },
    { trait: 'temprato', base: 0.55, always: [{ k: 'fame', delta: -0.01 }, { k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'quality', delta: 0.01 }, { k: 'growth', monthly: 0.002, months: 6 }], bad: [{ k: 'growth', monthly: -0.008, months: 6 }] },
  ],
  offertaInattesa: [
    { trait: 'ambizioso', base: 0.42, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'growth', monthly: 0.012, months: 7 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'fame', delta: -0.02 }] },
    { trait: 'negoziatore', base: 0.5, always: [], good: [{ k: 'costs', factor: 0.97, months: 8 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }] },
    { trait: 'leale', base: 0.59, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'quality', delta: 0.025 }], bad: [{ k: 'growth', monthly: -0.006, months: 5 }, { k: 'quality', delta: -0.01 }] },
  ],
  socioStanco: [
    { trait: 'paziente', base: 0.6, always: [{ k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'quality', delta: 0.01 }, { k: 'fame', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.005, months: 5 }] },
    { trait: 'impaziente', base: 0.45, always: [], good: [{ k: 'costs', factor: 0.98, months: 6 }, { k: 'quality', delta: 0.01 }], bad: [{ k: 'fame', delta: -0.015 }, { k: 'growth', monthly: -0.007, months: 6 }] },
    { trait: 'conviviale', base: 0.55, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'quality', delta: 0.005 }, { k: 'growth', monthly: 0.002, months: 6 }], bad: [{ k: 'costs', factor: 1.01, months: 5 }, { k: 'fame', delta: -0.005 }] },
  ],
  magazzinoSconto: [
    { trait: 'avido', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'costs', factor: 0.95, months: 8 }], bad: [{ k: 'growth', monthly: -0.004, months: 5 }, { k: 'fame', delta: -0.01 }] },
    { trait: 'generoso', base: 0.55, always: [{ k: 'cash', monthsOfCosts: -0.6 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'costs', factor: 0.97, months: 8 }], bad: [{ k: 'cash', monthsOfCosts: -0.3 }] },
    { trait: 'istintivo', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.5 }], good: [{ k: 'growth', monthly: 0.009, months: 6 }, { k: 'costs', factor: 0.97, months: 6 }], bad: [{ k: 'costs', factor: 1.03, months: 6 }] },
  ],
  scioperoInVista: [
    { trait: 'conviviale', base: 0.55, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.002, months: 6 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }] },
    { trait: 'delegante', base: 0.5, always: [{ k: 'costs', factor: 1.02, months: 8 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'costs', factor: 0.98, months: 8 }], bad: [{ k: 'growth', monthly: -0.006, months: 6 }, { k: 'costs', factor: 1.02, months: 6 }] },
    { trait: 'prudente', base: 0.62, always: [{ k: 'cash', monthsOfCosts: -0.4 }], good: [{ k: 'growth', monthly: 0.005, months: 6 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'growth', monthly: -0.006, months: 5 }, { k: 'quality', delta: -0.01 }] },
  ],
  macchinaFerma: [
    { trait: 'accentratore', base: 0.45, always: [{ k: 'costs', factor: 1.02, months: 3 }], good: [{ k: 'growth', monthly: 0.007, months: 6 }, { k: 'quality', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.014, months: 6 }] },
    { trait: 'instancabile', base: 0.45, always: [{ k: 'costs', factor: 1.05, months: 4 }], good: [{ k: 'growth', monthly: 0.01, months: 6 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.006, months: 5 }] },
    { trait: 'istintivo', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.008, months: 6 }, { k: 'costs', factor: 0.97, months: 6 }], bad: [{ k: 'cash', monthsOfCosts: -0.3 }, { k: 'growth', monthly: -0.006, months: 6 }] },
  ],
  ordineEnorme: [
    { trait: 'temerario', base: 0.4, always: [{ k: 'costs', factor: 1.06, months: 4 }, { k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.024, months: 6 }, { k: 'cash', monthsOfCosts: 0.3 }], bad: [{ k: 'cash', monthsOfCosts: -0.7 }, { k: 'growth', monthly: -0.011, months: 6 }] },
    { trait: 'metodico', base: 0.6, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'growth', monthly: 0.006, months: 7 }, { k: 'quality', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.009, months: 5 }] },
    { trait: 'diplomatico', base: 0.5, always: [{ k: 'costs', factor: 1.03, months: 5 }], good: [{ k: 'growth', monthly: 0.01, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.009, months: 6 }] },
  ],
  fornitoreUnico: [
    { trait: 'negoziatore', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'costs', factor: 0.96, months: 10 }], bad: [{ k: 'costs', factor: 1.04, months: 6 }, { k: 'growth', monthly: -0.007, months: 4 }] },
    { trait: 'accomodante', base: 0.59, always: [{ k: 'costs', factor: 1.06, months: 8 }], good: [{ k: 'quality', delta: 0.025 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'costs', factor: 1.02, months: 6 }, { k: 'growth', monthly: -0.004, months: 4 }] },
    { trait: 'studioso', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.3 }, { k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'costs', factor: 0.96, months: 10 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }, { k: 'cash', monthsOfCosts: -0.2 }] },
  ],
  fuoriTempo: [
    { trait: 'perfezionista', base: 0.5, always: [{ k: 'costs', factor: 1.05, months: 6 }, { k: 'growth', monthly: -0.004, months: 4 }], good: [{ k: 'quality', delta: 0.05 }, { k: 'growth', monthly: 0.008, months: 6 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }] },
    { trait: 'pragmatico', base: 0.49, always: [{ k: 'costs', factor: 1.02, months: 3 }], good: [{ k: 'cash', monthsOfCosts: 0.4 }, { k: 'growth', monthly: 0.005, months: 6 }], bad: [{ k: 'growth', monthly: -0.011, months: 6 }] },
    { trait: 'instancabile', base: 0.45, always: [{ k: 'costs', factor: 1.02, months: 3 }], good: [{ k: 'growth', monthly: 0.012, months: 6 }, { k: 'quality', delta: 0.01 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.008, months: 6 }] },
  ],
  ideaDalBasso: [
    { trait: 'visionario', base: 0.4, always: [{ k: 'cash', monthsOfCosts: -1 }, { k: 'costs', factor: 1.04, months: 6 }], good: [{ k: 'growth', monthly: 0.021, months: 8 }, { k: 'quality', delta: 0.025 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.007, months: 6 }, { k: 'quality', delta: -0.01 }] },
    { trait: 'metodico', base: 0.6, always: [{ k: 'costs', factor: 1.04, months: 8 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'costs', factor: 0.98, months: 8 }], bad: [{ k: 'growth', monthly: -0.004, months: 5 }, { k: 'costs', factor: 1.01, months: 4 }] },
    { trait: 'generoso', base: 0.45, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.006, months: 6 }], bad: [{ k: 'quality', delta: -0.015 }, { k: 'growth', monthly: -0.007, months: 5 }] },
  ],
  brevettoAltrui: [
    { trait: 'studioso', base: 0.55, always: [{ k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'quality', delta: 0.015 }, { k: 'costs', factor: 0.98, months: 8 }], bad: [{ k: 'cash', monthsOfCosts: -1.0 }] },
    { trait: 'spregiudicato', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'growth', monthly: 0.006, months: 6 }, { k: 'costs', factor: 0.98, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'cash', monthsOfCosts: -0.8 }, { k: 'fame', delta: -0.02 }] },
    { trait: 'accomodante', base: 0.55, always: [{ k: 'costs', factor: 1.06, months: 8 }], good: [{ k: 'growth', monthly: 0.012, months: 6 }], bad: [{ k: 'growth', monthly: -0.007, months: 6 }, { k: 'costs', factor: 1.02, months: 6 }] },
  ],
  recensioneFeroce: [
    { trait: 'creativo', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.4 }], good: [{ k: 'growth', monthly: 0.02, months: 7 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.014, months: 6 }, { k: 'fame', delta: -0.02 }] },
    { trait: 'analitico', base: 0.6, always: [{ k: 'costs', factor: 1.02, months: 5 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'costs', factor: 0.99, months: 8 }], bad: [{ k: 'growth', monthly: -0.01, months: 5 }] },
    { trait: 'schivo', base: 0.6, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'quality', delta: 0.015 }, { k: 'growth', monthly: 0.002, months: 6 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }] },
  ],
  vetrinaNazionale: [
    { trait: 'carismatico', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'growth', monthly: 0.013, months: 7 }, { k: 'fame', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }, { k: 'fame', delta: -0.03 }] },
    { trait: 'schivo', base: 0.6, always: [{ k: 'costs', factor: 1.03, months: 6 }, { k: 'fame', delta: -0.015 }], good: [{ k: 'growth', monthly: 0.006, months: 6 }, { k: 'quality', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.004, months: 6 }] },
    { trait: 'impaziente', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.014, months: 7 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.007, months: 5 }, { k: 'fame', delta: -0.01 }] },
  ],
  guerraPrezzi: [
    { trait: 'impaziente', base: 0.42, always: [{ k: 'costs', factor: 1.05, months: 4 }, { k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.018, months: 6 }, { k: 'cash', monthsOfCosts: 0.3 }], bad: [{ k: 'growth', monthly: -0.009, months: 5 }, { k: 'cash', monthsOfCosts: -0.3 }] },
    { trait: 'creativo', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'quality', delta: 0.04 }, { k: 'growth', monthly: 0.008, months: 6 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }] },
    { trait: 'spregiudicato', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.4 }], good: [{ k: 'cash', monthsOfCosts: 0.6 }, { k: 'growth', monthly: 0.01, months: 6 }], bad: [{ k: 'cash', monthsOfCosts: -0.5 }, { k: 'growth', monthly: -0.005, months: 5 }] },
  ],
  clienteNonPaga: [
    { trait: 'temprato', base: 0.55, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'cash', monthsOfCosts: 0.4 }, { k: 'growth', monthly: 0.004, months: 6 }], bad: [{ k: 'cash', monthsOfCosts: -0.8 }] },
    { trait: 'spregiudicato', base: 0.45, always: [], good: [{ k: 'cash', monthsOfCosts: 0.8 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }, { k: 'fame', delta: -0.02 }] },
    { trait: 'paziente', base: 0.55, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'cash', monthsOfCosts: 0.5 }, { k: 'growth', monthly: 0.004, months: 6 }], bad: [{ k: 'cash', monthsOfCosts: -0.5 }] },
  ],
  contiSbagliati: [
    { trait: 'prudente', base: 0.65, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'quality', delta: 0.015 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'costs', factor: 1.02, months: 5 }, { k: 'growth', monthly: -0.004, months: 5 }] },
    { trait: 'temerario', base: 0.4, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'growth', monthly: 0.014, months: 7 }], bad: [{ k: 'fame', delta: -0.025 }, { k: 'growth', monthly: -0.011, months: 6 }] },
    { trait: 'carismatico', base: 0.48, always: [{ k: 'fame', delta: -0.005 }], good: [{ k: 'fame', delta: 0.02 }, { k: 'growth', monthly: 0.006, months: 6 }], bad: [{ k: 'fame', delta: -0.025 }, { k: 'growth', monthly: -0.007, months: 5 }] },
  ],
  cassaCorta: [
    { trait: 'paziente', base: 0.5, always: [], good: [{ k: 'quality', delta: 0.01 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'growth', monthly: -0.007, months: 6 }, { k: 'quality', delta: -0.01 }] },
    { trait: 'impaziente', base: 0.5, always: [{ k: 'cash', monthsOfCosts: 0.2 }, { k: 'costs', factor: 1.05, months: 6 }], good: [{ k: 'cash', monthsOfCosts: 0.6 }, { k: 'growth', monthly: 0.005, months: 6 }], bad: [{ k: 'growth', monthly: -0.014, months: 6 }] },
    { trait: 'analitico', base: 0.55, always: [], good: [{ k: 'costs', factor: 0.96, months: 8 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.004, months: 5 }] },
  ],
  lite: [
    { trait: 'diplomatico', base: 0.6, always: [{ k: 'cash', monthsOfCosts: -0.1 }, { k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.004, months: 6 }], bad: [{ k: 'quality', delta: -0.03 }, { k: 'growth', monthly: -0.006, months: 5 }] },
    { trait: 'schietto', base: 0.45, always: [], good: [{ k: 'quality', delta: 0.03 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'quality', delta: -0.03 }, { k: 'growth', monthly: -0.006, months: 6 }] },
    { trait: 'conviviale', base: 0.53, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'quality', delta: -0.015 }, { k: 'growth', monthly: -0.004, months: 5 }] },
  ],
  intervistaScomoda: [
    { trait: 'carismatico', base: 0.45, always: [], good: [{ k: 'growth', monthly: 0.01, months: 6 }, { k: 'fame', delta: 0.03 }], bad: [{ k: 'fame', delta: -0.03 }, { k: 'growth', monthly: -0.01, months: 6 }] },
    { trait: 'schivo', base: 0.6, always: [], good: [{ k: 'costs', factor: 0.99, months: 6 }, { k: 'quality', delta: 0.008 }], bad: [{ k: 'growth', monthly: -0.006, months: 5 }, { k: 'fame', delta: -0.01 }] },
    { trait: 'leale', base: 0.5, always: [{ k: 'costs', factor: 1.03, months: 8 }], good: [{ k: 'quality', delta: 0.03 }, { k: 'growth', monthly: 0.007, months: 6 }], bad: [{ k: 'growth', monthly: -0.008, months: 6 }, { k: 'fame', delta: -0.02 }] },
  ],
  sedeNuova: [
    { trait: 'visionario', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -1.1 }, { k: 'costs', factor: 1.02, months: 8 }], good: [{ k: 'growth', monthly: 0.019, months: 9 }, { k: 'quality', delta: 0.035 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'costs', factor: 1.02, months: 8 }, { k: 'growth', monthly: -0.004, months: 5 }] },
    { trait: 'pragmatico', base: 0.6, always: [{ k: 'costs', factor: 1.01, months: 3 }], good: [{ k: 'costs', factor: 0.97, months: 10 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.003, months: 5 }] },
    { trait: 'conviviale', base: 0.54, always: [], good: [{ k: 'quality', delta: 0.01 }, { k: 'growth', monthly: 0.002, months: 6 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'costs', factor: 1.01, months: 4 }] },
  ],
  attaccoInformatico: [
    { trait: 'prudente', base: 0.7, always: [{ k: 'cash', monthsOfCosts: -0.3 }, { k: 'growth', monthly: -0.004, months: 4 }], good: [{ k: 'quality', delta: 0.015 }, { k: 'costs', factor: 0.99, months: 8 }], bad: [{ k: 'growth', monthly: -0.004, months: 4 }] },
    { trait: 'temerario', base: 0.4, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'growth', monthly: 0.012, months: 7 }, { k: 'fame', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.013, months: 7 }, { k: 'cash', monthsOfCosts: -0.3 }] },
    { trait: 'accentratore', base: 0.45, always: [{ k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'growth', monthly: 0.006, months: 6 }, { k: 'quality', delta: 0.015 }], bad: [{ k: 'growth', monthly: -0.013, months: 6 }] },
  ],
  giovaneTalento: [
    { trait: 'ispirato', base: 0.55, always: [{ k: 'costs', factor: 1.01, months: 6 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'quality', delta: -0.015 }, { k: 'growth', monthly: -0.007, months: 5 }] },
    { trait: 'ambizioso', base: 0.42, always: [], good: [{ k: 'growth', monthly: 0.01, months: 7 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'execLeaves' }] },
    { trait: 'avido', base: 0.45, always: [], good: [{ k: 'costs', factor: 0.98, months: 6 }, { k: 'growth', monthly: 0.006, months: 6 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.005, months: 5 }] },
  ],
  premioInatteso: [
    { trait: 'ispirato', base: 0.55, always: [{ k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'growth', monthly: 0.003, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'fame', delta: -0.01 }, { k: 'quality', delta: -0.006 }] },
    { trait: 'ambizioso', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'growth', monthly: 0.014, months: 7 }, { k: 'fame', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }, { k: 'fame', delta: -0.02 }] },
    { trait: 'accomodante', base: 0.6, always: [{ k: 'costs', factor: 1.01, months: 3 }], good: [{ k: 'quality', delta: 0.01 }], bad: [{ k: 'quality', delta: -0.01 }, { k: 'fame', delta: -0.005 }] },
  ],
  bandoPubblico: [
    { trait: 'studioso', base: 0.6, always: [{ k: 'costs', factor: 1.06, months: 5 }], good: [{ k: 'cash', monthsOfCosts: 0.4 }, { k: 'quality', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.004, months: 5 }] },
    { trait: 'istintivo', base: 0.41, always: [{ k: 'costs', factor: 1.01, months: 3 }], good: [{ k: 'cash', monthsOfCosts: 0.6 }, { k: 'growth', monthly: 0.005, months: 5 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }, { k: 'fame', delta: -0.01 }] },
    { trait: 'diplomatico', base: 0.55, always: [{ k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'cash', monthsOfCosts: 0.4 }], bad: [{ k: 'growth', monthly: -0.006, months: 5 }] },
  ],
  rivaleChiude: [
    { trait: 'avido', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'costs', factor: 0.96, months: 8 }, { k: 'cash', monthsOfCosts: 0.4 }], bad: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'costs', factor: 1.02, months: 6 }] },
    { trait: 'generoso', base: 0.6, always: [{ k: 'costs', factor: 1.03, months: 5 }], good: [{ k: 'fame', delta: 0.015 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'growth', monthly: -0.004, months: 5 }] },
    { trait: 'studioso', base: 0.6, always: [{ k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'quality', delta: 0.01 }, { k: 'costs', factor: 0.99, months: 8 }], bad: [{ k: 'growth', monthly: -0.006, months: 5 }] },
  ],
  personaFamosa: [
    { trait: 'instancabile', base: 0.45, always: [{ k: 'costs', factor: 1.02, months: 3 }], good: [{ k: 'growth', monthly: 0.014, months: 7 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'quality', delta: -0.015 }] },
    { trait: 'conviviale', base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.4 }], good: [{ k: 'growth', monthly: 0.01, months: 7 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.005, months: 5 }, { k: 'fame', delta: -0.01 }] },
    { trait: 'visionario', base: 0.4, always: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'costs', factor: 1.02, months: 5 }], good: [{ k: 'growth', monthly: 0.02, months: 7 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.008, months: 6 }, { k: 'quality', delta: -0.02 }] },
  ],
  giganteAlleato: [
    { trait: 'accentratore', base: 0.45, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'growth', monthly: 0.013, months: 7 }, { k: 'quality', delta: 0.015 }], bad: [{ k: 'growth', monthly: -0.013, months: 6 }, { k: 'quality', delta: -0.01 }] },
    { trait: 'delegante', base: 0.45, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'growth', monthly: 0.01, months: 7 }, { k: 'quality', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.012, months: 7 }] },
    { trait: 'leale', base: 0.55, always: [{ k: 'costs', factor: 1.04, months: 6 }], good: [{ k: 'growth', monthly: 0.01, months: 6 }, { k: 'quality', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.009, months: 6 }] },
  ],
  repartiDoppi: [
    { trait: 'metodico', base: 0.62, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'costs', factor: 0.98, months: 10 }, { k: 'quality', delta: 0.005 }], bad: [{ k: 'costs', factor: 1.02, months: 6 }] },
    { trait: 'accentratore', base: 0.45, always: [{ k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'costs', factor: 0.96, months: 10 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'growth', monthly: -0.009, months: 6 }, { k: 'quality', delta: -0.01 }] },
    { trait: 'diplomatico', base: 0.55, always: [{ k: 'costs', factor: 1.01, months: 6 }], good: [{ k: 'costs', factor: 0.97, months: 8 }, { k: 'quality', delta: 0.015 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.004, months: 5 }] },
  ],
  impiantiVecchi: [
    { trait: 'pragmatico', base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'costs', factor: 0.96, months: 10 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'cash', monthsOfCosts: -0.3 }, { k: 'growth', monthly: -0.006, months: 5 }] },
    { trait: 'perfezionista', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -1 }], good: [{ k: 'quality', delta: 0.05 }, { k: 'costs', factor: 0.95, months: 12 }, { k: 'growth', monthly: 0.008, months: 6 }], bad: [{ k: 'costs', factor: 1.03, months: 6 }, { k: 'growth', monthly: -0.008, months: 6 }] },
    { trait: 'appagato', base: 0.62, always: [{ k: 'growth', monthly: -0.003, months: 6 }], good: [{ k: 'quality', delta: 0.01 }, { k: 'costs', factor: 0.99, months: 8 }], bad: [{ k: 'costs', factor: 1.03, months: 6 }] },
  ],
  leggeNuova: [
    { trait: 'analitico', base: 0.53, always: [{ k: 'costs', factor: 1.03, months: 5 }], good: [{ k: 'costs', factor: 0.97, months: 10 }], bad: [{ k: 'costs', factor: 1.02, months: 6 }] },
    { trait: 'perfezionista', base: 0.5, always: [{ k: 'costs', factor: 1.07, months: 8 }], good: [{ k: 'quality', delta: 0.045 }, { k: 'growth', monthly: 0.004, months: 6 }], bad: [{ k: 'growth', monthly: -0.006, months: 5 }] },
    { trait: 'visionario', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.5 }, { k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'growth', monthly: 0.018, months: 7 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.008, months: 6 }] },
  ],
  prodottoDiSempre: [
    { trait: 'creativo', base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.4 }], good: [{ k: 'growth', monthly: 0.014, months: 7 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }] },
    { trait: 'appagato', base: 0.62, always: [{ k: 'growth', monthly: -0.003, months: 6 }], good: [{ k: 'costs', factor: 0.97, months: 8 }, { k: 'quality', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.005, months: 6 }] },
    { trait: 'paziente', base: 0.55, always: [{ k: 'costs', factor: 1.02, months: 8 }], good: [{ k: 'growth', monthly: 0.004, months: 8 }, { k: 'quality', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.004, months: 6 }, { k: 'costs', factor: 1.01, months: 4 }] },
  ],
  suMisura: [
    { trait: 'ambizioso', base: 0.4, always: [{ k: 'costs', factor: 1.06, months: 6 }, { k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.022, months: 7 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.011, months: 6 }, { k: 'quality', delta: -0.015 }] },
    { trait: 'appagato', base: 0.65, always: [{ k: 'growth', monthly: -0.003, months: 6 }], good: [{ k: 'quality', delta: 0.015 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'growth', monthly: -0.004, months: 5 }] },
    { trait: 'schietto', base: 0.45, always: [], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.006, months: 6 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'fame', delta: -0.005 }] },
  ],
  pagamentoAnticipato: [
    { trait: 'disilluso', base: 0.55, always: [{ k: 'cash', monthsOfCosts: 0.2 }, { k: 'costs', factor: 1.04, months: 6 }], good: [{ k: 'cash', monthsOfCosts: 0.3 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'growth', monthly: -0.007, months: 6 }] },
    { trait: 'avido', base: 0.5, always: [{ k: 'cash', monthsOfCosts: 0.3 }, { k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'cash', monthsOfCosts: 0.3 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }] },
    { trait: 'prudente', base: 0.6, always: [{ k: 'cash', monthsOfCosts: 0.2 }, { k: 'costs', factor: 1.04, months: 5 }], good: [{ k: 'cash', monthsOfCosts: 0.1 }, { k: 'quality', delta: 0.005 }], bad: [{ k: 'costs', factor: 1.06, months: 5 }] },
  ],
  squadraStanca: [
    { trait: 'generoso', base: 0.55, always: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'growth', monthly: -0.002, months: 3 }], good: [{ k: 'quality', delta: 0.035 }, { k: 'growth', monthly: 0.005, months: 6 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }] },
    { trait: 'avido', base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'growth', monthly: 0.008, months: 6 }, { k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'quality', delta: -0.01 }, { k: 'growth', monthly: -0.004, months: 6 }] },
    { trait: 'delegante', base: 0.5, always: [{ k: 'costs', factor: 1.01, months: 3 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.004, months: 6 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.006, months: 5 }] },
  ],
};

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toCharacters(raw: any): any {
  const { catalogue, ...numbers } = structuredClone(CHARACTER_FOR_OLD_GAMES);
  return {
    ...raw,
    player: raw.player === null ? null : { ...raw.player, knownTraits: {} },
    pack: {
      ...raw.pack,
      params: { ...raw.pack.params, ...numbers },
      setbacks: raw.pack.setbacks.map((def: any) => ({ ...def, options: [...def.options, ...structuredClone(TRAIT_CHOICES_FOR_OLD_GAMES[def.id] ?? [])] })),
      traits: catalogue,
    },
    bonds: {},
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
