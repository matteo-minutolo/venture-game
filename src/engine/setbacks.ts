/**
 * What happens to companies and asks for a choice: who decides, how it ends, and what it leaves
 * behind for some months. The cards themselves are in the data pack (`SetbackDef`).
 *
 * The same rule holds for every company: those of the player only wait for an answer, the others
 * are settled the day they come. What comes, when, and how each choice ends are worked out from the
 * seed, the company and the day: they take neither a random number nor an id of the world (see
 * workIds.ts), so that nothing else goes otherwise for them, and doing the same again after a reload
 * ends the same. No price is written here: what a choice does reaches the accounts, and only
 * they reach the price. Of the cash alone the value of a company takes note at once, as of any other.
 */
import { companyAt } from './beside';
import { abilityOf } from './abilities';
import { areaSkill, leadSkill } from './atWork';
import { hasOutsideHolder } from './board';
import { addMonths, quarterStart, ymd } from './calendar';
import type { SetbackDef, SetbackEffect, SetbackNeed, SetbackOption } from './datapack';
import { bumpFame } from './fame';
import { monthlyBurn, QUALITY_RANGE, runwayMonths } from './financials';
import { foundedOf } from './founded';
import { isDecidingExit, openMotion, pendingMotions } from './governance';
import { skillSeen, workSeen } from './inside';
import type { Gone } from './jobs';
import { balance, transfer } from './ledger';
import { DAYS_PER_MONTH } from './longRun';
import { give } from './loosen';
import { attach, count, isMuchMoney, isWorthTelling, movedBy } from './marks';
import type { TraitMark } from './marks';
import { concernsPlayer } from './news';
import { EXEC_AREAS, salaryFor } from './pay';
import { publicSetback } from './publicLife';
import { recentRejections } from './proposals';
import type { RecentRejections } from './proposals';
import { hash01, hashWithLast } from './rng';
import { focusOf, holdsPost } from './roles';
import { hasBeenPlayed } from './succession';
import { vacate } from './team';
import { leverOf, traitsOf } from './traits';
import { WORLD } from './types';
import type {
  Ability, Cents, CommandResult, Company, Day, ErrorCode, ExecArea, Id, LastingEffect, Setback, SetbackCommand, TraitId, World,
} from './types';
import { annualProfit } from './valuation';
import { addWorkNews, newWorkId } from './workIds';

/** How a choice is likely to end, as whoever decides can tell. */
export type RiskWord = 'likely' | 'open' | 'risky';
/** How an answer to whoever is overtaking the company looks to who leads it. */
export type AnswerOutlook = 'poor' | 'good' | 'nearSure';
/** Who has chosen: the player, nobody in time, or a CEO run by the game. In the news. */
export type SettledBy = 'player' | 'silence' | 'ceo';

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

/** What tells these draws from the others that start from the seed and a company, and then each from the others. */
const SETBACK_DRAW = 13;
const PHASE = 0, SHIFT = 1, COMES = 2, OUTCOME = 3, SUBJECT = 4, SHOWN = 5;

// ---- Who decides

/** Whether the player is there to choose: not once the game is over. */
const isPlaying = (w: World): boolean => w.playerId !== null && !w.player!.gameOver;

/** Whether the player leads the company, and is there to choose. */
const playerLeads = (w: World, c: Company): boolean => isPlaying(w) && c.ceoId === w.playerId;

const playerWorksIn = (w: World, c: Company): boolean =>
  isPlaying(w) && (c.ceoId === w.playerId || EXEC_AREAS.some((area) => c.execs[area]?.personId === w.playerId));

/** Whether the choice is the player's: whoever leads answers everything, an executive what is of their area. */
function playerDecides(w: World, c: Company, { area }: SetbackDef): boolean {
  return playerLeads(w, c) || (isPlaying(w) && area !== 'lead' && c.execs[area]?.personId === w.playerId);
}

/**
 * Whether that person may take the option. Of those that ask for a trait one at most: the first whose trait they have, for the definition
 * goes from the one that says most of who takes it. And none for who the game decides for: the player alone is asked.
 */
function isOpenTo(w: World, personId: Id, { options }: SetbackDef, option: SetbackOption): boolean {
  if (option.trait === undefined) return true;
  if (personId !== w.playerId) return false;
  const theirs = traitsOf(w, personId);
  return options.find(({ trait }) => trait !== undefined && theirs.includes(trait)) === option;
}

const deciderOf = (w: World, c: Company, def: SetbackDef): Id => (playerDecides(w, c, def) ? w.playerId! : c.ceoId);

/**
 * The executive that a card is about, if there is one: that of its area, or, for a matter of who
 * leads, one of them, the same as long as the card is open and they stay. Never the player, who is
 * nobody's to pay more or to let go here.
 */
