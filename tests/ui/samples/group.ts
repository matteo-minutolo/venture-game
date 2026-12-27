/** Samples of groups, on which their pages are built before the engine makes one: see ../samples.test.ts. */
import type { Estimate, Id } from '../../../src/engine/types';
import type { CompanyView, GroupLink, GroupNode, GroupPreview, GroupView, HoldingTermsView, HoldingView, HolderRef, OwnerPath, ViaOption } from '../../../src/engine/viewTypes';

const FIRST = 2_000_000_000;
const about = (value: number): Estimate => ({ low: Math.round(value * 0.8), high: Math.round(value * 1.25), exact: false });
const ME: HolderRef = { id: 900, name: 'Anna Bruni', kind: 'person' };
const FRIEND: HolderRef = { id: 901, name: 'Ugo Prati', kind: 'person' };
const SECTORS = ['software', 'moda', 'energia', 'alimentare', 'salute'];

/** `owns`: who is directly under it, and what part of it. */
interface Knot { id: Id; name: string; isHolding: boolean; value: number; owns: [Id, number][]; listed?: true; blocked?: true }

const FUND: HolderRef = { id: 1_000_000_001, name: 'Fondo Aurora', kind: 'vc' }, PUBLIC_ONE: HolderRef = { id: 0, name: 'Pubblico', kind: 'public' };

/** The group as whoever is at the top has it, `mine` being the part that whoever asks has of the first holding, if it is not they who are at the top; with all the votes of whatever they have more than half of. */
function groupOf(rootId: Id, knots: Knot[], voice: HolderRef | null, mine: number | null = null): GroupView {
  const byId = new Map(knots.map((one) => [one.id, one]));
  const links: GroupLink[] = knots.flatMap(({ id: ownerId, owns }) => owns.map(([companyId, part]) => ({ ownerId, companyId, shares: Math.round(part * 10_000), part })));
  const over = (id: Id) => links.filter(({ companyId }) => companyId === id);
  const levelOf = (id: Id): number => over(id).reduce((most, { ownerId }) => Math.max(most, levelOf(ownerId) + 1), 0);
  const moneyOf = (id: Id): number => (id === rootId ? 1 : over(id).reduce((sum, { ownerId, part }) => sum + part * moneyOf(ownerId), 0));
  const votesOf = (id: Id): number => (id === rootId ? 1 : over(id).reduce((sum, { ownerId, part }) => sum + (votesOf(ownerId) > 0.5 ? part : 0), 0));
  const othersOf = (id: Id, links: GroupLink[], isListed: boolean): GroupNode['others'] => {
    if (id === rootId) return [{ ...(voice ?? FRIEND), part: mine === null ? 1 : 1 - mine }, ...(mine === null ? [] : [{ ...(voice === ME ? FRIEND : ME), part: mine }])];
    const left = 1 - links.reduce((sum, { part }) => sum + part, 0);
    return left < 0.001 ? [] : isListed ? [{ ...PUBLIC_ONE, part: left * 0.7 }, { ...FUND, part: left * 0.3 }] : [{ ...FRIEND, part: left }];
  };
  const throughOf = (id: Id): number => {
    const { isHolding, value, owns } = byId.get(id)!;
    return isHolding ? value + owns.reduce((sum, [under, part]) => sum + part * throughOf(under), 0) : value;
  };
  /** Each level keeps 1.2% of what comes up to it, and the person at the top 26%. */
  const arrivesOf = (id: Id): number => (id === rootId ? 0.74 * (mine ?? 1) : over(id).reduce((sum, { ownerId, part }) => sum + part * 0.988 * arrivesOf(ownerId), 0));
  /** Nobody decides for what a holding whose holders disagree has. */
  const isStuck = (id: Id): boolean => byId.get(id)!.blocked === true || over(id).some(({ ownerId, part }) => part >= 0.5 && isStuck(ownerId));
  const nodes: GroupNode[] = knots.map(({ id, name, isHolding, value, owns, listed, blocked }, i) => ({
    id, name, isHolding, sectorId: isHolding ? null : SECTORS[i % SECTORS.length]!, level: levelOf(id), votes: isStuck(id) ? 0 : votesOf(id), money: moneyOf(id), mine: (mine ?? 1) * moneyOf(id),
    decides: isStuck(id) || votesOf(id) <= 0.5 ? null : voice, isMine: voice === ME && !isStuck(id) && votesOf(id) > 0.5, others: othersOf(id, over(id), listed === true),
    cash: isHolding ? { low: value, high: value, exact: true } : about(value / 20), arrives: arrivesOf(id), costY: isHolding ? 20_000_00 + 8_000_00 * owns.length : null,
    value: about(throughOf(id) * (isHolding ? 0.85 : 1)), through: isHolding ? about(throughOf(id)) : null, dividendY: i % 4 === 0 ? null : 20_000_00 * (i % 3), listed: listed === true,
    blockedSinceIso: blocked === true ? '2041-02-01' : null,
  }));
  nodes.sort((a, b) => a.level - b.level || a.id - b.id);
  links.sort((a, b) => a.ownerId - b.ownerId || a.companyId - b.companyId);
  return { voice, meId: ME.id, rootId, nodes, links };
}

