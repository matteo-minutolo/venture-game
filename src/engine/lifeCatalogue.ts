/**
 * The life cards: what happens between the player and the people they know, and asks for a choice.
 * Here is only what a card may be, and the check of a catalogue and of its words; when one comes, to
 * whom and what it does is for the machinery (`lifeEvents.ts`), which reads nothing else.
 */
import { z } from 'zod';
import type { TraitDef } from './characterPack';
import { DataPackError } from './packError';
import { ABILITIES, ANSWERS, CONDITIONS, GESTURE_KINDS, NOTE_KINDS, PUBLIC_FACTS } from './types';
import type { Ability, AnswerHow, Cents, ConditionId, GestureKind, NoteKind, PublicFactKind, TraitId } from './types';
import type { Closeness } from './viewTypes';

export type LifeTheme = 'friends' | 'work' | 'rivals' | 'teachers' | 'home' | 'money' | 'leisure' | 'family' | 'public';
export const LIFE_THEMES: readonly LifeTheme[] = ['friends', 'work', 'rivals', 'teachers', 'home', 'money', 'leisure', 'family', 'public'];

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
  | 'employee' | 'colleague' | 'boss' | 'director' | 'investor' | 'partner' | 'heir'
  /** Of the player's group, relatives included: a person with a part of a holding for which the player decides, or decides no more because the two halves disagree, which is `{azienda}`; and who leads a company under one of these, which is. */
  | 'groupPartner' | 'groupLeader'
  /** A relative of the player with a part of such a holding, which is `{azienda}`; not who they are married to or court. */
  | 'groupKin'
  /**
   * Of what somebody has left, and of age: another who has received a part of what the player has inherited, and who had in the will so much less than their part that they hold it against
   * the player, neither of them somebody the player is married to or courts; who was played before the player, and has retired; a relative in a pact that the player leads, on the company or
   * holding which is `{azienda}`.
   */
  | 'coHeir' | 'slighted' | 'retired' | 'pactKin'
  /**
   * Of the family of the player, by birth, adoption or marriage: who they court, or are married to; a child of theirs who is not of age, the only
   * minor a card may be about; and, of age, a child, who has married one, a grandchild.
   */
  | 'courted' | 'spouse' | 'child' | 'grownChild' | 'childInLaw' | 'grandchild'
  /** Of another great family, of age, and no relative of the player: of one allied with theirs, of one at feud with it, of one with nothing between the two. */
  | 'allyKin' | 'foeKin' | 'houseKin';
export const WITH_COMPANY: readonly LifeWho[] = ['employee', 'colleague', 'boss', 'director', 'investor', 'partner', 'heir', 'groupPartner', 'groupLeader', 'groupKin', 'pactKin'];
/** Those of who has a group. */
export const GROUP_WHO: readonly LifeWho[] = ['groupPartner', 'groupLeader', 'groupKin'];
/** Those there are when one leaves something to another. */
export const ESTATE_WHO: readonly LifeWho[] = ['coHeir', 'slighted', 'retired', 'pactKin'];
/** Those of a world with great families beside that of the player. */
export const HOUSE_WHO: readonly LifeWho[] = ['allyKin', 'foeKin', 'houseKin'];
export const FAMILY_WHO: readonly LifeWho[] = ['courted', 'spouse', 'child', 'grownChild', 'childInLaw', 'grandchild'];
export const LIFE_WHO: readonly LifeWho[] = [
  'friend', 'rival', 'mentor', 'pupil', 'contact', 'oldContact', 'mentorToBe', 'pupilToBe', 'parent', 'formerColleague', ...WITH_COMPANY, ...FAMILY_WHO, 'coHeir', 'slighted', 'retired', ...HOUSE_WHO,
];

