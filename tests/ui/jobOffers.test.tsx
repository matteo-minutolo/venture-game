// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CommandResult } from '../../src/engine/types';
import type { CareerView, CompanyView, GovernanceView, Header, JobOfferView, JobPreviewView, OpenPostView, PostPreviewView } from '../../src/engine/viewTypes';
import { App } from '../../src/ui/App';
import { SideNav } from '../../src/ui/components/SideNav';
import { Career } from '../../src/ui/screens/Career';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { useStore } from '../../src/ui/store';
import type { TickNotice } from '../../src/worker/protocol';
import {
  FakeWorker, HEADER, RULES, answerAll, character, companyView, fakeClient, giveSize, governance, position, seat, settle,
} from './helpers';
import { CAREER } from './samples/career';
import {
  APPLICATIONS, CAREER_PAID, CAREER_WITH_OFFERS, JOB_NOTICES, OFFER, OFFER_OF_SEAT, OFFER_TO_LEAD, OPEN_POSTS, POST_PREVIEW, PREVIEW_TOO_MUCH,
} from './samples/jobs';

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const NBSP = '\u00a0';
/** Money as it is written, without its fixed space. */
const said = (element: Element) => element.textContent!.replaceAll(NBSP, ' ');
const dialog = () => screen.getByRole('dialog');
const press = async (name: string | RegExp, within_: HTMLElement = document.body) => {
  fireEvent.click(within(within_).getByRole('button', { name }));
  await settle();
};
const confirm = () => press('Conferma', dialog());
const clean = () => expect(document.body.textContent).not.toMatch(/[{}]|undefined|NaN/);

async function career(view: CareerView, { posts = OPEN_POSTS, preview = POST_PREVIEW, answers = [] }: {
  posts?: OpenPostView[]; preview?: PostPreviewView | null; answers?: CommandResult[];
} = {}) {
  const client = fakeClient(answers);
  render(<Career />);
  const known = { career: view, rules: RULES, openPosts: posts, jobPreview: preview };
  await answerAll(client.asked, known);
  return { ...client, reply: () => answerAll(client.asked, known) };
}
const offers = () => screen.getAllByTestId('job-offer');
const offering = (offer: JobOfferView): CareerView => ({ ...CAREER, offers: [offer] });