export function subjectOf(w: World, c: Company, { area }: SetbackDef, openedDay: Day): { area: ExecArea; personId: Id } | null {
  const first = Math.floor(EXEC_AREAS.length * hash01(w.seed, c.id, SETBACK_DRAW, SUBJECT, openedDay));
  const areas = area === 'lead' ? EXEC_AREAS.map((_, i) => EXEC_AREAS[(first + i) % EXEC_AREAS.length]!) : [area];
  for (const one of areas) {
    const personId = c.execs[one]?.personId;
    if (personId !== undefined && personId !== w.playerId) return { area: one, personId };
  }
  return null;
}

// ---- What comes, and to whom

/** With fewer months of cash than this a company is short of it. */
const SHORT_OF_CASH_MONTHS = 6;

/**
 * How many months of its accounts count here, the first: those of today for a private company, of which only
 * those inside hear, and for a listed one those everybody has read, or what happens to it, and what
 * it does about it, would tell the others how it is doing before the quarter does.
 */
function monthsKnown(w: World, { listed, history }: Company): number {
  let months = history.length;
  if (!listed) return months;
  const from = quarterStart(w.day);
  while (months > 0 && history[months - 1]!.day > from) months -= 1;
  return months;
}

function isShortOfCash(w: World, c: Company): boolean {
  const months = monthsKnown(w, c), last = c.history[months - 1];
  if (last === undefined) return false;
  const burn = monthlyBurn(c, months);
  return last.cash < 0 || (burn > 0 && last.cash / burn < SHORT_OF_CASH_MONTHS);
}

function isRichInCash(w: World, c: Company): boolean {
  const last = c.history[monthsKnown(w, c) - 1];
  return last !== undefined && last.cash > w.pack.params.model.long.money.cashMonths * Math.max(1, last.revenue - last.profit);
}

/** Those that speak of customers there are already: they do not come to a company the player founded while it sells nothing. */
export const ABOUT_CUSTOMERS: readonly string[] = [
  'cassaCorta', 'fuoriTempo', 'clienteInFuga', 'prodottoDifettoso', 'recensioneFeroce', 'clienteNonPaga', 'pagamentoAnticipato',
];

function hasNeed(w: World, c: Company, def: SetbackDef, need: SetbackNeed): boolean {
  switch (need) {
    case 'exec':
      return subjectOf(w, c, def, w.day) !== null;
    case 'exec2':
      return EXEC_AREAS.filter((area) => c.execs[area] !== null && c.execs[area]!.personId !== w.playerId).length >= 2;
    case 'profit':
      return annualProfit(c, monthsKnown(w, c)) > 0;
    case 'shortCash':
      return isShortOfCash(w, c);
    case 'richCash':
      return isRichInCash(w, c);
    case 'outsider':
      return hasOutsideHolder(w, c);
    case 'private':
      return !c.listed;
    case 'boom':
    case 'crisis':
      return w.markets[c.sectorId]!.phase === need;
  }
}

/** Which kinds may come to the company as it is today. What many of them ask is looked at once: this is asked of every company, every month. */
export function fitting(w: World, c: Company): (def: SetbackDef) => boolean {
  const known = new Map<SetbackNeed, boolean>();
  const has = (def: SetbackDef, need: SetbackNeed): boolean => {
    // Whose executive it is about depends on the kind.
    if (need === 'exec') return hasNeed(w, c, def, need);
    let answer = known.get(need);
    if (answer === undefined) known.set(need, answer = hasNeed(w, c, def, need));
    return answer;
  };
  const sells = c.revenueM > 0 || foundedOf(w, c.id) === null;
  return (def) => def.stages.includes(c.stage) && (sells || !ABOUT_CUSTOMERS.includes(def.id)) && def.needs.every((need) => has(def, need));
}

/** Every so many months each kind has one in which it may come to a company, earlier or later by up to `MOST_SHIFT`... */
const TURN_MONTHS = 30;
/** ...so that from one time to the next there are never fewer than twenty-four, and nobody can tell which it will be. */
const MOST_SHIFT = 6;

/** In which month each kind comes next to a company, or came last, kept beside the world and never saved: most have two years to wait, and it was worked out anew every month. */
interface Turns {
  seed: number;
  companyId: Id;
  /** The last month it was asked for. */
  asked: number;
  /** Of each kind; 0 for one that has not been asked for. */
  months: Int32Array;
  /** Of each kind, how far in the turns the company is. */
  phases: Uint8Array;
}

const turns = new WeakMap<Company, Turns>();

function turnsOf(w: World, c: Company, month: number): Turns {
  const kinds = w.pack.setbacks.length, known = turns.get(c);
  if (known !== undefined && known.seed === w.seed && known.companyId === c.id && known.months.length === kinds && known.asked <= month) {
    known.asked = month;
    return known;
  }
  const phaseOf = hashWithLast(w.seed, c.id, SETBACK_DRAW, PHASE);
  const made: Turns = { seed: w.seed, companyId: c.id, asked: month, months: new Int32Array(kinds), phases: Uint8Array.from({ length: kinds }, (_, kind) => Math.floor(TURN_MONTHS * phaseOf(kind))) };
  turns.set(c, made);
  return made;
}

