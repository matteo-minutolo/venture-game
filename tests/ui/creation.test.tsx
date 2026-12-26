// @vitest-environment jsdom
/** Creating the character in five steps: nothing is lost on the way, whatever is refused says why, and what is seen is what begins. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { GENES, isLook, readLook } from '../../src/engine/looks';
import type { GeneId } from '../../src/engine/looks';
import type { PlayerSetup } from '../../src/engine/types';
import { creation } from '../../src/i18n/creation';
import { myTraitText } from '../../src/i18n/myTraits';
import { traitText } from '../../src/i18n/traits';
import { Creation } from '../../src/ui/components/creation/Creation';
import { abilitiesOf, changed, newDraft, PAIRS, readyAt, setupOf, undone, withTrait } from '../../src/ui/components/creation/draft';
import type { Choice, Kept } from '../../src/ui/components/creation/draft';
import { HouseMark, SchoolMark, TraitMark } from '../../src/ui/components/creation/marks';
import { fixesOf, problemText } from '../../src/ui/components/creation/problems';
import * as starts from '../../src/worker/starts';
import { PROBLEMS } from './samples/creation';
import { samplePreview, sampleProblems } from './samples/creationRules';

const { READY, TRAITS } = starts;
vi.mock('../../src/worker/starts', async (real) => ({ ...(await real<typeof starts>()), previewOf: vi.fn(), problemsOf: vi.fn() }));
beforeEach(() => {
  vi.mocked(starts.previewOf).mockImplementation(samplePreview);
  vi.mocked(starts.problemsOf).mockImplementation(sampleProblems);
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const t = creation.steps;
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const radio = (name: string | RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });
const trait = (name: RegExp) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name, { exact: true });
const write = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const pick = (testId: string) => fireEvent.click(within(screen.getByTestId(testId)).getByRole('radio'));
const text = (of: HTMLElement) => of.textContent!.replaceAll('\u00a0', ' ');
const card = () => text(screen.getByTestId('creation-card'));
const title = () => screen.getByRole('heading', { level: 2 }).textContent;
const alert = () => screen.queryByRole('alert')?.textContent ?? null;
const goTo = (step: number) => press(`Passo ${step} di 5: ${t.names[step - 1]}`);
const chosen = () => screen.getAllByRole('checkbox').filter((one) => (one as HTMLInputElement).checked).length;

/** In the fourth step: takes away the traits there are, and chooses those. */
function only({ traits, sex }: Choice, names: RegExp[]): void {
  for (const id of traits) press(`Togli ${traitText(id, sex)!.name}`);
  for (const name of names) fireEvent.click(trait(name));
}

function open(kept: Kept = { draft: null }) {
  const onStart = vi.fn<(setup: PlayerSetup) => void>();
  const page = render(<Creation kept={kept} world={null} isStarting={false} failure={null} onStart={onStart} />);
  return { kept, onStart, page, now: () => kept.draft!.now };
}

describe('for who is in a hurry', () => {
  test('one press begins, with a whole character: name, face, family, studies, traits', () => {
    const { onStart } = open();
    press(t.now);
    const setup = onStart.mock.calls[0]![0];
    expect(setup).toMatchObject({ age: 30, start: 'medium', character: { family: 'comfortable', trade: null, traits: READY.medium.traits } });
    expect(setup.firstName).toMatch(/\p{L}+/u);
    expect(isLook(setup.character!.look)).toBe(true);
  });

  test('a ready start fills family, studies and character, and leaves name, age and face alone', () => {
    const { now } = open();
    write('Nome', 'Ada');
    const before = now();
    pick('start-large');
    expect(now()).toMatchObject({ firstName: 'Ada', look: before.look, age: before.age, family: 'famous', traits: READY.large.traits, start: 'large' });
    expect(card()).toContain('Famiglia famosa');
    expect(card()).toContain('Facile');
    // Changed by hand it is a ready start no more.
    goTo(2);
    pick('family-unknown');
    goTo(1);
    for (const start of ['modest', 'medium', 'large']) expect(within(screen.getByTestId(`start-${start}`)).getByRole<HTMLInputElement>('radio').checked, start).toBe(false);
  });

  test('under 23 a ready start has a diploma, and a degree again after', () => {
    const { now } = open();
    write('Età', '20');
    expect(now().schooling.level).toBe('diploma');
    expect(alert()).toBeNull();
    write('Età', '40');
    expect(now().schooling.level).toBe('degree');
  });
});