const company = (id: Id, name: string, value: number): Knot => ({ id, name, isHolding: false, value, owns: [] });
const NAMES = [
  'Alfa Tessuti', 'Beta Energia', 'Corvo Software', 'Delta Conserve', 'Elmo Clinica', 'Faro Digitale', 'Gemma Sartoria', 'Istmo Vento', 'Lira Dolciumi', 'Mirto Farma', 'Nilo Reti', 'Orsa Pelle', 'Perla Solare',
  'Quadro Pasta', 'Rovo Lenti', 'Sasso Dati', 'Tela Moda', 'Ulivo Gas', 'Vela Forni', 'Zenit Cura', 'Argo Codici', 'Brezza Lana', 'Cedro Idro', 'Dama Riso', 'Eco Bende', 'Fiume Nuvole', 'Giada Seta', 'Isola Luce',
  'Lampo Olio', 'Marea Sieri',
];

/** Five levels, seven holdings and thirty companies, one of which is reached two ways: what the page must hold in one screen. */
export const LARGE_GROUP: GroupView = (() => {
  const works = NAMES.map((name, i) => company(20 + i, name, (i + 1) * 500_000_00));
  const under = (from: number, n: number, part: number) => works.slice(from, from + n).map(({ id }): [Id, number] => [id, part]);
  const holding = (n: number, name: string, owns: Knot['owns'], more: Partial<Knot> = {}): Knot => ({ id: FIRST + n, name, isHolding: true, value: 300_000_00, owns, ...more });
  return groupOf(FIRST, [
    holding(0, 'Bruni Holding', [[FIRST + 1, 0.51], [FIRST + 5, 1], ...under(0, 3, 0.8)]), holding(1, 'Bruni Moda', [[FIRST + 2, 0.6], ...under(3, 4, 0.55)], { listed: true }),
    holding(2, 'Seta e Lana', [[FIRST + 3, 0.51], ...under(7, 4, 0.51)]), holding(3, 'Lana del Nord', [[FIRST + 4, 0.7], ...under(11, 5, 0.6)]), holding(4, 'Filati Riuniti', under(16, 6, 0.51)),
    holding(5, 'Bruni Energia', [[FIRST + 6, 0.5], ...under(22, 4, 0.9), [20 + 3, 0.2]]), holding(6, 'Vento e Sole', under(26, 4, 0.75), { blocked: true }), ...works,
  ], ME);
})();

/** What most players have at first: a holding over two companies. */
export const SMALL_GROUP: GroupView = groupOf(FIRST, [
  { id: FIRST, name: 'Bruni Holding', isHolding: true, value: 200_000_00, owns: [[20, 1], [21, 0.6]] }, company(20, 'Alfa Tessuti', 900_000_00), company(21, 'Beta Energia', 400_000_00),
], ME);

/** The same of a friend, in which the player has a part of the first holding: they decide for nothing. */
export const GROUP_OF_A_FRIEND: GroupView = groupOf(FIRST, [
  { id: FIRST, name: 'Prati Holding', isHolding: true, value: 200_000_00, owns: [[20, 1], [21, 0.6]] }, company(20, 'Alfa Tessuti', 900_000_00), company(21, 'Beta Energia', 400_000_00),
], FRIEND, 0.32);

/** Of the player with a friend, half each, who do not agree. */
export const GROUP_BLOCKED: GroupView = groupOf(FIRST, [
  { id: FIRST, name: 'Bruni e Prati Holding', isHolding: true, value: 200_000_00, owns: [[20, 1], [21, 0.6]], blocked: true }, company(20, 'Alfa Tessuti', 900_000_00), company(21, 'Beta Energia', 400_000_00),
], null, 0.5);

const NOTHING_IN_THE_WAY: HoldingView['deeds'] = { contribute: null, handUp: null, merge: null, dissolve: null, branch: 'nobodyElse', buyout: 'nobodyElse', list: 'tooYoung' };

