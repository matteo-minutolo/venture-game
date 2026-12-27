// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { MotionKind } from '../../src/engine/types';
import type { CompanyView, DecisionsView, MotionView } from '../../src/engine/viewTypes';
import { Governance } from '../../src/ui/components/Governance';
import { CourseControl } from '../../src/ui/components/CourseControl';
import { MotionCard } from '../../src/ui/components/MotionCard';
import { ProposeVote } from '../../src/ui/components/ProposeVote';
import { Decisions } from '../../src/ui/screens/Decisions';
import { useStore } from '../../src/ui/store';
import { forgetRemembered } from '../../src/ui/useRemembered';
import { answerAll, companyView, fakeClient, giveSize, governance, motion, seat, settle } from './helpers';

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  forgetRemembered();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

/** "At the next meeting" is said on the day of the request: later that meeting may have been held. */
const nextDay = () => act(() => useStore.setState(({ header }) => ({ header: { ...header!, day: (header?.day ?? 0) + 1 } })));

const decisions = (change: Partial<DecisionsView>): DecisionsView => ({
  open: [], board: [], asked: [], agenda: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true, ...change,
});

/** An item of the board of Alfa, where the player has one of five seats; the Chair has said yes, another no. */
function item(change: Partial<MotionView> = {}): MotionView {
  const director = (id: number, name: string, vote: 'yes' | 'no' | null, rest = {}) =>
    ({ person: { id, name, fameStars: 2 }, vote, isChair: false, mine: false, ...rest });
  return motion({
    id: 11, kind: 'course', body: 'board', seats: 5, heads: { yes: 2, no: 1 }, yesShare: 0.4, noShare: 0.2, myVotes: 1,
    summary: { course: 'growth', currentCourse: 'balance' }, threshold: 'simple',
    boardVotes: [
      director(310, 'Dora Lai', 'yes', { isChair: true }), director(311, 'Piero Mele', 'yes'), director(312, 'Rita Orsi', 'no'),
      director(313, 'Sara Poli', null), director(1, 'Anna Bruni', null, { mine: true }),
    ],
    ...change,
  });
}

async function show(view: DecisionsView) {
  const client = fakeClient();
  render(<Decisions />);
  await answerAll(client.asked, { decisions: view, portfolio: [] });
  return client;
}