/** What must be true besides, so that the card says nothing false. */
export type LifeNeed =
  /** Of the player: they lead a company (`{azienda}` is that one), with at least two executives; they have a post, or none; they live on the least there is, and could not live better for long; they are not rich; they have shares of some company. */
  | 'leads' | 'team' | 'post' | 'noPost' | 'livesSimply' | 'notRich' | 'holds'
  /** They have a post that is their work, at the head of a company or of an area of one, and not only a seat; they have shares of some company that they do not lead. */
  | 'works' | 'holdsOthers'
  /** They have a rival; no mentor; no pupil; fewer than the traits a life can give; hardly any attention left. */
  | 'rival' | 'noMentor' | 'noPupil' | 'roomForTrait' | 'tired'
  /** Of the other: they have no post, and are of an age to want one; they are worth less than the player, by what everybody can tell; the player has known them for two years. */
  | 'theyAreIdle' | 'theyArePoorer' | 'knownForYears'
  /** Of the other: no event of the player's life has been about them, and they have never spent time together. */
  | 'neverTalked'
  /**
   * Of the other, by what everybody can tell: that they could be short of money (they lead no company but a young one or one in decline, are paid no more than a good
   * way of life costs, and are worth little); the same, or that they have just lost their post or lead a company that cannot pay its way, whatever they hold; that they
   * are at the head of no grown company; that finance is not their trade.
   */
  | 'theyCouldNeed' | 'theyMayBorrow' | 'theyAreNoHead' | 'theyAreNewToFinance'
  /** Of the company in common: at least one more person has shares of it; of the one that the player leads, that it is more than an idea, and has somebody to sell to. */
  | 'thirdPartner' | 'hasCustomers'
  /** Of the player: they are married; they court somebody; besides who the card is about and who they are married to, another relative of theirs, of age, is alive. */
  | 'wed' | 'courts' | 'otherKin'
  /** Of a child who is not of age: they live with the player, and are at no school abroad; so does another child of the player's, neither of them too small to talk. */
  | 'theyLiveHere' | 'twoAtHome'
  /** Of a relative of age: they are not married; they have a post in the company that the player leads, `{azienda}`. */
  | 'theyAreNotWed' | 'theyWorkForMe'
  /** Of a relative: they have finished studying; they have been married for a year at least. */
  | 'theyStudyNoMore' | 'theyAreWedLong'
  /**
   * Of the player: they decide for a holding with at least two companies that work under it. Of the holding in common: it has paid its holders nothing for years; its other half, who the card is
   * about, has named a price and the player has not answered. Of the company in common: somebody else leads another of the group.
   */
  | 'group' | 'groupUnpaid' | 'namedPrice' | 'otherLeader'
  /**
   * Of the player: they decide for a holding that is under another of theirs, and has been there for years. Of the company in common: it is under two such holdings, one above the other. Of who the
   * card is about: they are a child of the player's, and another child leads another company of the group; another relative has a part of the same holding.
   */
  | 'holdingInLine' | 'underTwoHoldings' | 'childrenLead' | 'kinTogether'
  /**
   * Of the player: they have written no will; they have; who was played before them has died, less than a year ago. Of a child of theirs: the player has given something to another relative in
   * these years, and nothing to them. Of the company the player leads, `{azienda}`: who was played before them led it, until the player came to be who is played.
   */
  | 'noWill' | 'hasWill' | 'afterADeath' | 'gaveToAnother' | 'ledByTheLast'
  /** Of the player: a child of theirs, of age, is not married. Of the family of who the card is about: there is a reason for an alliance with that of the player (`tieTerms`); the feud between the two has gone on for years. */
  | 'childToMatch' | 'mayAlly' | 'oldFeud'
  /** Of the player: everybody has heard of them, by a star of popularity at least; a company would pay them to lend it their face, and is `{azienda}`; something they have done could be talked about (`PublicFact`). */
  | 'known' | 'offerWaits' | 'talkedAbout';
/** Those of them that the family alone answers. */
export const FAMILY_NEEDS: readonly LifeNeed[] = ['wed', 'courts', 'otherKin', 'theyLiveHere', 'twoAtHome', 'theyAreNotWed', 'theyWorkForMe', 'theyStudyNoMore', 'theyAreWedLong'];
/** And those that the group of the player does. */
export const GROUP_NEEDS: readonly LifeNeed[] = ['group', 'groupUnpaid', 'namedPrice', 'otherLeader', 'holdingInLine', 'underTwoHoldings', 'childrenLead', 'kinTogether'];
/** And those that wills, gifts and heirs do. */
export const ESTATE_NEEDS: readonly LifeNeed[] = ['noWill', 'hasWill', 'afterADeath', 'gaveToAnother', 'ledByTheLast'];
/** And those of the great families. */
export const HOUSE_NEEDS: readonly LifeNeed[] = ['childToMatch', 'mayAlly', 'oldFeud'];
/** And those of public life. */
export const PUBLIC_NEEDS: readonly LifeNeed[] = ['known', 'offerWaits', 'talkedAbout'];
export const LIFE_NEEDS: readonly LifeNeed[] = [
  'leads', 'team', 'post', 'noPost', 'livesSimply', 'notRich', 'holds', 'works', 'holdsOthers', 'rival', 'noMentor', 'noPupil', 'roomForTrait', 'tired', 'theyAreIdle', 'theyArePoorer', 'knownForYears', 'neverTalked', 'theyCouldNeed', 'theyMayBorrow', 'theyAreNoHead', 'theyAreNewToFinance', 'thirdPartner', 'hasCustomers',
  ...FAMILY_NEEDS, ...GROUP_NEEDS, ...ESTATE_NEEDS, ...HOUSE_NEEDS, ...PUBLIC_NEEDS,
];

/** A sum by how much it weighs on the player: a present; a holiday; what one thinks over for a week. */
export type LifeSum = 'small' | 'medium' | 'large';

/**
 * How much money, beyond how it weighs. `price`: what the thing may cost, the least and the most, for who has little and for who has much. `asked`: what
 * who the card is about asks for themself, by some months of what they earn or live on, as far as the player has it (`LifeParams.asked`). With neither, what the pack says of the size.
 */
