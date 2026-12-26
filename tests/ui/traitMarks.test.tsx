// @vitest-environment jsdom
/** That the character of the player has counted is said where it has, in words for that trait, and nowhere else. */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { Lever } from '../../src/engine/characterPack';
import { TRAIT_WHATS } from '../../src/engine/marks';
import type { TraitMark, TraitWhat } from '../../src/engine/viewTypes';
import { markText, yearText } from '../../src/i18n/traitMarks';
import { traitText } from '../../src/i18n/traits';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { Notices } from '../../src/ui/components/Notices';
import { Career } from '../../src/ui/screens/Career';
import { useStore } from '../../src/ui/store';
import { TRAITS } from '../../src/worker/starts';
import { answerAll, character, fakeClient, news, RULES, settle } from './helpers';
import { CAREER } from './samples/career';

const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});
const plain = (text: string | null) => (text ?? '').replaceAll('\u00a0', ' ');

/** What each lever moves beside an event, and which way for the player when a trait pulls it up. */
const MOVES: Partial<Record<Lever, [TraitWhat, 'same' | 'opposite' | 'both'][]>> = {
  risk: [['setback', 'both']], bargain: [['price', 'same']], patience: [['price', 'same'], ['wait', 'opposite'], ['offers', 'opposite']],
  learning: [['course', 'same']], warmth: [['team', 'same'], ['vote', 'same'], ['price', 'same']], loyalty: [['team', 'same']],
  // How long what they do is kept in mind: the good and the bad, and all that comes of what others think of them.
  fade: [['team', 'both'], ['vote', 'both'], ['price', 'both']], fameUp: [['fame', 'both']], fameDown: [['fame', 'both']],
};
const marks: TraitMark[] = TRAITS.flatMap(({ id: trait, levers }) => (Object.entries(levers) as [Lever, number][]).flatMap(([lever, pull]) =>
  (MOVES[lever] ?? []).flatMap(([what, how]) => (['helped', 'hurt'] as const)
    .filter((way) => how === 'both' || (way === 'helped') === (how === 'same' ? pull > 0 : pull < 0))
    .map((way): TraitMark => ({ trait, way, what, size: 'some' })))));

describe('the words of what a trait has moved', () => {
  test('are its own for all that it can move, name it in the right gender, and are short', () => {
    expect(marks.length).toBeGreaterThan(30);
    for (const mark of marks) {
      for (const sex of ['m', 'f'] as const) {
        for (const which of [0, 1]) {
          const text = markText(mark, sex, which);
          const about = `${mark.trait} ${mark.what} ${mark.way}`;
          expect(text, about).not.toContain('Il tuo carattere');
          expect(text, about).toContain(traitText(mark.trait, sex)!.name);
          expect(text, about).not.toMatch(/[{}]|undefined/);
          expect(text.length, about).toBeLessThan(125);
        }
      }
    }
  });

  test('change with who plays', () => {
    const mark: TraitMark = { trait: 'prudente', way: 'helped', what: 'setback', size: 'some', cents: 20_300_00 };
    expect(plain(markText(mark, 'f', 1))).toBe('Ti eri coperta le spalle, da Prudente: poteva andare peggio. Vale circa € 20.000.');
    expect(plain(markText(mark, 'm', 1))).toContain('Ti eri coperto');
  });

  test('of a choice that was theirs alone say so, by how it ended', () => {
    const mark = (trait: string, way: TraitMark['way']): TraitMark => ({ trait, way, what: 'setback', size: 'some' });
    expect(markText(mark('generoso', 'helped'), 'f', 0, { ended: 'good' })).toBe('Hai fatto a modo tuo, da Generosa, e ha funzionato.');
    expect(markText(mark('generoso', 'hurt'), 'm', 0, { ended: 'bad' })).toContain('stavolta non è bastato');
    // The careful: less lost, and less gained, are another thing.
    expect(markText(mark('prudente', 'hurt'), 'm', 0, { ended: 'bad' })).toContain('a modo tuo');
    expect(markText(mark('prudente', 'hurt'), 'm', 0, { ended: 'good' })).toContain('poteva rendere di più');
    expect(markText(mark('prudente', 'helped'), 'm', 0, { ended: 'bad' })).toContain('piano di riserva');
  });

  test('of a trait of a later game there is still something true to say', () => {
    expect(markText({ trait: 'domani', way: 'hurt', what: 'vote', size: 'some' }, 'm')).toBe('Il tuo carattere ti è costato qualcosa: domani.');
  });

  test('of a year say one and many, money and stars, for everything there is', () => {
    for (const what of TRAIT_WHATS) {
      for (const way of ['helped', 'hurt'] as const) {
        for (const amount of [1, 3, 40, 1_234_500]) expect(yearText({ trait: 'avido', what, way, amount }), `${what} ${way}`).toMatch(/^[A-ZÈ\d][^{}]+\.$/);
      }
    }
    expect(yearText({ trait: 'generoso', what: 'setback', way: 'hurt', amount: 1 })).toBe('In un imprevisto hai fatto a modo tuo, ed è andata male.');
    expect(yearText({ trait: 'leale', what: 'team', way: 'helped', amount: 1 })).toContain('Una persona');
    expect(yearText({ trait: 'schivo', what: 'fame', way: 'helped', amount: 4 })).toBe('La tua fama è un po’ più alta.');
    expect(yearText({ trait: 'schivo', what: 'fame', way: 'helped', amount: 32 })).toContain('circa 0,3 stelle');
  });
});