describe('the decisions of the two bodies', () => {
  test('board meetings are a section of their own', async () => {
    await show(decisions({ board: [item()], open: [motion()] }));
    const board = screen.getByTestId('board-meetings');
    const assembly = screen.getByTestId('open-motions');
    expect(within(board).getByRole('heading', { name: 'Riunioni del consiglio' })).toBeTruthy();
    expect(within(assembly).getByRole('heading', { name: 'Da decidere' })).toBeTruthy();
    expect(within(board).getAllByTestId('motion-card')).toHaveLength(1);
    expect(within(assembly).getAllByTestId('motion-card')).toHaveLength(1);
    expect(within(board).getByTestId('motion-card').textContent).toContain('Consiglio');
    expect(within(board).getByTestId('motion-card').textContent).not.toContain('Assemblea');
    expect(within(assembly).getByTestId('motion-card').textContent).toContain('Assemblea');
    // The section of the board comes first: it waits for one head among a few.
    expect(board.compareDocumentPosition(assembly) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('without a seat anywhere and with nothing asked there is no section for boards', async () => {
    await show(decisions({ open: [motion()] }));
    expect(screen.queryByTestId('board-meetings')).toBeNull();
  });

  test('a board card counts heads and names the directors', async () => {
    await show(decisions({ board: [item()] }));
    const card = screen.getByTestId('motion-card');
    expect(card.textContent).toContain('Sì 2, no 1 su 5 consiglieri');
    for (const name of ['Dora Lai', 'Piero Mele', 'Rita Orsi', 'Sara Poli', 'Anna Bruni']) {
      expect(within(card).getByRole('link', { name })).toBeTruthy();
    }
    expect(within(card).getByText('Presidente').closest('li')!.textContent).toContain('Dora Lai');
    expect(within(card).getByText('Rita Orsi').closest('li')!.textContent).toContain('no');
    expect(within(card).getByText('Sara Poli').closest('li')!.textContent).toContain('non ha votato');
    expect(card.textContent).toContain('In caso di parità decide il voto del Presidente.');
    // Shares do not count there: nothing is said of their weight.
    expect(card.textContent).not.toContain('pesa');
    expect(card.textContent).not.toMatch(/[{}]|undefined|NaN/);
  });

  test('says with how many seats the player votes, and copes with a board without a Chair', async () => {
    const votes = item().boardVotes!.map((v) => ({ ...v, isChair: false }));
    await show(decisions({ board: [item({ myVotes: 2, boardVotes: votes })] }));
    const card = screen.getByTestId('motion-card');
    expect(card.textContent).toContain('Voti con 2 posti: il tuo e quello di chi siede per tuo conto.');
    expect(within(card).queryByText('Presidente')).toBeNull();
    expect(card.textContent).not.toContain('decide il voto del Presidente');
    expect(card.textContent).toContain('Oggi il consiglio non ha un Presidente');
  });

  test('voting sends the same command', async () => {
    const { commands } = await show(decisions({ board: [item()] }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Favorevole' })));
    await settle();
    expect(commands).toEqual([{ c: 'castVote', motionId: 11, vote: 'yes' }]);
  });

  test('a vote that has just closed says whose a tie between two families has tipped, and of nobody else why', async () => {
    const { asked } = await show(decisions({ board: [item(), item({ id: 14 })] }));
    const lia = { id: 313, name: 'Sara Poli', isPerson: true, sex: 'f' as const };
    await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Favorevole' })[0]!));
    const closed = { ...item(), status: 'passed' as const, waitsForMe: false, leans: [{ who: lia, way: 'helped' as const, why: 'house' as const, sinceIso: '2027-03-02' }, { who: { ...lia, id: 311, name: 'Piero Mele' }, way: 'helped' as const, why: 'awe' as const }] };
    await answerAll(asked, { decisions: decisions({ board: [item({ id: 14 })], recent: [closed] }), portfolio: [] });
    const said = screen.getByRole('status').textContent!;
    expect(said).toMatch(/la votazione si è chiusa e la proposta è approvata\. .*Sara Poli ha votato a tuo favore: le vostre famiglie sono alleate dal 2027\./);
    expect(said).not.toContain('Piero Mele');
  });

  test('says when an item waits for the meeting or was put off', async () => {
    const waiting = item({ id: 12, waitsForMeeting: true, votingFromIso: '2027-04-01', heads: { yes: 0, no: 0 }, boardVotes: item().boardVotes!.map((v) => ({ ...v, vote: null })) });
    const put = item({ id: 13, kind: 'dividend', summary: { total: 100_000_00 }, waitsForMeeting: true, deferred: true, votingFromIso: '2027-07-01' });
    const { commands } = await show(decisions({ board: [waiting, put] }));
    const [first, second] = screen.getAllByTestId('motion-card');
    expect(first!.textContent).toContain('Se ne discute nella riunione del 1 apr 2027.');
    expect(first!.textContent).not.toContain('Rinviato');
    expect(first!.textContent).not.toContain('non può rinviarlo');
    expect(second!.textContent).toContain('Rinviato dal Presidente alla riunione del 1 lug 2027. Può farlo una volta sola.');
    // Nobody votes before the meeting: there is nothing to press.
    expect(within(first!).queryByRole('button', { name: 'Favorevole' })).toBeNull();
    expect(first!.textContent).toContain('Potrai votare dal giorno della riunione.');
    expect(commands).toEqual([]);
  });

  test('of new capital says the price somebody asked for, and what a low one means for who asked it', async () => {
    const round = { kind: 'capitalIncrease', summary: { targetAmount: 100_000_00, pricePerShare: 9_50, onlyMyPart: 1 } } as const;
    await show(decisions({ board: [item(round)] }));
    const said = screen.getByTestId('motion-card').textContent!.replace(/\s/g, ' ');
    expect(said).toContain('Prezzo per azione€ 9,50');
    expect(said).toContain('potrai comprare solo la tua parte');
  });

  test('of new capital says the part that is sold, what is left of theirs, and that they lose the majority', async () => {
    const summary = { targetAmount: 100_000_00, pricePerShare: 9_50, newPart: 0.3, stakeAfter: 0.49, losesHalf: 1, founder: 1 };
    await show(decisions({ board: [item({ kind: 'capitalIncrease', summary, myStake: 0.7 })] }));
    const said = screen.getByTestId('motion-card').textContent!.replace(/\s/g, ' ');
    expect(said).toContain('Parte che va a chi investe30,0%');
    expect(said).toContain('La tua parte, se non compri' + 'da 70,0% a 49,0%');
    expect(said).toContain('non avrai più la maggioranza. Gli altri soci insieme potranno mettere un altro alla guida');
  });

  test('to close it says what each investor has paid and would have back', async () => {
    const payers = [{ holderId: 88, name: 'Fondo Aurora', kind: 'fund', paid: 50_000_00, back: { low: 20_000_00, high: 20_000_00 } }];
    await show(decisions({ board: [item({ kind: 'liquidation', summary: { cashPerShareLow: 100, cashPerShareHigh: 100 }, closeAsks: 'payers', payers })] }));
    expect(screen.getByTestId('motion-card').textContent!.replace(/\s/g, ' ')).toMatch(/Fondo Auroraha pagato € 50\.000, riavrebbe .*€ 20\.000/);
  });

  test('the only shareholder is told once that they have not voted', async () => {
    await show(decisions({ board: [item({ kind: 'replaceCeo', body: 'assembly', summary: {}, myStake: 1, yesShare: 0, noShare: 0 })] }));
    expect(screen.getByTestId('motion-card').textContent!.match(/Non hai ancora votato/g)).toHaveLength(1);
  });

  test('says that the Chair may not put off what most directors ask for', async () => {
    await show(decisions({ board: [item({ waitsForMeeting: true, votingFromIso: '2027-04-01', askedByMost: true })] }));
    expect(screen.getByTestId('motion-card').textContent).toContain('Lo chiede la maggioranza dei consiglieri: il Presidente non può rinviarlo.');
  });

  test('every new kind of decision has a title and an explanation', () => {
    const summaries: Partial<Record<MotionKind, MotionView['summary']>> = {
      course: { course: 'profit', currentCourse: 'growth' },
      ceoPay: { payM: 12_000_00, currentPayM: 9_000_00, ceoName: 'Ugo Riva' },
      electChair: { personId: 310, personName: 'Dora Lai' },
      acquire: { targetId: 30, targetName: 'Beta', premium: 0.3 },
      appointIndependent: { personId: 1, personName: 'Anna Bruni' },
      revokeIndependent: { personId: 313, personName: 'Sara Poli' },
    };
    const said: Record<string, string> = {
      course: 'Il consiglio decide se passare alla rotta «Utile».',
      ceoPay: 'Il consiglio decide se pagare all’amministratore delegato, Ugo Riva, €\u00a012.000 al mese.',
      electChair: 'Il consiglio decide se eleggere Presidente Dora Lai.',
      acquire: 'Il consiglio decide se offrire di comprare Beta, pagandola il 30% più del suo valore di oggi.',
      appointIndependent: 'I soci decidono se far entrare in consiglio Anna Bruni, come consigliere indipendente.',
      revokeIndependent: 'I soci decidono se togliere dal consiglio Sara Poli, consigliere indipendente.',
    };
    for (const kind of Object.keys(summaries) as MotionKind[]) {
      for (const summary of [summaries[kind]!, {}]) {
        const body = kind.endsWith('Independent') ? 'assembly' : 'board';
        const { container, unmount } = render(
          <ul>
            <MotionCard motion={item({ kind, body, summary })} holding={undefined} showCompany onVote={() => {}} />
          </ul>,
        );
        const text = container.textContent!;
        expect(text, kind).not.toMatch(/[{}]|undefined|NaN/);
        if (Object.keys(summary).length > 0) expect(text, kind).toContain(said[kind]);
        unmount();
      }
    }
    // What is there today is said next to what is proposed.
    render(
      <ul>
        <MotionCard motion={item({ kind: 'ceoPay', summary: summaries.ceoPay! })} holding={undefined} showCompany onVote={() => {}} />
      </ul>,
    );
    expect(screen.getByTestId('motion-card').textContent).toContain('Compenso di oggi€\u00a09.000 al mese');
  });

  test('what the player asked a board where they do not sit is listed as waiting', async () => {
    await show(decisions({
      asked: [
        { companyId: 20, companyName: 'Alfa', kind: 'course', course: 'growth', askedIso: '2027-02-11', meetingIso: '2027-04-01' },
        { companyId: 30, companyName: 'Beta', kind: 'replaceCeo', course: null, askedIso: '2027-01-11', meetingIso: null },
      ],
    }));
    const lines = within(screen.getByTestId('asked-board')).getAllByRole('listitem').map((li) => li.textContent);
    expect(lines[0]).toContain('Alfa');
    expect(lines[0]).toContain('rotta «Crescita»');
    expect(lines[0]).toContain('già chiesto, in attesa della riunione del 1 apr 2027');
    expect(lines[1]).toContain('Cambio dell’amministratore delegato');
    expect(lines[1]).toContain('già chiesto: il consiglio ne sta discutendo');
  });
});

describe('what has just been decided', () => {
  const closed = (id: number, day: string, change: Partial<MotionView> = {}) =>
    motion({ id, kind: 'seekSale', status: 'rejected', resolvedIso: day, myVote: 'no', yesShare: 0.3, noShare: 0.6, waitsForMe: false, summary: {}, ...change });

  test('the same question asked again and again in a company is one line, the latest, with a count', async () => {
    await show(decisions({
      recent: [
        closed(43, '2027-03-20'), closed(42, '2027-02-10', { myVote: 'yes' }), closed(41, '2027-01-02'),
        closed(40, '2027-03-01', { companyId: 30, companyName: 'Beta' }),
        closed(39, '2027-02-01', { kind: 'dividend' }),
        // The one time it passed is not hidden behind the refusals.
        closed(38, '2027-01-01', { status: 'passed' }),
        // Two refusals of different terms are two decisions; what was approved twice is told twice.
        closed(37, '2026-12-28', { kind: 'ceoPay', body: 'board', summary: { payM: 1_000_00 } }),
        closed(36, '2026-12-27', { kind: 'ceoPay', body: 'board', summary: { payM: 2_000_00 } }),
        closed(35, '2026-12-26', { kind: 'course', body: 'board', status: 'passed', summary: { course: 'profit' } }),
        closed(34, '2026-12-25', { kind: 'course', body: 'board', status: 'passed', summary: { course: 'profit' } }),
      ],
    }));
    const lines = screen.getAllByTestId('recent-motion');
    expect(lines).toHaveLength(8);
    for (const line of lines.slice(3)) expect(line.textContent).not.toContain('volte');
    expect(lines[3]!.textContent).toContain('Approvata');
    expect(lines[3]!.textContent).not.toContain('volte');
    expect(lines[0]!.textContent).toContain('Alfa');
    expect(lines[0]!.textContent).toContain('respinta 3 volte in 90 giorni');
    expect(lines[0]!.textContent).toContain('Chiusa il 20 mar 2027');
    expect(lines[0]!.textContent).toContain('Hai votato contro');
    expect(lines[1]!.textContent).toContain('Beta');
    expect(lines[1]!.textContent).not.toContain('volte');
    expect(lines[2]!.textContent).toContain('Dividendo');
  });

  test('a decision of a board is counted by heads for who sat there, and only told for who did not', async () => {
    await show(decisions({
      recent: [
        closed(50, '2027-03-20', { kind: 'course', body: 'board', status: 'passed', seats: 5, heads: { yes: 3, no: 1 }, myVotes: 1, myVote: 'yes' }),
        closed(51, '2027-03-19', { kind: 'dividend', body: 'board', status: 'rejected', companyId: 30, companyName: 'Beta', myVote: null, yesShare: 0, noShare: 0 }),
      ],
    }));
    const [sat, outside] = screen.getAllByTestId('recent-motion');
    expect(sat!.textContent).toContain('Sì 3, no 1 su 5 consiglieri');
    expect(sat!.textContent).toContain('Hai votato a favore');
    expect(sat!.textContent).toContain('Consiglio');
    expect(outside!.textContent).toContain('Lo ha deciso il consiglio, dove non avevi un posto.');
    expect(outside!.textContent).not.toContain('Sì');
  });
});

describe('asking as a shareholder', () => {
  const MAY = { available: true, reason: null, threshold: 'simple' } as const;
  const NOT = { available: false, reason: 'belowThreshold', threshold: 'simple' } as const;
  const holder = (change: Partial<CompanyView> = {}): CompanyView => {
    const base = companyView({ canPropose: true, governance: governance(), ...change });
    return {
      ...base, row: { ...base.row!, myStake: 0.15 },
      proposals: {
        replaceCeo: MAY, dividend: MAY, seekSale: { ...MAY, threshold: 'twoThirds' }, liquidation: { ...MAY, threshold: 'twoThirds' },
        appointIndependent: MAY, revokeIndependent: MAY, ...change.proposals,
      },
    };
  };
  const rowOf = (name: string) => screen.getByText(name).closest('li')!;

  test('a shareholder asking the board is told it goes to the next meeting', async () => {
    const { commands } = fakeClient();
    const view = holder();
    render(<ProposeVote row={view.row!} view={view} />);
    expect(rowOf('Cambio dell’amministratore delegato').textContent).toContain('Chiedi al consiglio di discuterne alla prossima riunione.');
    expect(rowOf('Dividendo').textContent).toContain('Chiedi al consiglio di discuterne alla prossima riunione.');
    expect(rowOf('Liquidazione').textContent).not.toContain('consiglio');
    fireEvent.click(screen.getByRole('button', { name: 'Proponi: Cambio dell’amministratore delegato' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Chiedi al consiglio di discuterne?');
    expect(dialog.textContent).toContain('Chiedi al consiglio di Alfa di sostituire l’amministratore delegato.');
    expect(dialog.textContent).not.toContain('dovrai votare anche tu');
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Conferma' })));
    await settle();
    expect(commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'replaceCeo' }]);
    expect(screen.getByRole('status').textContent).toBe('Fatto: il consiglio ne discute alla prossima riunione.');
    // Nothing waits for their vote: time is not stopped as for a vote of the shareholders.
    expect(useStore.getState().stoppedToDecide).toBe(false);
    nextDay();
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('in a company without a board the same proposals go to the shareholders, and time waits for the vote', async () => {
    const { commands } = fakeClient();
    const view = holder({ governance: governance({ board: null }) });
    render(<ProposeVote row={view.row!} view={view} />);
    expect(rowOf('Dividendo').textContent).not.toContain('consiglio');
    fireEvent.click(screen.getByRole('button', { name: 'Proponi: Dividendo' }));
    expect(screen.getByRole('dialog').textContent).toContain('Metti ai voti questa proposta?');
    expect(screen.getByRole('dialog').textContent).toContain('Chiedi ai soci di Alfa di distribuire un dividendo');
    await act(async () => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' })));
    await settle();
    expect(commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'dividend' }]);
    expect(useStore.getState().stoppedToDecide).toBe(true);
  });

  test('offers every kind the player may propose, and names the independent to remove', async () => {
    const { commands } = fakeClient();
    const board = governance().board!;
    const vacancy = { ...board, size: 7, blocs: { ...board.blocs, size: 7, vacant: 2 } };
    const view = holder({ governance: governance({ board: vacancy }) });
    render(<ProposeVote row={view.row!} view={view} />);
    expect(within(screen.getByTestId('propose-vote')).getAllByRole('listitem')).toHaveLength(6);
    // A free seat, and the player does not sit: they may put themself forward.
    expect(screen.getByRole('button', { name: 'Proponi: Il tuo ingresso in consiglio come indipendente' }).hasAttribute('disabled')).toBe(false);
    const remove = screen.getByRole('button', { name: 'Proponi: Revoca di un consigliere indipendente' });
    expect(remove.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Consigliere da revocare'), { target: { value: '313' } });
    fireEvent.click(screen.getByRole('button', { name: 'Proponi: Revoca di un consigliere indipendente' }));
    expect(screen.getByRole('dialog').textContent).toContain('togliere dal consiglio Sara Poli');
    await act(async () => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conferma' })));
    await settle();
    expect(commands).toEqual([{ c: 'proposeMotion', companyId: 20, kind: 'revokeIndependent', personId: 313 }]);
  });

  test('says why a seat as an independent cannot be asked for, or nobody removed', () => {
    fakeClient();
    const room = (reason: 'seated' | 'delegateSits' | 'noFreeSeat') => ({ independentAsk: { available: false, reason } as const });
    const full = holder({ governance: governance(room('noFreeSeat')) });
    const { unmount } = render(<ProposeVote row={full.row!} view={full} />);
    expect(rowOf('Il tuo ingresso in consiglio come indipendente').textContent).toContain('In consiglio non ci sono posti liberi.');
    unmount();
    const board = governance().board!;
    const mine = { ...board, size: 7, seats: [seat(1, 'Anna Bruni', { isMe: true, mine: true }), seat(300, 'Ugo Riva')], mine: 1 };
    const seated = holder({ governance: governance({ board: mine, ...room('seated') }) });
    const again = render(<ProposeVote row={seated.row!} view={seated} />);
    expect(rowOf('Il tuo ingresso in consiglio come indipendente').textContent).toContain('Hai già un posto in questo consiglio.');
    expect(rowOf('Revoca di un consigliere indipendente').textContent).toContain('In consiglio non siede nessun consigliere indipendente.');
    again.unmount();
    const theirs = { ...mine, seats: [seat(314, 'Tina Vero', { mine: true, principal: { id: 1, name: 'Anna Bruni' } }), seat(300, 'Ugo Riva')] };
    const left = holder({ governance: governance({ board: theirs, ...room('delegateSits') }) });
    const away = render(<ProposeVote row={left.row!} view={left} />);
    expect(rowOf('Il tuo ingresso in consiglio come indipendente').textContent).toContain('ci siede una persona di fiducia');
    away.unmount();
    const none = holder({ governance: governance({ board: null }), proposals: { ...full.proposals, appointIndependent: NOT } });
    render(<ProposeVote row={none.row!} view={none} />);
    expect(rowOf('Revoca di un consigliere indipendente').textContent).toContain('Questa azienda non ha un consiglio.');
  });
});

describe('asking the board for another course', () => {
  const control = (view = governance(), asked: CompanyView['asked'] = []) =>
    render(<Governance view={view} teamCounts courseControl={<CourseControl company={{ id: 20, name: 'Alfa' }} view={view} asked={asked} />} />);

  test('is offered to who holds enough of a company with a board, for the courses it does not keep', async () => {
    const { commands } = fakeClient();
    control();
    const box = screen.getByTestId('course-control');
    expect(within(box).getAllByRole('button').map((b) => b.textContent)).toEqual(['Chiedi «Crescita»', 'Chiedi «Utile»']);
    fireEvent.click(within(box).getByRole('button', { name: 'Chiedi «Crescita»' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain('Chiedi al consiglio di Alfa di passare alla rotta «Crescita». Crescita: spende di più per crescere in fretta, e rischia di più.');
    expect(dialog.textContent).toContain('Chiedere non è decidere');
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Conferma' })));
    await settle();
    expect(commands).toEqual([{ c: 'proposeCourse', companyId: 20, course: 'growth' }]);
    expect(within(box).getByRole('status').textContent).toBe('Fatto: il consiglio ne discute alla prossima riunione.');
    expect(useStore.getState().stoppedToDecide).toBe(false);
    nextDay();
    expect(within(box).queryByRole('status')).toBeNull();
  });

  test('a request made already says so, with the meeting it waits for', () => {
    fakeClient();
    const blocked = { available: false, reason: 'alreadyAsked' } as const;
    const view = governance({ courseAsk: { growth: blocked, balance: { available: false, reason: 'current' }, profit: blocked } });
    const asked = [{ companyId: 20, companyName: 'Alfa', kind: 'course' as const, course: 'growth' as const, askedIso: '2027-02-11', meetingIso: '2027-04-01' }];
    control(view, asked);
    const box = screen.getByTestId('course-control');
    expect(box.textContent).toContain('Già chiesto, in attesa della riunione del 1 apr 2027.');
    for (const button of within(box).getAllByRole('button')) expect(button.hasAttribute('disabled')).toBe(true);
    cleanup();
    control(view, [{ ...asked[0]!, meetingIso: null }]);
    expect(screen.getByTestId('course-control').textContent).toContain('Già chiesto: il consiglio ne sta discutendo.');
  });

  test('is not there for who holds too little, where no board decides, or in a game begun before teams', () => {
    fakeClient();
    for (const reason of ['belowThreshold', 'noBoard'] as const) {
      const no = { available: false, reason } as const;
      control(governance({ courseAsk: { growth: no, balance: no, profit: no } }));
      expect(screen.queryByTestId('course-control')).toBeNull();
      cleanup();
    }
    const view = governance();
    render(<Governance view={view} teamCounts={false} courseControl={<CourseControl company={{ id: 20, name: 'Alfa' }} view={view} asked={[]} />} />);
    expect(screen.queryByTestId('course-control')).toBeNull();
  });
});
