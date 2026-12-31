/**
 * No life card is absurd for who is in it, on worlds of many ages: for each card a rule of its own, written here from its words and not from what the engine asks
 * for it, on who it may be about (their posts, the stage of their companies, their age, what they are worth) and on the sums, for who gives and who asks.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { note, seenOpinion, setTie } from '../../src/engine/bonds';
import { loadDataPack } from '../../src/engine/datapack';
import { isOfGroup, isOfHouses } from '../../src/engine/lifeCatalogue';
import { fameStars } from '../../src/engine/fame';
import { estimate, publicNetWorth } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { amountOf } from '../../src/engine/lifeEvents';
import { isInStraits, subjectsOf, theirMonth } from '../../src/engine/lifeFits';
import { operativePayM, salaryFor } from '../../src/engine/pay';
import { age } from '../../src/engine/people';
import { rolesOf } from '../../src/engine/roles';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, World } from '../../src/engine/types';
import { PLAYER, smallWorld, withPlayer } from './helpers';

/** Those of a family, and of the great families, have rules of their own (familyLife.test.ts, houseCards.test.ts): here nobody has one. */
const cards = loadDataPack(rawFittizioIt).lifeEvents.filter((def) => def.theme !== 'family' && !isOfGroup(def) && !isOfHouses(def));

/** What everybody can tell of somebody. */
interface Seen { age: number; heads: Company[]; pay: number; worth: number; posts: number; finance: boolean; fame: number; opinion: number; inStraits: boolean }
/** What there is in the scene. `player` as they are to themself: what they have and are paid. */
interface Scene { them: Seen | null; player: { age: number; cash: number; pay: number; posts: number; works: boolean; ledIds: Id[]; heldIds: Id[] }; company: Company | null }

const GROWN = ['growth', 'mature'];
const isHeadOfGrown = ({ heads }: Seen) => heads.some(({ stage, listed }) => listed || GROWN.includes(stage));
/** Might ask for money, for work or for arms, and nobody would laugh. By what everybody thinks such posts pay: what they really are paid is told to few. */
const mayNeed = (they: Seen) => !isHeadOfGrown(they) && they.pay <= 10_000_00 && they.worth <= 240_000_00;
/** Who has just lost their post, or leads a company that cannot pay its way, may ask whatever they hold. */
const mayBorrow = (they: Seen) => they.inStraits || mayNeed(they);
const isYoung = ({ player }: Scene) => player.age <= 45 && player.cash < 200_000_00 && player.pay <= 6_000_00;