describe('on the page', () => {
  const settled = news('setbackSettled', { id: 4, data: { def: 'ricatto', option: 0, result: 'bad', by: 'player' } });

  test('a line stands under what it is about, one alone, and there is none where it did not count', async () => {
    const { asked } = fakeClient();
    render(<><NewsLine news={settled} /><NewsLine news={{ ...settled, id: 5, marks: [{ trait: 'temerario', way: 'hurt', what: 'setback', size: 'much', cents: 20_000_00 }, { trait: 'avido', way: 'hurt', what: 'team', size: 'some' }] }} /></>);
    await answerAll(asked, { character: character({ sex: 'f' }), rules: RULES });
    expect(screen.getAllByTestId('trait-said')).toHaveLength(1);
    expect(plain(screen.getByTestId('trait-said').textContent)).toMatch(/Temeraria.*È costato circa € 20\.000\./);
  });

  test('in the long list of the news, where each has one line, there is the mark alone, and it says the same to who asks', async () => {
    const { asked } = fakeClient();
    render(<NewsLine isBrief news={{ ...settled, marks: [{ trait: 'temerario', way: 'hurt', what: 'setback', size: 'some' }] }} />);
    await answerAll(asked, { character: character({ sex: 'm' }), rules: RULES });
    expect(screen.queryByTestId('trait-said')).toBeNull();
    expect(screen.getByRole('img', { name: /Temerario/ })).toBeTruthy();
  });

  test('that a company has failed says what it has done to their fame', async () => {
    const { asked } = fakeClient();
    useStore.setState({ workNews: [{
      key: 'failed 20', at: 0, stopped: false, kind: 'failed', companyId: 20, companyName: 'Alfa', founded: true, lost: 0, marks: [{ trait: 'schivo', way: 'helped', what: 'fame', size: 'some' }],
    }] });
    render(<Notices />);
    await answerAll(asked, { character: character({ sex: 'm' }), rules: RULES });
    expect(screen.getByTestId('work-notice').textContent).toContain('Schivo');
  });

  test('where nothing has counted nobody asks who plays', async () => {
    const { asked } = fakeClient();
    render(<NewsLine news={settled} />);
    await settle();
    expect(asked.filter(({ q }) => q === 'character')).toEqual([]);
  });

  test('the career tells what it has done in the year, or nothing', async () => {
    for (const traitYear of [CAREER.traitYear, null]) {
      const { asked } = fakeClient();
      render(<Career />);
      await answerAll(asked, { career: { ...CAREER, traitYear }, character: character({ sex: 'm' }), rules: RULES, person: null });
      const box = screen.queryByTestId('trait-year');
      if (traitYear === null) expect(box).toBeNull();
      else {
        expect(plain(box!.textContent)).toContain('Il tuo carattere nel 2029');
        expect(plain(box!.textContent)).toContain('MetodicoLe aziende che guidi hanno speso circa € 14.000 in meno.');
        expect(plain(box!.textContent)).toContain('TemerarioUn imprevisto andato male è costato di più, circa € 20.000.');
      }
      cleanup();
      useStore.setState(initial, true);
    }
  });
});
