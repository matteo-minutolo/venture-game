/**
 * The life cards: what happens between the player and the people they know, and asks for a choice.
 * Here is only what a card may be, and the check of a catalogue and of its words; when one comes, to
 * whom and what it does is for the machinery (`lifeEvents.ts`), which reads nothing else.
 */
import { z } from 'zod';
import { DataPackError } from './datapack';
import { ABILITIES } from './types';
import type { Ability } from './types';

export type LifeTheme = 'friends' | 'work' | 'rivals' | 'teachers' | 'home' | 'money' | 'leisure';
export const LIFE_THEMES: readonly LifeTheme[] = ['friends', 'work', 'rivals', 'teachers', 'home', 'money', 'leisure'];

/** Whom a card is about: somebody alive, never with a real name. */
export type LifeWho =
  /** By their tie with the player; `contact` is somebody they have met without any, `oldContact` one they met five years ago or more, or who knew their family before the game began. */
  | 'friend' | 'rival' | 'mentor' | 'pupil' | 'contact' | 'oldContact'
  /** Who may become so by the rules of ties: a star above in some ability; or younger by ten years, and below the player in some. */
  | 'mentorToBe' | 'pupilToBe'
  /** Of the player's kin, and living. */
  | 'parent'
  /** Who worked in a company where the player did too, in the same years, and does no more. */
  | 'formerColleague'
  /**
   * With a company in common, `{azienda}`: an executive where the player leads; another post where the player has one
   * and does not lead; who leads it where the player is an executive; who sits on a board with the player; a person with
   * shares where the player leads; one with shares of a private company of which the player has some too, and the same of
   * the family of a dead shareholder or leader of it, from whom they come.
   */
  | 'employee' | 'colleague' | 'boss' | 'director' | 'investor' | 'partner' | 'heir';
const WITH_COMPANY: readonly LifeWho[] = ['employee', 'colleague', 'boss', 'director', 'investor', 'partner', 'heir'];
export const LIFE_WHO: readonly LifeWho[] = [
  'friend', 'rival', 'mentor', 'pupil', 'contact', 'oldContact', 'mentorToBe', 'pupilToBe', 'parent', 'formerColleague', ...WITH_COMPANY,
];

/** What must be true besides, so that the card says nothing false. */
export type LifeNeed =
  /** Of the player: they lead a company (`{azienda}` is that one), with at least two executives; they have a post, or none; they live on the least there is. */
  | 'leads' | 'team' | 'post' | 'noPost' | 'livesSimply'
  /** They have a rival; no mentor; no pupil; fewer than the traits a life can give; hardly any attention left. */
  | 'rival' | 'noMentor' | 'noPupil' | 'roomForTrait' | 'tired'
  /** Of the other: they have no post; less money at hand than the player; the player has known them for two years. */
  | 'theyAreIdle' | 'theyArePoorer' | 'knownForYears'
  /** Of the company in common: at least one more person has shares of it. */
  | 'thirdPartner';
export const LIFE_NEEDS: readonly LifeNeed[] = [
  'leads', 'team', 'post', 'noPost', 'livesSimply', 'rival', 'noMentor', 'noPupil', 'roomForTrait', 'tired', 'theyAreIdle', 'theyArePoorer', 'knownForYears', 'thirdPartner',
];

/** The traits an option may ask for, by the ids of the catalogue of traits. */
export const OPTION_TRAITS = [
  'visionario', 'metodico', 'prudente', 'temerario', 'carismatico', 'schivo', 'studioso', 'istintivo', 'leale', 'spregiudicato',
  'paziente', 'impaziente', 'generoso', 'avido', 'diplomatico', 'schietto', 'ambizioso', 'appagato', 'instancabile', 'conviviale',
  'perfezionista', 'pragmatico', 'negoziatore', 'accomodante', 'accentratore', 'delegante', 'creativo', 'analitico',
] as const;
export type OptionTrait = (typeof OPTION_TRAITS)[number];

/** A sum by how much it weighs on the player: a present; a holiday; what one thinks over for a week. */
export type LifeSum = 'small' | 'medium' | 'large';

