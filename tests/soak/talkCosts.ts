/**
 * What each answer to what is said of somebody costs them, in the hands of who has most to lose: known by three million, paid by companies for their face, at the head of three that sell to everybody. Each answer is given by the command
 * of the game, in a copy of the same world, once going well and once badly, so that nothing of it is luck; how often it goes well is then what the engine says (`answerChance`), for whatever character. For who measures: no player can do it.
 */
import { addPlayer, advanceDays, applyCommand, createWorld, loadDataPack } from '../../src/engine';
import type { Cents, Id, World } from '../../src/engine';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { beginPopularity } from '../../src/engine/publicLife';
import { facedBy, offersFor, signFace } from '../../src/engine/faces';
import { openAbout, openLifeCards } from '../../src/engine/lifeEvents';
import { answerChance } from '../../src/engine/talk';
import { PUBLIC_FACTS } from '../../src/engine/types';
import type { AnswerHow, PublicFactKind, TraitId } from '../../src/engine/types';
import { headOfThreeShops } from './foundlife';
import { stepsAlone } from './publicAlone';
import { followedBy } from './publicPlay';

export const ANSWERS: readonly AnswerHow[] = ['silent', 'sorry', 'explains', 'denies'];

/** What there is after an answer: followers, belief and fame; what companies pay in a year for their face; and what their part of the companies they lead is worth, three years on. */
interface Left { followers: number; credit: number; fame: number; contracts: number; feesY: Cents; companies: Cents }
export interface Case { seed: number; kind: PublicFactKind; how: AnswerHow; went: 'good' | 'bad'; before: Left; after: Left }

const FOLLOWERS = 3_000_000, PART = 0.3, MONTHS = 36;

/** Paid by as many companies as may be, with a part of each of three that they lead. */
export function onEverybodysLips(seed: number): { w: World; me: Id } {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed });
  w.pack.params.publicLife.reach = 'world';
  beginPopularity(w);
  const me = addPlayer(w, { firstName: 'Paola', lastName: 'Attenti', sex: 'f', age: 40, start: 'large' });
  headOfThreeShops(PART, true)(w, me);
  followedBy(FOLLOWERS)(w, me);
  w.player!.publicLife.presence = 'bold';
  w.persons[me]!.repIndustry = 0.7;
  w.pack.params.publicLife.market.now = 1;
  advanceDays(w, 32);
  const [first, second] = offersFor(w, me).sort((a, b) => b.payM - a.payM);
  for (const offer of [first, second]) if (offer !== undefined) signFace(w, offer.c.id, me, offer.payM);
  return { w, me };
}

function leftOf(w: World, me: Id): Left {
  const led = w.companyIds.map((id) => w.companies[id]!).filter(({ ceoId }) => ceoId === me), { publicLife } = w.player!;
  const paying = facedBy(w, me).filter((c) => c.ceoId !== me);
  return {
    followers: publicLife.followers, credit: publicLife.credit, fame: w.persons[me]!.repIndustry, contracts: paying.length,
    feesY: 12 * paying.reduce((sum, c) => sum + c.faces!.find(({ personId }) => personId === me)!.feeM, 0),
    companies: Math.round(led.reduce((sum, c) => sum + ((c.shares[me] ?? 0) / c.sharesOutstanding) * stepsAlone(w, c.id, MONTHS).value, 0)),
  };
}

/** Of each kind of fact, what each answer leaves, whether it goes well or badly. */
export function costsIn(seed: number): Case[] {
  const { w, me } = onEverybodysLips(seed), before = leftOf(w, me);
  return PUBLIC_FACTS.flatMap((kind) => ANSWERS.flatMap((how) => (how === 'silent' ? (['good'] as const) : (['good', 'bad'] as const)).map((went) => {
    const u = structuredClone(w), { talk } = u.pack.params.publicLife, chance = went === 'good' ? 1 : 0;
    talk.answers[how] = [chance, chance];
    talk.byTrait = {};
    const def = u.pack.lifeEvents.find(({ facts }) => facts?.includes(kind) === true)!;
    openAbout(u, def, { kind, day: u.day, aboutId: 1, name: 'x' });
    const card = openLifeCards(u).find(({ fact }) => fact !== undefined)!, option = def.options.findIndex(({ answer }) => answer === how);
    if (!applyCommand(u, { c: 'answerLife', cardId: card.id, option }).ok) throw new Error(`${kind}, ${how}: not answered`);
    return { seed, kind, how, went, before, after: leftOf(u, me) };
  })));
}

/** How many times what silence takes that answer takes, on average, of who is like that, when that is said, and is true or more than true. By the numbers of the pack alone. */
export function timesOf(w: World, kind: PublicFactKind, how: AnswerHow, isBeyond: boolean, traits: readonly TraitId[]): number {
  const def = w.pack.lifeEvents.find(({ facts }) => facts?.includes(kind) === true)!, { always, good, bad } = def.options.find(({ answer }) => answer === how)!;
  const times = (effects: typeof always) => effects.reduce((sum, e) => (e.k === 'harm' ? sum + e.times : sum), 0);
  const chance = chanceOf(w, how, isBeyond, traits);
  return times(always) + chance * times(good) + (1 - chance) * times(bad);
}
/** How often that answer goes well for who is like that. */
export function chanceOf(w: World, how: AnswerHow, isBeyond: boolean, traits: readonly TraitId[]): number {
  if (how === 'silent') return 1;
  const me = w.persons[w.playerId!]!, was = me.traits;
  me.traits = [...traits];
  const chance = answerChance(w, isBeyond ? { isBeyond } : {}, how);
  me.traits = was;
  return chance;
}