/** Which turn of that kind this is in the company, if this is its month; or null. */
function turnOf({ seed, companyId, months, phases }: Turns, kind: number, month: number): number | null {
  const phase = phases[kind]!;
  let turn = Math.floor((month + phase) / TURN_MONTHS);
  if (months[kind]! < month) {
    const monthOf = (one: number) => one * TURN_MONTHS - phase + Math.floor((MOST_SHIFT + 1) * hash01(seed, companyId, SETBACK_DRAW, SHIFT, kind, one));
    let next = monthOf(turn);
    if (next < month) next = monthOf(turn += 1);
    months[kind] = next;
  }
  return months[kind] === month ? turn : null;
}

/**
 * What happens to the company this month, if anything: about so many things a year, each kind as often
 * as its weight says among those that fit, and none again within two years. Nothing is remembered for
 * that: each kind has its own months in each company (`turnOf`), and the chance of coming, then, that
 * makes up for all the months it has not.
 */
export function whatHappens(w: World, c: Company, perYear: number, month: number): SetbackDef | null {
  if (perYear <= 0) return null;
  const { setbacks: defs } = w.pack;
  const known = turnsOf(w, c, month);
  let asked: ((def: SetbackDef) => boolean) | null = null;
  const fits = (def: SetbackDef) => (asked ??= fitting(w, c))(def);
  let mayCome: { def: SetbackDef; u: number }[] | null = null;
  for (let kind = 0; kind < defs.length; kind++) {
    const def = defs[kind]!;
    if (!def.stages.includes(c.stage)) continue;
    const turn = turnOf(known, kind, month);
    if (turn !== null && fits(def)) (mayCome ??= []).push({ def, u: hash01(w.seed, c.id, SETBACK_DRAW, COMES, kind, turn) });
  }
  // Most months end here, without a look at all the other kinds.
  if (mayCome === null) return null;
  // The rate at which something comes in a month with that chance, whichever of them it is.
  const rate = -Math.log(1 - Math.min(1, perYear / 12));
  let weights = 0;
  for (const def of defs) {
    if (!fits(def)) continue;
    weights += def.weight;
    // The more there are, the later each comes: once none comes in time, the others need not be looked at.
    if (mayCome.every(({ def: one, u }) => u / ((rate * TURN_MONTHS * one.weight) / weights) >= 1)) return null;
  }
  let first: { def: SetbackDef; at: number } | null = null;
  for (const { def, u } of mayCome) {
    const at = u / ((rate * TURN_MONTHS * def.weight) / weights);
    // Of two in the same month, that which was the more likely to come.
    if (at < 1 && (first === null || at < first.at)) first = { def, at };
  }
  return first?.def ?? null;
}

// ---- How a choice ends

/** The chance that the option ends well, from the ability of who decides, as far as their attention reaches, and from how the area is led. */
function chanceFrom(w: World, def: SetbackDef, option: number, ability: number, area: number): number {
  const { byAbility, byArea, range: [least, most] } = w.pack.params.setbacks;
  const chance = def.options[option]!.base + byAbility * (ability - 0.5) + byArea * (area - 0.5);
  return Math.min(most, Math.max(least, chance));
}

const areaOf = (w: World, c: Company, area: Ability) => (area === 'lead' ? leadSkill(w, c) : areaSkill(w, c, area));

/** The chance that the option ends well with that person deciding. Hidden. */
export function chanceOf(w: World, c: Company, def: SetbackDef, option: number, deciderId: Id): number {
  const ability = abilityOf(w, deciderId, def.area).now * focusOf(w, deciderId);
  return chanceFrom(w, def, option, ability, areaOf(w, c, def.area));
}

/** The same as the observer can tell, from stars alone. */
function chanceSeen(w: World, observerId: Id, c: Company, def: SetbackDef, option: number, deciderId: Id): number {
  return chanceFrom(w, def, option, workSeen(w, observerId, deciderId, def.area), skillSeen(w, observerId, c, def.area));
}

/** The same in a word, from what the observer can tell of who decides: never from what is hidden. */
export function riskWord(w: World, observerId: Id, c: Company, def: SetbackDef, option: number): RiskWord {
  const [open, likely] = w.pack.params.setbacks.words;
  const chance = chanceSeen(w, observerId, c, def, option, deciderOf(w, c, def));
  return chance >= likely ? 'likely' : chance >= open ? 'open' : 'risky';
}