export type LifeEffect =
  /** Added to what they think of the player, as a note that fades like the others. */
  | { k: 'opinion'; delta: number }
  /** Spent, whatever comes of it. */
  | { k: 'money'; sum: LifeSum }
  /** Given now, and back only as far as `back` says when the months are over: never more than was given. */
  | { k: 'loan'; sum: LifeSum; months: number }
  | { k: 'back'; part: number }
  | { k: 'fame'; delta: number }
  /** Points of attention taken for so many months. */
  | { k: 'attention'; points: number; months: number }
  /** What they become to the player; null ends the tie there is. */
  | { k: 'tie'; tie: 'friend' | 'rival' | 'mentor' | 'pupil' | null }
  /** Those that only life gives, but for the one of bankruptcies. */
  | { k: 'trait'; trait: 'disilluso' | 'ispirato' }
  /** The player gets to know somebody new. */
  | { k: 'meets'; who: 'leader' | 'investor' | 'executive' }
  /** This part of the distance from what the player may reach, closed; `theirs`: in the ability the other is best at. */
  | { k: 'learn'; ability: Ability | 'theirs'; part: number };

export interface LifeOption {
  /** Seen only by a player with this trait. */
  trait?: OptionTrait;
  /** The chance that it ends well, hidden; 1 for what can end in one way alone. */
  base: number;
  always: LifeEffect[];
  good: LifeEffect[];
  bad: LifeEffect[];
}

export interface LifeCardDef {
  id: string;
  theme: LifeTheme;
  /** Somebody of any of these kinds; empty for a card about nobody the world knows. With a company in common, all of them have one. */
  who: LifeWho[];
  /** The player's age, both ends included. */
  age: [number, number];
  /** Of who it is about, what they think of the player. */
  opinion?: [number, number];
  /** The fewest stars of fame of the player. */
  fame?: number;
  needs: LifeNeed[];
  /** How often it comes, relative to the others that fit. */
  weight: number;
  options: LifeOption[];
  /** Which option is taken for who does not answer, from 0. */
  prudent: number;
}

/**
 * The words of the cards, by id, apart from the world. `{nome}` is the full name of who it is about, `{battesimo}` the
 * first one, `{azienda}` the company; `{o|a}` takes the one or the other as they are a man or a woman. The player is
 * always spoken to so that it is the same for both.
 */
export type LifeCardTexts = Record<string, {
  title: string;
  situation: string;
  /** In the order of `LifeCardDef.options`. `now`: of a loan, what is said the day it is given; the rest when it is over. `bad` is not there where it cannot be. */
  options: { label: string; now?: string; good: string; bad?: string }[];
}>;

/** No effect is larger than this. */
export const LIFE_BOUNDS = { opinion: 25, fame: 0.015, points: 20, months: 6, loanMonths: 24, learn: 0.04 } as const;

const text = z.string().min(1);
const upTo = (most: number) => z.number().min(-most).max(most).refine((x) => x !== 0, { error: 'does nothing' });
const sum = z.enum(['small', 'medium', 'large']);
const effect: z.ZodType<LifeEffect> = z.discriminatedUnion('k', [
  z.strictObject({ k: z.literal('opinion'), delta: z.int().min(-LIFE_BOUNDS.opinion).max(LIFE_BOUNDS.opinion).refine((x) => x !== 0, { error: 'does nothing' }) }),
  z.strictObject({ k: z.literal('money'), sum }),
  z.strictObject({ k: z.literal('loan'), sum, months: z.int().min(1).max(LIFE_BOUNDS.loanMonths) }),
  z.strictObject({ k: z.literal('back'), part: z.number().min(0).max(1) }),
  z.strictObject({ k: z.literal('fame'), delta: upTo(LIFE_BOUNDS.fame) }),
  z.strictObject({ k: z.literal('attention'), points: z.int().min(1).max(LIFE_BOUNDS.points), months: z.int().min(1).max(LIFE_BOUNDS.months) }),
  z.strictObject({ k: z.literal('tie'), tie: z.enum(['friend', 'rival', 'mentor', 'pupil']).nullable() }),
  z.strictObject({ k: z.literal('trait'), trait: z.enum(['disilluso', 'ispirato']) }),
  z.strictObject({ k: z.literal('meets'), who: z.enum(['leader', 'investor', 'executive']) }),
  z.strictObject({ k: z.literal('learn'), ability: z.enum([...ABILITIES, 'theirs']), part: z.number().positive().max(LIFE_BOUNDS.learn) }),
]);
const ordered = ([least, most]: [number, number]) => least <= most;
const cardSchema: z.ZodType<LifeCardDef> = z.strictObject({
  id: text,
  theme: z.enum(LIFE_THEMES),
  who: z.array(z.enum(LIFE_WHO)),
  age: z.tuple([z.int().min(18), z.int().max(120)]).refine(ordered, { error: 'range minimum is above its maximum' }),
  opinion: z.tuple([z.int().min(-100), z.int().max(100)]).refine(ordered, { error: 'range minimum is above its maximum' }).optional(),
  fame: z.number().min(1).max(5).optional(),
  needs: z.array(z.enum(LIFE_NEEDS)),
  weight: z.number().positive(),
  options: z.array(z.strictObject({
    trait: z.enum(OPTION_TRAITS).optional(),
    base: z.number().gt(0).max(1),
    always: z.array(effect),
    good: z.array(effect),
    bad: z.array(effect),
  })).min(2).max(4),
  prudent: z.int().nonnegative(),
});