export interface LifeMoney { sum: LifeSum; price?: [Cents, Cents]; asked?: true }

/**
 * Whom a card may bring: who leads a company, invests by profession, or directs an area of a company; and, by an invitation that comes to who is known (theme `public`), who leads a large one, somebody of another great family, and
 * who is known by everybody. Those of an invitation may have a real name: nothing is said of them but that the two have met.
 */
export type Met = 'leader' | 'investor' | 'executive' | InvitedMet;
export type InvitedMet = 'greatLeader' | 'greatHouse' | 'known';
export const INVITED_METS: readonly InvitedMet[] = ['greatLeader', 'greatHouse', 'known'];
const METS: readonly Met[] = ['leader', 'investor', 'executive', ...INVITED_METS];

export type LifeEffect =
  /** Added to what they think of the player, as a note that fades like the others. */
  | { k: 'opinion'; delta: number }
  /** Spent, whatever comes of it. */
  | ({ k: 'money' } & LifeMoney)
  /** Given now, and back only as far as `back` says when the months are over: never more than was given. */
  | ({ k: 'loan'; months: number } & LifeMoney)
  | { k: 'back'; part: number }
  | { k: 'fame'; delta: number }
  /** Points of attention taken for so many months. */
  | { k: 'attention'; points: number; months: number }
  /** What they become to the player; null ends the tie there is. */
  | { k: 'tie'; tie: 'friend' | 'rival' | 'mentor' | 'pupil' | null }
  /** Those that only life gives, but for the one of bankruptcies. */
  | { k: 'trait'; trait: 'disilluso' | 'ispirato' }
  /** The player gets to know somebody new. */
  | { k: 'meets'; who: Met }
  /** This part of the distance from what the player may reach, closed; `theirs`: in what the other teaches the player, or else is best at, for all the player can tell. */
  | { k: 'learn'; ability: Ability | 'theirs'; part: number }
  /** How close the player and who they court, or are married to, are: of them there is this and never `opinion`. */
  | { k: 'warmth'; delta: number }
  /** What forms the character of a child: nothing if they have it, its opposite, or no room; so the words tell what the child does, and never that it has. */
  | { k: 'childTrait'; trait: TraitId }
  /** Between the family of who the card is about and that of the player: an alliance, a feud, or, for null, less of the feud there is (`tieByCard`). */
  | { k: 'house'; tie: 'alliance' | 'feud' | null }
  /** Of the public life of the player: so much of those who follow them more, or less; how well they are known, and how much they are believed, 0..1; and the company of the card, with which they sign at what it offers, or begin to talk (`FaceTalks`). */
  | { k: 'followers'; part: number }
  | { k: 'popularity'; delta: number }
  | { k: 'credit'; delta: number }
  | { k: 'face'; how: 'signs' | 'talks' }
  /** Of what is said of them (`LifeCard.fact`): so many times what such a thing takes (talk.ts). */
  | { k: 'harm'; times: number };

export interface LifeOption {
  /** Seen only by a player with this trait. */
  trait?: TraitId;
  /** The chance that it ends well, hidden; 1 for what can end in one way alone. Where it is an answer to what is said of them (`answer`), that is worked out from what is said (`answerChance`, talk.ts). */
  base: number;
  answer?: AnswerHow;
  always: LifeEffect[];
  good: LifeEffect[];
  bad: LifeEffect[];
}