/** What an effect is worth to who weighs a choice, in parts of a year's sales: a rough count, the same for everybody. */
function worthOf(effect: SetbackEffect): number {
  switch (effect.k) {
    case 'growth':
      return effect.monthly * effect.months;
    case 'costs':
      return ((1 - effect.factor) * effect.months) / 12;
    case 'cash':
      return effect.monthsOfCosts / 12;
    case 'quality':
      return effect.delta;
    case 'fame':
      return 0.1 * effect.delta;
    case 'execLeaves':
      return -0.03;
    case 'execPay':
      return 0.01 * (1 - effect.factor);
    case 'seekSale':
      return 0;
  }
}

const worthOfAll = (effects: SetbackEffect[]) => effects.reduce((sum, effect) => sum + worthOf(effect), 0);

/** What a CEO run by the game takes: what they expect most of, by what they can tell; the prudent choice when cash is short, or if nothing looks better. */
function choiceOfCeo(w: World, c: Company, def: SetbackDef): number {
  if (isShortOfCash(w, c)) return def.prudent;
  const expected = def.options.map((option, i) => {
    if (!isOpenTo(w, c.ceoId, def, option)) return -Infinity;
    const { always, good, bad } = option;
    const chance = chanceSeen(w, c.ceoId, c, def, i, c.ceoId);
    return worthOfAll(always) + chance * worthOfAll(good) + (1 - chance) * worthOfAll(bad);
  });
  return expected.reduce((best, value, i) => (value > expected[best]! ? i : best), def.prudent);
}

/** No executive is raised here beyond so many times what the post pays. */
const MOST_PAID = 2;

/** What the executive would be paid a month after such a raise. */
function raisedPay(w: World, c: Company, { area, personId }: NonNullable<ReturnType<typeof subjectOf>>, factor: number): Cents {
  const { salaryM } = c.execs[area]!;
  const most = MOST_PAID * salaryFor(w, c, personId, area);
  return Math.max(salaryM, Math.round(Math.min(most, salaryM * factor)));
}

/**
 * The money that option of the card takes from the company however it ends, at the costs of today: at
 * once, never more than there is, and a month for so many months (null: as long as the executive
 * stays). Of what depends on how it ends, nothing.
 */
export function sureCostOf(w: World, c: Company, card: Setback, option: number): { once: Cents; monthly: { amount: Cents; months: number | null }[] } {
  const def = defOf(w, card)!;
  const subject = subjectOf(w, c, def, card.openedDay);
  const monthly: { amount: Cents; months: number | null }[] = [];
  let once = 0;
  for (const effect of def.options[option]!.always) {
    if (effect.k === 'cash') once += Math.max(0, Math.round(-effect.monthsOfCosts * c.costsM));
    if (effect.k === 'costs' && effect.factor > 1) monthly.push({ amount: Math.round((effect.factor - 1) * c.costsM), months: effect.months });
    if (effect.k === 'execPay' && subject !== null) {
      monthly.push({ amount: raisedPay(w, c, subject, effect.factor) - c.execs[subject.area]!.salaryM, months: null });
    }
  }
  return { once: Math.min(once, Math.max(0, balance(w, c.id))), monthly: monthly.filter(({ amount }) => amount > 0) };
}

/** Puts to the shareholders whether to look for a buyer, unless they are already on it or have just said no. */
function askForBuyer(w: World, c: Company, rejections: () => RecentRejections): void {
  if (c.listed || c.sharesOutstanding === 0 || isDecidingExit(w, c.id)) return;
  if (c.seekingSaleUntil !== null && c.seekingSaleUntil > w.day) return;
  if (pendingMotions(w, c.id).some(({ kind }) => kind === 'seekSale') || rejections().has(c.id, 'seekSale')) return;
  openMotion(w, c.id, 'seekSale', null);
}

/** Something is felt in the company for so many months: from the next on, for the accounts of this one are written. */
export function leaveBehind(w: World, c: Company, months: number, what: Pick<LastingEffect, 'growthM' | 'costs' | 'saidOf'>): void {
  const from = addMonths(w.day - ymd(w.day).d + 1, 1);
  if (c.effects === undefined) give(c, 'effects', []);
  c.effects!.push({ from, until: addMonths(from, months), ...what });
}