describe('the five steps', () => {
  test('one after the other, back and forward, lose nothing', () => {
    const { onStart, now } = open();
    write('Nome', ' Anna ');
    write('Cognome', 'Bruni');
    press('Donna');
    write('Età', '44');
    fireEvent.change(field(creation.who.place), { target: { value: '12' } });
    press(t.next[0]!);
    expect(title()).toBe(t.titles[1]);
    // Whoever goes by keyboard begins from the title of the step.
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }));
    pick('family-business');
    fireEvent.click(radio('Operazioni'));
    press(t.next[1]!);
    pick('school-top');
    fireEvent.click(radio(/^Ingegneria/));
    press(t.next[2]!);
    only(now(), [/^Metodica/, /^Creativa/]);
    press(t.next[3]!);
    expect(title()).toBe(t.titles[4]);
    for (let i = 0; i < 4; i++) press(t.back);
    expect([field('Nome').value, field('Cognome').value, field('Età').value, field(creation.who.place).value]).toEqual([' Anna ', 'Bruni', '44', '12']);
    goTo(5);
    const story = text(screen.getByTestId('story'));
    expect(story).toContain('impari presto a far funzionare le cose');
    expect(story).toContain('Oggi hai 44 anni e € 150.000 per cominciare.');
    expect(story).not.toMatch(/[{}]|undefined/);
    press(t.begin);
    expect(onStart).toHaveBeenCalledExactlyOnceWith({
      firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 44, start: 'medium',
      character: {
        place: 12, look: now().look, family: 'business', trade: 'operations', schooling: { level: 'top', field: 'operations' },
        traits: ['metodico', 'creativo'],
      },
    });
  }, 30_000);

  test('come back as they were after the page is loaded again', () => {
    const { page } = open();
    write('Nome', 'Ada');
    goTo(4);
    page.unmount();
    // Nothing is left in memory.
    open();
    expect(title()).toBe(t.titles[3]);
    goTo(1);
    expect(field('Nome').value).toBe('Ada');
  });

  test('come back as they were after choosing another world', () => {
    const { kept, page } = open();
    write('Nome', 'Ada');
    goTo(4);
    only(kept.draft!.now, [/^Leale/, /^Creativ/, /^Prudente/]);
    page.unmount();
    open(kept);
    expect(title()).toBe(t.titles[3]);
    expect(chosen()).toBe(3);
    goTo(1);
    expect(field('Nome').value).toBe('Ada');
  });

  test('what each choice changes is marked beside what it was when the step was opened', () => {
    open();
    goTo(3);
    fireEvent.click(radio(/^Economia/));
    expect(screen.getByTestId('card-abilities').textContent).toContain('▲ +1');
    expect(screen.getByTestId('card-abilities').textContent).toContain('▼ −1');
    goTo(4);
    expect(screen.getByTestId('card-abilities').textContent).not.toMatch(/[▲▼]/);
  });

  test('at eighteen, where hardly any star of today moves, it says how far one may go, or that it is less than half a star', () => {
    const at18 = (setup: PlayerSetup) => ({ ...samplePreview(setup), abilities: samplePreview(setup).abilities.map((one) => ({ ...one, at: 1 })) });
    vi.mocked(starts.previewOf).mockImplementation(at18);
    const { now } = open();
    goTo(4);
    only(now(), [/^Creativ/]);
    const row = (name: string) => [...screen.getByTestId('card-abilities').children].find((li) => li.textContent!.startsWith(name))!;
    expect(row('Prodotto').textContent).toContain('potrai arrivare ▲ +0,5');
    expect(row('Finanza').textContent).toMatch(/▼/);
    // A quarter of a star is not seen in the stars of today, nor always in the others.
    vi.mocked(starts.previewOf).mockImplementation((setup) => ({ ...at18(setup), abilities: at18(setup).abilities.map((one) => ({ ...one, upTo: 3 })) }));
    fireEvent.click(trait(/^Temerari/));
    expect(row('Commerciale').textContent).toContain('▲ poco');
    expect(row('Commerciale').querySelector('.card-change')!.getAttribute('title')).toContain('meno di mezza stella');
  });

  test('each study shows what it leads to, and the last step whom one knows, without promising anything of them', () => {
    open();
    goTo(3);
    expect(screen.getByTestId('school-leads').textContent).toContain('Chi è forte in Guida può diventare amministratore delegato');
    expect(within(screen.getByTestId('school-degree')).getByText(/su 5/)).toBeTruthy();
    goTo(5);
    const people = text(screen.getByTestId('known-people'));
    expect(people).toContain('3 conoscenti di famiglia');
    expect(text(screen.getByTestId('story'))).toContain('Conosci già 3 persone nelle aziende.');
    expect(document.body.textContent).not.toMatch(/apriranno|aiuteranno/);
    goTo(2);
    pick('family-unknown');
    goTo(5);
    expect(text(screen.getByTestId('known-people'))).toContain('Nessun altro, per ora');
  });

  test('a very long name is written smaller, and does not cover the face', () => {
    open();
    write('Nome', 'M'.repeat(30));
    write('Cognome', 'W'.repeat(30));
    expect(screen.getByTestId('card-name').className).toContain('very-long');
    write('Nome', 'Ada');
    write('Cognome', 'Neri');
    expect(screen.getByTestId('card-name').className).toBe('card-name');
  });

  test('the points of a start are never shown', () => {
    vi.mocked(starts.previewOf).mockImplementation((setup) => ({ ...samplePreview(setup), points: 98_765 }));
    open();
    for (let step = 1; step <= 5; step++) {
      goTo(step);
      expect(document.body.textContent!.replaceAll(/\D/g, '')).not.toContain('98765');
    }
  });

  test('nobody can begin twice while the world is being made', () => {
    render(<Creation kept={{ draft: null }} world={null} isStarting failure={null} onStart={() => { throw new Error('twice'); }} />);
    expect(screen.getAllByRole<HTMLButtonElement>('button', { name: 'Creo il mondo…' }).every((one) => one.disabled)).toBe(true);
    fireEvent.submit(document.querySelector('form')!);
  });
});