describe('a job offered', () => {
  test('says the post, who offers it, what it pays before and after tax, and the shares', async () => {
    await career(offering(OFFER));
    const text = said(offers()[0]!);
    expect(screen.getByRole('article', { name: 'Dirigente, Finanza, Delta' })).toBe(offers()[0]);
    expect(within(offers()[0]!).getByRole('heading', { level: 3 }).textContent).toBe('Dirigente, Finanza');
    expect(within(offers()[0]!).getByRole('link', { name: 'Delta' }).getAttribute('href')).toBe('#/azienda/50');
    expect(text).toContain('Al mese, prima delle tasse€ 6.000');
    expect(text).toContain('Al mese, in tasca€ 4.440');
    expect(text).toContain('Azioni in regalo0,50% dell’azienda');
    expect(text).toContain('Le azioni si possono vendere dal 3 feb 2031; se te ne vai prima, tornano all’azienda.');
    clean();
  });

  test('says that the salary of today stops, and what is left of the change', async () => {
    await career(offering(OFFER));
    expect(said(offers()[0]!)).toContain('Il tuo stipendio base di € 3.000 al mese si ferma: in tutto prendi € 1.440 al mese in più.');
    cleanup();
    await career(offering({ ...OFFER, netM: 2_000_00 }));
    expect(said(offers()[0]!)).toContain('in tutto prendi € 1.000 al mese in meno.');
    cleanup();
    await career(offering({ ...OFFER, netM: 3_000_00 }));
    expect(said(offers()[0]!)).toContain('in tutto prendi quanto oggi.');
    cleanup();
    await career(offering(OFFER_OF_SEAT));
    expect(said(offers()[0]!)).not.toContain('si ferma');
  });

  test('says the attention it takes, today, after and the limit; and beyond it what it costs', async () => {
    await career(offering(OFFER));
    expect(said(offers()[0]!)).toContain('Attenzione che prende40');
    expect(said(offers()[0]!)).toContain('Oggi ne usi15 su 100');
    expect(said(offers()[0]!)).toContain('Dopo ne useresti55 su 100');
    expect(said(offers()[0]!)).not.toContain('renderanno');
    cleanup();
    await career({ ...offering({ ...OFFER_TO_LEAD, preview: PREVIEW_TOO_MUCH }), attention: 55 });
    expect(said(offers()[0]!)).toContain('Dopo ne useresti125 su 100');
    expect(said(offers()[0]!)).toContain('Oltre il limite: i tuoi incarichi operativi renderanno circa l’80% di ora.');
  });

  test('says until when the player can answer, and that the post is kept for them', async () => {
    await career(CAREER_WITH_OFFERS);
    expect(offers()).toHaveLength(3);
    expect(said(offers()[0]!)).toContain('Hai 2 giorni: rispondi entro il 4 feb 2030');
    expect(said(offers()[1]!)).toContain('Hai 12 giorni: rispondi entro il 14 feb 2030');
    expect(said(offers()[1]!)).toContain('Fino al 14 feb 2030 il posto è tenuto per te');
    // Only the one about to expire is marked.
    expect(offers().map((offer) => offer.querySelector('.offer-until')!.classList.contains('loss'))).toEqual([true, false, false]);
    cleanup();
    await career(offering({ ...OFFER, daysLeft: 1, expiresIso: '2030-02-04' }));
    expect(said(offers()[0]!)).toContain('Rispondi oggi: da domani non vale più');
  });

  test('says why the post is free, and who still has it', async () => {
    await career(CAREER_WITH_OFFERS);
    expect(said(offers()[0]!)).toContain('Il consiglio sostituisce chi la guida oggi, che resta finché non rispondi.');
    expect(said(offers()[1]!)).toContain('Il posto è vuoto.');
  });

  test('says what they could no longer do with the shares, and that nothing changes where they already have a post', async () => {
    await career(offering(OFFER));
    expect(said(offers()[0]!)).toContain('Non è quotata: potrai comprarne');
    cleanup();
    await career(offering({ ...OFFER, listed: true, limits: 'window' }));
    expect(said(offers()[0]!)).toContain('Potrai comprare e vendere le sue azioni solo nei primi 30 giorni di ogni trimestre');
    cleanup();
    await career(offering({ ...OFFER, limits: 'atRisk' }));
    expect(said(offers()[0]!)).toContain('L’azienda rischia di essere superata da un’altra');
    cleanup();
    await career({ ...CAREER, offers: [{ ...OFFER_OF_SEAT, kind: 'chair', companyId: 30, companyName: 'Beta' }] });
    expect(said(offers()[0]!)).toContain('Hai già un incarico qui: per le sue azioni valgono i limiti di adesso.');
  });

  test('says how the money of the company looks, and when who offers the post vouches for it', async () => {
    const says = async (money: JobOfferView['money']) => {
      cleanup();
      await career(offering({ ...OFFER, money }));
      return said(offers()[0]!);
    };
    expect(await says(null)).not.toMatch(/soldi per|chiude/);
    expect(await says('underSixMonths')).toContain('sembra avere soldi per meno di sei mesi. Se non ne trova altri chiude, e perdi l’incarico.');
    expect(await says('underAYear')).toContain('sembra avere soldi per meno di un anno.');
    expect(await says('sound')).toContain('oggi l’azienda guadagna, o ha soldi per almeno un anno.');
  });

  test('says that a seat and a chair are voted, and by whom', async () => {
    await career(offering(OFFER_OF_SEAT));
    expect(said(offers()[0]!)).toContain('Se accetti, l’azienda ti propone ai soci: entri in consiglio solo se votano sì.');
    cleanup();
    await career(offering({ ...OFFER_OF_SEAT, kind: 'chair' }));
    expect(said(offers()[0]!)).toContain('Se accetti, vota il consiglio: presiedi solo se dice sì.');
  });

  test('is accepted or refused after asking, and the keyboard goes to what is said of it', async () => {
    const { commands } = await career(offering(OFFER));
    await press('Accetta: Dirigente, Finanza, Delta');
    expect(said(dialog())).toContain('Cominci oggi');
    await confirm();
    expect(commands).toEqual([{ c: 'answerJobOffer', offerId: 900, accept: true }]);
    expect(document.activeElement!.textContent).toBe('Hai accettato: da oggi lavori in Delta.');
    await press('Rifiuta: Dirigente, Finanza, Delta');
    expect(said(dialog())).toContain('sceglierà qualcun altro');
    await confirm();
    expect(commands[1]).toEqual({ c: 'answerJobOffer', offerId: 900, accept: false });
    clean();
  });

  test('says before the yes that the effort goes beyond the limit', async () => {
    await career(offering({ ...OFFER_TO_LEAD, preview: PREVIEW_TOO_MUCH }));
    await press(/^Accetta/);
    expect(said(dialog())).toContain('renderanno circa l’80% di ora');
  });

  test('that is gone meanwhile says so', async () => {
    await career(offering(OFFER), { answers: [{ ok: false, error: 'notFound' }] });
    await press(/^Accetta/);
    await confirm();
    expect(within(dialog()).getByRole('alert').textContent).toBe('Questa offerta non c’è più: è scaduta, o l’azienda ha cambiato idea.');
  });
});

describe('pay and posts', () => {
  test('tells what the posts pay, before and after tax, and that the salary of before is still', async () => {
    await career(CAREER_PAID);
    const pay = said(screen.getByTestId('career-pay'));
    expect(pay).toContain('Dai tuoi incarichi, in tasca€ 14.800');
    expect(pay).toContain('Prima delle tasse€ 20.000');
    expect(pay).toContain('Lo stipendio base non arriva finché ti paga un incarico da dirigente o da amministratore delegato.');
    cleanup();
    await career(CAREER);
    expect(said(screen.getByTestId('career-pay'))).toContain('Stipendio base€ 3.000');
    expect(said(screen.getByTestId('career-pay'))).not.toContain('Dai tuoi incarichi');
    expect(said(screen.getByTestId('career-pay'))).toContain('Si ferma quando prendi un incarico pagato da dirigente o da amministratore delegato.');
  });

  test('lets them resign from the posts where they work, saying what it costs in money and in fame', async () => {
    const { commands } = await career(CAREER_PAID);
    await press('Dimettiti: Amministratore delegato, Delta');
    const text = said(dialog());
    expect(text).toContain('Non prenderai più € 14.000 al mese.');
    expect(text).toContain('Perdi 0,2 stelle di fama: lasci un’azienda in difficoltà.');
    // To the day, as the market has it.
    expect(text).toContain('Non potrai comprare o vendere le sue azioni fino al 1 apr 2030');
    await confirm();
    expect(commands).toEqual([{ c: 'resign', post: { companyId: 50, kind: 'ceo', area: null } }]);
    await press('Dimettiti: Dirigente, Finanza, Alfa');
    expect(said(dialog())).toContain('La tua fama non ne risente. Potrai comprare e vendere le sue azioni quando vuoi.');
    // From a board they leave on the page of the company, which knows what follows for their trades.
    cleanup();
    await career(CAREER);
    expect(screen.queryByRole('button', { name: /^Dimettiti/ })).toBeNull();
    expect(said(screen.getByTestId('career-posts'))).toContain('si lasciano dalla scheda dell’azienda');
  });

  test('says that the salary of before comes back with the last paid post, only then', async () => {
    await career(CAREER_PAID);
    await press('Dimettiti: Amministratore delegato, Delta');
    expect(said(dialog())).not.toContain('stipendio base');
    cleanup();
    await career({ ...CAREER_PAID, posts: CAREER_PAID.posts.slice(0, 1) });
    await press(/^Dimettiti/);
    expect(said(dialog())).toContain('Dal mese prossimo torna lo stipendio base, se ne avevi uno.');
  });
});