function takeEffect(
  w: World, c: Company, effect: SetbackEffect, deciderId: Id, subject: ReturnType<typeof subjectOf>, rejections: () => RecentRejections, marks: TraitMark[],
): void {
  const lasts = (months: number, what: Pick<LastingEffect, 'growthM' | 'costs'>) => leaveBehind(w, c, months, what);
  switch (effect.k) {
    case 'growth':
      return lasts(effect.months, { growthM: effect.monthly });
    case 'costs':
      return lasts(effect.months, { costs: effect.factor });
    case 'cash': {
      const amount: Cents = Math.round(effect.monthsOfCosts * c.costsM);
      if (amount >= 0) transfer(w, WORLD, c.id, amount, 'revenue');
      else transfer(w, c.id, WORLD, Math.min(-amount, Math.max(0, balance(w, c.id))), 'costs');
      return;
    }
    case 'quality': {
      // Work done on the product, or undone: it fades like the rest, or one good choice after another would add up for ever.
      const [least, most] = QUALITY_RANGE;
      const quality = Math.min(most, Math.max(least, c.quality + effect.delta));
      c.polish += quality - c.quality;
      c.quality = quality;
      return;
    }
    case 'fame':
      marks.push(...bumpFame(w, deciderId, effect.delta));
      return;
    case 'execLeaves':
      if (subject !== null) vacate(w, c, subject.area, 'resigned');
      return;
    case 'execPay': {
      if (subject === null) return;
      c.execs[subject.area]!.salaryM = raisedPay(w, c, subject, effect.factor);
      return;
    }
    case 'seekSale':
      return askForBuyer(w, c, rejections);
  }
}

/** So many times that effect; null for one that is all or nothing. */
function times(effect: SetbackEffect, x: number): SetbackEffect | null {
  switch (effect.k) {
    case 'growth':
      return { ...effect, monthly: effect.monthly * x };
    case 'costs':
      return { ...effect, factor: 1 + (effect.factor - 1) * x };
    case 'cash':
      return { ...effect, monthsOfCosts: effect.monthsOfCosts * x };
    case 'quality':
    case 'fame':
      return { ...effect, delta: effect.delta * x };
    case 'execLeaves':
    case 'execPay':
    case 'seekSale':
      return null;
  }
}

/**
 * What the character of who decides adds to how it ends: the bold gain more when it goes well and lose more when it does not, the careful
 * less of both. By a part of the distance from what was to be expected, so that on average it comes to the same.
 */
function spreadOf(w: World, c: Company, { good, bad }: SetbackDef['options'][number], chance: number, endsWell: boolean, deciderId: Id): SetbackEffect[] {
  const risk = leverOf(w, deciderId, 'risk', c.id);
  if (risk === 0) return [];
  const further = risk * (endsWell ? 1 - chance : chance);
  const [came, other] = endsWell ? [good, bad] : [bad, good];
  return [...came.map((effect) => times(effect, further)), ...other.map((effect) => times(effect, -further))].filter((effect) => effect !== null);
}

/** The same with all the money in one sum: a company loses no more than it has, and must not have back a part of what it could not lose. */
function oneSum(effects: SetbackEffect[]): SetbackEffect[] {
  const months = effects.reduce((sum, effect) => sum + (effect.k === 'cash' ? effect.monthsOfCosts : 0), 0);
  return [...effects.filter(({ k }) => k !== 'cash'), ...(months === 0 ? [] : [{ k: 'cash' as const, monthsOfCosts: months }])];
}

/** What those effects do to the money of the company: it loses no more than it has. */
function moneyOf(w: World, c: Company, effects: readonly SetbackEffect[]): Cents {
  const had = balance(w, c.id);
  let left = had;
  for (const effect of effects) if (effect.k === 'cash') left += Math.max(Math.round(effect.monthsOfCosts * c.costsM), -Math.max(0, left));
  return left - had;
}

/** How much of the rest those effects bring: how good they are for the company, with nothing of the money. Only to tell more from less. */
const restOf = (effects: readonly SetbackEffect[]): number => effects.reduce((sum, effect) => {
  if (effect.k === 'growth') return sum + effect.monthly * effect.months;
  if (effect.k === 'costs') return sum + ((1 - effect.factor) * effect.months) / 12;
  return effect.k === 'quality' || effect.k === 'fame' ? sum + effect.delta : sum;
}, 0);

/** The least of that rest worth telling. */
const LEAST_REST = 0.001;

/**
 * Which traits of the player have told on how it ended. First the one that has opened the choice they took, if it was only for who has it
 * (`opened`): that is for the better if it ended well, and is not said twice. Then those that have made more or less of it, asked of the
 * effects themselves; what it has done to the money goes first.
 */
function spreadMarks(w: World, c: Company, always: readonly SetbackEffect[], endsAs: () => SetbackEffect[], opened: TraitId | undefined, endsWell: boolean): TraitMark[] {
  const money = movedBy(w, () => moneyOf(w, c, [...always, ...endsAs()]));
  const rest = movedBy(w, () => restOf(endsAs())).filter(({ by }) => Math.abs(by) >= LEAST_REST);
  count(w, 'setbackCents', money);
  const inMoney = money.filter(({ by }) => isWorthTelling('price', by));
  const others = rest.filter(({ trait }) => !inMoney.some((one) => one.trait === trait));
  const marks = [...inMoney.map(({ trait, by }) => ({ trait, by, cents: Math.abs(by) })), ...others.map((one) => ({ ...one, cents: 0 }))]
    .map(({ trait, by, cents }): TraitMark => ({ trait, way: by > 0 ? 'helped' : 'hurt', what: 'setback', size: isMuchMoney(w, cents) ? 'much' : 'some', ...(cents > 0 && { cents }) }));
  if (opened !== undefined) {
    const way = endsWell ? 'helped' : 'hurt';
    const same = marks.findIndex(({ trait }) => trait === opened);
    const [before] = same === -1 ? [] : marks.splice(same, 1);
    marks.unshift(before?.way === way ? before : { trait: opened, way, what: 'setback', size: 'some' });
  }
  count(w, 'setback', marks.map(({ trait, way }) => ({ trait, by: way === 'helped' ? 1 : -1 })));
  return marks;
}

