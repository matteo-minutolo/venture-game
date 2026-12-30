/**
 * The samples on which screens are built say what the game really answers: the same keys,
 * with values of the same kind.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { setChair, syncBoard } from '../../src/engine/board';
import { endTie, tieBetween } from '../../src/engine/houseTies';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { openMotion } from '../../src/engine/governance';
import { tidyMemory } from '../../src/engine/memory';
import { signFace } from '../../src/engine/faces';
import { applyCommand } from '../../src/engine/player';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, buryDead } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import type {
  ActingView, AdoptionView, BargainView, TalksShutView, CandidateView, CareerView, CharacterView, CompanyView, CourseOffer, DecisionsView, FacesView, FamilyView, FoundingView, GroupPreview, GroupView, HousesView, HouseView, JoinerView, LeaderView, MarksView, MoneyMonthsView, NewsView, OpenPostView, PartnersView, PeopleView, EstateView, GiftTerms, HeirDayView, LifeLine, PactOffer, PassingView, RetirementView, PersonView, PlacesView, PopularPage, PublicLifeView, TreeView, StoryView, SoughtPage, SoughtQuery,
} from '../../src/engine/viewTypes';
import { newWorkId } from '../../src/engine/workIds';
import { createWorld } from '../../src/engine/worldgen';
import { note, setTie } from '../../src/engine/bonds';
import { it as words } from '../../src/i18n/it';
import { lifeCardText, lifeNewsText } from '../../src/i18n/lifeEvents';
import { askText, familyNewsText, relationWord } from '../../src/i18n/family';
import { nameOf } from '../../src/ui/components/family/words';
import { gestures, reasonText, tieText } from '../../src/i18n/relations';
import { createSimHandler } from '../../src/worker/handler';
import { FAMILIES, previewOf, problemsOf } from '../../src/worker/starts';
import { addGroups, addHouses, addCharacter, addFamily, addLegacy, addPassing, addFounded, addLife, asBeforeCharacters, mkPerson, smallWorld, withPlayer } from '../engine/helpers';
import { LEFT, tableIn } from './samples/bargain';
import { CANDIDATES, CAREER } from './samples/career';
import { COMPANY_BLOCKED, COMPANY_FROM_INSIDE } from './samples/company';
import { COMPANY_FOUNDED, MARKS_WITH_LOGOS } from './samples/founded';
import { FOUNDING, LEADERS, moneyMonths } from './samples/founding';
import { CAREER_WITH_OFFERS, OPEN_POSTS, POST_PREVIEW } from './samples/jobs';
import { COMPANY_ANSWERING } from './samples/mandate';
import { CAREER_WITH_LOANS, LIFE_CARD, LIFE_CARD_LATE, LIFE_NEWS, TIE_NEWS } from './samples/life';
import {
  GROUP_BLOCKED, GROUP_OF_A_FRIEND, HOLDING, HOLDING_BLOCKED, HOLDING_OF_OTHERS, HOLDING_TERMS, LARGE_GROUP, OWNERS, GROUP_PREVIEW, GROUP_REFUSED, SMALL_GROUP, VIA,
} from './samples/group';
import { ESTATE_BLOCKS, HOLDING_DEEDS, HOUSE_BLOCKS } from '../../src/engine/types';
import { HOUSE, HOUSE_AT_FEUD, HOUSE_FAR, HOUSE_MINE, HOUSES, HOUSES_ALONE } from './samples/houses';
import { ESTATE, ESTATE_NO_WILL, ESTATE_REFUSED, GIFT, GIFT_REFUSED, HEIR_DAY, PACT_OFFERS, PASSING, RETIREMENT, STORY, STORY_ENDED } from './samples/estate';
import { ADOPTION, FAMILY, FAMILY_ALONE, FAMILY_ASKS, FAMILY_COURTING, FAMILY_TOLD, PARTNERS, PLACES, TREE } from './samples/family';
import { ITEM_FOR_CHAIR } from './samples/motion';
import { FACES, PERSON } from './samples/person';
import { FACES_SOUGHT, NO_FACES, POPULAR, PRIVATE_LIFE, PUBLIC_LIFE } from './samples/publicLife';
import { KNOWN, soughtIn } from './samples/search';
import { GESTURES, OPINION, OPINION_AGAINST, PEOPLE, PERSON_WHO_THINKS } from './samples/relations';
import { PREVIEW, PROBLEMS, SETUP } from './samples/creation';
import { CHALLENGE, SETBACK_LATE } from './samples/setbacks';
import { CAREER_STUDYING, COURSES } from './samples/study';
import { CHARACTER_TO_CHOOSE, CHARACTER_WITH_CONTACTS, MYSELF_WITH_ORIGIN, PERSON_WITH_TRAITS } from './samples/traits';

/** Whose keys depend on what they tell of, by their type. */
const FREE = ['summary', 'data', 'reserve'];