/** Of the player alone. */
export const HOLDING: HoldingView = {
  isMine: true, isHeadless: false, isAlone: true, through: about(1_340_000_00), worthToMe: about(1_340_000_00), discount: { total: 0.13, base: 0.1, levels: 0.03, minority: 0, noDividend: 0 },
  owned: [
    { companyId: 20, name: 'Alfa Tessuti', isHolding: false, shares: 10_000, part: 1, value: about(900_000_00), cost: 300_000_00 },
    { companyId: 21, name: 'Beta Energia', isHolding: false, shares: 6_000, part: 0.6, value: about(240_000_00), cost: 200_000_00 },
  ],
  costY: 36_000_00, paidIn: 200_000_00, taxPaid: 1_200_00, lastPaidOutIso: '2040-07-01', blockedSinceIso: null, buyout: null, addMoney: { pricePerShare: 134_00, block: null }, over: [], mergeWith: [{ holdingId: FIRST + 1, name: 'Bruni Moda' }],
  red: null, sellsFrom: 129_98, ifListed: { float: 0.25, before: 1, after: 0.75, staysMine: true, hasPrivate: true }, deeds: NOTHING_IN_THE_WAY,
};
/** Half of it is somebody else's, who has named a price: the player answers. */
export const HOLDING_BLOCKED: HoldingView = {
  ...HOLDING, isMine: false, isAlone: false, worthToMe: about(1_100_000_00), discount: { total: 0.18, base: 0.1, levels: 0.03, minority: 0, noDividend: 0.05 }, lastPaidOutIso: null, blockedSinceIso: '2041-02-01',
  buyout: { by: FRIEND, to: ME, pricePerShare: 134_00, untilIso: '2041-06-20', mine: 'answers', sharesBy: 5_000, sharesTo: 5_000 },
  deeds: { ...NOTHING_IN_THE_WAY, contribute: 'groupBlocked', handUp: 'groupBlocked', merge: 'groupBlocked', branch: null, buyout: 'namedLately', list: 'groupBlocked' },
};
/** Of others: what it has everybody reads, and nothing of its accounts. */
export const HOLDING_OF_OTHERS: HoldingView = {
  ...HOLDING, isMine: false, isAlone: false, worthToMe: null, addMoney: null, owned: HOLDING.owned.map((one) => ({ ...one, cost: null })), costY: null, paidIn: null, taxPaid: null, lastPaidOutIso: null,
  deeds: { contribute: 'notInCharge', handUp: 'notInCharge', merge: 'notInCharge', dissolve: 'notInCharge', branch: 'notInCharge', buyout: 'notInCharge', list: 'notInCharge' },
};

/** Of a company at the bottom of two lines. */
export const OWNERS: NonNullable<CompanyView['owners']> = [
  { path: [ME, { id: FIRST, name: 'Bruni Holding', kind: 'company' }, { id: FIRST + 1, name: 'Bruni Moda', kind: 'company' }], part: 0.2805 },
  { path: [ME, { id: FIRST, name: 'Bruni Holding', kind: 'company' }, { id: FIRST + 5, name: 'Bruni Energia', kind: 'company' }], part: 0.2 },
] satisfies OwnerPath[];

export const VIA: ViaOption[] = [
  { holdingId: FIRST, name: 'Bruni Holding', cash: 200_000_00, boardFrom: null }, { holdingId: FIRST + 1, name: 'Bruni Moda', cash: 1_500_000_00, boardFrom: 800_000_00 },
];

export const HOLDING_TERMS: HoldingTermsView = {
  mother: null, saleTax: 0.012, leastPart: 0.1, personTax: 0.26, cost: 5_000_00, costY: 20_000_00, perCompanyY: 8_000_00, leastCapital: 20_000_00, attention: 12, maxLevels: 5, dividendTax: 0.012, cash: 260_000_00,
  discount: { least: 0.13, most: 0.4 },
  companies: [
    { companyId: 20, name: 'Alfa Tessuti', isHolding: false, shares: 10_000, part: 1, perShare: 90_00, cost: 300_000_00, block: null }, { companyId: 21, name: 'Beta Energia', isHolding: false, shares: 6_000, part: 0.6, perShare: 40_00, cost: 200_000_00, block: null },
    { companyId: 22, name: 'Corvo Software', isHolding: false, shares: 8_000, part: 0.8, perShare: 5_00, cost: 40_000_00, block: 'stillAnIdea' },
  ],
};

/** A second company goes into the holding, and nobody has to be asked. */
export const GROUP_PREVIEW: GroupPreview = {
  refusal: null, before: [{ ...SMALL_GROUP, nodes: SMALL_GROUP.nodes.filter(({ id }) => id !== 21), links: SMALL_GROUP.links.filter(({ companyId }) => companyId !== 21) }], after: [SMALL_GROUP],
  newShares: 2_667, fees: 0, tax: 0, taxPutOff: 10_400_00, worthBefore: about(1_340_000_00), worthAfter: about(1_340_000_00), cash: 0, topUp: null, asks: [], opened: [],
  hands: [{ companyId: 21, name: 'Beta Energia', before: 6_000, after: 0, whole: 10_000, wholeAfter: 10_000 }, { companyId: FIRST, name: 'Bruni Holding', before: 7_333, after: 10_000, whole: 7_333, wholeAfter: 10_000 }],
};
/** It would own itself. */
export const GROUP_REFUSED: GroupPreview = { ...GROUP_PREVIEW, refusal: 'circle', after: null, newShares: null, taxPutOff: 0, worthAfter: GROUP_PREVIEW.worthBefore };