/** Tells who holds shares in the company or works there, and everybody of a listed one. */
function tell(w: World, c: Company, kind: 'setbackOpened' | 'setbackSettled', data: Record<string, string | number>): void {
  const isTheirs = concernsPlayer(w, c.id, null) || (w.playerId !== null && holdsPost(w, w.playerId, c.id));
  if (!isTheirs && !c.listed) return;
  addWorkNews(w, { kind, companyId: c.id, personId: null, data }, isTheirs);
}

/**
 * Carries out the choice, and tells how it ended. The draw is that of the company, the day the card
 * came and the option: neither what was done since, nor when it is answered, makes another of it.
 */
function settle(
  w: World, c: Company, def: SetbackDef, openedDay: Day, option: number, deciderId: Id, by: SettledBy, rejections = () => recentRejections(w),
): void {
  const likely = chanceOf(w, c, def, option, deciderId);
  const endsWell = hash01(w.seed, c.id, SETBACK_DRAW, OUTCOME, openedDay, option) < likely;
  const { always, good, bad, trait: opened }: SetbackDef['options'][number] & { trait?: TraitId } = def.options[option]!;
  const endsAs = () => oneSum([...(endsWell ? good : bad), ...spreadOf(w, c, def.options[option]!, likely, endsWell, deciderId)]);
  const marks = deciderId === w.playerId ? spreadMarks(w, c, always, endsAs, opened, endsWell) : [];
  const came = endsAs();
  const subject = subjectOf(w, c, def, openedDay);
  // Before what it does, which may take who hears of it out of the company.
  tell(w, c, 'setbackSettled', { def: def.id, option, result: endsWell ? 'good' : 'bad', by, ...(by !== 'ceo' && { decider: deciderId }) });
  const { growthM: monthly, months } = w.pack.params.setbacks.silence;
  // A company whose head decides nothing loses customers in the wait, whatever is done in the end.
  const waited: SetbackEffect[] = by === 'silence' && monthly !== 0 ? [{ k: 'growth', monthly, months }] : [];
  for (const effect of [...always, ...came, ...waited]) takeEffect(w, c, effect, deciderId, subject, rejections, marks);
  // Who has made a name by it, before everybody: not who has chosen to keep out of sight.
  if (deciderId === w.playerId && endsWell && good.some((effect) => effect.k === 'fame' && effect.delta > 0)) publicSetback(w, def.id);
  attach(w, 'setbackSettled', c.id, marks);
}

const settledByCeo = (w: World, c: Company, def: SetbackDef, openedDay: Day, rejections?: () => RecentRejections): void =>
  settle(w, c, def, openedDay, choiceOfCeo(w, c, def), c.ceoId, 'ceo', rejections);

// ---- The cards that wait for the player

/** The open cards, by ascending id: none in a world without a player, for whom alone they wait. */
const openCards = (w: World): Setback[] => (w.playerId === null ? [] : Object.values(w.setbacks));

export const defOf = (w: World, { def }: Setback): SetbackDef | undefined => w.pack.setbacks.find(({ id }) => id === def);

/**
 * The card of that company that waits for the choice of that person, if any. One that is there waits
 * for the player: whoever loses the post it came for still has it while they are being replaced.
 */
export function openCardOf(w: World, personId: Id, c: Company): Setback | null {
  if (personId !== w.playerId) return null;
  return Object.values(w.setbacks).find(({ companyId }) => companyId === c.id) ?? null;
}

/**
 * The order in which the player is shown the options of the card, by their index in the definition: one
 * of its own for each card, the same as long as it is there, so that where an option stands says
 * nothing of it. Answers go by the index, not by the place. Those that ask for a trait the player has not are left out.
 */
export function shownOrder(w: World, card: Setback): number[] {
  const draw = (option: number) => hash01(w.seed, card.companyId, SETBACK_DRAW, SHOWN, card.openedDay, option);
  const def = defOf(w, card)!;
  return def.options.flatMap((option, i) => (isOpenTo(w, w.playerId!, def, option) ? [i] : [])).sort((a, b) => draw(a) - draw(b));
}