type Rule = (scene: Scene & { them: Seen }) => boolean;
const anybody: Rule = () => true;
/** For each card, whom it would be absurd not to leave out; `anybody` where the words fit all of those they may be about. */
const SENSE: Record<string, Rule> = {
  // Of what is said of the player, and never by themselves.
  laPortaDellUfficio: () => false,
  iContiInPubblico: () => false,
  quantoGuadagni: () => false,
  fattiDiCasa: () => false,
  // A company that would pay the player: not one of theirs.
  unVoltoPerUnAnno: ({ player, company }) => company !== null && !player.ledIds.includes(company.id),
  laFotografiaGiusta: ({ player, company }) => company !== null && !player.ledIds.includes(company.id),
  ilNomeSuiFogli: ({ player, company }) => company !== null && !player.ledIds.includes(company.id),
  laFraseGiaScritta: ({ player, company }) => company !== null && !player.ledIds.includes(company.id),
  ilCartelloneBianco: ({ player, company }) => company !== null && !player.ledIds.includes(company.id),
  dueMinutiAlTelefono: ({ player, company }) => company !== null && !player.ledIds.includes(company.id),
  // Of who is known, whatever they do; of a company, of who leads one.
  laPaginaIntera: anybody,
  laSediaRossa: anybody,
  ilNomeSulPiatto: anybody,
  laSeraDelQuadro: anybody,
  inPrimaFila: anybody,
  unaTargaPerTe: anybody,
  ilLibroDelMestiere: ({ player, company }) => company !== null && player.ledIds.includes(company.id),
  dieciMinutiInPiazza: anybody,
  treGiorniDiRiprese: ({ player, company }) => company !== null && player.ledIds.includes(company.id),
  unDoppioInRete: anybody,
  amicoCercaLavoro: ({ them, company }) => mayNeed(them) && them.posts === 0 && them.age <= 60 && company !== null,
  matrimonioLontano: anybody,
  compagniDiScuola: ({ player }) => player.age <= 80,
  romanzoDaLeggere: anybody,
  segretoRaccontato: anybody,
  bruttoPeriodo: anybody,
  incontroInTreno: ({ them }) => them.age <= 85 && Math.abs(them.opinion) < 30,
  nuovaAmicizia: ({ them }) => them.age <= 80,
  festaConIlRivale: anybody,
  // Of the two that stand, the other is the more famous.
  candidaturaDaSostenere: ({ them }) => them.age <= 75 && them.fame <= 3.5,
  autoPrestata: ({ them, player }) => them.age <= 75 && player.age <= 40,
  traslocoAlTerzoPiano: ({ them, player }) => mayNeed(them) && them.age <= 60 && player.age <= 40,
  solaAndata: ({ player }) => player.age <= 32,
  signoreDiSotto: ({ player }) => player.age <= 40,
  litigioTraSoci: ({ company }) => company !== null && !company.listed,
  cenaSegreta: anybody,
  meritoConteso: ({ player }) => player.age <= 50,
  orariLeggeri: ({ them }) => them.age >= 25 && them.age <= 65,
  pranzoPrimaDelConsiglio: ({ company }) => company?.board != null,
  investitoreTrascurato: anybody,
  erroreDelCapo: ({ them, company }) => them.heads.includes(company!),
  referenza: ({ them }) => them.age <= 68,
  treSabatiAlMercato: isYoung,
  barDellEstate: isYoung,
  manoTesa: anybody,
  battutaAlConvegno: anybody,
  cartePerse: anybody,
  vecchiaOffesa: anybody,
  oTeOMe: ({ them }) => them.opinion < 0,
  caffeSospetti: anybody,
  luttoDelRivale: anybody,
  maestroPropone: ({ them, player }) => them.age >= Math.min(45, player.age),
  maestroInOspedale: anybody,
  maestroSbaglia: anybody,
  stanzaDegliInizi: anybody,
  giovanePromettente: ({ them, player }) => !isHeadOfGrown(them) && player.age - them.age >= 10,
  allievoContraddice: anybody,
  temaSulFuturo: ({ player }) => player.age <= 40,
  pranzoDellaDomenica: anybody,
  operazioneInFamiglia: anybody,
  casaDellInfanzia: anybody,
  ideaPerLAzienda: ({ company }) => company !== null,
  lavoriTroppo: anybody,
  postoSicuro: ({ player }) => player.posts === 0 && player.age <= 35 && player.cash < 2_000_000_00,
  teatroDellaZona: anybody,
  primoAffitto: isYoung,
  piattiNelLavello: isYoung,
  tuttoBene: ({ player }) => player.posts === 0 && player.age <= 32 && player.cash < 2_000_000_00,
  prestitoAmico: ({ them, player }) => mayBorrow(them) && them.age <= 75 && them.worth < player.cash * 50,
  vecchioDebito: anybody,
  garanziaInBanca: ({ them }) => mayBorrow(them) && them.age >= 22 && them.age <= 62,
  piccoloFilm: ({ them }) => !isHeadOfGrown(them) && them.age <= 75,
  // Whoever has just inherited, and does not know what a share is, leads nothing and sits nowhere.
  quoteEreditate: ({ them }) => them.posts === 0,
  bollettaSbagliata: isYoung,
  giovediSera: ({ them }) => them.age <= 75,
  corsoSerale: ({ them, player }) => !them.finance && !isHeadOfGrown(them) && them.age <= 60 && player.age <= 45,
  lezioneInUniversita: ({ player }) => player.age >= 28,
  memorie: ({ player }) => player.age >= 60,
  cinqueMinuti: ({ player }) => player.age <= 40,
  viaggioRimandato: ({ them }) => them.age <= 80,
  letteraDelRivale: ({ player }) => player.age >= 50,
  sceltaDiUnGiovane: ({ them, player }) => !isHeadOfGrown(them) && player.age - them.age >= 14,
  scuolaConIlTuoNome: ({ player }) => player.age >= 55,
  negozioCheChiude: ({ player }) => player.age >= 40,
  discorsoDiUnPremio: anybody,
  piazzaDaRifare: ({ player }) => player.age >= 40,
  personaInComune: anybody,
  ortoDietroCasa: ({ player }) => player.age >= 35,
  primaStanza: ({ player }) => player.age >= 40,
  capitoloSuDiTe: ({ them }) => them.age >= 55 && them.opinion >= 0,
  consigliSenzaPaga: ({ player }) => player.posts === 0,
  vociPerIlCoro: anybody,
  sorpresaQuasi: anybody,
  promessaSulRetro: anybody,
  libroInRitardo: ({ player }) => player.age >= 40,
  bancoAlMercatino: ({ player }) => player.age >= 40,
  unOraAllaRadio: ({ player }) => player.age >= 40,
  trombaAlPianoDiSopra: anybody,
  tavolaInStrada: anybody,
  trenoSbagliato: anybody,
  postoPerUnoSolo: ({ them, player }) => player.posts > 0 && them.age >= 25 && them.age <= 75,
  cosaDettaSottovoce: ({ them }) => them.opinion >= 10,
  quadroConteso: anybody,
  articoloScomodo: anybody,
  riunioneDelLunedi: ({ player }) => player.works,
  telefonoDopoCena: ({ player }) => player.works,
  paretiOPorte: ({ company }) => company !== null,
  bustaCheGira: ({ company }) => company !== null,
  letteraArrabbiata: ({ company }) => company !== null && company.stage !== 'idea',
  ferieDiUnCollega: ({ player }) => player.posts > 0 && player.age <= 65,
  tennisConIlCapo: ({ them, player, company }) => them.heads.includes(company!) && them.age <= 75 && player.age <= 65,
  ritrattoAllIngresso: ({ company }) => company !== null,
  fraseMaiDetta: ({ player }) => player.age >= 30,
  sociInDue: ({ company }) => company !== null && !company.listed,
  porteAperte: ({ player }) => player.heldIds.some((id) => !player.ledIds.includes(id)),
  consiglioSicuro: anybody,
  ideaSottoCasa: ({ player }) => player.age >= 32,
  cheMestiereFai: ({ player }) => player.posts === 0 && player.age <= 75,
  dueBiglietti: ({ them }) => them.opinion <= 55,
  stessaStrada: ({ them }) => them.age <= 78,
  canePerDueSettimane: ({ them }) => them.age <= 85,
  camminataDellaDomenica: ({ player }) => player.age <= 85,
  messaggiVocali: anybody,
  postaDiUnAltro: anybody,
};