const effectsOf = ({ always, good, bad }: LifeOption): LifeEffect[] => [...always, ...good, ...bad];
const loanOf = ({ always }: LifeOption) => always.find((e) => e.k === 'loan');
const has = (def: LifeCardDef, need: LifeNeed) => def.needs.includes(need);
/** Whether it is about somebody, and of these kinds alone. */
const isOnly = ({ who }: Pick<LifeCardDef, 'who'>, ...kinds: LifeWho[]) => who.length > 0 && who.every((one) => kinds.includes(one));

/** An opinion from which a friend is one, and at which a rival is: the rules of ties. */
const FRIEND_FROM = 60, RIVAL_AT = -50;

/** What the card says of a tie or of a trait would not be true, or there would be nobody to say it of. */
function problemsOfOption(def: LifeCardDef, option: LifeOption, isPrudent: boolean): string[] {
  const problems: string[] = [];
  const all = effectsOf(option);
  const given = option.always.reduce((total, e) => (e.k === 'opinion' ? total + e.delta : total), 0);
  if (isPrudent && (option.trait !== undefined || all.some(({ k }) => k === 'money' || k === 'loan' || k === 'tie' || k === 'trait'))) {
    problems.push('is taken for who does not answer, and spends their money, changes a tie or asks for a trait');
  }
  if (option.base === 1 && option.bad.length > 0) problems.push('can only end well, and says what happens if it does not');
  const backs = [option.always, option.good, option.bad].map((effects) => effects.flatMap((e) => (e.k === 'back' ? [e.part] : [])));
  const lends = loanOf(option) !== undefined;
  if (option.always.filter(({ k }) => k === 'loan').length > 1 || [...option.good, ...option.bad].some(({ k }) => k === 'loan')) problems.push('lends more than once, or only at the end');
  if (backs[0]!.length > 0 || backs[1]!.length !== (lends ? 1 : 0) || backs[2]!.length !== (lends && option.base < 1 ? 1 : 0)) {
    problems.push('does not say once for each end how much of a loan comes back');
  }
  if (def.who.length === 0 && all.some((e) => e.k === 'opinion' || e.k === 'tie' || (e.k === 'learn' && e.ability === 'theirs'))) problems.push('does something to nobody');
  for (const e of all) {
    if (e.k === 'trait' && !has(def, 'roomForTrait')) problems.push('gives a trait to who may have no more');
    if (e.k !== 'tie') continue;
    const [least, most] = def.opinion ?? [-100, 100];
    const isTrue = {
      friend: isOnly(def, 'contact') && has(def, 'knownForYears') && least + given >= FRIEND_FROM,
      rival: isOnly(def, 'contact') && most + given <= RIVAL_AT,
      mentor: isOnly(def, 'mentorToBe') && has(def, 'noMentor'),
      pupil: isOnly(def, 'pupilToBe') && has(def, 'noPupil'),
      none: isOnly(def, 'friend', 'rival', 'mentor', 'pupil'),
    }[e.tie ?? 'none'];
    if (!isTrue) problems.push(`makes a tie (${e.tie ?? 'none'}) that the rules of ties would not have`);
  }
  return problems;
}