describe('what is refused says why', () => {
  test('without a name: only once one tries to go on, and the empty field is where one writes', async () => {
    const { onStart } = open();
    write('Cognome', ' ');
    expect(alert()).toBeNull();
    press(t.next[0]!);
    expect(alert()).toBe('Scrivi un nome e un cognome.');
    expect(title()).toBe(t.titles[0]);
    await waitFor(() => expect(document.activeElement).toBe(field('Cognome')));
    write('Cognome', 'Neri');
    expect(alert()).toBeNull();
    // From another step it leads back there.
    write('Cognome', '');
    goTo(4);
    press(t.now);
    expect([title(), alert()]).toEqual([t.titles[0], 'Scrivi un nome e un cognome.']);
    expect(onStart).not.toHaveBeenCalled();
  }, 30_000);

  test('changing the age after the studies says what is no longer possible, and offers ways out', () => {
    const { now, onStart } = open();
    goTo(2);
    pick('family-famous');
    goTo(3);
    pick('school-top');
    goTo(1);
    write('Età', '20');
    expect(alert()).toBe('Scuola d’eccellenza: a 20 anni è presto, serve avere almeno 25 anni.');
    press(t.now);
    expect(onStart).not.toHaveBeenCalled();
    goTo(1);
    press('Passa a: diploma');
    expect([alert(), now().schooling.level, now().age]).toEqual([null, 'diploma', 20]);
    press(t.undo);
    press('Porta l’età a 25');
    expect([alert(), now().schooling.level, now().age]).toEqual([null, 'top', 25]);
  });

  test('studies out of reach are there, closed, with the reason', () => {
    open();
    write('Età', '22');
    goTo(2);
    pick('family-unknown');
    goTo(3);
    expect(text(screen.getByTestId('school-degree'))).toContain('A 22 anni è presto, serve avere almeno 23 anni');
    expect(within(screen.getByTestId('school-top')).getByRole<HTMLInputElement>('radio').disabled).toBe(true);
    goTo(1);
    write('Età', '30');
    goTo(3);
    expect(text(screen.getByTestId('school-top'))).toContain('Costa € 150.000, più di quello che ha la famiglia (€ 50.000)');
  });

  test('every problem there may be has its words, with nothing left to fill in', () => {
    const { now } = newDraft();
    for (const problem of PROBLEMS) {
      const said = [problemText(problem, now), ...fixesOf(problem, { ...now, schooling: { level: 'top', field: 'lead' } }).map((fix) => fix.text)];
      for (const words of said) expect(words, problem.why).not.toMatch(/[{}]|undefined|^$/);
    }
    expect(problemText({ why: 'opposites', traits: ['prudente', 'temerario'] }, { ...now, sex: 'f' })).toBe('Nessuno può essere insieme Prudente e Temeraria.');
  });
});

