/** The life cards of the pack: enough of them for every age, nothing in them that is not true, no choice that is always right and none that pays. */
import { describe, expect, it } from 'vitest';
import rawCards from '../../src/datapacks/fittizio-it/lifeEvents.json';
import rawTexts from '../../src/datapacks/fittizio-it/lifeEventTexts.json';
import { DataPackError } from '../../src/engine/datapack';
import { LIFE_THEMES, LIFE_WHO, hasCompany, loadLifeCards, loadLifeCardTexts } from '../../src/engine/lifeCatalogue';
import type { LifeCardDef, LifeCardTexts, LifeEffect, LifeNeed, LifeOption, LifeWho } from '../../src/engine/lifeCatalogue';
import { lifeCardText } from '../../src/i18n/lifeEvents';

const cards = loadLifeCards(rawCards);
const texts = loadLifeCardTexts(rawTexts, cards);
const effectsOf = ({ always, good, bad }: LifeOption) => [...always, ...good, ...bad];

/** What counts for whoever decides, and how much they look at the worst that may happen, 0..1. */
interface Taste { people: number; money: number; name: number; time: number; growth: number; caution: number }
const TASTES: Taste[] = [];
const LITTLE_OR_MUCH = [0.2, 1, 4];
for (const people of LITTLE_OR_MUCH) for (const money of LITTLE_OR_MUCH) for (const name of LITTLE_OR_MUCH) for (const time of LITTLE_OR_MUCH) for (const growth of LITTLE_OR_MUCH) {
  for (const caution of [0, 0.5, 1]) TASTES.push({ people, money, name, time, growth, caution });
}
const SUMS = { small: 0.2, medium: 0.8, large: 2.5 };

/** What effects are worth: ten points of an opinion, a hundredth of fame and twenty points of attention for a month count one each. */
function valueOf(effects: LifeEffect[], taste: Taste): number {
  let lent = 0;
  return effects.reduce((total, e) => {
    switch (e.k) {
      case 'opinion': return total + (e.delta / 10) * taste.people;
      case 'money': return total - SUMS[e.sum] * taste.money;
      case 'loan': lent = SUMS[e.sum]; return total - lent * taste.money;
      // Money that was away for a year is worth less than money that never left.
      case 'back': return total + 0.95 * e.part * lent * taste.money;
      case 'fame': return total + 100 * e.delta * taste.name;
      case 'attention': return total - ((e.points * e.months) / 20) * taste.time;
      case 'tie': return total + { friend: 1, mentor: 2, pupil: 0.5, rival: -1, none: 0 }[e.tie ?? 'none'] * taste.people;
      case 'trait': return total + taste.growth;
      case 'meets': return total + 0.5 * taste.growth;
      case 'learn': return total + 50 * e.part * taste.growth;
    }
  }, 0);
}
const EVEN: Taste = { people: 1, money: 1, name: 1, time: 1, growth: 1, caution: 0 };
function worth({ base, always, good, bad }: LifeOption, taste = EVEN): number {
  const well = valueOf([...always, ...good], taste);
  const badly = base === 1 ? well : valueOf([...always, ...bad], taste);
  return (1 - taste.caution) * (base * well + (1 - base) * badly) + taste.caution * Math.min(well, badly);
}
/** What the option gives on average of what `of` counts. */
const mean = ({ base, always, good, bad }: LifeOption, of: (effects: LifeEffect[]) => number) => of(always) + base * of(good) + (1 - base) * of(bad);
const fameIn = (effects: LifeEffect[]) => effects.reduce((total, e) => (e.k === 'fame' ? total + e.delta : total), 0);
const learntIn = (effects: LifeEffect[]) => effects.reduce((total, e) => (e.k === 'learn' ? total + e.part : total), 0);

/** Somebody's life: who is in it, what those they know think of them, from the worst to the best, and what is true of them. A card fits if nothing it asks is missing. */
interface Life { age: number; fame: number; who: LifeWho[]; opinions: [number, number]; has: LifeNeed[] }
const fits = (def: LifeCardDef, { age, fame, who, opinions, has }: Life) =>
  age >= def.age[0] && age <= def.age[1] && fame >= (def.fame ?? 1) && (def.who.length === 0 || def.who.some((one) => who.includes(one)))
  && (def.opinion === undefined || (def.opinion[0] <= opinions[1] && def.opinion[1] >= opinions[0])) && def.needs.every((need) => has.includes(need));
