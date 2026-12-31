// @vitest-environment jsdom
/** What happens in the life of the player, on the page of the decisions and in the notices; whom they know, and what those think of them. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { DecisionsView, GestureView, LifeCardView, NewsView, PersonView } from '../../src/engine/viewTypes';
import { lifeNewsText } from '../../src/i18n/lifeEvents';
import { approachText, friendshipText } from '../../src/i18n/relations';
import { App } from '../../src/ui/App';
import { priceText } from '../../src/ui/components/LifeCard';
import { moodOf, signed } from '../../src/ui/components/person/Opinion';
import { PersonCard } from '../../src/ui/components/person/PersonCard';
import { useStore } from '../../src/ui/store';
import type { Params, Screen } from '../../src/ui/store';
import type { TickNotice } from '../../src/worker/protocol';
import { FakeWorker, HEADER, RULES, character, giveSize } from './helpers';
import { OFFER } from './samples/publicLife';
import { LIA, LIFE_CARD, LIFE_CARD_LATE, LIFE_CARD_SAID, LIFE_NEWS } from './samples/life';
import { OPINION_AGAINST, PEOPLE, PERSON_WHO_THINKS } from './samples/relations';

const initial = useStore.getState();
const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
const TODAY = { ...HEADER, dateIso: '2030-03-04' };
const decisions = (life: LifeCardView[], change: Partial<DecisionsView> = {}): DecisionsView => ({
  open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true, life, ...change,
});
const news = (...rows: NewsView[]) => ({ total: rows.length, rows });

beforeEach(() => {
  FakeWorker.made = [];
  FakeWorker.header = TODAY;
  FakeWorker.answers = {
    companies: { total: 0, rows: [] }, news: news(), rankings: { rows: [], me: null, total: 0 }, rules: RULES, character: character(), portfolio: [],
    overview: { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] }, decisions: decisions([]), people: PEOPLE, person: null,
    deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] },
  };
  giveSize(400);
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  cleanup();
  FakeWorker.header = HEADER;
  vi.unstubAllGlobals();
  useStore.setState(initial, true);
});

const settle = () => act(async () => new Promise((done) => setTimeout(done)));
async function play(at: Screen, params?: Params) {
  render(<App />);
  await act(() => useStore.getState().startGame('Prova', 7, ANNA));
  await act(async () => useStore.getState().go(at, params));
  await settle();
  return FakeWorker.made.at(-1)!;
}
const click = async (el: HTMLElement) => {
  await act(async () => fireEvent.click(el));
  await settle();
};
const commands = (w: FakeWorker) => w.posted.flatMap((m) => (m.t === 'command' ? [m.cmd] : []));
const card = () => screen.getByTestId('life-card');
const optionsOf = (at: HTMLElement) => within(within(at).getByRole('list', { name: 'Che cosa puoi fare' })).getAllByRole('button');

describe('a card of life', () => {
  test('tells whom it is about, what they say, and of each choice how it may end and what it takes', async () => {
    FakeWorker.answers.decisions = decisions([LIFE_CARD]);
    await play('decisions');
    expect(within(card()).getByRole('heading').textContent).toBe('Un prestito chiesto a mezza voce');
    expect(within(card()).getByRole('link', { name: 'Lia Sala' }).getAttribute('href')).toBe('#/persona/301');
    expect(card().textContent).toContain('amica');
    // In the order of the view, which says nothing of them.
    const said = optionsOf(card()).map((one) => one.textContent);
    expect(said[0]).toContain('Presta la somma, ma con un foglio firmato');
    expect(said[0]).toContain('per 18 mesi');
    // Neither money nor time, and what it surely does besides.
    expect(said[1]).toContain('Né soldi né tempo.Ci resterà male. Se ne parlerà in giro.');
    expect(said[2]).toContain('Puoi farlo per il tuo carattere: generosa.');
    expect(card().textContent).toContain('Se non rispondi: «Di’ che agli amici non presti soldi».');
  });

  test('of what is said of the player it tells what it is about, whether it is more than what is true, and how much it may cost', async () => {
    FakeWorker.answers.decisions = decisions([LIFE_CARD_SAID]);
    await play('decisions');
    const said = within(card()).getByTestId('life-said').textContent!;
    expect(said).toContain('Si parla di Ugo Prati, che ha perso il posto in Alfa quando guidavi tu.');
    const all = card().textContent!.replaceAll('\u00a0', ' ');
    expect(all).toContain('È successo davvero, il 20 nov 2029, ma si racconta anche di più.');
    expect(all).toContain('Se non rispondi ti costa circa 11 mila follower, un po’ di fiducia e, per 6 mesi, clienti di Alfa. Se rispondi male, chi ti paga per la pubblicità può sciogliere il contratto.');
    // Each answer against what silence takes, and not «né soldi né tempo».
    expect(all).toContain('Ti costa un terzo se va bene, un po’ di più se va male.');
    expect(all).toContain('Non ti costa niente se va bene, il doppio se va male.');
    expect(all).not.toContain('Né soldi né tempo');
    // The way to who it is about.
    expect(within(card()).getByRole('link', { name: 'Ugo Prati' })).toBeTruthy();
    expect(optionsOf(card())).toHaveLength(4);
    expect(card().textContent).toContain('Se non rispondi: «Tieni per te quello che ne pensi».');
    expect(card().textContent).not.toMatch(/[{}]|undefined/);
  });

  test('what they cannot pay is there, says why and cannot be chosen', async () => {
    FakeWorker.answers.decisions = decisions([LIFE_CARD]);
    await play('decisions');
    const last = optionsOf(card())[3] as HTMLButtonElement;
    expect(last.disabled).toBe(true);
    expect(last.textContent).toContain('Non hai abbastanza soldi.');
  });

  test('is about the player themself where it is about nobody else', async () => {
    FakeWorker.answers.decisions = decisions([LIFE_CARD_LATE]);
    await play('decisions');
    expect(card().querySelector('figcaption')!.textContent).toBe('Riguarda te');
    expect(card().textContent).toContain('Ti prende 4 punti di attenzione per un mese.');
  });

  test('is answered once confirmed, and what came of it is told at once, with the focus', async () => {
    FakeWorker.answers.decisions = decisions([LIFE_CARD_LATE]);
    FakeWorker.answers.news = news(LIFE_NEWS[1]!);
    const w = await play('decisions');
    await click(optionsOf(card())[0]!);
    expect(commands(w)).toEqual([]);
    const told: NewsView = { ...LIFE_NEWS[0]!, id: -50 };
    FakeWorker.answers.decisions = decisions([]);
    FakeWorker.answers.news = news(told, LIFE_NEWS[1]!);
    await click(screen.getByRole('button', { name: 'Conferma' }));
    await settle();
    expect(commands(w)).toEqual([{ c: 'answerLife', cardId: 5002, option: 1 }]);
    const place = document.activeElement!;
    expect(place.getAttribute('role')).toBe('status');
    expect(place.textContent).toContain(lifeNewsText(told));
    expect(screen.queryByTestId('life-card')).toBeNull();
    // The one that nobody had answered is among those before it.
    expect(screen.getByTestId('life-ends').textContent).toContain('Non hai risposto');
  });

  test('tells whom it has brought, with the way to their card, and what has really changed, each with its mark', async () => {
    const changed: NewsView['changed'] = [{ what: 'esteem', by: 12 }, { what: 'fame', by: -2 }, { what: 'learn', ability: 'finance', by: 24 }, { what: 'trait', trait: 'ispirato' }];
    FakeWorker.answers.news = news({ ...LIFE_NEWS[5]!, met: { id: 77, name: 'Mafalda Monteleone' }, changed });
    await play('decisions');
    const ends = screen.getByTestId('life-ends');
    expect(within(ends).getByTestId('life-met').textContent).toBe('Hai conosciuto Mafalda Monteleone.');
    expect(within(ends).getByRole('link', { name: 'Mafalda Monteleone' }).getAttribute('href')).toBe('#/persona/77');
    const lines = within(within(ends).getByTestId('life-changes')).getAllByRole('listitem');
    expect(lines.map((li) => li.textContent!.trim())).toEqual([
      'Lia Sala pensa meglio di te.', 'La tua fama scende un po’.', 'Migliori molto in Finanza.', 'Il tuo carattere è cambiato: ora sei anche Ispirata.',
    ]);
    for (const li of lines) expect(li.querySelector('svg')).toBeTruthy();
  });

  test('what came of it is large for a week, unless something else waits', async () => {
    for (const [dateIso, life, large] of [['2030-03-09', [], 1], ['2030-03-20', [], 0], ['2030-03-09', [LIFE_CARD], 0]] as const) {
      FakeWorker.header = TODAY;
      FakeWorker.answers.decisions = decisions([LIFE_CARD_LATE]);
      FakeWorker.answers.news = news();
      const w = await play('decisions');
      await click(optionsOf(card())[0]!);
      FakeWorker.answers.decisions = decisions([...life]);
      FakeWorker.answers.news = news({ ...LIFE_NEWS[0]!, id: -50 });
      await click(screen.getByRole('button', { name: 'Conferma' }));
      FakeWorker.header = { ...TODAY, dateIso };
      await act(async () => w.onmessage!({ data: { t: 'tick', header: FakeWorker.header, autoPaused: false } }));
      await settle();
      expect(document.querySelectorAll('.life-new'), dateIso).toHaveLength(large);
      cleanup();
      useStore.setState(initial, true);
    }
  });

  test('has a price in words for all that it may take', () => {
    expect(priceText({ money: null, attention: null })).toBe('Né soldi né tempo.');
    expect(priceText({ money: null, attention: { points: 1, months: 1 } })).toBe('Ti prende un punto di attenzione per un mese.');
    expect(priceText({ money: { how: 'lend', amount: 500_00, months: 1 }, attention: { points: 3, months: 2 } })).toMatch(/^Presti €\s?500 per un mese\. Ti prende 3 punti di attenzione per 2 mesi\.$/);
  });

  test('is on the first page too, and there is nothing of life where nothing has happened', async () => {
    FakeWorker.answers.decisions = decisions([LIFE_CARD]);
    await play('overview');
    expect(screen.getByTestId('pending-life').textContent).toContain('Un prestito chiesto a mezza voce');
    cleanup();
    useStore.setState(initial, true);
    FakeWorker.answers.decisions = decisions([]);
    await play('decisions');
    expect(screen.queryByTestId('life-cards')).toBeNull();
  });

  test('of an offer it is said what taking it brings, and not that it costs nothing', async () => {
    const open = { trait: null, risk: 'sure' as const, money: null, attention: null, stakes: [], block: null }, options = [0, 1, 2].map((option) => ({ ...open, option }));
    FakeWorker.answers.decisions = decisions([{ ...LIFE_CARD, defId: 'unVoltoPerUnAnno', theme: 'public', person: null, tie: null, relation: null, company: { id: 92, name: 'Viaggi Mirto' }, offer: OFFER, options, prudent: 0 }]);
    await play('decisions');
    const said = optionsOf(card()).map((one) => one.textContent!.replaceAll('\u00a0', ' '));
    expect(said[2]).toContain('Ti dà € 22.800 in un anno, prima delle tasse.');
    expect(said.map((one) => one.includes('Né soldi né tempo.'))).toEqual([true, true, false]);
    await click(optionsOf(card())[2]!);
    expect(screen.getByRole('dialog').textContent).toContain('prima delle tasse');
  });

  test('the player says whether it stops time', async () => {
    const w = await play('decisions');
    await click(screen.getByRole('checkbox', { name: 'Metti in pausa per gli eventi della tua vita' }));
    expect(commands(w)).toEqual([{ c: 'setLifePause', on: false }]);
  });
});

describe('the notices', () => {
  const tick = async (w: FakeWorker, notices: TickNotice[], autoPaused: boolean, open: number[] = []) => {
    // The worker answers a stop with a day of its own: the same is open then.
    FakeWorker.header = { ...TODAY, pendingLifeIds: open, pendingDecisions: open.length };
    await act(async () => w.onmessage!({ data: { t: 'tick', header: FakeWorker.header, autoPaused, notices } }));
    await settle();
  };
  const alert = { cardId: LIFE_CARD.id, defId: LIFE_CARD.defId, person: LIA, companyName: null };

  test('a card stops time if it does, says what it is, and goes once the page is opened', async () => {
    const w = await play('market');
    await tick(w, [{ kind: 'life', cards: [alert], stops: true }], true, [alert.cardId]);
    expect(useStore.getState().stoppedForWork).toBe(true);
    const notice = screen.getByTestId('card-notice');
    expect(notice.textContent).toContain('Ti è successo qualcosa: «Un prestito chiesto a mezza voce».');
    expect(notice.textContent).toContain('Il tempo è in pausa.');
    await click(within(notice).getByRole('link', { name: 'Apri Decisioni' }));
    expect(screen.queryByTestId('card-notice')).toBeNull();
  });

  test('an offer names who makes it, and how much', async () => {
    const w = await play('market');
    await tick(w, [{ kind: 'life', cards: [{ cardId: 9, defId: 'unVoltoPerUnAnno', person: null, companyName: 'Viaggi Mirto', payM: 700_00 }], stops: true }], true, [9]);
    expect(screen.getByTestId('card-notice').textContent!.replaceAll('\u00a0', ' ')).toContain('Viaggi Mirto ti vuole nella sua pubblicità: € 700 al mese.');
  });

  test('what nobody has answered and money that comes back are told; what the player has just chosen is not told twice', async () => {
    const w = await play('market');
    await tick(w, [{ kind: 'lifeNews', rows: [LIFE_NEWS[0]!, LIFE_NEWS[1]!, LIFE_NEWS[5]!] }], false);
    expect(useStore.getState().stoppedForWork).toBe(false);
    const told = screen.getAllByTestId('work-notice').map((one) => one.textContent);
    expect(told).toHaveLength(2);
    expect(told[0]).toContain(lifeNewsText(LIFE_NEWS[1]!));
    expect(told[0]).toContain('Non hai risposto in tempo.');
    expect(told[1]).not.toContain('Non hai risposto');
    expect(told[1]).toContain('Lia Sala ti restituisce tutto');
  });
});

describe('what somebody thinks of the player', () => {
  const show = (person: PersonView) => render(<PersonCard person={person} />);

  test('is a number, a word, what they are to each other, and every reason with its weight', () => {
    show(PERSON_WHO_THINKS);
    const panel = screen.getByTestId('person-opinion');
    expect(panel.querySelector('.opinion-value')!.textContent).toBe('+66');
    expect(panel.textContent).toContain('Ti vuole bene');
    const reasons = within(within(panel).getByRole('list', { name: 'I motivi' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(reasons).toHaveLength(4);
    expect(reasons[0]).toMatch(/^\+27Hai messo soldi nella sua azienda quando servivano Alfa/);
    expect(reasons[1]).toContain('Un invito che non parla di lavoro');
    expect(panel.textContent).toContain('Ti deve');
  });

  test('each thing that may be asked says its price and the likely answer, or why it may not', () => {
    show(PERSON_WHO_THINKS);
    const list = within(screen.getByTestId('person-gestures')).getAllByRole('listitem');
    expect(list).toHaveLength(8);
    expect(list[0]!.textContent).toContain('Probabile sì');
    expect(list.filter((li) => within(li).queryByRole('button') !== null)).toHaveLength(1);
  });

  test('says in words how near a friendship is beside the time together, and who comes for it finds what to ask', async () => {
    const of = (friendship?: GestureView['friendship']) => ({ ...PERSON_WHO_THINKS, gestures: PERSON_WHO_THINKS.gestures.map((one, i) => (i === 0 && friendship !== undefined ? { ...one, friendship } : one)) });
    const said = Object.keys(friendshipText).map((one) => {
      const { unmount } = show(of(one as NonNullable<GestureView['friendship']>));
      const [first, second] = within(screen.getByTestId('person-gestures')).getAllByRole('listitem').map((li) => li.textContent!);
      expect(first).toMatch(/amicizia/);
      expect(second).not.toMatch(/amicizia/);
      unmount();
      return first;
    });
    expect(new Set(said).size).toBe(7);
    useStore.setState({ params: { personId: PERSON_WHO_THINKS.id, ask: true } });
    show(of('possible'));
    expect(document.activeElement?.textContent).toBe('Che cosa puoi fare');
  });

  test('of a rival it is against, and nothing is told of who has no opinion', () => {
    const { unmount } = show({ ...PERSON_WHO_THINKS, opinion: OPINION_AGAINST, gestures: [], owes: [] });
    expect(document.querySelector('.opinion-value')!.textContent).toBe('−58');
    expect(document.body.textContent).toContain('Non ti sopporta');
    unmount();
    show({ ...PERSON_WHO_THINKS, opinion: null, gestures: [], owes: [] });
    expect(screen.queryByTestId('person-opinion')).toBeNull();
  });

  test('the words follow the number, and the sign is never lost', () => {
    expect([100, 60, 59, 20, 19, 0, -19, -20, -49, -50].map(moodOf)).toEqual(['fond', 'fond', 'well', 'well', 'neutral', 'neutral', 'neutral', 'badly', 'badly', 'hostile']);
    expect([3, 0, -3].map(signed)).toEqual(['+3', '0', '−3']);
  });

  test('every answer has its words', () => {
    for (const ask of ['time', 'peace', 'mentor', 'introduction']) for (const result of ['yes', 'no']) {
      const said = approachText({ ...LIFE_NEWS[3]!, kind: 'approached', data: { ask, result, ...(ask === 'mentor' && { ability: 'finance' }), ...(ask === 'introduction' && { viaId: 9, via: 'Elio Neri' }), ...(result === 'yes' && { spent: 300_00 }) } });
      expect(said, `${ask} ${result}`).toMatch(/^[^{}]*Lia Sala[^{}]*\.$/);
    }
  });
});

describe('the page of whom the player knows', () => {
  test('has each group with its number, and each person with what they think and why', async () => {
    await play('people');
    expect(screen.getByRole('button', { name: 'Amici 1' })).toBeTruthy();
    const rows = screen.getAllByTestId('known-person').map((row) => row.textContent);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('+66');
    expect(rows[0]).toContain('Hai messo soldi nella sua azienda quando servivano');
    expect(rows[2]).toContain('−58');
    const w = FakeWorker.made.at(-1)!;
    await click(screen.getByRole('button', { name: 'Rivali 1' }));
    expect(w.posted.some((m) => m.t === 'query' && m.q === 'people' && m.args[0] === 'rivals')).toBe(true);
  });

  test('says how a group is filled where it is empty, and nothing of a choice already made', async () => {
    FakeWorker.answers.people = { total: 0, counts: { ...PEOPLE.counts, mentors: 0 }, rows: [] };
    await play('people');
    await click(screen.getByRole('button', { name: 'Mentore e allievi 0' }));
    expect(document.querySelector('.empty')!.textContent).toContain('Nessuno ti insegna il mestiere');
    expect(screen.queryByTestId('people-choose')).toBeNull();
  });

  test('in a game begun before characters leads to the choice of one', async () => {
    FakeWorker.answers.character = character({ choose: { least: 2, most: 3 } as never });
    await play('people');
    expect(within(screen.getByTestId('people-choose')).getByRole('link').getAttribute('href')).toBe('#/personaggio');
    // Nothing that would be empty until then.
    expect(screen.getAllByRole('columnheader').map((one) => one.textContent)).toEqual(['Persona', 'Vi conoscete']);
    expect(screen.queryByRole('button', { name: /^(Amici|Rivali|Mentore|Chi pensa)/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Nome' }).getAttribute('aria-pressed')).toBe('true');
  });
});