/** Where a sample and an answer have other keys, or values of another kind; nothing is said of what is null in either. */
function differences(sample: unknown, answer: unknown, at = ''): string[] {
  if (sample === null || answer === null) return [];
  if (Array.isArray(sample) && Array.isArray(answer)) {
    const [first] = sample;
    return first === undefined ? [] : answer.flatMap((item, i) => differences(first, item, `${at}[${i}]`));
  }
  if (typeof sample !== typeof answer || Array.isArray(sample) !== Array.isArray(answer)) {
    return [`${at}: ${typeof sample} against ${typeof answer}`];
  }
  if (typeof sample !== 'object') return [];
  const [a, b] = [sample as Record<string, unknown>, answer as Record<string, unknown>];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((key) => !FREE.includes(key)).flatMap((key) =>
    key in a && key in b ? differences(a[key], b[key], `${at}.${key}`) : [`${at}.${key}: only in the ${key in a ? 'sample' : 'answer'}`]);
}

/** The player chairs the board of a listed company with executives, on a day in March, and it has an item for its next meeting. */
function chairing() {
  const world = createWorld(loadDataPack(rawFittizioIt), { seed: 5, scale: 0.05 });
  const w = withPlayer('large', { world });
  // Traits, their own and those they know of others, have samples of their own.
  w.player!.knownTraits = {};
  setExtra(w.persons[w.playerId!]!, 'traits', undefined);
  const player = w.playerId!;
  // By then the boards have closed the votes of January, and seats follow the shares again.
  while (w.day < dayFromIso('2027-03-10')) advanceDay(w);
  const c = Object.values(w.companies).find((other) =>
    other.listed && other.pendingMotionIds.length === 0 && Object.values(other.execs).some((exec) => exec !== null))!;
  issueShares(w, c.id, player, Math.ceil(c.sharesOutstanding / 2));
  syncBoard(w, c);
  expect(setChair(w, c, player)).toBe(true);
  const course = c.course === 'growth' ? 1 : 0;
  const m = openMotion(w, c.id, 'course', null, { course }, { atNextMeeting: true });
  return { ...asking(w), w, c, m, player };
}

/** Asks that world what the interface asks. */
function asking(w: World) {
  let value: unknown;
  const handler = createSimHandler((message) => {
    if (message.t !== 'reply') return;
    if (!message.ok) throw new Error(message.error);
    value = message.value;
  });
  handler.handle({ t: 'load', world: w });
  const ask = <T>(q: string, ...args: unknown[]): T => {
    handler.handle({ t: 'query', rid: 1, q, args });
    return value as T;
  };
  return { ask };
}