const NEW: LifeNeed[] = ['theyCouldNeed', 'theyMayBorrow', 'theyAreNoHead', 'theyAreNewToFinance', 'notRich', 'noPost', 'livesSimply', 'noMentor', 'noPupil', 'roomForTrait', 'neverTalked'];
const KNOWN: LifeNeed[] = ['theyCouldNeed', 'theyMayBorrow', 'theyAreNoHead', 'theyAreNewToFinance', 'theyAreIdle', 'theyArePoorer', 'knownForYears', 'roomForTrait', 'neverTalked'];
const LIVES = {
  /** No friend yet, nobody who cannot stand them: whoever the family knows, a parent, and somebody better who likes them. */
  'the first day, at 22': { age: 22, fame: 1, who: ['contact', 'oldContact', 'parent', 'mentorToBe'], opinions: [-15, 40], has: NEW },
  'at 27, without a post': { age: 27, fame: 1, who: ['contact', 'oldContact', 'friend', 'parent', 'mentorToBe'], opinions: [-35, 70], has: [...NEW, 'knownForYears'] },
  /** A game begun before parents were there. */
  'at 27, with no parents': { age: 27, fame: 1, who: ['contact', 'oldContact', 'friend', 'mentorToBe'], opinions: [-35, 70], has: [...NEW, 'knownForYears'] },
  'in a first job, at 30': { age: 30, fame: 1.5, who: ['contact', 'oldContact', 'friend', 'parent', 'boss', 'colleague', 'mentorToBe'], opinions: [-35, 70], has: [...KNOWN, 'post', 'works', 'livesSimply', 'noMentor', 'noPupil'] },
  'the leader of a company, at 45': {
    age: 45, fame: 2.5, opinions: [-60, 80], has: [...KNOWN, 'post', 'works', 'leads', 'hasCustomers', 'team', 'rival', 'noPupil', 'tired'],
    who: ['contact', 'oldContact', 'friend', 'rival', 'mentor', 'parent', 'employee', 'director', 'investor', 'partner', 'formerColleague', 'pupilToBe'],
  },
  /** With no post and no parents left, but shares, seats and memories. */
  'old and rich, at 72': {
    age: 72, fame: 3.5, opinions: [-60, 80], has: [...KNOWN, 'noPost', 'rival', 'noMentor', 'thirdPartner'],
    who: ['contact', 'oldContact', 'friend', 'rival', 'partner', 'heir', 'formerColleague', 'pupil'],
  },
  /** Nobody of the player's dies of age yet: all they have worked with are gone, and people still come and go. */
  'a hundred and more, with no post and no shares': {
    age: 120, fame: 1.5, opinions: [-60, 80], has: [...KNOWN, 'noPost', 'rival', 'noMentor', 'noPupil'],
    who: ['contact', 'oldContact', 'friend', 'rival', 'pupilToBe'],
  },
} satisfies Record<string, Life>;
/** None again within eight years: at three and a half a year, and at three. */
const ENOUGH = 28, AT_LEAST = 24;