/**
 * Whether that person was to choose about something there that has been settled since that day, by
 * their answer or by their silence. The log keeps for years what is about the player.
 */
export function hasSettledSince(w: World, personId: Id, c: Company, since: Day): boolean {
  for (let i = w.news.length - 1; i >= 0 && w.news[i]!.day >= since; i--) {
    const { kind, companyId, data } = w.news[i]!;
    // What was known does not go with who has died or retired (R225).
    if (kind === 'setbackSettled' && companyId === c.id && (data.decider === personId || (personId === w.playerId && hasBeenPlayed(w, Number(data.decider))))) return true;
  }
  return false;
}

/** Each day: cards that nobody has answered in time. */
export function stepSetbacksDay(w: World): void {
  // Whoever lost the post today has no more time to answer: it is for who leads now.
  tidySetbacks(w);
  for (const card of openCards(w)) {
    if (w.day < card.deadlineDay) continue;
    delete w.setbacks[card.id];
    const def = defOf(w, card)!;
    settle(w, w.companies[card.companyId]!, def, card.openedDay, def.prudent, w.playerId!, 'silence');
  }
}

/** Each month, once the companies have had theirs: what happens to whom. */
export function stepSetbacksMonth(w: World): void {
  const { perYear, worldPerYear, days } = w.pack.params.setbacks;
  const { y, m } = ymd(w.day);
  // Every motion of the world is read once at most, not for each company: none is rejected while this goes on.
  let read: RecentRejections | null = null;
  const rejections = () => (read ??= recentRejections(w));
  for (const companyId of [...w.companyIds]) {
    const c = companyAt(w, companyId)!;
    forgetEffects(w, c);
    const def = whatHappens(w, c, playerWorksIn(w, c) ? perYear : worldPerYear, 12 * y + m);
    if (def === null) continue;
    if (!playerDecides(w, c, def)) {
      settledByCeo(w, c, def, w.day, rejections);
    } else if (openCardOf(w, w.playerId!, c) === null) {
      const id = newWorkId(w);
      w.setbacks[id] = { id, companyId: c.id, def: def.id, openedDay: w.day, deadlineDay: w.day + days };
      tell(w, c, 'setbackOpened', { def: def.id });
    }
  }
}

/** Closes the cards of who, or what, is gone. */
export function closeSetbacksOf(w: World, gone: Gone): void {
  if ('personId' in gone) {
    // The player had left every post by then: whoever leads now decides.
    if (gone.personId === w.playerId) tidySetbacks(w);
    return;
  }
  for (const { id, companyId } of openCards(w)) if (companyId === gone.companyId) delete w.setbacks[id];
}

/** After each command and each day: closes the cards that are no longer for the player to answer. Whoever leads the company decides, the same day. */
export function tidySetbacks(w: World): void {
  for (const card of openCards(w)) {
    const [c, def] = [w.companies[card.companyId], defOf(w, card)];
    if (c !== undefined && def !== undefined && playerDecides(w, c, def)) continue;
    delete w.setbacks[card.id];
    if (c !== undefined && def !== undefined) settledByCeo(w, c, def, card.openedDay);
  }
}

// ---- What is left behind, and what is spent against whoever is overtaking the company

const NOTHING = { growthM: 0, costs: 1 };

/**
 * What acts on the company this month besides its people and its market: added to the growth of its
 * sales, and multiplying all its costs. What setbacks have left behind (`Company.effects`), and what
 * it spends against whoever is overtaking it (`Challenge.effort`).
 */
export function lasting(w: World, c: Company): { growthM: number; costs: number } {
  const { effects, challenge } = c;
  const effort = challenge === undefined || challenge.fallen ? undefined : challenge.effort;
  if (effects === undefined && effort === undefined) return NOTHING;
  let [growthM, costs] = [0, 1];
  for (const effect of effects ?? []) {
    if (w.day < effect.from || w.day >= effect.until) continue;
    growthM += effect.growthM ?? 0;
    costs *= effect.costs ?? 1;
  }
  if (effort !== undefined) costs *= 1 + w.pack.params.model.long.overtaken.answer.costs[effort - 1]!;
  return { growthM, costs };
}

function forgetEffects(w: World, c: Company): void {
  if (c.effects === undefined) return;
  // Once empty the list stays: a company that has lost a field is slower to read from then on, for everything that asks about it.
  if (c.effects.some(({ until }) => until <= w.day)) c.effects = c.effects.filter(({ until }) => until > w.day);
}

/** What a month of that effort adds to the answer with so good a head of product: with an average one, what the pack says. */
function progressM(w: World, effort: 1 | 2 | undefined, product: number): number {
  return effort === undefined ? 0 : w.pack.params.model.long.overtaken.answer.perMonth[effort - 1]! * 2 * product;
}

