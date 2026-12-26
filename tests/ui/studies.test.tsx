// @vitest-environment jsdom
/** Courses for adults: what each asks and gives is said before, as it is, and a course that ends says what it has left. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { CareerView, CourseEnd, PersonView } from '../../src/engine/viewTypes';
import { App } from '../../src/ui/App';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { Notices } from '../../src/ui/components/Notices';
import { useStore } from '../../src/ui/store';
import type { WorkNews } from '../../src/ui/store';
import { courseEndText } from '../../src/ui/studyWords';
import { answerAll, character, fakeClient, HEADER, news, personView, RULES } from './helpers';
import { CAREER } from './samples/career';
import { CAREER_STUDYING, COURSE_FINISHED, COURSE_LEFT, COURSES } from './samples/study';

const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

async function openCareer(career: CareerView = CAREER, refusal?: 'termsChanged', courses = COURSES, person: PersonView | null = null) {
  const client = fakeClient(refusal === undefined ? [] : [{ ok: false, error: refusal }]);
  useStore.setState({ screen: 'career', hasPlayer: true });
  render(<App />);
  const answers = { career, rules: RULES, courses, person, character: character({ sex: 'f' }) };
  await answerAll(client.asked, answers);
  return { ...client, reply: () => answerAll(client.asked, answers) };
}
const panel = () => within(screen.getByTestId('studies'));
const said = () => screen.getByTestId('study-offer').textContent!.replaceAll('\u00a0', ' ');
const show = async (page: { reply(): Promise<void> }) => {
  fireEvent.click(panel().getByRole('button', { name: 'Vedi i corsi' }));
  await page.reply();
};
const pick = (name: RegExp) => fireEvent.click(panel().getByRole('radio', { name }));
const enrol = () => panel().getByRole<HTMLButtonElement>('button', { name: /^Iscriviti/ });

test('the courses are asked for only by who wants to see them; each kind once, with its price and its months', async () => {
  const page = await openCareer();
  expect(page.asked.map(({ q }) => q)).not.toContain('courses');
  expect(screen.queryByTestId('study-offers')).toBeNull();
  await show(page);
  const kinds = [...document.querySelectorAll('.study-kind strong')].map((one) => one.textContent);
  expect(kinds).toEqual([...new Set(kinds)]);
  expect(kinds).toContain('Master');
  expect(document.querySelector('.study-kind')!.textContent!.replaceAll('\u00a0', ' ')).toContain('€ 3.000 · 3 mesi');
});

test('says how much would be learned and why less, what it does to the posts, and to how far one may go', async () => {
  const studied = [{ courseId: 'breve', ability: 'lead' as const, sectorId: null, dateIso: '2029-01-01' }];
  const page = await openCareer({ ...CAREER, studied, raised: { times: 1, lastIso: '2028-01-01' } });
  await show(page);
  pick(/^Finanza/);
  expect(said()).toContain('Impareresti qualcosa: meno di mezza stella.');
  expect(said()).toContain('I tuoi incarichi non ne risentono.');
  pick(/^Guida/);
  expect(said()).toContain('L’hai già seguito: stavolta insegna la metà.');
  pick(/^Master/);
  expect(said()).toContain('È uno dei 3 miglioramenti così che si possono avere in una vita, e per 5 anni non ne avrai altri');
  expect(said()).toContain('Finora ne hai avuto uno.');
  expect(said()).toContain('Finché dura, i tuoi incarichi ne risentono.');
  expect(said()).toContain('115 su 100');
  pick(/^Laurea serale/);
  expect(said()).toContain('Alla fine hai un nuovo titolo di studio: laurea, gestione d’impresa.');
  expect(screen.getByTestId('studies').textContent).not.toMatch(/[{}]|undefined|NaN/);
});

test('before paying it says what it would teach this person: near their limit hardly anything, and what their character does to it', async () => {
  const [first, ...others] = COURSES;
  const page = await openCareer(CAREER, undefined, [{ ...first!, gives: 'little', nearLimit: true }, ...others], personView({ traits: ['prudente', 'istintivo'] }));
  await show(page);
  pick(/^Finanza/);
  expect(said()).toContain('Sei già quasi al tuo limite: impareresti pochissimo.');
  expect(said()).toContain('Da Istintiva impari più piano di altri: è già contato.');
  fireEvent.click(enrol());
  expect(screen.getByRole('dialog').textContent).toContain('impareresti pochissimo');
});

test('one that may not be started is there, closed, with the reason', async () => {
  const page = await openCareer();
  await show(page);
  pick(/^Coach/);
  expect(enrol().disabled).toBe(true);
  expect(said()).toContain('Non hai abbastanza soldi.');
  pick(/^Specializzazione/);
  expect(said()).toContain('non ti insegnerebbe più niente');
  expect(said()).not.toContain('Impari');
});

test('starting one sends the terms that were read, and says if they are others by now', async () => {
  const page = await openCareer(CAREER, 'termsChanged');
  await show(page);
  pick(/^Finanza/);
  fireEvent.click(enrol());
  await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Conferma' })));
  const { courseId, ability, sectorId, cost, part, raises } = COURSES[0]!;
  expect(page.commands).toEqual([{ c: 'startCourse', courseId, ability, sectorId, cost, part, raises }]);
  expect(screen.getByRole('dialog').textContent).toContain('Le condizioni del corso sono cambiate');
});

test('the one being followed says when it ends, and what leaving it would lose', async () => {
  useStore.setState({ header: { ...HEADER, dateIso: '2030-05-26' } });
  const page = await openCareer(CAREER_STUDYING);
  act(() => useStore.setState({ header: { ...HEADER, dateIso: '2030-05-26' } }));
  const now = within(screen.getByTestId('study-now'));
  expect(screen.getByTestId('study-now').textContent).toContain('Stai seguendo: Specializzazione, Finanza');
  expect(Number(now.getByRole('progressbar').getAttribute('aria-valuenow'))).toBe(50);
  fireEvent.click(now.getByRole('button', { name: 'Lascia il corso' }));
  expect(screen.getByRole('dialog').textContent!.replaceAll('\u00a0', ' ')).toContain('Perdi € 15.000 e tutto quello che avresti imparato');
  await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Conferma' })));
  expect(page.commands).toEqual([{ c: 'leaveCourse' }]);
});

describe('a course that ends', () => {
  test('says what it has taught, also when the stars stay as they were', () => {
    expect(courseEndText(COURSE_FINISHED)).toBe('Finisci Master, Finanza: passi da 2,5 a 3 stelle.');
    expect(courseEndText({ ...COURSE_FINISHED, after: 2.5 })).toBe('Finisci Master, Finanza: hai imparato qualcosa, meno di mezza stella. Le tue stelle restano 2,5.');
    expect(courseEndText({ courseId: 'serale', ability: 'finance', outcome: 'finished', before: 2, after: 2.5, level: 'degree' }))
      .toBe('Finisci Laurea serale, Finanza: passi da 2 a 2,5 stelle. Ora il tuo titolo di studio è: laurea, economia e finanza.');
    expect(courseEndText({ courseId: 'settore', sectorId: 'software', outcome: 'finished' })).toBe('Finisci Scuola di settore, Software: conta come esperienza se ci fondi un’azienda.');
    expect(courseEndText(COURSE_LEFT)).toBe('Non segui più Corso breve, Guida: la lezione è persa.');
    expect(courseEndText({ courseId: 'di domani', outcome: 'finished' } as CourseEnd)).toBe('Il tuo corso è finito.');
  });

  test('is told in the same words by the notice and by the news', () => {
    fakeClient();
    useStore.setState({ workNews: [{ key: 'course', at: 0, stopped: false, kind: 'course', end: COURSE_FINISHED } as WorkNews] });
    render(<Notices />);
    expect(screen.getByTestId('work-notice').textContent).toContain(courseEndText(COURSE_FINISHED));
    const { container } = render(<NewsLine news={news('courseEnded', { companyId: null, companyName: null, data: { ...COURSE_FINISHED } as never })} />);
    expect(container.textContent).toBe(courseEndText(COURSE_FINISHED));
  });
});