describe('the catalogue', () => {
  it('has a hundred and four cards: the forty-eight of the plan, twelve for the first years, twenty for the later ones and twenty-four for the middle', () => {
    expect(cards).toHaveLength(104);
    const shares = Object.fromEntries(LIFE_THEMES.map((theme) => [theme, cards.filter((def) => def.theme === theme).length]));
    expect(shares).toEqual({ friends: 21, work: 23, rivals: 11, teachers: 8, home: 15, money: 11, leisure: 15 });
  });

  it('has a card for each kind of person, and no kind takes it all', () => {
    for (const who of LIFE_WHO) {
      const about = cards.filter((def) => def.who.includes(who)).length;
      expect(about, who).toBeGreaterThanOrEqual(1);
      expect(about, who).toBeLessThanOrEqual(24);
    }
  });

  it.each(Object.entries(LIVES))('has enough for %s: three or four a year, and none again within eight', (name, life) => {
    // Without parents there is a card less: still more than three a year.
    expect(cards.filter((def) => fits(def, life)).length).toBeGreaterThanOrEqual(name === 'at 27, with no parents' ? AT_LEAST : ENOUGH);
  });

  it.each([22, 24, 26, 28, 30])('has as many for a beginner who is still at the start at %i', (age) => {
    expect(cards.filter((def) => fits(def, { ...LIVES['the first day, at 22'], age })).length).toBeGreaterThanOrEqual(ENOUGH);
  });

  it('has enough for the first four years of a beginner who knows nobody but a parent, and lets them meet people', () => {
    const alone = cards.filter((def) => fits(def, { ...LIVES['the first day, at 22'], who: ['parent'] }));
    expect(alone.length).toBeGreaterThanOrEqual(4 * 4);
    expect(alone.filter(({ options }) => options.some((option) => effectsOf(option).some(({ k }) => k === 'meets'))).length).toBeGreaterThanOrEqual(5);
  });

  it('can bring each card to somebody', () => {
    const everything: Life = { age: 0, fame: 5, who: [...LIFE_WHO], opinions: [-100, 100], has: cards.flatMap(({ needs }) => needs) };
    for (const def of cards) {
      expect([18, 30, 45, 62].some((age) => fits(def, { ...everything, age })), def.id).toBe(true);
      expect(def.needs.includes('post') && def.needs.includes('noPost'), def.id).toBe(false);
    }
  });

  it('opens to a trait an option of a third of the cards, and to many traits', () => {
    const traits = cards.flatMap(({ options }) => options.flatMap(({ trait }) => (trait === undefined ? [] : [trait])));
    expect(cards.filter(({ options }) => options.some(({ trait }) => trait !== undefined)).length).toBeGreaterThanOrEqual(12);
    expect(new Set(traits).size).toBeGreaterThanOrEqual(12);
  });

  it.each(cards.map((def) => [def.id, def] as const))('%s: each choice has a price, and is the best for somebody', (_, def) => {
    const open = [def.options, def.options.filter(({ trait }) => trait === undefined)];
    for (const options of open) {
      const best = new Set<LifeOption>();
      for (const taste of TASTES) {
        const values = options.map((option) => worth(option, taste));
        best.add(options[values.indexOf(Math.max(...values))]!);
      }
      expect(options.map((option) => best.has(option))).toEqual(options.map(() => true));
    }
    for (const option of def.options) {
      const costs = effectsOf(option).some((e) => valueOf([e], EVEN) < 0);
      expect(costs).toBe(true);
    }
    // To say nothing is never the best for who weighs all things alike, nor a disaster.
    const silence = worth(def.options[def.prudent]!);
    expect(silence).toBeLessThanOrEqual(0);
    expect(silence).toBeGreaterThanOrEqual(-1.5);
  });

  it('never pays: money only goes out, and of a loan no more comes back than went', () => {
    for (const { id, options } of cards) for (const option of options) {
      const money = (effects: LifeEffect[]) => valueOf(effects.filter(({ k }) => k === 'money' || k === 'loan' || k === 'back'), EVEN);
      expect(money([...option.always, ...option.good]), id).toBeLessThanOrEqual(0);
      expect(money([...option.always, ...option.bad]), id).toBeLessThanOrEqual(0);
    }
  });

  it('makes nobody famous or able who always takes the choice that gives most of it', () => {
    const most = (of: (effects: LifeEffect[]) => number) => cards.reduce((total, { options }) => total + Math.max(...options.map((option) => mean(option, of))), 0) / cards.length;
    // Forty cards in ten years: half a star of fame at most, which is a tenth.
    expect(40 * most(fameIn)).toBeLessThan(0.1);
    expect(40 * most(learntIn)).toBeLessThan(0.15);
    for (const { id, options } of cards) for (const option of options) expect(mean(option, fameIn), id).toBeLessThanOrEqual(0.006);
  });

  it.each<[string, (raw: LifeCardDef[]) => void, string]>([
    ['with an effect that is not of the list', (raw) => raw[0]!.options[0]!.always.push({ k: 'shares' } as never), 'options.0.always'],
    ['twice', (raw) => raw.push(structuredClone(raw[0]!)), 'same id'],
    ['that spends the money of who does not answer', (raw) => raw[0]!.options[raw[0]!.prudent]!.always.push({ k: 'money', sum: 'small' }), 'does not answer'],
    ['that gives back what was not lent', (raw) => raw[0]!.options[1]!.good.push({ k: 'back', part: 1 }), 'loan'],
    ['that makes a friend of anybody', (raw) => raw[0]!.options[1]!.always.push({ k: 'tie', tie: 'mentor' }), 'mentor'],
    ['that betrays somebody, who goes on as before', (raw) => raw[0]!.options[1]!.always.push({ k: 'opinion', delta: -60 }), 'makes no rival'],
    ['that makes a rival of who may still like the player', (raw) => raw.find(({ id }) => id === 'quadroConteso')!.opinion = [-30, 60], 'rules of ties'],
    ['that gives a trait to who has no room', (raw) => raw[0]!.options[1]!.always.push({ k: 'trait', trait: 'ispirato' }), 'trait'],
    ['with one option for who has no trait', (raw) => raw[0]!.options.forEach((option, i) => i > 0 && (option.trait = 'leale')), 'fewer than two'],
    ['about nobody, who changes opinion', (raw) => raw.find(({ who }) => who.length === 0)!.options[0]!.always.push({ k: 'opinion', delta: 5 }), 'nobody'],
    ['about people who have a company in common and others who have none', (raw) => (raw[0]!.who = ['friend', 'partner']), 'some of them only'],
    ['with a prudent option there is not', (raw) => (raw[0]!.prudent = 9), 'none of its options'],
  ])('refuses a card %s', (_, damage, named) => {
    const raw = structuredClone(rawCards) as LifeCardDef[];
    damage(raw);
    expect(() => loadLifeCards(raw)).toThrow(DataPackError);
    expect(() => loadLifeCards(raw)).toThrow(named);
  });
});