describe('an application', () => {
  const list = () => within(screen.getByTestId('applications')).getAllByRole('listitem').map((item) => said(item));

  test('says when the answer comes, what it waits for, and after a no why and from when to try again', async () => {
    await career(CAREER_WITH_OFFERS);
    // The noes are folded away.
    expect(list()).toHaveLength(2);
    await press('1 candidatura respinta o ritirata');
    const [waiting, forTheHead, refused] = list();
    expect(waiting).toContain('Dirigente, Prodotto');
    expect(waiting).toContain('Risponde il 12 feb 2030');
    expect(forTheHead).toContain('Aspetta che chi la guida se ne vada');
    expect(refused).toContain('Ha detto di no: un’altra persona le è sembrata più adatta. Potrai riprovare dal 15 dic 2030.');
    clean();
  });

  test('taken back says so, and not that the company said no', async () => {
    const refused = { why: 'withdrawn', againIso: '2031-02-01' } as const;
    await career({ ...CAREER, applications: [{ ...APPLICATIONS[0]!, answersIso: null, refused, rivals: null }] });
    await press('1 candidatura respinta o ritirata');
    expect(list()[0]).toContain('Hai ritirato la candidatura. Potrai riprovare dal 1 feb 2031.');
    expect(list()[0]).not.toContain('Ha detto di no');
    clean();
  });

  test('can be withdrawn while it waits', async () => {
    const { commands } = await career({ ...CAREER, applications: APPLICATIONS });
    expect(screen.getAllByRole('button', { name: /^Ritira/ })).toHaveLength(2);
    await press('Ritira: Dirigente, Prodotto, Delta');
    await confirm();
    expect(commands).toEqual([{ c: 'withdrawApplication', applicationId: 910 }]);
  });

  test('starts from the list of who looks for somebody, asked for only when it is opened', async () => {
    const { asked, reply, commands } = await career(CAREER, { preview: { ...POST_PREVIEW, payM: 400_00, netM: 296_00, limits: 'window' } });
    expect(screen.queryByTestId('open-posts')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Vedi chi cerca qualcuno' }));
    await settle();
    expect(asked.map(({ q }) => q)).toContain('openPosts');
    await reply();
    const rows = within(screen.getByTestId('open-posts')).getAllByRole('listitem');
    // Those they may ask for come first.
    expect(said(rows[0]!)).toMatch(/Consigliere.*Tau.*In borsa.*€ 400 al mese/);
    expect(said(rows[1]!)).toContain('Hai già una richiesta o un’offerta aperta con questa azienda');
    expect(within(rows[1]!).getByRole<HTMLButtonElement>('button').disabled).toBe(true);

    fireEvent.click(within(rows[0]!).getByRole('button', { name: 'Candidati: Consigliere, Tau' }));
    await reply();
    const text = said(dialog());
    expect(text).toContain('Al mese, prima delle tasse€ 400');
    expect(text).toContain('Attenzione che prende40');
    expect(text).toContain('Dopo ne useresti55 su 100');
    expect(text).toContain('La tua capacità: Guida3 su 5');
    expect(text).toContain('sceglie te solo se le sembri la persona più adatta');
    expect(text).toContain('Potrai comprare e vendere le sue azioni solo nei primi 30 giorni di ogni trimestre');
    await confirm();
    expect(commands).toEqual([{ c: 'applyFor', post: { companyId: 95, kind: 'director', area: null } }]);
    clean();
  });

  test('the list can be narrowed by size and sector, and does not begin with giants alone', async () => {
    const post = OPEN_POSTS[1]!;
    const posts = (['mature', 'mature', 'growth', 'seed'] as const).map((stage, i) => ({
      ...post, stage, companyId: 200 + i, companyName: `Azienda ${i}`, sectorId: i === 0 ? 'energy' : 'software',
    }));
    const { reply } = await career(CAREER, { posts });
    fireEvent.click(screen.getByRole('button', { name: 'Vedi chi cerca qualcuno' }));
    await settle();
    await reply();
    const rows = () => (screen.queryByTestId('open-posts') === null ? []
      : within(screen.getByTestId('open-posts')).getAllByRole('listitem').map((li) => /Azienda \d/.exec(said(li))![0]));
    expect(rows()).toEqual(['Azienda 3', 'Azienda 2', 'Azienda 0', 'Azienda 1']);
    await press('Grandi');
    expect(rows()).toEqual(['Azienda 0', 'Azienda 1']);
    await press('Medie');
    expect(rows()).toEqual(['Azienda 2']);
    clean();
  });

  test('with as many waiting as there may be, says so and how many', async () => {
    const elsewhere = [1, 2, 3].map((i) => ({ ...APPLICATIONS[0]!, id: 920 + i, companyId: 300 + i }));
    const { reply } = await career({ ...CAREER, applications: elsewhere }, { posts: [{ ...OPEN_POSTS[1]!, block: 'pending' }] });
    fireEvent.click(screen.getByRole('button', { name: 'Vedi chi cerca qualcuno' }));
    await settle();
    await reply();
    expect(said(screen.getByTestId('open-posts'))).toContain('Hai già 3 candidature in attesa');
  });

  test('says before asking what one post too many costs', async () => {
    const { reply } = await career(CAREER, { preview: { ...POST_PREVIEW, ...PREVIEW_TOO_MUCH } });
    fireEvent.click(screen.getByRole('button', { name: 'Vedi chi cerca qualcuno' }));
    await reply();
    fireEvent.click(screen.getByRole('button', { name: 'Candidati: Consigliere, Tau' }));
    await reply();
    expect(said(dialog())).toContain('renderanno circa l’80% di ora');
  });

  test('says that nobody looks for anybody', async () => {
    const { reply } = await career(CAREER, { posts: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Vedi chi cerca qualcuno' }));
    await reply();
    expect(said(screen.getByTestId('job-search'))).toContain('Oggi nessuna azienda cerca qualcuno per questi posti.');
  });
});

describe('the page of a company', () => {
  async function page(view: Partial<GovernanceView>, mine: CareerView | null = CAREER, change: Partial<CompanyView> = {}, posts = OPEN_POSTS, answers: CommandResult[] = [], preview = POST_PREVIEW) {
    const client = fakeClient(answers);
    useStore.setState({ params: { companyId: 20 } });
    render(<CompanyPage id={20} />);
    const known = {
      company: companyView({ governance: governance(view), ...change }), rules: RULES, career: mine, openPosts: posts, jobPreview: preview, portfolio: [],
    };
    await answerAll(client.asked, known);
    return { ...client, reply: () => answerAll(client.asked, known) };
  }
  const FREE: CareerView = { ...CAREER, posts: [] };
  const names = () => within(screen.getByTestId('governance')).queryAllByRole('button', { name: /^Candidati/ }).map((b) => b.getAttribute('aria-label'));

  test('lets the player ask for the empty posts, the head and a free seat, and nobody else', async () => {
    const board = governance().board!;
    const vacant = { ...board, blocs: { ...board.blocs, vacant: 1 } };
    await page({ board: vacant }, FREE);
    expect(names()).toEqual([
      'Candidati: Amministratore delegato', 'Candidati: Dirigente, Operazioni', 'Candidati: Dirigente, Prodotto', 'Candidati: Consigliere',
    ]);
    cleanup();
    await page({ board: vacant }, null);
    expect(names()).toEqual([]);
    cleanup();
    // Who works there does not ask for another area, and who sits there not for a seat.
    await page({ board: vacant }, { ...CAREER, posts: [
      { ...CAREER.posts[0]!, kind: 'cLevel', area: 'finance' }, { ...CAREER.posts[0]!, kind: 'director' },
    ] });
    expect(names()).toEqual(['Candidati: Amministratore delegato']);
  });

  test('says what it would pay if the company is known to look for somebody, or that it is not', async () => {
    const looking = { ...OPEN_POSTS[0]!, companyId: 20, companyName: 'Alfa', area: 'operations' as const, block: null };
    const { reply, commands } = await page({}, FREE, {}, [looking], [], { ...POST_PREVIEW, rivals: 2 });
    await press('Candidati: Dirigente, Operazioni');
    await reply();
    expect(said(dialog())).toContain('Al mese, prima delle tasse€ 6.000');
    expect(said(dialog())).toContain('Al mese, in tasca€ 4.440');
    expect(said(dialog())).toContain('Ci sono altre 2 persone in corsa.');
    await confirm();
    expect(commands).toEqual([{ c: 'applyFor', post: { companyId: 20, kind: 'cLevel', area: 'operations' } }]);
    await press('Candidati: Dirigente, Prodotto');
    await reply();
    expect(said(dialog())).toContain('Adesso l’azienda non sta assumendo per questo posto');
  });

  test('of the head says that the answer waits for who has it to go', async () => {
    const { reply } = await page({}, FREE);
    await press('Candidati: Amministratore delegato');
    await reply();
    expect(said(dialog())).toContain('Ti risponde solo quando chi la guida se ne va, e aspetta un anno al massimo.');
  });

  test('says what is already open with that company in place of the buttons', async () => {
    await page({}, { ...FREE, applications: [{ ...APPLICATIONS[0]!, companyId: 20 }] });
    expect(names()).toEqual([]);
    expect(said(screen.getByTestId('governance'))).toContain('Hai chiesto il posto di dirigente per il prodotto: risponde il 12 feb 2030.');
    cleanup();
    await page({}, { ...FREE, offers: [{ ...OFFER, companyId: 20 }] });
    expect(names()).toEqual([]);
    expect(within(screen.getByTestId('governance')).getByRole('link', { name: 'Vedi l’offerta' }).getAttribute('href')).toBe('#/carriera');
  });

  describe('where somebody sits in the player’s right', () => {
    const board = governance().board!;
    const seats = [seat(300, 'Ugo Riva'), seat(314, 'Tina Vero', { mine: true, principal: { id: 1, name: 'Anna Bruni' } })];
    const TAKEN: JobPreviewView = { attention: 5, after: 20, limit: 100, focus: 1, focusAfter: 1, salaryLost: 0 };

    test('lets them come back, saying first the limits on trades and the attention', async () => {
      const client = fakeClient();
      render(<CompanyPage id={20} />);
      const listed = companyView().row!;
      const known = {
        company: companyView({ row: { ...listed, listed: true }, governance: governance({ board: { ...board, seats, mine: 1 } }), position: position({ shares: 20_000 }) }),
        rules: RULES, career: CAREER, jobPreview: TAKEN,
      };
      await answerAll(client.asked, known);
      expect(said(screen.getByTestId('seat-delegated'))).toContain('Tina Vero siede qui per te. Vota sì a quello che chiedi tu; sul resto decide con la sua testa.');
      await press('Torna nel consiglio');
      await answerAll(client.asked, known);
      expect(client.asked).toEqual([]);
      const text = said(dialog());
      expect(text).toContain('Da oggi potrai comprare e vendere le sue azioni solo nei primi 30 giorni di ogni trimestre');
      expect(text).toContain('Dopo ne useresti20 su 100');
      await confirm();
      expect(client.commands).toEqual([{ c: 'retakeSeat', companyId: 20 }]);
      expect(document.activeElement!.textContent).toBe('Sei di nuovo in consiglio.');
    });

    test('soon after leaving it is off, and says from which day it may be', async () => {
      await page({ board: { ...board, seats, mine: 1 } }, CAREER, { position: position({ shares: 20_000 }), seatBack: { fromIso: '2030-04-15' } });
      const back = screen.getByRole<HTMLButtonElement>('button', { name: 'Torna nel consiglio' });
      expect(back.disabled).toBe(true);
      expect(document.getElementById(back.getAttribute('aria-describedby')!)!.textContent).toContain('potrai riprenderlo dal 15 apr 2030');
    });

    test('says why not yet, soon after leaving it', async () => {
      const { reply } = await page({ board: { ...board, seats, mine: 1 } }, CAREER, { position: position({ shares: 20_000 }) }, [], [{ ok: false, error: 'cooldown' }]);
      await press('Torna nel consiglio');
      await reply();
      await confirm();
      expect(within(dialog()).getByRole('alert').textContent).toBe('Hai lasciato il posto da poco: potrai riprenderlo dopo i voti della prossima riunione.');
    });
  });
});

describe('what is told while the days pass', () => {
  const ANNA = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 30, start: 'medium' } as const;
  const WITH_OFFER: Header = { ...HEADER, day: 1, pendingDecisions: 1, pendingOfferIds: [900] };
  async function play() {
    FakeWorker.made = [];
    FakeWorker.header = HEADER;
    FakeWorker.answers = {
      companies: { total: 0, rows: [] }, news: { total: 0, rows: [] }, rules: RULES, character: character(), career: CAREER, portfolio: [],
      overview: { netWorthSeries: [], pending: [], pendingRounds: [], news: [], warnings: [] },
      deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] },
      decisions: { open: [], board: [], asked: [], recent: [], rounds: [], setbacks: [], challenges: [], life: [], agenda: [], autoPauseOnDecision: true, pauseThreshold: 0.01, pauseOnOffers: true, pauseOnLife: true },
      company: companyView(),
    };
    vi.stubGlobal('Worker', FakeWorker);
    render(<App />);
    await act(() => useStore.getState().startGame('Prova', 7, ANNA));
    await act(async () => {
      useStore.getState().go('market');
      useStore.getState().setSpeed(30);
    });
    await settle();
    return FakeWorker.made.at(-1)!;
  }
  const tick = (w: FakeWorker, autoPaused: boolean, notices: TickNotice[] = [], header = WITH_OFFER) => act(async () => {
    FakeWorker.header = header;
    w.onmessage?.({ data: { t: 'tick', header, autoPaused, notices } });
  });
  const [offered, lost, refused, overload] = JOB_NOTICES as [TickNotice, TickNotice, TickNotice, TickNotice];
  const told = () => screen.queryAllByTestId('work-notice').map((notice) => said(notice.querySelector('p')!));

  test('an offer stops time, leads to the career, and is told until it is answered', async () => {
    const w = await play();
    await tick(w, true, [offered]);
    expect(useStore.getState().speed).toBe(0);
    const notice = screen.getByTestId('offer-notice');
    expect(said(notice)).toContain('Delta ti offre un incarico: Dirigente, Finanza.');
    await act(async () => useStore.getState().togglePause());
    expect(screen.getByTestId('offer-notice')).toBeTruthy();
    fireEvent.click(within(notice).getByRole('link', { name: 'Vedi l’offerta' }));
    expect(useStore.getState().screen).toBe('career');
    expect(screen.queryByTestId('offer-notice')).toBeNull();
  });

  test('the criticism of who is in the advertising of their company: who, which company and until when; the way there; and never a reason to stop', async () => {
    const w = await play();
    const face = { companyId: 20, companyName: 'Alfa', personId: 301, personName: 'Ada Riva', untilIso: '2031-10-01' };
    await tick(w, false, [{ kind: 'faceSaid', faces: [face] }]);
    expect(useStore.getState().speed).toBe(30);
    expect(told()).toEqual(['Critiche ad Ada Riva, che fa pubblicità ad Alfa: l’azienda perde un po’ di clienti fino al 1 ott 2031.']);
    // Come with something that stops time, it is not given as the reason.
    await tick(w, true, [lost]);
    expect(told().filter((one) => one.includes('in pausa'))).toHaveLength(1);
    expect(told().find((one) => one.startsWith('Critiche'))).not.toContain('in pausa');
    fireEvent.click(within(screen.getAllByTestId('work-notice')[0]!).getByRole('link', { name: 'Vai all’azienda' }));
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 20 } });
    expect(told().some((one) => one.startsWith('Critiche'))).toBe(false);
  });

  test('a contract for advertising that is over because the money is: of somebody else in their company, and their own; the way there, and no reason to stop', async () => {
    const w = await play(), other = { companyId: 20, companyName: 'Alfa', personId: 301, personName: 'Ada Riva', isMe: false }, mine = { companyId: 30, companyName: 'Onda Media', personId: 1, personName: 'Anna Bruni', isMe: true };
    await tick(w, false, [{ kind: 'faceUnpaid', faces: [other, mine] }]);
    expect(useStore.getState().speed).toBe(30);
    expect([...told()].sort()).toEqual(['Alfa non ha più i soldi per pagare la pubblicità: il contratto con Ada Riva è finito.', 'Onda Media non ha più i soldi per pagarti: il tuo contratto per la pubblicità è finito.']);
    const notice = screen.getAllByTestId('work-notice').find((one) => one.textContent!.includes('Ada Riva'))!;
    fireEvent.click(within(notice).getByRole('link', { name: 'Vai all’azienda' }));
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 20 } });
    expect(told()).toHaveLength(1);
  });

  test('a company that has let them go for an answer that has gone badly: which one, and why; of one with a real name only that it is over', async () => {
    const w = await play();
    await tick(w, false, [{ kind: 'faceDropped', faces: [{ companyId: 30, companyName: 'Onda Media', isForAnswer: true }, { companyId: 40, companyName: 'Delta', isForAnswer: false }] }]);
    expect(useStore.getState().speed).toBe(30);
    expect([...told()].sort()).toEqual(['Il tuo contratto per la pubblicità con Delta è finito.', 'La tua risposta alle critiche non ha convinto, e Onda Media ha sciolto il tuo contratto per la pubblicità.']);
    const notice = screen.getAllByTestId('work-notice').find((one) => one.textContent!.includes('Delta'))!;
    fireEvent.click(within(notice).getByRole('link', { name: 'Vai all’azienda' }));
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 40 } });
    expect(told()).toHaveLength(1);
  });

  test('an offer that does not stop time, come with something that does, is not given as the reason', async () => {
    const w = await play();
    await tick(w, true, [{ ...offered, stops: false } as TickNotice, lost]);
    expect(screen.queryByTestId('pause-notice')).toBeNull();
    expect(said(screen.getByTestId('offer-notice'))).not.toContain('in pausa');
    expect(told()[0]).toContain('Il tempo è in pausa.');
  });

  test('an offer no longer open is not told of any more', async () => {
    const w = await play();
    await tick(w, true, [offered]);
    await tick(w, false, [], { ...HEADER, day: 2 });
    expect(screen.queryByTestId('offer-notice')).toBeNull();
  });

  test('a dialog closed lets time go on, but not over an offer that came meanwhile', async () => {
    const w = await play();
    let release = () => {};
    await act(async () => { release = useStore.getState().holdTime(); });
    await tick(w, true, [offered]);
    await act(async () => release());
    expect(useStore.getState().speed).toBe(0);
  });

  test('somebody they had chosen, sent away by the company, is told of with what to do about it, and stops no time', async () => {
    const w = await play();
    await tick(w, false, [{ kind: 'execLet', people: [{ companyId: 20, companyName: 'Alfa', personName: 'Lia Sala', area: 'product', how: 'laidOff' }] }]);
    expect(told()[0]).toContain('Alfa ha mandato via da sola Lia Sala, che avevi scelto tu per seguire il prodotto: in cassa restano pochi soldi. Se vuoi decidere sempre tu, nella pagina dell’azienda togli la spunta');
    expect(told()[0]).not.toContain('in pausa');
    fireEvent.click(within(screen.getByTestId('work-notice')).getByRole('link', { name: 'Vai all’azienda' }));
    expect(told()).toEqual([]);
  });

  test('a setback stops time and leads to the decisions', async () => {
    const w = await play();
    await tick(w, true, [{ kind: 'setback', setbacks: [{ setbackId: 7, companyId: 20, companyName: 'Alfa' }] }],
      { ...HEADER, day: 1, pendingDecisions: 1, pendingSetbackIds: [7] });
    expect(useStore.getState().speed).toBe(0);
    const notice = screen.getByTestId('setback-notice');
    expect(said(notice)).toContain('Un imprevisto in Alfa aspetta la tua decisione.');
    // It is neither a vote nor an offer.
    expect(screen.queryByTestId('decision-notice')).toBeNull();
    fireEvent.click(within(notice).getByRole('link', { name: 'Apri Decisioni' }));
    expect(useStore.getState().screen).toBe('decisions');
    expect(screen.queryByTestId('setback-notice')).toBeNull();
  });

  test('several things that have stopped time are one line, which leads to each', async () => {
    const w = await play();
    const setback: TickNotice = { kind: 'setback', setbacks: [{ setbackId: 7, companyId: 20, companyName: 'Alfa' }] };
    await tick(w, true, [{ kind: 'decision' }, setback, offered],
      { ...HEADER, day: 1, pendingDecisions: 3, pendingSetbackIds: [7], pendingOfferIds: [900] });
    const notice = screen.getByTestId('pause-notice');
    expect(said(notice)).toContain('Il gioco è in pausa: una decisione da prendere, un imprevisto in Alfa e un’offerta di lavoro da Delta.');
    for (const id of ['decision-notice', 'setback-notice', 'offer-notice']) expect(screen.queryByTestId(id)).toBeNull();
    await act(async () => fireEvent.click(within(notice).getByRole('link', { name: 'Apri Decisioni' })));
    // What is dealt with elsewhere is still told.
    expect(said(screen.getByTestId('offer-notice'))).toContain('Delta ti offre un incarico');
    expect(screen.queryByTestId('pause-notice')).toBeNull();
  });

  test('in one line too it says what was lost, and which company is below zero', async () => {
    const w = await play();
    const cash = (companyId: number, companyName: string) => ({ companyId, companyName, delegated: false });
    await tick(w, true, [
      { kind: 'shortOfCash', companies: [cash(20, 'Alfa'), { ...cash(30, 'Beta'), red: { needs: null, dueIso: '2027-02-01', failsIso: '2027-04-01' } }] },
      { kind: 'failed', companies: [{ companyId: 40, companyName: 'Gamma', founded: true, lost: 70_000_00 }] },
    ]);
    expect(said(screen.getByTestId('pause-notice')).replaceAll('\u00a0', ' '))
      .toContain('Gamma è fallita (hai perso € 70.000), Beta con la cassa sotto zero e Alfa con pochi soldi.');
  });

  test('that a company was short of cash is no longer said once they have put their own money in it', async () => {
    const w = await play();
    await tick(w, true, [{ kind: 'shortOfCash', companies: [{ companyId: 20, companyName: 'Alfa', delegated: true, yourVote: true, founder: true }] }]);
    expect(screen.getByTestId('work-notice')).toBeTruthy();
    await act(() => useStore.getState().run({ c: 'addOwnMoney', companyId: 20, amount: 50_000_00 }));
    expect(screen.queryByTestId('work-notice')).toBeNull();
  });

  test('that a company was short of cash is no longer said once it has failed, or somebody else leads it', async () => {
    const short: TickNotice = { kind: 'shortOfCash', companies: [20, 30].map((companyId) => ({ companyId, companyName: companyId === 20 ? 'Alfa' : 'Beta', delegated: false })) };
    const failed: TickNotice = { kind: 'failed', companies: [{ companyId: 20, companyName: 'Alfa', founded: true, lost: 70_000_00 }] };
    const post = { companyId: 20, companyName: 'Alfa', post: 'ceo', area: null, why: null } as const;
    const w = await play();
    const cash = () => useStore.getState().workNews.flatMap((news) => (news.kind === 'shortOfCash' ? [news.companyName] : []));
    for (const [notices, left] of [
      [[failed], ['Beta']], [[{ kind: 'postLost', posts: [{ ...post, how: 'dismissed' }] }], ['Beta']],
      // Whoever has gone by themself is told nothing of it, but no longer has to think of its money.
      [[{ kind: 'postLost', posts: [{ ...post, how: 'resigned' }] }], ['Beta']],
      // A post in one of its areas says nothing of who leads it.
      [[{ kind: 'postLost', posts: [{ ...post, post: 'cLevel', area: 'finance', how: 'dismissed' }] }], ['Alfa', 'Beta']],
    ] as [TickNotice[], string[]][]) {
      await tick(w, true, [short], HEADER);
      expect(cash()).toEqual(['Alfa', 'Beta']);
      await tick(w, false, notices, HEADER);
      expect(cash()).toEqual(left);
      // Of the same day too.
      await tick(w, true, [short, ...notices], HEADER);
      expect(cash()).toEqual(left);
    }
  });

  test('the one line is closed at once, and time goes on', async () => {
    const w = await play();
    await tick(w, true, [lost, offered]);
    const notice = screen.getByTestId('pause-notice');
    expect(said(notice)).toContain('un incarico perso in Alfa e un’offerta di lavoro da Delta');
    await act(async () => fireEvent.click(within(notice).getByRole('button', { name: 'Chiudi' })));
    expect(screen.queryAllByTestId(/^(pause|work|offer)-notice$/)).toEqual([]);
    await act(async () => useStore.getState().togglePause());
    expect(useStore.getState().speed).toBe(30);
  });

  test('a post lost stops time and stays until they go on; one they left themself does neither', async () => {
    const w = await play();
    vi.useFakeTimers();
    await tick(w, true, [lost], HEADER);
    expect(useStore.getState().speed).toBe(0);
    expect(told()).toEqual(['Alfa ti ha tolto l’incarico: amministratore delegato. Anche la tua fama ne risente. Il tempo è in pausa.']);
    await act(async () => vi.advanceTimersByTime(60_000));
    expect(told()).toHaveLength(1);
    await act(async () => useStore.getState().togglePause());
    expect(told()).toEqual([]);
    const { posts } = lost as Extract<TickNotice, { kind: 'postLost' }>;
    await tick(w, false, [{ kind: 'postLost', posts: posts.map((post) => ({ ...post, how: 'resigned' as const })) }], HEADER);
    expect(told()).toEqual([]);
  });

  test('an answer and too much to do are news: time runs on, and they go by themselves', async () => {
    const w = await play();
    vi.useFakeTimers();
    await tick(w, false, [refused, overload], HEADER);
    expect(useStore.getState().speed).toBe(30);
    expect(told()).toEqual([
      'Lambda ha detto di no alla tua candidatura: un’altra persona le è sembrata più adatta.',
      'Hai troppi impegni: nei tuoi incarichi operativi ora rendi circa l’83% di quanto potresti.',
    ]);
    await act(async () => vi.advanceTimersByTime(12_100));
    expect(told()).toEqual([]);
  });

  test('a yes says whether they begin at once or others must vote', async () => {
    const w = await play();
    const yes = { companyId: 50, companyName: 'Delta', outcome: 'accepted', why: null } as const;
    await tick(w, false, [{ kind: 'applicationAnswered', answers: [
      { ...yes, post: 'cLevel', area: 'finance' }, { ...yes, companyId: 70, companyName: 'Sigma', post: 'director', area: null },
    ] }], HEADER);
    expect(told()).toEqual([
      'Delta ha detto sì: è tuo il posto di dirigente per la finanza.', 'Sigma ha detto sì: ora i soci votano se farti entrare in consiglio.',
    ]);
    fireEvent.click(within(screen.getAllByTestId('work-notice')[0]!).getByRole('button', { name: 'Chiudi' }));
    expect(told()).toHaveLength(1);
  });

  test('a company they lead that is short of cash is told, and leads there', async () => {
    const w = await play();
    await tick(w, false, [{ kind: 'shortOfCash', companies: [{ companyId: 20, companyName: 'Alfa', delegated: false }] }], HEADER);
    expect(told()[0]).toContain('Alfa ha soldi per meno di sei mesi, e non cercherà capitale da sola');
    fireEvent.click(screen.getByRole('link', { name: 'Vai all’azienda' }));
    expect(useStore.getState()).toMatchObject({ screen: 'company', params: { companyId: 20 } });
    expect(told()).toEqual([]);
    await tick(w, false, [{ kind: 'shortOfCash', companies: [{ companyId: 20, companyName: 'Alfa', delegated: true }] }], HEADER);
    expect(told()[0]).toContain('cercherà capitale da sola');
  });

  test.each([
    [{ delegated: true, founder: true }, 'cercherà capitale da sola.'],
    [{ delegated: false, founder: true }, 'nessuno sta cercando capitale.'],
    [{ delegated: true, founder: true, yourVote: true }, 'il tuo voto decide.'],
    [{ delegated: true, yourVote: true, nobody: true }, 'oggi nessun investitore ne metterebbe altri.'],
  ] as const)('of a company they founded it says what is being done, and that they may put in their own: %o', async (what, words) => {
    const w = await play();
    await tick(w, false, [{ kind: 'shortOfCash', companies: [{ companyId: 20, companyName: 'Alfa', ...what }] }], HEADER);
    expect(told()[0]).toContain(`${words} Finché è piccola, e hai più di metà delle azioni, puoi metterne altri tu dalla sua pagina.`);
    expect(told()[0]).not.toContain('pensaci adesso');
  });

  test('a yes and a company short of cash stop time too, and are named together', async () => {
    const w = await play();
    const cash: TickNotice = { kind: 'shortOfCash', companies: [{ companyId: 20, companyName: 'Alfa', delegated: false }] };
    await tick(w, true, [cash], HEADER);
    expect(useStore.getState().speed).toBe(0);
    expect(told()[0]).toContain('Il tempo è in pausa.');
    await tick(w, true, [{ kind: 'applicationAnswered', answers: [{ companyId: 50, companyName: 'Delta', post: 'cLevel', area: 'finance', outcome: 'accepted', why: null }] }], HEADER);
    expect(said(screen.getByTestId('pause-notice'))).toContain('un sì da Delta e Alfa con pochi soldi');
  });

  test('how a purchase ended is always told, with why', async () => {
    const w = await play();
    const end = { companyId: 20, companyName: 'Alfa', targetId: 40, targetName: 'Gamma' };
    await tick(w, false, [{ kind: 'purchaseEnded', purchases: [
      { ...end, outcome: 'bought', why: null }, { ...end, targetId: 41, targetName: 'Rho', outcome: 'refused', why: null },
      { ...end, targetId: 42, targetName: 'Tau', outcome: 'notPut', why: 'noCash' },
    ] }], HEADER);
    expect(told()).toEqual([
      'Alfa ha comprato Gamma: ora è sua.', 'Alfa non compra Rho: i suoi soci hanno detto di no all’offerta.', 'Alfa non compra Tau: i soldi in cassa non bastano.',
    ]);
  });
});

test('the menu counts the offers next to Carriera, and not among the decisions', () => {
  fakeClient();
  useStore.setState({ hasPlayer: true, header: { ...HEADER, pendingDecisions: 3, pendingOfferIds: [900, 901] } });
  render(<SideNav />);
  expect(screen.getByRole('link', { name: /^Carriera/ }).textContent).toBe('Carriera2');
  expect(screen.getByRole('link', { name: /^Decisioni/ }).textContent).toBe('Decisioni1');
});
