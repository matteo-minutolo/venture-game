/**
 * The step to version 9, in which the player is offered posts and asks for them, leads a company or
 * leaves it to itself, and is asked to choose when something happens there. A game begun before gets
 * all of it for the player, and nothing for the others: no Chair begins to be paid, nothing happens to
 * companies where the player does not work, and whoever is overtaken still does nothing about it unless
 * the player leads it. Its companies go on exactly as they would have. Frozen once released: it
 * imports nothing, and the numbers it gives old games are written out here.
 */

/** What these numbers were when this step was written, but for the pay of who sits on a board. */
export const JOBS_FOR_OLD_GAMES = {
  offersPerYear: 2,
  perFameStar: 2,
  companiesAMonth: 60,
  leadsOffered: 100,
  maxOpen: 3,
  offerDays: 14,
  answerDays: [7, 21],
  fee: { chair: 0, independent: 0 },
  feeStages: ['growth', 'mature'],
  paidSeats: 5,
  payBand: [0.5, 1.25],
  earlyLeaveDays: 365,
  roundPrice: [0.8, 1.6],
};

/** The same, but for the companies where the player does not work. */
export const SETBACK_RULES_FOR_OLD_GAMES = {
  perYear: 3, worldPerYear: 0, byAbility: 0.35, byArea: 0.25, range: [0.05, 0.95], words: [0.4, 0.65], days: 14,
  silence: { growthM: -0.007, months: 6 },
};
export const ANSWER_FOR_OLD_GAMES = { costs: [0.03, 0.08], perMonth: [0.015, 0.035], gameEffort: 0, gameRunwayMonths: 12 };
export const LEFT_EARLY_FOR_OLD_GAMES = -0.02;