function seenOf(w: World, id: Id): Seen {
  const posts = rolesOf(w, id);
  // Shares of a company that has just begun pay for nobody's house.
  const { high } = publicNetWorth(w, id, (companyId) => {
    const c = w.companies[companyId]!;
    return !c.listed && ['idea', 'seed', 'early'].includes(c.stage) ? { low: 0, high: 0, exact: false } : estimate(w, w.playerId!, c, 'valuation');
  }).value;
  return {
    age: age(w, w.persons[id]!), posts: posts.length, worth: high,
    pay: posts.reduce((sum, { kind, area, companyId }) => (kind === 'ceo' || kind === 'cLevel' ? sum + salaryFor(w, w.companies[companyId]!, id, area ?? 'ceo') : sum), 0), fame: fameStars(w.persons[id]!.repIndustry), opinion: seenOpinion(w, id)?.value ?? 0,
    heads: posts.flatMap(({ kind, companyId }) => (kind === 'ceo' || kind === 'chair' ? [w.companies[companyId]!] : [])),
    finance: posts.some(({ area }) => area === 'finance'), inStraits: isInStraits(w, id),
  };
}

/** Somebody who knows a great many people, of every trade and rank, and is loved, hated, taught and followed by some of them. */
function amongPeople(seed: number, start: 'modest' | 'medium' | 'large', years: number, playerAge: number): World {
  const w = withPlayer(start, { ...PLAYER, world: smallWorld(seed, 0.1), age: 30 });
  w.pack.params.lifeEvents.perYear = 0;
  const me = w.playerId!;
  advanceDays(w, years * 365);
  w.persons[me]!.birthDay = w.day - Math.ceil(playerAge * 365.25) - 1;
  // Not what the years have brought: what each start begins with.
  transfer(w, WORLD, me, Math.max(0, w.pack.params.starts[start].cash - balance(w, me)), 'seed');
  const ids = Object.keys(w.persons).map(Number).filter((id) => id !== me && !w.persons[me]!.kin!.parents.includes(id));
  ids.filter((id, i) => rolesOf(w, id).length > 0 || i % 4 === 0).forEach((id, i) => {
    w.player!.met[id] = w.day - 365 * (i % 9);
    const weight = [0, 65, -62, 40, 20, -35, 5][i % 7]!;
    if (weight !== 0) note(w, id, me, 'event', undefined, { weight, cardId: 'nuovaAmicizia' });
    if (i % 7 === 1) setTie(w, id, 'friend', 'card');
  });
  return w;
}

