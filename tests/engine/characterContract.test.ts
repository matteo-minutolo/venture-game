/** What the rules of the character, the views and the screens have agreed on, whoever builds each of them. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rawFittizioIt, rawFittizioItTraitTexts } from '../../src/datapacks/fittizio-it';
import * as creation from '../../src/engine/creation';
import { loadDataPack, loadTraitTexts } from '../../src/engine/datapack';
import { applyCommand } from '../../src/engine/player';
import { attentionOf } from '../../src/engine/roles';
import * as study from '../../src/engine/study';
import { advanceDay } from '../../src/engine/tick';
import * as traits from '../../src/engine/traits';
import { WORLD } from '../../src/engine/types';
import type { CharacterCommand, StudyCommand } from '../../src/engine/types';
import { characterView, personView, rulesView } from '../../src/engine/views';
import { careerView } from '../../src/engine/views/career';
import { traitText } from '../../src/i18n/traits';
import { createSimHandler } from '../../src/worker/handler';
import { previewOf, problemsOf, READY, TRAITS } from '../../src/worker/starts';
import { LOOK, mkPerson, PLAYER, withPlayer } from './helpers';

vi.mock('../../src/engine/creation', { spy: true });
vi.mock('../../src/engine/study', { spy: true });
vi.mock('../../src/engine/traits', { spy: true });
beforeEach(() => void vi.resetAllMocks());

const COURSES: StudyCommand[] = [
  { c: 'startCourse', courseId: 'breve', ability: 'finance', sectorId: null, cost: 3_000_00, part: 1, raises: false },
  { c: 'leaveCourse' },
];
const CHOICE: CharacterCommand = { c: 'chooseCharacter', look: LOOK, traits: ['prudente', 'leale'] };

describe('the commands about the character', () => {
  it.each(COURSES)('$c is answered by study.ts', (cmd) => {
    const w = withPlayer('medium');
    vi.mocked(study.carryOutStudy).mockReturnValue({ ok: false, error: 'alreadyStudying' });
    expect(applyCommand(w, cmd)).toEqual({ ok: false, error: 'alreadyStudying' });
    expect(study.carryOutStudy).toHaveBeenCalledExactlyOnceWith(w, w.playerId, cmd);
  });

  it('a character chosen in an old game is answered by creation.ts', () => {
    const w = withPlayer('medium');
    vi.mocked(creation.chooseCharacter).mockReturnValue({ ok: false, error: 'invalidCharacter' });
    expect(applyCommand(w, CHOICE)).toEqual({ ok: false, error: 'invalidCharacter' });
    expect(creation.chooseCharacter).toHaveBeenCalledExactlyOnceWith(w, w.playerId, CHOICE);
  });
});

describe('the hooks', () => {
  it('each day ends with that of who studies', () => {
    const w = withPlayer('medium');
    advanceDay(w);
    expect(study.stepStudyDay).toHaveBeenCalledExactlyOnceWith(w);
  });

  it('a course takes attention from whoever follows it, and from nobody else', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    const { id } = mkPerson(w);
    const [course] = w.pack.params.study.courses;
    expect([attentionOf(w, me), attentionOf(w, id)]).toEqual([0, 0]);
    w.persons[me]!.study = { courseId: course!.id, ability: 'finance', sectorId: null, from: w.day, until: w.day + 90 };
    expect([attentionOf(w, me), attentionOf(w, id)]).toEqual([course!.attention, 0]);
  });
});

it('the question about courses reaches whoever answers it', () => {
  const sent: unknown[] = [];
  const handler = createSimHandler((message) => void sent.push(message));
  const w = withPlayer('medium');
  handler.handle({ t: 'load', world: w });
  vi.mocked(study.courseOffers).mockReturnValue([]);
  handler.handle({ t: 'query', rid: 1, q: 'courses', args: [] });
  expect(sent.at(-1)).toMatchObject({ ok: true, value: [] });
  expect(study.courseOffers).toHaveBeenCalledWith(handler.world, w.playerId);
});

describe('what the views say of a character', () => {
  it('the traits that whoever looks has discovered, and whether there are more', () => {
    const w = withPlayer('medium');
    const { id } = mkPerson(w);
    vi.mocked(traits.traitsSeen).mockReturnValue({ known: ['leale'], more: true });
    expect(personView(w, w.playerId!, id)).toMatchObject({ traits: ['leale'], moreTraits: true });
    expect(traits.traitsSeen).toHaveBeenCalledWith(w, w.playerId, id);
  });

  it('nothing of who has the name of a real person', () => {
    const w = withPlayer('medium');
    const { id } = mkPerson(w);
    w.identities = { packId: 'x', title: 'x', companies: {}, personIds: [id], familyIds: [], drawnNames: {}, taken: { companies: [], people: [] } };
    vi.mocked(traits.traitsSeen).mockReturnValue({ known: ['leale'], more: true });
    expect(personView(w, w.playerId!, id)).toMatchObject({ traits: [], moreTraits: false });
  });

  it('where the player comes from, by the name of the place, and nothing of the points', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    expect(personView(w, me, me)!.origin).toBeNull();
    w.persons[me]!.origin = { family: 'business', trade: 'finance', place: 3, points: 12 };
    expect(personView(w, me, me)!.origin).toEqual({ family: 'business', trade: 'finance', place: w.pack.params.creation.places[3] });
  });

  it('whether character counts for everybody, and in an old game the choice that waits', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    expect(rulesView(w).traits).toBe('world');
    expect(characterView(w, me)!.choose).toBeNull();
    w.pack.params.traits.reach = 'player';
    expect(rulesView(w).traits).toBe('player');
    const { pairs, howMany } = characterView(w, me)!.choose!;
    expect(howMany).toEqual([2, 4]);
    expect(pairs).toHaveLength(14);
    expect(pairs).toContainEqual(['prudente', 'temerario']);
    w.persons[me]!.traits = ['prudente', 'leale'];
    expect(characterView(w, me)!.choose).toBeNull();
  });

  it('what the player is studying', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    expect(careerView(w, me)!.study).toBeNull();
    w.persons[me]!.study = { courseId: 'breve', ability: 'finance', sectorId: null, from: w.day, until: w.day + 90 };
    expect(careerView(w, me)!.study).toMatchObject({ courseId: 'breve', ability: 'finance', sectorId: null, attention: 10 });
  });
});

describe('before there is a world', () => {
  it('the same rules say what a character would be and why not, with the numbers of a new game', () => {
    const { params, traits: catalogue } = loadDataPack(rawFittizioIt);
    const setup = { ...PLAYER, character: { ...READY.medium, look: LOOK } };
    vi.mocked(creation.checkCharacter).mockReturnValue([{ why: 'tooYoung', level: 'degree', minAge: 23 }]);
    expect(problemsOf(setup)).toEqual([{ why: 'tooYoung', level: 'degree', minAge: 23 }]);
    expect(creation.checkCharacter).toHaveBeenCalledWith(params, catalogue, setup);
    previewOf(setup);
    expect(creation.previewCharacter).toHaveBeenCalledWith(params, catalogue, setup);
    expect(TRAITS).toEqual(catalogue);
  });
});

describe('traits count nowhere yet', () => {
  it('in no lever, for nobody', () => {
    const w = withPlayer('medium');
    const { id } = mkPerson(w, { traits: ['avido', 'temerario'] });
    for (const lever of ['greed', 'risk'] as const) for (const who of [id, w.playerId!]) expect(traits.leverOf(w, who, lever, null)).toBe(0);
    expect(traits.traitsOf(w, id)).toEqual(['avido', 'temerario']);
    expect(traits.traitsSeen(w, WORLD, id).known).toEqual([]);
  });
});

describe('the catalogue', () => {
  const { traits: catalogue, params } = loadDataPack(rawFittizioIt);
  const without = (change: (raw: any) => void) => () => { // eslint-disable-line @typescript-eslint/no-explicit-any -- spoiled on purpose
    const raw = structuredClone(rawFittizioIt);
    change(raw);
    return loadDataPack(raw);
  };

  it('has fourteen pairs of opposites and three traits that only life gives', () => {
    expect(catalogue.filter(({ opposite }) => opposite !== null)).toHaveLength(28);
    expect(catalogue.filter(({ opposite }) => opposite === null).map(({ id }) => id)).toEqual(['temprato', 'disilluso', 'ispirato']);
    for (const { id, opposite } of catalogue) if (opposite !== null) expect(catalogue.find((one) => one.id === opposite)!.opposite).toBe(id);
  });

  it('has a name for each sex, an advantage and a price in words for each', () => {
    const words = loadTraitTexts(rawFittizioItTraitTexts, { traits: catalogue });
    expect(Object.keys(words)).toEqual(catalogue.map(({ id }) => id));
    expect(traitText('negoziatore', 'f')).toMatchObject({ name: 'Negoziatrice' });
    expect(traitText('negoziatore', 'm')).toMatchObject({ name: 'Negoziatore' });
    // A game of tomorrow may know one more.
    expect(traitText('mai sentito', 'f')).toBeNull();
    expect(() => loadTraitTexts({}, { traits: catalogue })).toThrow('nothing for trait "visionario"');
  });

  it('has six courses and three ready characters of traits that go together', () => {
    expect(params.study.courses.map(({ id }) => id)).toEqual(['breve', 'specializzazione', 'master', 'serale', 'coach', 'settore']);
    expect(Object.keys(params.creation.ready)).toEqual(['modest', 'medium', 'large']);
  });

  it('has a family for each ready start, with the money, pay and way of life of today', () => {
    for (const start of ['modest', 'medium', 'large'] as const) {
      expect(params.creation.families[params.creation.ready[start].family]).toMatchObject(params.starts[start]);
    }
  });

  it.each<[string, (raw: any) => void, string]>([ // eslint-disable-line @typescript-eslint/no-explicit-any -- as above
    ['two traits of one id', (raw) => (raw.traits[1].id = 'visionario'), 'traits'],
    ['an opposite that is nobody', (raw) => (raw.traits[0].opposite = 'niente'), 'traits'],
    ['an opposite that has another', (raw) => (raw.traits[0].opposite = 'prudente'), 'traits'],
    ['more than half a star', (raw) => (raw.traits[0].ability = { lead: 0.75 }), 'traits.0.ability'],
    ['a lever there is not', (raw) => (raw.traits[0].levers = { luck: 1 }), 'traits.0.levers'],
    ['a ready character of a trait there is not', (raw) => (raw.params.creation.ready.modest.traits[0] = 'niente'), 'params.creation.ready.modest'],
    ['a ready character against themself', (raw) => (raw.params.creation.ready.modest.traits = ['prudente', 'temerario']), 'params.creation.ready.modest'],
    ['a ready character of nowhere', (raw) => (raw.params.creation.ready.large.place = 99), 'params.creation.ready.large'],
    ['two courses of one id', (raw) => (raw.params.study.courses[1].id = 'breve'), 'params.study.courses'],
  ])('is refused with %s', (_, change, where) => {
    expect(without(change)).toThrow(where);
  });
});