/** The month of a company that everybody can see may be overtaken, before it is: what it does about it goes into `Challenge.answer`. */
export function answerMonth(w: World, c: Company): void {
  const { challenge } = c;
  if (challenge === undefined) return;
  if (!playerLeads(w, c)) {
    const { gameEffort, gameRunwayMonths } = w.pack.params.model.long.overtaken.answer;
    if (gameEffort !== 0 && runwayMonths(w, c) >= gameRunwayMonths) challenge.effort = gameEffort;
    else delete challenge.effort;
  }
  if (challenge.effort === undefined) return;
  challenge.answer = Math.min(1, challenge.answer + progressM(w, challenge.effort, areaSkill(w, c, 'product')));
  const seen = skillSeen(w, w.playerId ?? WORLD, c, 'product');
  challenge.seen = Math.min(1, (challenge.seen ?? 0) + progressM(w, challenge.effort, seen));
}

/** From how well it would have answered by then, in the middle of the usual range, it looks good. */
const GOOD_ANSWER = 0.5;

/**
 * How the answer looks to that person, who leads the company: whether it is about to hold off the
 * fall whenever it comes, or to spare it half of it at the usual time. From how long it usually takes,
 * never from the day it will; and from the stars of who has been at the head of the product, for what
 * has been done and for what will be, never from what it really came to. Null with nothing to answer.
 */
export function challengeOutlook(w: World, observerId: Id, c: Company): AnswerOutlook | null {
  const { challenge } = c;
  if (challenge === undefined || challenge.fallen) return null;
  const monthly = progressM(w, challenge.effort, skillSeen(w, observerId, c, 'product'));
  const [least, most] = w.pack.params.model.long.overtaken.warningMonths;
  const past = (w.day - challenge.sinceDay) / DAYS_PER_MONTH;
  const after = (months: number) => (challenge.seen ?? 0) + monthly * Math.max(0, months - past);
  if (after(least) >= 1) return 'nearSure';
  return after((least + most) / 2) >= GOOD_ANSWER ? 'good' : 'poor';
}

// ---- Commands and checks

export function carryOutSetback(w: World, playerId: Id, cmd: SetbackCommand): CommandResult {
  if (cmd.c === 'answerSetback') {
    const card = w.setbacks[cmd.setbackId];
    if (card === undefined) return refuse('notFound');
    const [c, def] = [w.companies[card.companyId]!, defOf(w, card)!];
    const option = Number.isInteger(cmd.option) ? def.options[cmd.option] : undefined;
    if (!playerDecides(w, c, def) || option === undefined || !isOpenTo(w, playerId, def, option)) return refuse('notAllowed');
    delete w.setbacks[card.id];
    // Whoever left another post there meanwhile has chosen all the same: it binds them no more.
    for (const post of w.careers[playerId] ?? []) if (post.card?.id === card.id) delete post.card;
    settle(w, c, def, card.openedDay, cmd.option, playerId, 'player');
    return { ok: true };
  }
  const c = w.companies[cmd.companyId];
  if (c === undefined) return refuse('notFound');
  if (c.ceoId !== playerId) return refuse('noPost');
  if (c.challenge === undefined || c.challenge.fallen) return refuse('notAllowed');
  if (cmd.effort === 0) delete c.challenge.effort;
  else if (cmd.effort === 1 || cmd.effort === 2) c.challenge.effort = cmd.effort;
  else return refuse('invalidAmount');
  return { ok: true };
}

/** For `checkInvariants`: what is wrong with the open cards and with what they have left behind. */
export function checkSetbacks(w: World, report: (problem: string) => void): void {
  const seen = new Set<Id>();
  for (const card of Object.values(w.setbacks)) {
    const what = `setback ${card.id}`;
    const [c, def] = [w.companies[card.companyId], defOf(w, card)];
    if (c === undefined) report(`${what}: missing company ${card.companyId}`);
    if (def === undefined) report(`${what}: nobody has written ${card.def}`);
    if (c !== undefined && def !== undefined && !playerDecides(w, c, def)) report(`${what}: not for the player to answer`);
    if (seen.has(card.companyId)) report(`company ${card.companyId}: more than one setback is open`);
    seen.add(card.companyId);
    if (card.openedDay > w.day || card.deadlineDay <= w.day) report(`${what}: from ${card.openedDay}, with a deadline on ${card.deadlineDay}`);
  }
  for (const id of w.companyIds) {
    const c = w.companies[id];
    for (const { from, until, growthM, costs } of c?.effects ?? []) {
      if (!(from < until)) report(`company ${id}: an effect from ${from} until ${until}`);
      if (growthM === undefined && costs === undefined) report(`company ${id}: an effect that does nothing`);
    }
    if (c?.challenge?.fallen === true && c.challenge.effort !== undefined) report(`company ${id}: an effort against what has happened`);
  }
}