const WORLDS: [number, 'modest' | 'medium' | 'large', number, number][] = [
  [801, 'modest', 0, 22], [802, 'modest', 6, 28], [803, 'medium', 0, 35], [804, 'medium', 12, 47], [805, 'large', 3, 60], [806, 'large', 15, 75], [807, 'medium', 8, 110], [808, 'modest', 20, 52],
];

it('has a rule for every card, and for none there is not', () => {
  expect(Object.keys(SENSE).sort()).toEqual(cards.map(({ id }) => id).sort());
});

describe.each(WORLDS)('world %i, a %s start, after %i years, at %i', (seed, start, years, playerAge) => {
  it('has nobody out of place in any card, and no sum that is absurd for who gives it or who asks', () => {
    const w = amongPeople(seed, start, years, playerAge);
    const me = w.playerId!;
    const cash = balance(w, me);
    const player = { age: age(w, w.persons[me]!), cash, pay: operativePayM(w, me), posts: rolesOf(w, me).length,
      works: rolesOf(w, me).some(({ kind }) => kind === 'ceo' || kind === 'cLevel'), ledIds: w.companyIds.filter((id) => w.companies[id]!.ceoId === me), heldIds: w.companyIds.filter((id) => (w.companies[id]!.shares[me] ?? 0) > 0) };
    let looked = 0;
    for (const def of w.pack.lifeEvents.filter((def) => def.theme !== 'family' && !isOfGroup(def) && !isOfHouses(def))) {
      for (const { personId, companyId } of subjectsOf(w, def)) {
        looked += 1;
        const them = personId === null ? null : seenOf(w, personId);
        const scene = { them, player, company: companyId === null ? null : w.companies[companyId]! };
        const what = () => `${def.id}: ${JSON.stringify({ ...them, heads: them?.heads.map(({ stage, listed }) => `${stage}${listed ? ' listed' : ''}`) })} ${JSON.stringify(player)}`;
        if (them !== null) expect(them.age, what()).toBeGreaterThanOrEqual(18);
        expect(SENSE[def.id]!(scene as Scene & { them: Seen }), what()).toBe(true);
        for (const { always } of def.options) {
          for (const e of always) {
            if ((e.k !== 'money' && e.k !== 'loan') || e.asked !== true) continue;
            const month = theirMonth(w, personId!);
            const amount = amountOf(w, { cash, theirM: month }, e);
            // A few months of theirs at the most, and never more than a tenth of what the player has.
            expect(amount, what()).toBeLessThanOrEqual(5.1 * month);
            expect(amount, what()).toBeLessThanOrEqual(0.105 * cash);
          }
        }
      }
    }
    expect(looked).toBeGreaterThan(200);
  }, 60_000);
});

it('costs what such a thing costs, for who has little and for who has millions', () => {
  const w = withPlayer('medium');
  for (const def of cards) {
    for (const { always } of def.options) {
      for (const e of always) {
        if (e.k !== 'money' && e.k !== 'loan') continue;
        // Either a price of its own, or what somebody asks for themself.
        expect((e.price === undefined) !== (e.asked === undefined), def.id).toBe(true);
        if (e.price === undefined) continue;
        const [poor, rich] = [amountOf(w, { cash: 1_000_00 }, e), amountOf(w, { cash: 1e12 }, e)];
        expect(poor, def.id).toBe(e.price[0]);
        expect(rich, def.id).toBeLessThanOrEqual(e.price[1]);
        expect(rich, def.id).toBeGreaterThanOrEqual(poor);
      }
    }
  }
});