describe('the samples of the interface are like the answers of the game', () => {
  it('finds a key that is missing and a value of another kind', () => {
    expect(differences({ a: 1, b: [{ c: 'x' }] }, { a: 1, b: [{ c: 'y' }, { c: 2 }], d: 0 }))
      .toEqual(['.b[1].c: string against number', '.d: only in the answer']);
  });

  it('a person', () => {
    const { ask, c, player } = chairing();
    for (const id of [c.ceoId, player]) {
      const person = ask<PersonView>('person', id);
      expect(differences(PERSON, person)).toEqual([]);
      expect(person.abilities.map((view) => view.ability)).toEqual(PERSON.abilities.map((view) => view.ability));
    }
  }, 30_000);

  it('the faces of some people, each with who they are', () => {
    const { ask, c, player } = chairing();
    const told = ask<FacesView>('faces', [c.ceoId, player, 987_654_321]);
    expect(told.map(([id]) => id)).toEqual([c.ceoId, player]);
    for (const [id, look, sex, birthDay, deathDay] of told) expect(differences(FACES.get(402), { look, sex, birthDay, deathDay }), `${id}`).toEqual([]);
  });

  it('a company and an item of its board', () => {
    const { ask, c, m } = chairing();
    const company = ask<CompanyView>('company', c.id);
    // Whether anything is known of who sits there is for the world to say; the sample shows somebody of whom nothing is.
    expect(differences(COMPANY_FROM_INSIDE, company).filter((one) => !one.endsWith('.traits: only in the answer'))).toEqual([]);
    const item = company.openMotions.find(({ id }) => id === m.id)!;
    expect(item.boardVotes).not.toBeNull();
    expect(differences(ITEM_FOR_CHAIR, item)).toEqual([]);
  });

  it('the studies of a person', () => {
    const { ask, c } = chairing();
    const { schooling } = ask<PersonView>('person', c.ceoId);
    expect(schooling).not.toBeNull();
    expect(differences(PERSON.schooling, schooling)).toEqual([]);
  });

  it('what is known from inside, the block of trades and the deferral of an item', () => {
    const { ask, c, m } = chairing();
    const { inside, tradingBlock, ifSeatLeft, openMotions } = ask<CompanyView>('company', c.id);
    const deferral = openMotions.find(({ id }) => id === m.id)!.deferral;
    for (const part of [inside, tradingBlock, ifSeatLeft, deferral]) expect(part).not.toBeNull();
    expect(differences(COMPANY_BLOCKED.inside, inside)).toEqual([]);
    expect(differences(COMPANY_BLOCKED.tradingBlock, tradingBlock)).toEqual([]);
    expect(differences(COMPANY_BLOCKED.ifSeatLeft, ifSeatLeft)).toEqual([]);
    expect(differences(ITEM_FOR_CHAIR.deferral, deferral)).toEqual([]);
  });

  it('the career of the player', () => {
    const career = chairing().ask<CareerView | null>('career');
    expect(career).not.toBeNull();
    expect(differences(CAREER, career)).toEqual([]);
  });

  it('the candidates for a post', () => {
    const { ask, c } = chairing();
    const candidates = ask<CandidateView[]>('candidates', c.id, 'ceo');
    expect(candidates.length).toBeGreaterThan(0);
    expect(differences(CANDIDATES, candidates)).toEqual([]);
  });

  /** The player leads the listed company they chaired, which may be overtaken; something has happened there, and others offer them a post, or are asked for one. */
  function leading() {
    const s = chairing();
    const { w, c, player } = s;
    // Of its own accord the world may have offered them a post by now, that one included.
    w.player!.jobOffers = {};
    appointCeo(w, c, player, 'dismissed');
    c.challenge = { sinceDay: w.day - 30, fallsOn: w.day + 400, endsOn: w.day + 900, keep: 0.5, fallen: false, answer: 0 };
    const def = w.pack.setbacks.find(({ needs }) => needs.length === 0)!;
    const [cardId, offerId, applicationId] = [newWorkId(w), newWorkId(w), newWorkId(w)];
    w.setbacks[cardId] = { id: cardId, companyId: c.id, def: def.id, openedDay: w.day, deadlineDay: w.day + 14 };
    const [first, second] = Object.values(w.companies).filter((other) => other.id !== c.id && other.ceoId !== player);
    w.player!.jobOffers[offerId] = {
      id: offerId, companyId: first!.id, kind: 'ceo', area: null, payM: 5_000_00, sharesPart: 0, openedDay: w.day, expiresDay: w.day + 14, why: 'retired',
    };
    w.player!.applications[applicationId] = {
      id: applicationId, companyId: second!.id, kind: 'ceo', area: null, sinceDay: w.day - 20, answersDay: w.day, refused: { day: w.day - 1, why: 'notHiring' },
    };
    return { ...s, ...asking(w) };
  }

  it('offers, applications and pay in the career, the posts to ask for and what one would change', () => {
    const { ask, c } = leading();
    const career = ask<CareerView>('career');
    for (const list of [career.offers, career.applications, career.posts]) expect(list.length).toBeGreaterThan(0);
    expect(differences(CAREER_WITH_OFFERS, career)).toEqual([]);
    expect(career.posts.some(({ resign }) => resign !== null)).toBe(true);
    const posts = ask<OpenPostView[]>('openPosts', null);
    expect(posts.length).toBeGreaterThan(0);
    expect(differences(OPEN_POSTS, posts)).toEqual([]);
    expect(differences(POST_PREVIEW, ask('jobPreview', { companyId: posts[0]!.companyId, kind: 'ceo', area: null }))).toEqual([]);
    expect(career.offers.some(({ companyId }) => companyId === c.id)).toBe(false);
  });

  it('what the player may do in a company they lead', () => {
    const { ask, c } = leading();
    const company = ask<CompanyView>('company', c.id);
    const { mandate, deciders, roundTerms, payTerms, delegation, challengeAnswer } = company;
    for (const part of [mandate, deciders, roundTerms, payTerms, delegation, challengeAnswer]) expect(part).not.toBeNull();
    expect(differences(COMPANY_ANSWERING, company)).toEqual([]);
  });

  it('a setback and a company about to be overtaken among the decisions', () => {
    const { setbacks, challenges } = leading().ask<DecisionsView>('decisions');
    expect([setbacks.length, challenges.length]).toEqual([1, 1]);
    expect(differences([SETBACK_LATE], setbacks)).toEqual([]);
    expect(differences([CHALLENGE], challenges)).toEqual([]);
  });

  it('what it takes to found a company, who would lead it and how long the money lasts', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.2) });
    const { ask } = asking(w);
    expect(differences(FOUNDING, ask<FoundingView>('founding'))).toEqual([]);
    const leaders = w.pack.sectors.flatMap(({ id }) => ask<LeaderView[]>('leaders', id));
    expect(leaders.length).toBeGreaterThan(0);
    expect(differences(LEADERS, leaders)).toEqual([]);
    const months = ask<MoneyMonthsView>('moneyMonths', w.pack.sectors[0]!.id, 100_000_00, 2_000_00);
    expect(differences(moneyMonths(['software', 100_000_00, 2_000_00]), months)).toEqual([]);
  }, 30_000);

  it('who would lead a company to be founded, among whom they know and everybody', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.2) });
    const { ask } = asking(w), post = { kind: 'founding', sectorId: w.pack.sectors[0]!.id } as const;
    const query = { post, among: 'market', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100 } satisfies SoughtQuery, found = ask<SoughtPage>('sought', query);
    const { rows, ...page } = soughtIn()([query]);
    expect(differences(page, { ...found, rows: undefined })).toEqual(['.rows: only in the answer']);
    // What may be there or not has tests of its own.
    const plain = [...found.rows, ...ask<SoughtPage>('sought', { ...query, onlyComing: true }).rows].filter((row) => row.traits === undefined && (!row.answer.comes || (row.answer.isEarly === undefined && row.answer.isUnwanted === undefined)));
    for (const comes of [true, false]) {
      const [sample, answers] = [[...KNOWN, ...rows].filter((row) => row.answer.comes === comes), plain.filter((row) => row.answer.comes === comes)];
      expect(answers.length).toBeGreaterThan(0);
      expect(differences([{ ...sample[0]!, answer: comes ? sample[0]!.answer : { ...sample[0]!.answer, unless: null } }], answers)).toEqual([]);
    }
  });

  it('what is on the table with somebody, before and after, and who has left it', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.2) });
    const { ask } = asking(w), post = { kind: 'founding', sectorId: w.pack.sectors[0]!.id } as const;
    const [one, other] = ask<LeaderView[]>('leaders', post.sectorId), first = ({ payM, sharesPermille }: LeaderView) => ({ payM, sharesPermille });
    const table = tableIn([], first(one!)), named = { payM: Math.round(one!.payM * 0.99), sharesPermille: one!.sharesPermille };
    expect(differences(table.bargain([post, one!.person.id, named]), ask<BargainView>('bargain', post, one!.person.id, named))).toEqual([]);
    expect(applyCommand(w, { c: 'nameTerms', post, personId: one!.person.id, ...named })).toEqual({ ok: true });
    const said = tableIn([{ c: 'nameTerms', post, personId: one!.person.id, ...named }], first(one!), ['yes']);
    expect(differences(said.bargain([post, one!.person.id, null]), ask<BargainView>('bargain', post, one!.person.id, null))).toEqual([]);
    expect(applyCommand(w, { c: 'nameTerms', post, personId: other!.person.id, payM: 1_00, sharesPermille: 0 })).toEqual({ ok: true });
    expect(differences([{ ...LEFT, post }], ask<TalksShutView[]>('talksShut'))).toEqual([]);
  });

  it('a company the player has founded and leads, and its logo', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.2) });
    const c = addFounded(w);
    appointCeo(w, c, w.playerId!, 'founded');
    const { ask } = asking(w);
    const { founded, position, mandate } = ask<CompanyView>('company', c.id);
    expect(mandate).not.toBeNull();
    expect(differences(COMPANY_FOUNDED.founded, founded)).toEqual([]);
    expect(differences(COMPANY_FOUNDED.position, position)).toEqual([]);
    const { companies } = ask<MarksView>('marks', c.id - 1);
    const lengths = MARKS_WITH_LOGOS.companies.map((mark) => mark.length);
    expect(companies.find(([id]) => id === c.id)).toHaveLength(Math.max(...lengths));
  }, 30_000);

  it('a character with all they may have, what they study and what is known of a parent', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) });
    const { parent } = addCharacter(w);
    const { ask } = asking(w);
    const [me, mother] = [w.playerId!, parent].map((id) => ask<PersonView>('person', id));
    expect(me!.origin).not.toBeNull();
    expect(me!.traits.length).toBeGreaterThan(0);
    expect(me!.family.relatives).toContainEqual(expect.objectContaining({ id: parent, tie: 'parent' }));
    expect(mother!.family.relatives).toContainEqual(expect.objectContaining({ id: w.playerId, tie: 'child' }));
    expect(differences({ ...MYSELF_WITH_ORIGIN, family: null, life: null }, { ...me, family: null })).toEqual([]);
    // Each line of a life has what its kind needs.
    const lesson = (view: PersonView) => view.life.find(({ kind }) => kind === 'studied');
    expect(differences(lesson(MYSELF_WITH_ORIGIN), lesson(me!))).toEqual([]);
    // Their child, on a line of its own.
    expect(mother!.life.filter(({ kind }) => kind === 'child')).toEqual([expect.objectContaining({ personId: w.playerId })]);
    expect(differences(PERSON_WITH_TRAITS, { ...mother!, life: mother!.life.filter(({ kind }) => kind !== 'child') })).toEqual([]);
    const { study, studied } = ask<CareerView>('career');
    expect(study).not.toBeNull();
    expect(differences(CAREER_STUDYING.study, study)).toEqual([]);
    expect(studied.length).toBeGreaterThan(0);
    expect(differences(CAREER_STUDYING.studied, studied)).toEqual([]);
    const { contacts } = ask<CharacterView>('character');
    expect(contacts.length).toBeGreaterThan(0);
    expect(contacts.every((one) => one.traits !== undefined)).toBe(true);
    expect(differences(CHARACTER_WITH_CONTACTS.contacts, contacts)).toEqual([]);
    expect(differences(COURSES, ask<CourseOffer[]>('courses'))).toEqual([]);
  });

  it('the choice that waits in an old game, and what a new character would be', () => {
    const w = asBeforeCharacters(withPlayer('medium', { world: smallWorld(5, 0.05) }));
    const character = asking(w).ask<CharacterView>('character');
    expect(character.choose).not.toBeNull();
    expect(differences(CHARACTER_TO_CHOOSE, character)).toEqual([]);
    expect(differences(PREVIEW, previewOf(SETUP))).toEqual([]);
    expect(PREVIEW).toMatchObject({ cash: FAMILIES.business.cash, fameStars: FAMILIES.business.fameStars, contacts: FAMILIES.business.contacts });
    expect(problemsOf(SETUP)).toEqual([]);
    expect(new Set(PROBLEMS.map(({ why }) => why)).size).toBe(PROBLEMS.length);
  });

  it('what happens in the life of the player, whom it is about, the money lent and the time it takes', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) });
    const { friend } = addLife(w);
    const { ask } = asking(w);
    const { life } = ask<DecisionsView>('decisions');
    expect(life).toHaveLength(1);
    for (const sample of [LIFE_CARD, LIFE_CARD_LATE]) {
      expect(differences(sample, life[0])).toEqual([]);
      const { options } = lifeCardText(sample.defId, { person: sample.person, company: null })!;
      for (const { option } of sample.options) expect(options[option]!.label).not.toMatch(/[{}]/);
    }
    const career = ask<CareerView>('career');
    expect(differences(CAREER_WITH_LOANS, career)).toEqual([]);
    expect([career.loans.length, career.busy.length]).toEqual([1, 1]);
    w.persons[friend]!.deathDay = w.day;
    buryDead(w, friend);
    tidyMemory(w);
    const { rows } = asking(w).ask<{ rows: NewsView[] }>('news', 0, 20, true, ['loanEnded', 'lifeClosed', 'tieChanged']);
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(differences(LIFE_NEWS[3], row)).toEqual([]);
    for (const row of [...rows, ...LIFE_NEWS, ...TIE_NEWS]) {
      const text = row.kind === 'tieChanged' ? tieText(row) : lifeNewsText(row);
      expect(text, JSON.stringify(row.data)).toMatch(/^[A-ZÈ][^{}]*[.…]$/);
    }
  });

  it('the day somebody dies and the story of the dynasty', () => {
    const w = withPlayer('large', { world: smallWorld(5, 0.05) });
    addPassing(w);
    const { ask } = asking(w);
    // What a day of a life has beside its name goes by its kind.
    const plain = (life: LifeLine[]) => life.map(({ year, kind, companyId, name }) => ({ year, kind, companyId, name }));
    const passing = (one: PassingView) => ({ ...one, life: plain(one.life) }), story = (one: StoryView) => ({ ...one, chapters: one.chapters.map((chapter) => ({ ...chapter, life: plain(chapter.life) })) });
    expect(differences(passing(PASSING), passing(ask<PassingView>('passing')))).toEqual([]);
    expect(differences(story(STORY), story(ask<StoryView>('story')))).toEqual([]);
    expect(PASSING.choices.map(({ person: { id } }) => id)).toEqual(PASSING.parts.map(({ person: { id } }) => id));
    // The figures of the samples come to the whole, as a reader would count them.
    for (const sample of [ESTATE, ESTATE_NO_WILL]) {
      expect(sample.heirs.reduce((sum, { part }) => sum + part, 0)).toBeCloseTo(1, 3);
      expect(sample.heirs.reduce((sum, { tax }) => sum + tax, 0)).toBe(sample.tax);
      expect(sample.heirs.reduce((sum, { value }) => sum + value, 0)).toBe(sample.total);
      for (const { person, relation, takes } of sample.heirs) expect([takes !== undefined, relationWord(relation, person.sex)]).toEqual([true, expect.stringMatching(/^[a-z ]+$/)]);
    }
    for (const block of [ESTATE_REFUSED.block, GIFT_REFUSED.block, ...PACT_OFFERS.map((one) => one.block)]) if (block !== null) expect(words.errors[block]).toMatch(/\.$/);
    for (const block of ESTATE_BLOCKS) expect(words.errors[block], block).toMatch(/^[A-ZÈ][^{}]*\.$/);
    expect([STORY_ENDED.endedIso, GIFT.block]).toEqual(['2101-03-01', null]);
  });

  it('what the player leaves, gives and agrees', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), { son, companyId } = addLegacy(w), me = w.playerId!;
    w.taxDue.push({ personId: me, fromId: son, left: 90_00, parts: 3, nextDay: w.day + 50 });
    w.persons[me]!.birthDay = w.day - 70 * 366;
    w.persons[son]!.birthDay = w.day - 30 * 366;
    const { ask } = asking(w), estate = ask<EstateView>('estate');
    // The parts of a will go by the company.
    const plain = (view: EstateView) => ({ ...view, will: view.will && { ...view.will, shares: Object.values(view.will.shares) } });
    expect(differences(plain(ESTATE), plain(estate))).toEqual([]);
    expect(differences(plain(ESTATE_NO_WILL), plain(ask<EstateView>('estate', null)))).toEqual([]);
    expect(differences(GIFT, ask<GiftTerms>('gift', son, null, 100_00))).toEqual([]);
    const { day, ...terms } = ask<RetirementView>('retirement'), [heirId] = terms.heirs;
    expect(differences({ ...RETIREMENT, day: null }, { ...terms, day: null })).toEqual([]);
    expect([day.person.id, ask<HeirDayView>('heirDay', heirId)]).toEqual([heirId, day]);
    // What a day of a life has beside its name goes by its kind.
    expect(differences({ ...HEIR_DAY, gone: { ...HEIR_DAY.gone, life: null } }, { ...day, gone: { ...day.gone, life: null } })).toEqual([]);
    const offers = ask<PactOffer[]>('pact', companyId);
    expect(offers.length).toBeGreaterThan(0);
    expect(differences(PACT_OFFERS, offers)).toEqual([]);
  });

  it('the great families: the list, a game with no others, the page of one', () => {
    const w = withPlayer('large', { world: smallWorld(5, 0.05) });
    const { ally, foe } = addHouses(w);
    // Of a feud that is too fresh it is said from when peace may be offered: not of this one.
    for (const tie of w.houseTies) tie.since = addMonths(w.day, -12 * 8);
    const { ask } = asking(w);
    for (const sample of [HOUSES, HOUSES_ALONE]) expect(differences(sample, ask<HousesView>('houses'))).toEqual([]);
    for (const [sample, id] of [[HOUSE, ally], [HOUSE_AT_FEUD, foe]] as const) {
      const page = ask<HouseView>('house', id);
      expect(differences(sample, page)).toEqual([]);
      expect(sample.people.filter(({ isHead }) => isHead).map(({ person }) => person.id)).toEqual([sample.head.person.id]);
      expect(page.members).toBe(page.people.length);
    }
    // Once there has been a feud, and is no more.
    endTie(w, tieBetween(w, w.dynasty!.familyId, foe)!, 'peace');
    const after = asking(w).ask;
    expect(differences(HOUSE_FAR, after<HouseView>('house', foe))).toEqual([]);
    expect(differences(HOUSE_MINE, after<HouseView>('house', w.dynasty!.familyId))).toEqual([]);
    expect(HOUSES.rows).toHaveLength(HOUSES.total);
    for (const block of HOUSE_BLOCKS) expect(words.errors[block], block).toMatch(/^[A-ZÈ][^{}]*\.$/);
  });

  it('the family of the player, who may come into it, and the tree', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) });
    const { son, daughter } = addFamily(w);
    const { ask } = asking(w);
    const family = ask<FamilyView>('family');
    expect(differences(FAMILY, family)).toEqual([]);
    expect(family.children.map(({ person: { id }, upbringing }) => [id, upbringing?.studies === null])).toEqual([[son, false], [daughter, true]]);
    for (const sample of [FAMILY_COURTING, FAMILY_ALONE]) expect(differences(sample, { ...family, courtship: FAMILY_COURTING.courtship, spouse: null })).toEqual([]);
    expect(differences(PARTNERS, ask<PartnersView>('partners', 'town', 'm'))).toEqual([]);
    expect(differences(ADOPTION, ask<AdoptionView>('adoption'))).toEqual([]);
    expect(differences(PLACES, ask<PlacesView>('places', son))).toEqual([]);
    expect(ask<PlacesView>('places', daughter).block).toBe('underAge');
    const tree = ask<TreeView>('tree', w.playerId, 4);
    expect(differences(TREE, tree)).toEqual([]);
    expect(tree.nodes.map(({ relation }) => relation).sort()).toEqual(['child', 'child', 'former', 'parent', 'parent', 'self', 'spouse']);
    for (const { relation, sex } of TREE.nodes) if (relation !== null && relation !== 'self') expect(relationWord(relation, sex)).toMatch(/^[a-z ]+$/);
  });

  it('groups: what hangs together in the samples, until the engine makes one to compare them with (Task H8)', () => {
    for (const { rootId, nodes, links } of [LARGE_GROUP, SMALL_GROUP]) {
      const byId = new Map(nodes.map((node) => [node.id, node]));
      expect(nodes[0]).toMatchObject({ id: rootId, level: 0, votes: 1, money: 1 });
      expect(nodes).toEqual([...nodes].sort((a, b) => a.level - b.level || a.id - b.id));
      for (const { ownerId, companyId, part } of links) {
        expect(byId.get(ownerId)!.isHolding).toBe(true);
        expect(byId.get(companyId)!.level).toBeGreaterThan(byId.get(ownerId)!.level);
        expect(part).toBeGreaterThan(0);
      }
      for (const { id, isHolding, sectorId, money, through } of nodes) {
        expect([sectorId === null, through !== null]).toEqual([isHolding, isHolding]);
        if (id !== rootId) expect(money).toBeCloseTo(links.filter(({ companyId }) => companyId === id).reduce((sum, { ownerId, part }) => sum + part * byId.get(ownerId)!.money, 0), 12);
      }
    }
    // Five levels and thirty companies, and one of them by two ways.
    expect([LARGE_GROUP.nodes.filter(({ isHolding }) => isHolding).length, LARGE_GROUP.nodes.filter(({ isHolding }) => !isHolding).length, Math.max(...LARGE_GROUP.nodes.map(({ level }) => level))]).toEqual([7, 30, 5]);
    expect(LARGE_GROUP.links).toHaveLength(LARGE_GROUP.nodes.length);
    for (const { discount: { total, ...parts } } of [HOLDING, HOLDING_BLOCKED]) expect(Object.values(parts).reduce((sum, part) => sum + part, 0)).toBeCloseTo(total, 12);
    const blocks = [...[HOLDING, HOLDING_BLOCKED, HOLDING_OF_OTHERS].flatMap(({ deeds }) => HOLDING_DEEDS.map((deed) => deeds[deed])), ...HOLDING_TERMS.companies.map(({ block }) => block), GROUP_REFUSED.refusal];
    for (const block of blocks) if (block !== null) expect(words.errors[block]).toBeTruthy();
    expect([GROUP_PREVIEW.after, GROUP_REFUSED.after]).toEqual([[SMALL_GROUP], null]);
    expect([VIA.length, OWNERS.reduce((sum, { part }) => sum + part, 0)]).toEqual([2, expect.closeTo(0.4805, 12)]);
  });

  it('groups: the samples have the shape of what the engine answers', () => {
    const w = withPlayer('large', { world: smallWorld(5, 0.1) });
    const { line, halved, small } = addGroups(w);
    const { ask } = asking(w);
    for (const sample of [LARGE_GROUP, SMALL_GROUP, GROUP_OF_A_FRIEND, GROUP_BLOCKED]) {
      for (const group of [...ask<GroupView[]>('groups'), ask<GroupView>('group', small)]) expect(differences(sample, group)).toEqual([]);
    }
    for (const id of [line[0], line[1], halved, small]) {
      const { holding, owners = [] } = ask<CompanyView>('company', id);
      for (const sample of [HOLDING, HOLDING_BLOCKED, HOLDING_OF_OTHERS]) expect(differences(sample, holding)).toEqual([]);
      expect(differences(OWNERS, owners)).toEqual([]);
    }
    expect(differences(VIA, ask('via'))).toEqual([]);
    expect(differences(HOLDING_TERMS, ask('holdingTerms'))).toEqual([]);
    const dissolve = ask<GroupPreview>('groupPreview', { c: 'dissolveHolding', holdingId: line[0] });
    for (const sample of [GROUP_PREVIEW, GROUP_REFUSED]) expect(differences(sample, dissolve)).toEqual([]);
    const { shares } = w.companies[line[4]!]!;
    const companyId = ask<GroupView>('group', line[4]).links.find(({ ownerId }) => ownerId === line[4])!.companyId;
    expect(ask<ActingView>('acting', companyId, line[4])).toMatchObject({ via: { holdingId: line[4] }, position: { shares: w.companies[companyId]!.shares[line[4]!] } });
    expect(Object.keys(shares).length).toBeGreaterThan(0);
    for (const joiner of ask<JoinerView[]>('joiners', line[0])) expect(w.companies[joiner.companyId]!.shares[joiner.person.id]).toBe(joiner.shares);
  });

  it('what is told of the family, and what waits there for a choice', () => {
    for (const news of FAMILY_TOLD) expect(familyNewsText(news), JSON.stringify(news.data)).toMatch(/^[A-ZÈ][^{}]*[.…]$/);
    expect(new Set(FAMILY_TOLD.map((news) => familyNewsText(news))).size).toBeGreaterThan(FAMILY_TOLD.length - 12);
    for (const ask of FAMILY_ASKS) expect(askText(ask, nameOf(ask.person))).toContain(nameOf(ask.person));
    expect(askText({ kind: 'care', mine: true }, 'Anna Bruni')).toBe('C’è da scegliere come curarti.');
    expect(familyNewsText(FAMILY_TOLD.find(({ data }) => data.paid !== undefined)!)!.replaceAll('\u00a0', ' ')).toBe('Tu e Bruno Costa vi siete separati. Con la separazione passano a lui € 60.000 e le quote di 2 aziende.');
  });

  it('public life: a private player, one with contracts, and who is known by everybody', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.1) }), me = w.playerId!, { publicLife: rules } = w.pack.params;
    const ask = <T>(q: string, ...args: unknown[]): T => asking(w).ask<T>(q, ...args);
    rules.reach = 'none';
    expect(ask<PublicLifeView>('publicLife').isOpen).toBe(false);
    rules.reach = 'world';
    expect(differences(PRIVATE_LIFE, ask('publicLife'))).toEqual([]);
    expect(ask<PublicLifeView>('publicLife').presence).toBe('reserved');
    expect(applyCommand(w, { c: 'setProfile', presence: 'normal', care: 'self' })).toEqual({ ok: true });
    const c = w.companyIds.map((id) => w.companies[id]!).find(({ ceoId }) => ceoId !== null)!;
    signFace(w, c.id, me, 2_000_00);
    // Of the one they lead: what it makes of them, and who may be in its advertising.
    const led = w.companyIds.map((id) => w.companies[id]!).filter((one) => one !== c && one.sectorId === 'alimentare').sort((a, b) => b.revenueM - a.revenueM)[0]!;
    appointCeo(w, led, me, 'founded');
    w.player!.publicLife.years.push({ personId: me, day: w.day, popularity: 0.3, followers: 900 });
    const life = ask<PublicLifeView>('publicLife');
    expect(life.deals).toHaveLength(1);
    // Only of the company is it said which.
    expect(life.moves.map(({ why }) => why)).toContain('company');
    expect(differences(PUBLIC_LIFE, { ...life, moves: life.moves.filter(({ why }) => why === 'company') })).toEqual([]);
    expect(differences(NO_FACES, ask('companyFaces', led.id))).toEqual([]);
    // What each choice takes is of the data pack, whatever its cost for who is so popular.
    for (const [i, { presence, attention, attentionPaid }] of PUBLIC_LIFE.choices.entries()) expect(life.choices[i]).toMatchObject({ presence, attention, attentionPaid });
    w.persons[c.ceoId!]!.repPublic = 0.9;
    for (const id of w.talent.slice(0, 20)) w.persons[id]!.repPublic = 0.5;
    const popular = ask<PopularPage>('popular', 0, 5);
    expect(popular.rows.length).toBeGreaterThan(0);
    expect(differences(POPULAR, popular)).toEqual([]);
    const query: SoughtQuery = { post: { kind: 'face', companyId: led.id }, among: 'market', name: '', sort: 'ability', onlyComing: true, offset: 0, limit: 100 };
    expect(differences(FACES_SOUGHT[1], ask<SoughtPage>('sought', query).rows.find(({ traits, isVoted, house }) => traits === undefined && isVoted === undefined && house === undefined))).toEqual([]);
  });

  it('what somebody thinks of the player, and what may be asked of them', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) });
    const { friend } = addLife(w);
    const { ask } = asking(w);
    const person = ask<PersonView>('person', friend);
    expect(person.opinion).not.toBeNull();
    expect(person.owes).toHaveLength(1);
    expect(differences({ ...PERSON_WHO_THINKS, family: null }, {
      // From when they may be asked again is there only with that block, which the first of the sample has not.
      ...person, family: null, gestures: person.gestures.map((gesture) => Object.fromEntries(Object.entries(gesture).filter(([key]) => key !== 'againIso'))),
    })).toEqual([]);
    expect(person.gestures.find(({ block }) => block === 'askedLately')!.againIso).toMatch(/^\d{4}-/);
    expect(differences(PEOPLE, ask<PeopleView>('people', 'all', 'opinion', 0, 20))).toEqual([]);
    for (const { value, reasons } of [OPINION, OPINION_AGAINST]) {
      expect(reasons.reduce((sum, reason) => sum + reason.value, 0)).toBe(value);
      for (const reason of reasons) expect(reasonText(reason, () => null)).toMatch(/^[A-Z][^{}]*[^.]$/);
    }
    for (const { how, block } of GESTURES) {
      expect(gestures[how]).toBeTruthy();
      if (block !== null) expect(words.errors[block]).toBeTruthy();
    }
    const { id } = mkPerson(w);
    setTie(w, id, 'mentor', 'card', 'finance');
    note(w, id, w.playerId!, 'timeTogether');
    expect(asking(w).ask<PersonView>('person', id).opinion!.tie).toMatchObject({ tie: 'mentor', teaches: 'finance' });
  });
});