/** What may happen: a copy of `src/datapacks/fittizio-it/setbacks.json` as it was when this step was released. */
export const SETBACKS_FOR_OLD_GAMES: unknown[] = [
  {
    id: 'clienteInFuga', area: 'commercial', stages: ['seed', 'early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [], bad: [{ k: 'growth', monthly: -0.005, months: 4 }] },
      { base: 0.55, always: [], good: [{ k: 'growth', monthly: 0.01, months: 8 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.02, months: 8 }] },
      { base: 0.5, always: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'costs', factor: 0.97, months: 6 }], good: [{ k: 'growth', monthly: 0.015, months: 8 }], bad: [{ k: 'growth', monthly: -0.012, months: 8 }] },
    ],
  },
  {
    id: 'concorrenteOffre', area: 'lead', stages: ['early', 'growth', 'mature'], needs: ['exec'], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'execPay', factor: 1.4 }], good: [], bad: [{ k: 'costs', factor: 1.02, months: 6 }] },
      { base: 0.5, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'quality', delta: 0.03 }, { k: 'growth', monthly: 0.01, months: 6 }], bad: [{ k: 'execLeaves' }, { k: 'growth', monthly: -0.008, months: 6 }] },
      { base: 0.45, always: [{ k: 'execLeaves' }, { k: 'costs', factor: 0.97, months: 6 }], good: [{ k: 'growth', monthly: 0.012, months: 8 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }] },
    ],
  },
  {
    id: 'prodottoDifettoso', area: 'product', stages: ['seed', 'early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'cash', monthsOfCosts: -0.4 }], good: [{ k: 'quality', delta: 0.01 }, { k: 'fame', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.005, months: 4 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'growth', monthly: 0.01, months: 6 }], bad: [{ k: 'growth', monthly: -0.015, months: 8 }, { k: 'fame', delta: -0.01 }] },
      { base: 0.4, always: [], good: [{ k: 'costs', factor: 0.96, months: 8 }, { k: 'growth', monthly: 0.01, months: 6 }], bad: [{ k: 'growth', monthly: -0.02, months: 6 }, { k: 'fame', delta: -0.03 }, { k: 'quality', delta: -0.01 }] },
    ],
  },
  {
    id: 'offertaInattesa', area: 'lead', stages: ['early', 'growth', 'mature', 'decline'], needs: ['private'], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [], good: [], bad: [{ k: 'growth', monthly: -0.005, months: 4 }] },
      { base: 0.45, always: [{ k: 'seekSale' }], good: [{ k: 'growth', monthly: 0.012, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }, { k: 'quality', delta: -0.01 }] },
    ],
  },
  {
    id: 'socioStanco', area: 'finance', stages: ['seed', 'early', 'growth', 'mature'], needs: ['outsider'], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'fame', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.005, months: 3 }] },
      { base: 0.45, always: [{ k: 'costs', factor: 0.96, months: 8 }], good: [{ k: 'fame', delta: 0.02 }, { k: 'growth', monthly: 0.008, months: 6 }], bad: [{ k: 'fame', delta: -0.02 }, { k: 'quality', delta: -0.04 }, { k: 'growth', monthly: -0.01, months: 6 }] },
    ],
  },
  {
    id: 'magazzinoSconto', area: 'finance', stages: ['early', 'growth', 'mature'], needs: ['richCash'], weight: 1.5, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'costs', factor: 0.98, months: 6 }], bad: [{ k: 'costs', factor: 1.01, months: 4 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -1 }], good: [{ k: 'costs', factor: 0.96, months: 10 }, { k: 'growth', monthly: 0.006, months: 8 }, { k: 'cash', monthsOfCosts: 1 }], bad: [{ k: 'costs', factor: 1.04, months: 8 }, { k: 'cash', monthsOfCosts: -0.5 }] },
    ],
  },
  {
    id: 'scioperoInVista', area: 'operations', stages: ['growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'costs', factor: 1.03, months: 8 }], good: [{ k: 'quality', delta: 0.005 }], bad: [{ k: 'costs', factor: 1.02, months: 4 }] },
      { base: 0.5, always: [], good: [{ k: 'costs', factor: 0.96, months: 8 }, { k: 'quality', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.015, months: 6 }, { k: 'costs', factor: 1.04, months: 6 }] },
      { base: 0.4, always: [], good: [{ k: 'costs', factor: 0.95, months: 12 }, { k: 'growth', monthly: 0.005, months: 6 }], bad: [{ k: 'growth', monthly: -0.015, months: 6 }, { k: 'quality', delta: -0.02 }, { k: 'fame', delta: -0.01 }] },
    ],
  },
  {
    id: 'macchinaFerma', area: 'operations', stages: ['early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.9, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [], bad: [{ k: 'growth', monthly: -0.005, months: 3 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.05 }], good: [{ k: 'quality', delta: 0.02 }, { k: 'costs', factor: 0.96, months: 8 }, { k: 'growth', monthly: 0.008, months: 6 }], bad: [{ k: 'growth', monthly: -0.02, months: 7 }, { k: 'costs', factor: 1.03, months: 4 }] },
    ],
  },
  {
    id: 'ordineEnorme', area: 'operations', stages: ['early', 'growth', 'mature'], needs: ['boom'], weight: 1.5, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.02, months: 3 }], good: [{ k: 'growth', monthly: 0.001, months: 6 }], bad: [{ k: 'growth', monthly: -0.004, months: 4 }] },
      { base: 0.45, always: [{ k: 'costs', factor: 1.06, months: 4 }, { k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.025, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.015, months: 6 }, { k: 'quality', delta: -0.03 }] },
    ],
  },
  {
    id: 'fornitoreUnico', area: 'operations', stages: ['idea', 'seed', 'early', 'growth', 'mature'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [], bad: [{ k: 'costs', factor: 1.02, months: 4 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'costs', factor: 0.95, months: 12 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.015, months: 6 }, { k: 'quality', delta: -0.02 }] },
    ],
  },
  {
    id: 'fuoriTempo', area: 'product', stages: ['idea', 'seed', 'early', 'growth'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'quality', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.005, months: 4 }] },
      { base: 0.4, always: [], good: [{ k: 'growth', monthly: 0.02, months: 7 }], bad: [{ k: 'quality', delta: -0.04 }, { k: 'growth', monthly: -0.01, months: 6 }, { k: 'fame', delta: -0.01 }] },
      { base: 0.45, always: [{ k: 'quality', delta: -0.01 }, { k: 'costs', factor: 0.97, months: 6 }], good: [{ k: 'growth', monthly: 0.011, months: 6 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'quality', delta: -0.01 }] },
    ],
  },
  {
    id: 'ideaDalBasso', area: 'product', stages: ['idea', 'seed', 'early', 'growth', 'mature'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.7, always: [{ k: 'costs', factor: 1.01, months: 6 }], good: [{ k: 'quality', delta: 0.003 }], bad: [{ k: 'costs', factor: 1.01, months: 4 }] },
      { base: 0.4, always: [{ k: 'cash', monthsOfCosts: -0.8 }, { k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'growth', monthly: 0.018, months: 8 }, { k: 'quality', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'quality', delta: -0.01 }] },
    ],
  },
  {
    id: 'brevettoAltrui', area: 'product', stages: ['early', 'growth', 'mature'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.9, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [], bad: [{ k: 'costs', factor: 1.01, months: 6 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.01, months: 6 }, { k: 'quality', delta: 0.02 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'cash', monthsOfCosts: -1.5 }, { k: 'growth', monthly: -0.006, months: 5 }] },
      { base: 0.5, always: [{ k: 'costs', factor: 1.04, months: 6 }], good: [{ k: 'quality', delta: 0.04 }, { k: 'growth', monthly: 0.006, months: 6 }], bad: [{ k: 'growth', monthly: -0.015, months: 6 }, { k: 'quality', delta: -0.02 }] },
    ],
  },
  {
    id: 'recensioneFeroce', area: 'commercial', stages: ['seed', 'early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'fame', delta: 0.005 }, { k: 'quality', delta: 0.003 }], bad: [{ k: 'growth', monthly: -0.004, months: 4 }] },
      { base: 0.45, always: [], good: [{ k: 'costs', factor: 0.98, months: 8 }, { k: 'growth', monthly: 0.005, months: 6 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }, { k: 'fame', delta: -0.01 }] },
      { base: 0.4, always: [], good: [{ k: 'growth', monthly: 0.015, months: 7 }, { k: 'fame', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.015, months: 6 }, { k: 'fame', delta: -0.03 }] },
    ],
  },
  {
    id: 'vetrinaNazionale', area: 'commercial', stages: ['idea', 'seed', 'early', 'growth', 'mature'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.75, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'growth', monthly: 0.002, months: 5 }], bad: [] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.9 }], good: [{ k: 'growth', monthly: 0.02, months: 8 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.008, months: 5 }, { k: 'fame', delta: -0.01 }] },
    ],
  },
  {
    id: 'guerraPrezzi', area: 'commercial', stages: ['early', 'growth', 'mature', 'decline'], needs: ['crisis'], weight: 1.5, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'growth', monthly: -0.003, months: 6 }], good: [], bad: [{ k: 'growth', monthly: -0.003, months: 4 }] },
      { base: 0.45, always: [{ k: 'costs', factor: 1.06, months: 6 }], good: [{ k: 'growth', monthly: 0.02, months: 8 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'cash', monthsOfCosts: -0.8 }] },
      { base: 0.5, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'quality', delta: 0.04 }, { k: 'growth', monthly: 0.008, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.018, months: 6 }, { k: 'quality', delta: -0.02 }] },
    ],
  },
  {
    id: 'clienteNonPaga', area: 'finance', stages: ['seed', 'early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'cash', monthsOfCosts: 0.1 }], bad: [{ k: 'cash', monthsOfCosts: -0.3 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'cash', monthsOfCosts: 1 }, { k: 'costs', factor: 0.97, months: 10 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'cash', monthsOfCosts: -1 }, { k: 'growth', monthly: -0.006, months: 6 }] },
    ],
  },
  {
    id: 'contiSbagliati', area: 'finance', stages: ['early', 'growth', 'mature'], needs: ['exec'], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'fame', delta: -0.015 }], good: [{ k: 'quality', delta: 0.005 }], bad: [{ k: 'growth', monthly: -0.004, months: 4 }] },
      { base: 0.5, always: [], good: [{ k: 'costs', factor: 0.95, months: 12 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'fame', delta: -0.03 }, { k: 'growth', monthly: -0.015, months: 6 }, { k: 'cash', monthsOfCosts: -0.3 }] },
    ],
  },
  {
    id: 'cassaCorta', area: 'finance', stages: ['idea', 'seed', 'early', 'growth', 'mature', 'decline'], needs: ['shortCash'], weight: 1.5, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'cash', monthsOfCosts: 0.3 }, { k: 'costs', factor: 1.06, months: 6 }], good: [], bad: [{ k: 'growth', monthly: -0.006, months: 4 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: 0.8 }, { k: 'quality', delta: -0.02 }], good: [{ k: 'costs', factor: 0.96, months: 8 }], bad: [{ k: 'growth', monthly: -0.018, months: 7 }] },
      { base: 0.4, always: [{ k: 'costs', factor: 0.95, months: 6 }], good: [{ k: 'quality', delta: 0.03 }, { k: 'growth', monthly: 0.008, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'quality', delta: -0.04 }, { k: 'growth', monthly: -0.012, months: 6 }, { k: 'fame', delta: -0.01 }] },
    ],
  },
  {
    id: 'lite', area: 'lead', stages: ['early', 'growth', 'mature'], needs: ['exec2'], weight: 1.5, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [], bad: [{ k: 'quality', delta: -0.005 }] },
      { base: 0.37, always: [], good: [{ k: 'quality', delta: 0.04 }, { k: 'growth', monthly: 0.01, months: 7 }, { k: 'costs', factor: 0.97, months: 6 }], bad: [{ k: 'execLeaves' }, { k: 'growth', monthly: -0.008, months: 5 }] },
    ],
  },
  {
    id: 'intervistaScomoda', area: 'lead', stages: ['early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [], good: [], bad: [{ k: 'growth', monthly: -0.003, months: 3 }, { k: 'fame', delta: -0.005 }] },
      { base: 0.45, always: [], good: [{ k: 'growth', monthly: 0.012, months: 7 }, { k: 'fame', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.015, months: 7 }, { k: 'fame', delta: -0.03 }] },
    ],
  },
  {
    id: 'sedeNuova', area: 'lead', stages: ['early', 'growth', 'mature'], needs: ['profit'], weight: 1, prudent: 0,
    options: [
      { base: 0.75, always: [{ k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'costs', factor: 0.99, months: 6 }], bad: [{ k: 'quality', delta: -0.01 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.8 }, { k: 'costs', factor: 1.02, months: 10 }], good: [{ k: 'quality', delta: 0.05 }, { k: 'growth', monthly: 0.015, months: 9 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'costs', factor: 1.04, months: 8 }, { k: 'growth', monthly: -0.008, months: 5 }] },
    ],
  },
  {
    id: 'attaccoInformatico', area: 'operations', stages: ['idea', 'seed', 'early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'growth', monthly: -0.004, months: 5 }], good: [], bad: [{ k: 'costs', factor: 1.02, months: 5 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.2 }], good: [{ k: 'growth', monthly: 0.012, months: 8 }], bad: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'growth', monthly: -0.014, months: 6 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'quality', delta: 0.04 }, { k: 'costs', factor: 0.96, months: 10 }, { k: 'growth', monthly: 0.005, months: 6 }], bad: [{ k: 'growth', monthly: -0.018, months: 6 }, { k: 'costs', factor: 1.03, months: 4 }] },
    ],
  },
  {
    id: 'giovaneTalento', area: 'lead', stages: ['early', 'growth', 'mature'], needs: ['exec'], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 6 }], good: [{ k: 'quality', delta: 0.003 }], bad: [{ k: 'quality', delta: -0.005 }] },
      { base: 0.38, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'quality', delta: 0.04 }, { k: 'growth', monthly: 0.014, months: 7 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.012, months: 7 }] },
    ],
  },
  {
    id: 'premioInatteso', area: 'commercial', stages: ['seed', 'early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 3 }], good: [{ k: 'fame', delta: 0.002 }], bad: [{ k: 'quality', delta: -0.003 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.4 }], good: [{ k: 'growth', monthly: 0.014, months: 7 }, { k: 'fame', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.011, months: 6 }, { k: 'fame', delta: -0.01 }] },
    ],
  },
  {
    id: 'bandoPubblico', area: 'finance', stages: ['idea', 'seed', 'early', 'growth'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.02, months: 5 }], good: [{ k: 'cash', monthsOfCosts: 0.1 }], bad: [] },
      { base: 0.45, always: [{ k: 'costs', factor: 1.05, months: 6 }], good: [{ k: 'cash', monthsOfCosts: 0.8 }, { k: 'quality', delta: 0.03 }, { k: 'growth', monthly: 0.006, months: 6 }], bad: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'growth', monthly: -0.009, months: 6 }] },
    ],
  },
  {
    id: 'rivaleChiude', area: 'commercial', stages: ['early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.02, months: 4 }], good: [{ k: 'growth', monthly: 0.001, months: 5 }], bad: [{ k: 'growth', monthly: -0.002, months: 3 }] },
      { base: 0.5, always: [{ k: 'costs', factor: 1.05, months: 6 }], good: [{ k: 'growth', monthly: 0.015, months: 7 }], bad: [{ k: 'growth', monthly: -0.013, months: 6 }, { k: 'quality', delta: -0.015 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.3 }, { k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'quality', delta: 0.05 }, { k: 'growth', monthly: 0.008, months: 6 }, { k: 'costs', factor: 0.97, months: 6 }], bad: [{ k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.008, months: 6 }] },
    ],
  },
  {
    id: 'personaFamosa', area: 'operations', stages: ['seed', 'early'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'growth', monthly: 0.001, months: 4 }], bad: [{ k: 'growth', monthly: -0.004, months: 3 }] },
      { base: 0.45, always: [{ k: 'costs', factor: 1.06, months: 3 }], good: [{ k: 'growth', monthly: 0.018, months: 7 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.014, months: 6 }, { k: 'quality', delta: -0.02 }] },
      { base: 0.5, always: [{ k: 'fame', delta: -0.005 }], good: [{ k: 'cash', monthsOfCosts: 0.9 }, { k: 'costs', factor: 0.97, months: 6 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'growth', monthly: -0.015, months: 6 }, { k: 'fame', delta: -0.025 }] },
    ],
  },
  {
    id: 'giganteAlleato', area: 'lead', stages: ['seed', 'early', 'growth'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 4 }], good: [{ k: 'growth', monthly: 0.001, months: 4 }], bad: [{ k: 'growth', monthly: -0.002, months: 3 }] },
      { base: 0.45, always: [{ k: 'costs', factor: 1.04, months: 6 }], good: [{ k: 'growth', monthly: 0.02, months: 6 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.016, months: 6 }, { k: 'costs', factor: 1.03, months: 6 }] },
      { base: 0.4, always: [{ k: 'cash', monthsOfCosts: -0.1 }], good: [{ k: 'growth', monthly: 0.01, months: 7 }, { k: 'costs', factor: 0.97, months: 8 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }, { k: 'fame', delta: -0.01 }] },
    ],
  },
  {
    id: 'repartiDoppi', area: 'lead', stages: ['mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 5 }], good: [{ k: 'quality', delta: 0.002 }], bad: [{ k: 'quality', delta: -0.004 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.3 }], good: [{ k: 'costs', factor: 0.95, months: 12 }, { k: 'quality', delta: 0.03 }, { k: 'growth', monthly: 0.004, months: 6 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'quality', delta: -0.02 }] },
      { base: 0.45, always: [{ k: 'costs', factor: 1.03, months: 6 }], good: [{ k: 'growth', monthly: 0.012, months: 7 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.01, months: 6 }, { k: 'quality', delta: -0.03 }] },
    ],
  },
  {
    id: 'impiantiVecchi', area: 'operations', stages: ['mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'costs', factor: 1.01, months: 6 }], good: [], bad: [{ k: 'costs', factor: 1.02, months: 4 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: -0.8 }], good: [{ k: 'costs', factor: 0.95, months: 12 }, { k: 'quality', delta: 0.04 }, { k: 'growth', monthly: 0.01, months: 7 }], bad: [{ k: 'growth', monthly: -0.013, months: 6 }, { k: 'costs', factor: 1.04, months: 6 }] },
      { base: 0.5, always: [{ k: 'cash', monthsOfCosts: -0.4 }, { k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'quality', delta: 0.03 }, { k: 'costs', factor: 0.96, months: 10 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'quality', delta: -0.01 }, { k: 'growth', monthly: -0.006, months: 6 }] },
    ],
  },
  {
    id: 'leggeNuova', area: 'product', stages: ['early', 'growth', 'mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'costs', factor: 1.02, months: 6 }], good: [{ k: 'quality', delta: 0.002 }], bad: [{ k: 'costs', factor: 1.01, months: 6 }] },
      { base: 0.5, always: [{ k: 'costs', factor: 1.05, months: 6 }], good: [{ k: 'growth', monthly: 0.012, months: 6 }, { k: 'quality', delta: 0.03 }, { k: 'fame', delta: 0.01 }], bad: [{ k: 'growth', monthly: -0.011, months: 6 }, { k: 'cash', monthsOfCosts: -0.3 }, { k: 'quality', delta: -0.01 }] },
      { base: 0.42, always: [], good: [{ k: 'costs', factor: 0.95, months: 12 }, { k: 'growth', monthly: 0.006, months: 6 }], bad: [{ k: 'cash', monthsOfCosts: -0.5 }, { k: 'growth', monthly: -0.008, months: 6 }, { k: 'fame', delta: -0.02 }] },
    ],
  },
  {
    id: 'prodottoDiSempre', area: 'product', stages: ['mature', 'decline'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 6 }], good: [{ k: 'quality', delta: 0.002 }], bad: [{ k: 'growth', monthly: -0.002, months: 4 }] },
      { base: 0.42, always: [{ k: 'cash', monthsOfCosts: -0.5 }], good: [{ k: 'growth', monthly: 0.016, months: 7 }, { k: 'quality', delta: 0.03 }], bad: [{ k: 'growth', monthly: -0.014, months: 7 }, { k: 'quality', delta: -0.01 }] },
      { base: 0.48, always: [{ k: 'costs', factor: 1.04, months: 5 }], good: [{ k: 'growth', monthly: 0.008, months: 6 }, { k: 'fame', delta: 0.02 }, { k: 'costs', factor: 0.97, months: 6 }], bad: [{ k: 'growth', monthly: -0.008, months: 6 }, { k: 'fame', delta: -0.01 }] },
    ],
  },
  {
    id: 'suMisura', area: 'product', stages: ['idea', 'seed', 'early'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.8, always: [{ k: 'costs', factor: 1.01, months: 5 }], good: [{ k: 'quality', delta: 0.002 }], bad: [{ k: 'growth', monthly: -0.003, months: 3 }] },
      { base: 0.45, always: [{ k: 'costs', factor: 1.05, months: 6 }], good: [{ k: 'cash', monthsOfCosts: 0.8 }, { k: 'growth', monthly: 0.012, months: 6 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }, { k: 'quality', delta: -0.03 }] },
      { base: 0.42, always: [], good: [{ k: 'quality', delta: 0.04 }, { k: 'fame', delta: 0.01 }, { k: 'growth', monthly: 0.003, months: 6 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }, { k: 'fame', delta: -0.01 }] },
    ],
  },
  {
    id: 'pagamentoAnticipato', area: 'finance', stages: ['seed', 'early', 'growth', 'mature'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [], good: [], bad: [{ k: 'growth', monthly: -0.003, months: 4 }] },
      { base: 0.45, always: [{ k: 'cash', monthsOfCosts: 0.4 }, { k: 'costs', factor: 1.05, months: 8 }], good: [{ k: 'growth', monthly: 0.013, months: 7 }, { k: 'quality', delta: 0.02 }], bad: [{ k: 'growth', monthly: -0.012, months: 6 }, { k: 'cash', monthsOfCosts: -0.5 }] },
      { base: 0.42, always: [], good: [{ k: 'cash', monthsOfCosts: 0.9 }, { k: 'costs', factor: 0.97, months: 8 }], bad: [{ k: 'growth', monthly: -0.014, months: 6 }] },
    ],
  },
  {
    id: 'squadraStanca', area: 'operations', stages: ['idea', 'seed', 'early'], needs: [], weight: 1, prudent: 0,
    options: [
      { base: 0.85, always: [{ k: 'growth', monthly: -0.002, months: 3 }], good: [{ k: 'quality', delta: 0.003 }], bad: [{ k: 'growth', monthly: -0.003, months: 3 }] },
      { base: 0.42, always: [], good: [{ k: 'growth', monthly: 0.012, months: 7 }, { k: 'costs', factor: 0.97, months: 6 }], bad: [{ k: 'quality', delta: -0.03 }, { k: 'growth', monthly: -0.012, months: 6 }] },
      { base: 0.5, always: [{ k: 'costs', factor: 1.06, months: 6 }], good: [{ k: 'quality', delta: 0.04 }, { k: 'growth', monthly: 0.006, months: 7 }], bad: [{ k: 'costs', factor: 1.03, months: 6 }, { k: 'quality', delta: -0.02 }, { k: 'growth', monthly: -0.005, months: 6 }] },
    ],
  },
];

/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toJobs(raw: any): any {
  const { params } = raw.pack;
  const { fame, model } = params;
  const { long } = model;
  return {
    ...raw,
    nextWorkId: 1,
    setbacks: {},
    player: raw.player === null ? null : { ...raw.player, jobOffers: {}, applications: {}, delegated: {} },
    pack: {
      ...raw.pack,
      params: {
        ...params,
        model: { ...model, long: { ...long, overtaken: { ...long.overtaken, answer: structuredClone(ANSWER_FOR_OLD_GAMES) } } },
        fame: { ...fame, events: { ...fame.events, leftEarly: LEFT_EARLY_FOR_OLD_GAMES } },
        jobs: structuredClone(JOBS_FOR_OLD_GAMES),
        setbacks: structuredClone(SETBACK_RULES_FOR_OLD_GAMES),
      },
      setbacks: structuredClone(SETBACKS_FOR_OLD_GAMES),
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