export interface LifeCardDef {
  id: string;
  /** The same card in other words: when that one comes, the words come in turn, those told longest ago first; it is never drawn by itself. */
  sameAs?: string;
  theme: LifeTheme;
  /** Somebody of any of these kinds; empty for a card about nobody the world knows. With a company in common, all of them have one. */
  who: LifeWho[];
  /** The player's age, both ends included; `OLDEST` at the end is for who is older still, too. */
  age: [number, number];
  /** Of who it is about, what they think of the player. */
  opinion?: [number, number];
  /** Of who it is about, how old they are, where what it tells asks for it; anybody of age without. */
  theirAge?: [number, number];
  /** And how many stars of fame they have. */
  theirFame?: [number, number];
  /** How old the child is who it is about; needed for a `child`, and for nobody else. */
  childAge?: [number, number];
  /** How close the player and who they court or are married to are, in the words the player is told it in. */
  closeness?: Closeness[];
  /**
   * What the player, or who it is about, is ill with. Without them a card about the family comes only where neither of the two is seriously ill: nobody is asked
   * to dance in those months.
   */
  myCondition?: ConditionId[];
  theirCondition?: ConditionId[];
  /** The fewest stars of fame of the player. */
  fame?: number;
  /** And of popularity, from the one that `known` asks for: of public life alone. */
  popular?: number;
  needs: LifeNeed[];
  /** What it tells happens once in a life: not even years later does it come again, whoever it would be about. */
  once?: true;
  /** Of public life alone: after so many months it may come again, and not after as many years as the others (`LifeParams.againYears`): another company, another fact. */
  everyMonths?: number;
  /** Of what is said of who is played, the kinds that the words are for: such a card comes with one of them, and never by itself (talk.ts). */
  facts?: PublicFactKind[];
  /** Whoever it is about lives by themself from then on, however it ends. */
  leavesHome?: true;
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

/** The oldest that a card tells apart: whoever has lived longer is as old as this for it, for nobody knows yet how long a player lives. */
export const OLDEST = 120;

/** No effect is larger than this. */
export const LIFE_BOUNDS = { opinion: 25, betrayal: 80, fame: 0.015, points: 20, months: 6, loanMonths: 24, learn: 0.04, warmth: 20, followers: 0.3, popularity: 0.05, credit: 0.2, harm: 2 } as const;

const text = z.string().min(1);
const upTo = (most: number) => z.number().min(-most).max(most).refine((x) => x !== 0, { error: 'does nothing' });
const ordered = ([least, most]: [number, number]) => least <= most;
const money = {
  sum: z.enum(['small', 'medium', 'large']),
  price: z.tuple([z.int().positive(), z.int().positive()]).refine(ordered, { error: 'costs more at the least than at the most' }).optional(),
  asked: z.literal(true).optional(),
};
const effect: z.ZodType<LifeEffect> = z.discriminatedUnion('k', [
  z.strictObject({ k: z.literal('opinion'), delta: z.int().min(-LIFE_BOUNDS.betrayal).max(LIFE_BOUNDS.opinion).refine((x) => x !== 0, { error: 'does nothing' }) }),
  z.strictObject({ k: z.literal('money'), ...money }),
  z.strictObject({ k: z.literal('loan'), ...money, months: z.int().min(1).max(LIFE_BOUNDS.loanMonths) }),
  z.strictObject({ k: z.literal('back'), part: z.number().min(0).max(1) }),
  z.strictObject({ k: z.literal('fame'), delta: upTo(LIFE_BOUNDS.fame) }),
  z.strictObject({ k: z.literal('attention'), points: z.int().min(1).max(LIFE_BOUNDS.points), months: z.int().min(1).max(LIFE_BOUNDS.months) }),
  z.strictObject({ k: z.literal('tie'), tie: z.enum(['friend', 'rival', 'mentor', 'pupil']).nullable() }),
  z.strictObject({ k: z.literal('trait'), trait: z.enum(['disilluso', 'ispirato']) }),
  z.strictObject({ k: z.literal('meets'), who: z.enum(METS) }),
  z.strictObject({ k: z.literal('learn'), ability: z.enum([...ABILITIES, 'theirs']), part: z.number().positive().max(LIFE_BOUNDS.learn) }),
  z.strictObject({ k: z.literal('warmth'), delta: z.int().min(-LIFE_BOUNDS.warmth).max(LIFE_BOUNDS.warmth).refine((x) => x !== 0, { error: 'does nothing' }) }),
  z.strictObject({ k: z.literal('childTrait'), trait: text }),
  z.strictObject({ k: z.literal('house'), tie: z.enum(['alliance', 'feud']).nullable() }),
  z.strictObject({ k: z.literal('followers'), part: upTo(LIFE_BOUNDS.followers) }),
  z.strictObject({ k: z.literal('popularity'), delta: upTo(LIFE_BOUNDS.popularity) }),
  z.strictObject({ k: z.literal('credit'), delta: upTo(LIFE_BOUNDS.credit) }),
  z.strictObject({ k: z.literal('face'), how: z.enum(['signs', 'talks']) }),
  z.strictObject({ k: z.literal('harm'), times: z.number().positive().max(LIFE_BOUNDS.harm) }),
]);
const someOf = <K extends string>(all: readonly K[]) => z.array(z.enum(all)).min(1).refine((some) => new Set(some).size === some.length, { error: 'the same twice' }).optional();
const CLOSENESS: readonly Closeness[] = ['cold', 'distant', 'close', 'inLove'];
const cardSchema: z.ZodType<LifeCardDef> = z.strictObject({
  id: text,
  sameAs: text.optional(),
  theme: z.enum(LIFE_THEMES),
  who: z.array(z.enum(LIFE_WHO)),
  age: z.tuple([z.int().min(18), z.int().max(OLDEST)]).refine(ordered, { error: 'range minimum is above its maximum' }),
  opinion: z.tuple([z.int().min(-100), z.int().max(100)]).refine(ordered, { error: 'range minimum is above its maximum' }).optional(),
  theirAge: z.tuple([z.int().min(18), z.int().max(OLDEST)]).refine(ordered, { error: 'range minimum is above its maximum' }).optional(),
  theirFame: z.tuple([z.number().min(1).max(5), z.number().min(1).max(5)]).refine(ordered, { error: 'range minimum is above its maximum' }).optional(),
  childAge: z.tuple([z.int().min(0), z.int().max(17)]).refine(ordered, { error: 'range minimum is above its maximum' }).optional(),
  closeness: someOf(CLOSENESS),
  myCondition: someOf(CONDITIONS),
  theirCondition: someOf(CONDITIONS),
  fame: z.number().min(1).max(5).optional(),
  popular: z.number().min(1).max(5).multipleOf(0.5).optional(),
  needs: z.array(z.enum(LIFE_NEEDS)),
  once: z.literal(true).optional(),
  everyMonths: z.int().min(3).max(96).optional(),
  facts: someOf(PUBLIC_FACTS),
  leavesHome: z.literal(true).optional(),
  weight: z.number().positive(),
  options: z.array(z.strictObject({
    trait: text.optional(),
    base: z.number().gt(0).max(1),
    answer: z.enum(ANSWERS).optional(),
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

const isCouple = (def: Pick<LifeCardDef, 'who'>) => isOnly(def, 'courted', 'spouse');

/** What the card says of a tie or of a trait would not be true, or there would be nobody to say it of. */
function problemsOfOption(def: LifeCardDef, option: LifeOption, isPrudent: boolean): string[] {
  const problems: string[] = [];
  const all = effectsOf(option);
  const given = (effects: LifeEffect[]) => effects.reduce((total, e) => (e.k === 'opinion' ? total + e.delta : total), 0);
  const isBetrayal = (e: LifeEffect) => e.k === 'opinion' && e.delta < -LIFE_BOUNDS.opinion;
  const ends = [option.good, ...(option.base < 1 ? [option.bad] : [])].map((end) => [...option.always, ...end]);
  if (ends.some((end) => end.some(isBetrayal) && !end.some((e) => e.k === 'tie' && e.tie === 'rival'))) problems.push('takes away as much as a betrayal does, and makes no rival');
  if (isPrudent && (option.trait !== undefined || all.some(({ k }) => k === 'money' || k === 'loan' || k === 'tie' || k === 'trait' || k === 'house'))) {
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
    if (e.k === 'warmth' && !isCouple(def)) problems.push('brings the player closer to somebody they neither court nor are married to');
    if (e.k === 'opinion' && def.who.some((one) => one === 'courted' || one === 'spouse')) problems.push('changes an opinion where there is a warmth');
    if (e.k === 'childTrait' && !isOnly(def, 'child')) problems.push('forms the character of who is no child of the player');
    if ((e.k === 'money' || e.k === 'loan') && e.asked === true && (def.who.length === 0 || e.price !== undefined)) problems.push('gives what is asked to nobody, or at the price of a thing');
    if (e.k === 'trait' && !has(def, 'roomForTrait')) problems.push('gives a trait to who may have no more');
    if (e.k === 'house' && !(e.tie === null ? isOnly(def, 'foeKin') && has(def, 'oldFeud') : isOnly(def, 'houseKin') && (e.tie === 'feud' || has(def, 'mayAlly')))) problems.push(`joins or parts two families (${e.tie ?? 'peace'}) without a reason`);
    if (e.k === 'house' && option.always.includes(e)) problems.push('settles what there is between two families whichever way it ends');
    if (e.k !== 'tie') continue;
    const [least, most] = def.opinion ?? [-100, 100];
    const sums = ends.filter((end) => end.includes(e)).map(given);
    const isTrue = {
      friend: isOnly(def, 'contact') && has(def, 'knownForYears') && least + Math.min(...sums) >= FRIEND_FROM,
      rival: isOnly(def, 'contact') && most + Math.max(...sums) <= RIVAL_AT,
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
  if (def.who.length === 0 && (def.opinion !== undefined || def.theirAge !== undefined || def.theirFame !== undefined || def.needs.some((need) => need.startsWith('they') || need === 'knownForYears' || need === 'neverTalked'))) problems.push('who: asks something of nobody');
  if (has(def, 'thirdPartner') && !isOnly(def, 'partner', 'heir')) problems.push('needs: a third partner where there are not two');
  if (has(def, 'hasCustomers') && !has(def, 'leads')) problems.push('needs: customers of a company that nobody leads');
  if (def.who.some((one) => WITH_COMPANY.includes(one)) && !isOnly(def, ...WITH_COMPANY)) problems.push('who: a company in common with some of them only');
  if ((def.childAge !== undefined) !== def.who.includes('child') || (def.who.includes('child') && !isOnly(def, 'child'))) problems.push('childAge: says how old a child is where there is none, or not where there is one');
  if ((has(def, 'groupUnpaid') || has(def, 'namedPrice')) && !isOnly(def, 'groupPartner', 'groupKin')) problems.push('needs: what a holding has done, of who has no part of one');
  if (has(def, 'kinTogether') && !isOnly(def, 'groupKin')) problems.push('needs: another relative with a part of the holding, where there is none');
  if ((['otherLeader', 'underTwoHoldings', 'childrenLead'] as const).some((need) => has(def, need)) && !isOnly(def, 'groupLeader')) problems.push('needs: another leader, where nobody leads a company of the group');
  if (def.who.includes('child') && (def.theirAge !== undefined || def.theirFame !== undefined)) problems.push('who: asks of a child what is of the grown');
  if ((def.closeness !== undefined && !isCouple(def)) || (def.theirCondition !== undefined && !isOnly(def, 'spouse', 'child'))) problems.push('who: asks of them what is known only of who lives with the player');
  if ((has(def, 'theyLiveHere') || has(def, 'twoAtHome')) && !isOnly(def, 'child')) problems.push('needs: a child at home, about nobody who is one');
  if (has(def, 'gaveToAnother') && !isOnly(def, 'grownChild')) problems.push('needs: what was given to others, of who is no child of the player');
  if (has(def, 'ledByTheLast') && !has(def, 'leads')) problems.push('needs: who led before the player, who leads nothing');
  if (def.who.some((one) => one === 'coHeir' || one === 'slighted') && !has(def, 'afterADeath')) problems.push('who: another heir, where nobody has died');
  if (has(def, 'mayAlly') && !isOnly(def, 'houseKin')) problems.push('needs: a reason for an alliance, of who is of no other great family, or of one that has it');
  if (has(def, 'oldFeud') && !isOnly(def, 'foeKin')) problems.push('needs: an old feud, with who is at none');
  if (has(def, 'noWill') && has(def, 'hasWill')) problems.push('needs: a will, and none');
  const isPublic = def.theme === 'public', effects = def.options.flatMap(({ always, good, bad }) => [...always, ...good, ...bad]);
  if (!isPublic && (def.everyMonths !== undefined || def.popular !== undefined || effects.some((e) => e.k === 'meets' && INVITED_METS.some((who) => who === e.who)) || PUBLIC_NEEDS.some((need) => has(def, need)) || effects.some(({ k }) => k === 'followers' || k === 'popularity' || k === 'credit' || k === 'face'))) problems.push('theme: of public life, and says that it is not');
  if (isPublic && !has(def, 'known')) problems.push('needs: public life, of who may be known by nobody');
  if (effects.some(({ k }) => k === 'face') !== has(def, 'offerWaits')) problems.push('needs: a contract where nobody offers one, or an offer that is never taken');
  const isSaid = has(def, 'talkedAbout');
  if (isSaid !== (def.facts !== undefined) || (isSaid && def.everyMonths !== undefined)) problems.push('facts: of what is said, without what it is about, or as often as it likes');
  if (def.options.some(({ answer, base }) => (answer !== undefined) !== isSaid || (answer === 'silent') !== (isSaid && base === 1)) || (!isSaid && effects.some(({ k }) => k === 'harm'))) problems.push('options: an answer where nothing is said, or none where it is; or silence that may end in two ways');
  if (isSaid && new Set(def.options.map(({ answer }) => answer)).size !== ANSWERS.length) problems.push('options: not one for each answer there is');
  if (has(def, 'theyWorkForMe') && !has(def, 'leads')) problems.push('needs: somebody who works for the player, who leads nothing');
  return problems;
}

/** Whether it asks for what only the family can answer, or does something to it. */
export const isOfFamily = ({ who, needs, myCondition, options }: LifeCardDef): boolean => who.some((one) => FAMILY_WHO.includes(one))
  || needs.some((need) => FAMILY_NEEDS.includes(need)) || myCondition !== undefined || options.some((option) => effectsOf(option).some(({ k }) => k === 'warmth' || k === 'childTrait'));

/** Whether it comes only to who has a holding. */
export const isOfGroup = ({ who, needs }: Pick<LifeCardDef, 'who' | 'needs'>): boolean => who.some((one) => GROUP_WHO.includes(one)) || needs.some((need) => GROUP_NEEDS.includes(need));

/** Whether it is about what somebody leaves to who comes after them. */
export const isOfEstate = ({ who, needs }: Pick<LifeCardDef, 'who' | 'needs'>): boolean => who.some((one) => ESTATE_WHO.includes(one)) || needs.some((need) => ESTATE_NEEDS.includes(need));

/** Whether it is about another great family. */
export const isOfHouses = ({ who, needs }: Pick<LifeCardDef, 'who' | 'needs'>): boolean => who.some((one) => HOUSE_WHO.includes(one)) || needs.some((need) => HOUSE_NEEDS.includes(need));

/** Whether `{azienda}` stands for a company. */
export const hasCompany = (def: Pick<LifeCardDef, 'who' | 'needs'>): boolean => isOnly(def, ...WITH_COMPANY) || def.needs.includes('leads') || def.needs.includes('offerWaits');

const issuesOf = (what: string, error: z.ZodError | undefined): string[] =>
  (error?.issues ?? []).map(({ path, message }) => `${what}.${path.join('.') || '(root)'}: ${message}`);

/** The cards one by one; what they say of each other and of the rest of the pack is for `lifeProblems`. */
export const lifeCardsSchema = z.array(cardSchema);

/** Whether two pieces of a pack say the same, whatever the order in which they do. */
function isAlike(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const mine = Object.entries(a), theirs = b as Record<string, unknown>;
  return mine.length === Object.keys(b).length && mine.every(([key, value]) => Object.hasOwn(b, key) && isAlike(value, theirs[key]));
}
/** Whether the card it says it is the same as is there, comes by itself, and does the same in all. */
function isInOtherWords(cards: readonly LifeCardDef[], def: LifeCardDef): boolean {
  const first = cards.find(({ id }) => id === def.sameAs);
  return first !== undefined && first.sameAs === undefined && isAlike({ ...first, id: def.id, sameAs: def.sameAs }, def);
}
const problemsOfAll = (cards: readonly LifeCardDef[]): string[] => cards.flatMap((def, i) => [
  ...problemsOf(def).map((problem) => `lifeEvents.${def.id}.${problem}`),
  ...(cards.findIndex(({ id }) => id === def.id) !== i ? [`lifeEvents.${def.id}: two cards have the same id`] : []),
  ...(def.sameAs !== undefined && !isInOtherWords(cards, def) ? [`lifeEvents.${def.id}.sameAs: no such card, or not the same`] : []),
]);

/** What in the cards of a pack would not be true, or asks for what the pack does not have. */
export function lifeProblems({ lifeEvents, traits, params: { bonds: { ties } } }: {
  lifeEvents: readonly LifeCardDef[]; traits: readonly TraitDef[]; params: { bonds: BondParams };
}): string[] {
  const isThere = (id: TraitId, fromLife: boolean) => traits.some((def) => def.id === id && (def.opposite === null) === fromLife);
  return [
    ...problemsOfAll(lifeEvents),
    ...lifeEvents.flatMap(({ id, options }) => options.flatMap((option, i) => [
      ...(option.trait !== undefined && !isThere(option.trait, false) ? [`lifeEvents.${id}.options.${i}: asks for a trait nobody has`] : []),
      ...effectsOf(option).flatMap((e) => (e.k === 'trait' && !isThere(e.trait, true) ? [`lifeEvents.${id}.options.${i}: gives a trait that life does not`]
        : e.k === 'childTrait' && !isThere(e.trait, false) ? [`lifeEvents.${id}.options.${i}: forms a trait nobody has`] : [])),
    ])),
    ...(ties.friendFrom !== FRIEND_FROM || ties.rivalAt !== RIVAL_AT ? [`params.bonds.ties: the cards are written for friends from ${FRIEND_FROM} and rivals at ${RIVAL_AT}`] : []),
  ];
}

/** Validates the cards of a pack alone; throws `DataPackError` listing every problem. */
export function loadLifeCards(raw: unknown): LifeCardDef[] {
  const result = lifeCardsSchema.safeParse(raw);
  const cards = result.data ?? [];
  const problems = [...issuesOf('lifeEvents', result.error), ...problemsOfAll(cards)];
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

/** The numbers of what people keep in mind of each other, and of what comes of it (see bonds.ts). */
export interface BondParams {
  /** What each kind of note counts for on the day, from -100 to 100; and in how many years it fades to nothing, in a straight line. */
  weights: Record<NoteKind, number>;
  years: Record<NoteKind, number>;
  /** What being the child of the player, a parent or who they are married to counts for by itself, for as long as they are. */
  kin: { child: number; parent: number; spouse: number };
  /** How many times as long what a child and a parent have lived together before the child was of age is kept in mind. */
  childhood: number;
  /** What the same kind from the same person counts the second time, as a part of the one before; and so on. */
  again: number;
  /** The most that two characters make people like each other, or not. */
  affinity: number;
  /** How many people at most keep the player in mind, and they them. */
  people: number;
  ties: {
    friendFrom: number; friendYears: number; rivalAt: number;
    /** What a mentor has to think of the player, and how many stars they are above them in what they teach; what is added to what the player learns there, as a part of it. */
    mentorFrom: number; mentorStars: number; mentorHelp: number;
    /** How many years younger a pupil is. */
    pupilYears: number;
    /**
     * Time together may make a friend also of who thinks no more than that of the player, once they have known each other for `friendYears`: with such a chance each time, shared among
     * all those with whom the player has spent some in the last year, for who sees everybody is nobody's friend. Who thinks less of them may as well, with a
     * chance that falls fast down to nothing. `cold`: the part that counts of what two characters that do not go together take away, for people get used to each other. Absent in games begun before (`friendsByTime`).
     */
    byTime?: { opinion: number; chance: number; cold: number };
  };
  /** How much an opinion and awe count in `tiltOf`, together 1; and how many stars of fame above somebody give all of it. */
  tilt: { opinion: number; awe: number; aweStars: number };
  /**
   * What a tilt of 1 moves, one entry for each place that reads it: the threshold of a vote and a judgment in stars; the premium of a
   * seller; how far away people come from to work, and what they ask; offers and answers, in stars; the chance to join a round; that of resigning.
   */
  moves: {
    vote: number; judgment: number;
    /** In stars, what an opinion alone, and no awe, moves of who is to lead a company: while it is well, and in trouble. */
    lead: [number, number];
    premium: number; reach: number; pay: number; offers: number; rounds: number; resign: number;
  };
  gestures: {
    aMonth: number;
    /** Months before the same person may be asked again. */
    restMonths: number;
    /** Cost by way of life, points of attention, and for how many months. */
    each: Record<GestureKind, { cost: [Cents, Cents, Cents]; attention: number; months: number }>;
  };
}

/** How often life brings something, and what it costs (see lifeEvents.ts). */
export interface LifeParams {
  perYear: number;
  /** Days between a card and the next, before the first of a game, and to answer. */
  restDays: number;
  firstDays: number;
  answerDays: number;
  /** Years before the same card may come again; and never twice about the same person. */
  againYears: number;
  /** A card that may cost money comes only to who has this many times as much. */
  payTimes: number;
  /** The part of the money the player had at hand when the card came, within limits. */
  sums: Record<LifeSum, { part: number; least: Cents; most: Cents }>;
  /**
   * What somebody asks for themself: so many months of what they earn, or of the usual way of life if that is more, and never more than this part of what the player
   * has. With less than `leastMonths` of it to give nobody asks. Whoever is worth more than `worthMonths` of it is not short of money. A loan is asked only by who has at hand so little that it is at
   * least `loanPart` of it, or by who has just lost their post or leads a company that cannot pay its way: the others would not need it.
   */
  asked: Record<LifeSum, { months: number; part: number }> & { leastMonths: number; loanPart: number; worthMonths: number };
}

const fraction = z.number().min(0).max(1);
const positive = z.number().positive();
const whole = z.int().positive();
const cents = z.int().nonnegative();
const eachOf = <K extends string, T extends z.ZodType>(keys: readonly K[], of: T) => z.record(z.enum(keys), of);

export const bondParamsSchema: z.ZodType<BondParams> = z.strictObject({
  weights: eachOf(NOTE_KINDS, z.int().min(-100).max(100)),
  years: eachOf(NOTE_KINDS, positive),
  kin: z.strictObject({ child: z.int().min(0).max(100), parent: z.int().min(0).max(100), spouse: z.int().min(0).max(100) }),
  childhood: z.number().min(1),
  again: fraction,
  affinity: z.int().min(0).max(100),
  people: whole,
  ties: z.strictObject({
    friendFrom: z.int().min(1).max(100), friendYears: z.number().nonnegative(), rivalAt: z.int().min(-100).max(-1),
    mentorFrom: z.int().min(0).max(100), mentorStars: positive, mentorHelp: fraction, pupilYears: whole, byTime: z.strictObject({ opinion: z.int().min(0).max(100), chance: fraction, cold: fraction }).optional(),
  }),
  tilt: z.strictObject({ opinion: fraction, awe: fraction, aweStars: positive }).refine(({ opinion, awe }) => Math.abs(opinion + awe - 1) < 1e-9, { error: 'do not add up to 1' }),
  moves: z.strictObject({ vote: fraction, judgment: positive, lead: z.tuple([z.number().nonnegative(), z.number().nonnegative()]), premium: fraction, reach: fraction, pay: fraction, offers: positive, rounds: fraction, resign: fraction }),
  gestures: z.strictObject({
    aMonth: whole, restMonths: whole,
    each: eachOf(GESTURE_KINDS, z.strictObject({ cost: z.tuple([cents, cents, cents]), attention: z.int().nonnegative(), months: whole })),
  }),
});

const sumSchema = z.strictObject({ part: fraction, least: cents, most: cents }).refine(({ least, most }) => least <= most, { error: 'the least is above the most' });
const askedSchema = z.strictObject({ months: positive, part: fraction });
export const lifeParamsSchema: z.ZodType<LifeParams> = z.strictObject({
  perYear: z.number().min(0).max(12), restDays: whole, firstDays: cents, answerDays: whole, againYears: positive, payTimes: positive,
  sums: z.strictObject({ small: sumSchema, medium: sumSchema, large: sumSchema })
    .refine(({ small, medium, large }) => small.part <= medium.part && medium.part <= large.part && small.least <= medium.least && medium.least <= large.least
      && small.most <= medium.most && medium.most <= large.most, { error: 'a larger sum is smaller' }),
  asked: z.strictObject({ small: askedSchema, medium: askedSchema, large: askedSchema, leastMonths: positive, loanPart: z.number().nonnegative(), worthMonths: positive })
    .refine(({ small, medium, large }) => small.months <= medium.months && medium.months <= large.months && small.part <= medium.part && medium.part <= large.part, { error: 'a larger sum is smaller' }),
});