describe('the words', () => {
  /** As long as the longest of the game, and more than most. */
  const HIM = { firstName: 'Massimiliano', lastName: 'Quattropani Bellini', sex: 'm' as const };
  const HER = { firstName: 'Alessandra', lastName: 'Quattropani Bellini', sex: 'f' as const };
  const COMPANY = 'Officine Meridionali Unite';
  const linesOf = ({ title, situation, options }: LifeCardTexts[string]) =>
    [title, situation, ...options.flatMap(({ label, now, good, bad }) => [label, good, ...(now === undefined ? [] : [now]), ...(bad === undefined ? [] : [bad])])];
  const everyLine = Object.values(texts).flatMap(linesOf);
  const said = (def: LifeCardDef, person: typeof HIM | typeof HER) => lifeCardText(def.id, { person: def.who.length === 0 ? null : person, company: hasCompany(def) ? COMPANY : null })!;

  it('are short even with the longest names', () => {
    for (const def of cards) for (const person of [HIM, HER]) {
      const { title, situation, options } = said(def, person);
      expect(title.length, title).toBeLessThanOrEqual(45);
      expect(situation.length, title).toBeLessThanOrEqual(260);
      const sentences = situation.match(/[.?!]»?(\s|$)/g)!.length;
      expect(sentences, title).toBeGreaterThanOrEqual(2);
      expect(sentences, title).toBeLessThanOrEqual(4);
      for (const { label, now = '', good, bad = '' } of options) {
        expect(label.length, label).toBeLessThanOrEqual(60);
        for (const line of [now, good, bad]) expect(line.length, line).toBeLessThanOrEqual(150);
      }
    }
  });

  it('are written as the rest of the game: no figure, no straight apostrophe, a full stop only where a sentence ends', () => {
    for (const line of everyLine) expect(line).not.toMatch(/[\d%€]|'|"|\s\s|^\s|\s$/);
    expect(new Set(everyLine).size).toBe(everyLine.length);
    for (const { title, situation, options } of Object.values(texts)) {
      expect(title).not.toMatch(/\.$/);
      for (const { label, now = 'x.', good, bad = 'x.' } of options) {
        expect(label).not.toMatch(/[.!]$/);
        for (const line of [situation, now, good, bad]) expect(line).toMatch(/[.?!]»?$/);
      }
    }
  });

  it('hold with any name: with the right vowel before it, and with none in a title', () => {
    for (const line of everyLine) expect(line).not.toMatch(/(^|[^\p{L}])(o|od|ed|ad|A|O) \{(nome|battesimo)\}|’\{(nome|battesimo)\}/u);
    for (const { title } of Object.values(texts)) expect(title).not.toContain('{');
    const [of, to] = ['orariLeggeri', 'battutaAlConvegno'].map((id) => cards.find((def) => def.id === id)!);
    expect(said(to!, HER).options[2]!.label).toBe('Chiedi ad Alessandra che cosa ha contro di te');
    const HELEN = { ...HER, firstName: 'Elena', lastName: 'Riva' };
    expect(JSON.stringify(cards.filter(({ who }) => who.length > 0).map((def) => said(def, HELEN)))).not.toMatch(/[^\p{L}]e Elena/iu);
    expect(said(of!, HELEN).options[2]!.good).toMatch(/^Elena Riva non discute/);
  });

  it('tell of a tie, of a trait and of somebody met wherever there is one, and nowhere else', () => {
    for (const { id, options } of cards) options.forEach((option, i) => {
      const { good, bad = '' } = texts[id]!.options[i]!;
      for (const [line, effects] of [[good, [...option.always, ...option.good]], [bad, [...option.always, ...option.bad]]] as const) {
        if (line === '') continue;
        const has = (k: LifeEffect['k'], of?: unknown) => effects.some((e) => e.k === k && (of === undefined || (e.k === 'tie' && e.tie === of)));
        expect(/il tuo carattere è cambiato/.test(line), `${id}: ${line}`).toBe(has('trait'));
        expect(/è un’amicizia\.|da guida|la sua guida|rivalità aperta|rivalità finisce qui|amicizia finisce qui/.test(line), `${id}: ${line}`).toBe(has('tie'));
        // The tie is told in the news too, where it must be clear whose it is.
        if (has('tie')) expect(line).toContain('{nome}');
        expect(/conosc(i|ere)|Vi scambiate i numeri/.test(line) && !/che non conosci/.test(line), `${id}: ${line}`).toBe(has('meets'));
      }
    });
  });

  it('say of a loan how long it lasts and what comes back as it is', () => {
    const lent = cards.flatMap(({ id, options }) => options.flatMap((option, i) => option.always.flatMap((e) => (e.k === 'loan' ? [{ id, option, months: e.months, ...texts[id]!.options[i]! }] : []))));
    expect(lent.length).toBeGreaterThanOrEqual(5);
    for (const { id, option, months, now, good, bad } of lent) {
      const words = [texts[id]!.situation, now, good, bad].join(' ');
      if (/un anno/.test(words)) expect(months, id).toBe(12);
      expect(option.good, id).toContainEqual({ k: 'back', part: 1 });
      expect(good, id).toMatch(/tutt[oa]/);
      const back = option.bad.flatMap((e) => (e.k === 'back' ? [e.part] : []))[0]!;
      const says = [[/resta alla banca/, 0, 0], [/qualche spicciolo|quasi per niente/, 0.05, 0.25], [/restituisce una parte/, 0.25, 0.75], [/manca ancora quasi un terzo/, 0.67, 0.75]] as const;
      const [, least, most] = says.find(([line]) => line.test(bad!))!;
      expect(back, id).toBeGreaterThanOrEqual(least);
      expect(back, id).toBeLessThanOrEqual(most);
    }
  });

  it('fill in everything, by the sex of who it is about, and never leave a brace', () => {
    for (const def of cards) for (const person of [HIM, HER]) expect(JSON.stringify(said(def, person)), def.id).not.toMatch(/[{}|]{1}(?!")[a-zà-ù]/i);
    const [him, her] = [HIM, HER].map((person) => said(cards.find(({ id }) => id === 'operazioneInFamiglia')!, person).situation);
    expect(him).toMatch(/^Tuo padre deve operarsi/);
    expect(her).toMatch(/^Tua madre deve operarsi/);
    expect(lifeCardText('mai scritta', { person: null, company: null })).toBeNull();
  });

  it.each<[string, (raw: LifeCardTexts) => void, string]>([
    ['without words for a card', (raw) => delete raw.memorie, 'memorie: nothing'],
    ['for a card there is not', (raw) => (raw.altro = raw.memorie!), 'no such card'],
    ['with an option less', (raw) => raw.memorie!.options.pop(), 'options'],
    ['with the name of somebody there is not', (raw) => (raw.memorie!.situation = '{nome} telefona. È tardi.'), 'nome'],
    ['with a company there is not', (raw) => (raw.manoTesa!.situation = 'Si parla di {azienda}. A lungo.'), 'azienda'],
    ['with the bad end of what cannot end badly', (raw) => (raw.nuovaAmicizia!.options[1]!.bad = 'Piove.'), 'ends badly'],
    ['with nothing to say the day of a loan', (raw) => delete raw.prestitoAmico!.options[1]!.now, 'loan'],
  ])('are refused %s', (_, damage, named) => {
    const raw = structuredClone(rawTexts) as LifeCardTexts;
    damage(raw);
    expect(() => loadLifeCardTexts(raw, cards)).toThrow(DataPackError);
    expect(() => loadLifeCardTexts(raw, cards)).toThrow(named);
  });
});