describe('the traits', () => {
  test('two to four, never two opposites: the other takes the place of the first', () => {
    const { now } = open();
    goTo(4);
    only(now(), [/^Metodic/, /^Diplomatic/]);
    expect(now().traits).toEqual(['metodico', 'diplomatico']);
    fireEvent.click(trait(/^Visionari/));
    expect(now().traits).toEqual(['visionario', 'diplomatico']);
    fireEvent.click(trait(/^Prudente/));
    fireEvent.click(trait(/^Creativ/));
    expect(now().traits).toHaveLength(4);
    expect(trait(/^Studios/).disabled).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Ne hai già 4: per sceglierne un altro, togline uno.');
    // The opposite of one of the four still may be taken.
    fireEvent.click(trait(/^Analitic/));
    expect(now().traits).toEqual(['visionario', 'prudente', 'diplomatico', 'analitico']);
    for (const name of [/^Togli Visionari/, /^Togli Prudente/, /^Togli Diplomatic/]) press(name);
    expect(alert()).toBeNull();
    press(t.next[3]!);
    expect([title(), alert()]).toEqual([t.titles[3], 'Scegli da 2 a 4 tratti del carattere.']);
  }, 30_000);

  test('each says what it gives and what it costs, in the gender of who has it, and none that only life gives', () => {
    open();
    press('Donna');
    goTo(4);
    expect(screen.getAllByRole('checkbox')).toHaveLength(PAIRS.length * 2);
    const { name, good, bad } = myTraitText('creativo', 'f')!;
    const tile = trait(new RegExp(`^${name}`)).closest('label')!;
    expect(text(tile)).toBe(`${name}▼ Finanza▲ Commerciale▲ Prodotto${good}${bad}`);
    expect(screen.queryByRole('checkbox', { name: /^Temprat/ })).toBeNull();
  });

  test('every trait, family and school has a drawing of its own', () => {
    const drawn = (what: React.ReactElement) => {
      const { container } = render(what);
      const path = container.querySelector('path')!.getAttribute('d')!;
      cleanup();
      return path;
    };
    const marks = TRAITS.map(({ id }) => drawn(<TraitMark id={id} />));
    expect(new Set(marks).size).toBe(TRAITS.length);
    expect(marks).not.toContain(drawn(<TraitMark id="di domani" />));
    expect(new Set((['unknown', 'comfortable', 'business', 'famous'] as const).map((family) => drawn(<HouseMark family={family} />))).size).toBe(4);
    expect(new Set((['basic', 'diploma', 'degree', 'top'] as const).map((level) => drawn(<SchoolMark level={level} />))).size).toBe(4);
  });
});