function problemsOf(def: LifeCardDef): string[] {
  const problems = def.options.flatMap((option, i) => problemsOfOption(def, option, i === def.prudent).map((problem) => `options.${i}: ${problem}`));
  if (def.options[def.prudent] === undefined) problems.push('prudent: none of its options');
  if (def.options.filter(({ trait }) => trait === undefined).length < 2) problems.push('options: fewer than two for who has no trait');
  if (def.who.length === 0 && (def.opinion !== undefined || def.needs.some((need) => need.startsWith('they') || need === 'knownForYears'))) problems.push('who: asks something of nobody');
  if (has(def, 'thirdPartner') && !isOnly(def, 'partner', 'heir')) problems.push('needs: a third partner where there are not two');
  if (def.who.some((one) => WITH_COMPANY.includes(one)) && !isOnly(def, ...WITH_COMPANY)) problems.push('who: a company in common with some of them only');
  return problems;
}

/** Whether `{azienda}` stands for a company. */
export const hasCompany = (def: Pick<LifeCardDef, 'who' | 'needs'>): boolean => isOnly(def, ...WITH_COMPANY) || def.needs.includes('leads');

const issuesOf = (what: string, error: z.ZodError | undefined): string[] =>
  (error?.issues ?? []).map(({ path, message }) => `${what}.${path.join('.') || '(root)'}: ${message}`);

/** Validates the cards of a pack; throws `DataPackError` listing every problem. */
export function loadLifeCards(raw: unknown): LifeCardDef[] {
  const result = z.array(cardSchema).safeParse(raw);
  const problems = issuesOf('lifeEvents', result.error);
  const cards = result.data ?? [];
  cards.forEach((def, i) => {
    problems.push(...problemsOf(def).map((problem) => `lifeEvents.${def.id}.${problem}`));
    if (cards.findIndex(({ id }) => id === def.id) !== i) problems.push(`lifeEvents.${def.id}: two cards have the same id`);
  });
  if (problems.length > 0) throw new DataPackError(problems);
  return cards;
}

const textsSchema: z.ZodType<LifeCardTexts> = z.record(text, z.strictObject({
  title: text,
  situation: text,
  options: z.array(z.strictObject({ label: text, now: text.optional(), good: text, bad: text.optional() })),
}));

/** What is to be filled in, in braces. */
export const FILL_INS = /\{([^{}]*)\}/g;

/** Validates the words of the cards; throws `DataPackError` listing every problem. */
export function loadLifeCardTexts(raw: unknown, cards: readonly LifeCardDef[]): LifeCardTexts {
  const result = textsSchema.safeParse(raw);
  const problems = issuesOf('lifeEventTexts', result.error);
  const texts = result.data ?? {};
  if (result.success) {
    for (const def of cards) {
      const words = texts[def.id];
      const report = (problem: string) => problems.push(`lifeEventTexts.${def.id}: ${problem}`);
      if (words === undefined) {
        report('nothing for this card');
        continue;
      }
      if (words.options.length !== def.options.length) report(`${words.options.length} options, and there are ${def.options.length}`);
      words.options.forEach((option, i) => {
        const it = def.options[i];
        if (it === undefined) return;
        if ((option.bad === undefined) !== (it.base === 1)) report(`options.${i}: ends badly in words or in fact, and not in both`);
        if ((option.now === undefined) !== (loanOf(it) === undefined)) report(`options.${i}: something to say the day of a loan, without one, or nothing with one`);
      });
      const known = [...(def.who.length === 0 ? [] : ['nome', 'battesimo']), ...(hasCompany(def) ? ['azienda'] : [])];
      const lines = [words.title, words.situation, ...words.options.flatMap(({ label, now = '', good, bad = '' }) => [label, now, good, bad])];
      for (const line of lines) {
        for (const [whole, inside] of line.matchAll(FILL_INS)) {
          const isBySex = def.who.length > 0 && /^[^|]+\|[^|]+$/.test(inside!);
          if (!isBySex && !known.includes(inside!)) report(`nobody knows what to fill in here: ${whole}`);
        }
      }
    }
    for (const id in texts) if (!cards.some((def) => def.id === id)) problems.push(`lifeEventTexts.${id}: no such card`);
  }
  if (problems.length > 0) throw new DataPackError(problems);
  return texts;
}