describe('the face', () => {
  const genesOf = (choice: Choice) => Object.fromEntries(GENES.map(({ id }, i) => [id, readLook(choice.look).genes[i]!])) as Record<GeneId, number>;
  const part = (name: string) => fireEvent.click(radio(name));

  test('by hand one thing moves and nothing else, and it can be taken back', () => {
    const { now } = open();
    const before = now();
    const to = genesOf(before).jaw === 0 ? 5 : 0;
    fireEvent.change(screen.getByRole('slider', { name: creation.face.genes.jaw[0] }), { target: { value: String(to) } });
    expect(genesOf(now())).toEqual({ ...genesOf(before), jaw: to });
    expect(readLook(now().look).seed).toBe(readLook(before.look).seed);
    press(t.undo);
    expect(now().look).toBe(before.look);
    expect(button(t.undo).disabled).toBe(true);
  });

  test('every trait of the face can be reached: all of them for a man, all but the beard for a woman', () => {
    open();
    const groups = creation.face.groups;
    const seen = () => Object.values(groups).filter((name) => screen.queryByRole('radio', { name }) !== null).flatMap((name) => {
      part(name);
      return Object.entries(creation.face.genes).filter(([, [gene]]) => document.querySelector('.genes')!.textContent!.includes(gene)).map(([id]) => id);
    });
    press('Uomo');
    expect(new Set(seen())).toEqual(new Set(GENES.map(({ id }) => id)));
    press('Donna');
    expect(new Set(seen())).toEqual(new Set(GENES.map(({ id }) => id).filter((id) => id !== 'beard')));
  }, 30_000);

  test('others are proposed, and those seen before are found again', () => {
    const { now } = open();
    const first = now().look;
    const faces = () => within(screen.getByRole('radiogroup', { name: creation.face.title })).getAllByRole<HTMLInputElement>('radio');
    expect(faces()[0]!.checked).toBe(true);
    expect(button(creation.face.before).disabled).toBe(true);
    press(creation.face.others);
    expect(faces().map((one) => one.checked)).not.toContain(true);
    fireEvent.click(radio('Volto 11'));
    expect(now().look).not.toBe(first);
    press(creation.face.before);
    fireEvent.click(radio('Volto 1'));
    expect(now().look).toBe(first);
  });

  test('is drawn on the card, and the one before stays until the new one is ready', async () => {
    open();
    const live = () => screen.getByTestId('creation-card').querySelector('.live-face .face-now')?.innerHTML ?? null;
    await waitFor(() => expect(live()).toContain('<path'), { timeout: 5000 });
    const before = live();
    fireEvent.click(radio('Volto 2'));
    expect(live()).toBe(before);
    await waitFor(() => expect(live()).not.toBe(before), { timeout: 5000 });
    expect(live()).toContain('<path');
  }, 30_000);
});

describe('the name', () => {
  test('goes with the sex until it is written by hand', () => {
    const { now } = open();
    press(now().sex === 'f' ? 'Uomo' : 'Donna');
    const given = now().firstName;
    expect(given).not.toBe('');
    write('Nome', 'Sasha');
    press(now().sex === 'f' ? 'Uomo' : 'Donna');
    expect(now().firstName).toBe('Sasha');
    press(creation.who.randomName);
    expect(now().isOwnName).toBe(false);
  });
});

describe('what is kept of the choices', () => {
  test('a slider that runs is one change to take back, and the memory has an end', () => {
    let draft = newDraft();
    const first = draft.now;
    for (let age = 31; age < 60; age++) draft = changed(draft, { age }, 'age');
    expect(draft.past).toHaveLength(1);
    expect(undone(draft).now).toEqual(first);
    for (let i = 0; i < 300; i++) draft = changed(draft, { place: i % 20 });
    expect(draft.past.length).toBeLessThanOrEqual(60);
    expect(undone(newDraft()).past).toEqual([]);
  });

  test('a trade is told only for a family that has one, and is there again when the player comes back to it', () => {
    const { now } = newDraft();
    const business: Choice = { ...now, family: 'business', trade: 'product' };
    expect(setupOf(business).character!.trade).toBe('product');
    expect(setupOf({ ...business, family: 'famous' }).character!.trade).toBeNull();
  });

  test('the order in which traits are chosen changes nothing', () => {
    const { now } = newDraft();
    const one = changed({ ...newDraft(), now }, { traits: withTrait(['creativo', 'leale'], 'prudente')! }).now;
    const other = changed({ ...newDraft(), now }, { traits: withTrait(['prudente', 'creativo'], 'leale')! }).now;
    expect(one).toEqual(other);
    expect(abilitiesOf('creativo').filter(({ isMore }) => isMore).map(({ ability }) => ability)).toEqual(['commercial', 'product']);
    for (const start of ['modest', 'medium', 'large'] as const) expect(sampleProblems(setupOf({ ...now, ...readyAt(start, 18), age: 18 })), start).toEqual([]);
  });
});

test('nothing on the way asks for what the player does not see: no errors in the page', async () => {
  const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  open();
  for (let step = 1; step <= 5; step++) {
    goTo(step);
    await act(async () => new Promise((done) => setTimeout(done)));
    expect(document.body.textContent).not.toMatch(/[{}]|undefined|NaN/);
  }
  expect(said).not.toHaveBeenCalled();
});
