// @vitest-environment jsdom
/** The page «Vita pubblica», and whoever lends their face to a company of the player's; on samples (samples/publicLife.ts). */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CommandResult, NewsKind } from '../../src/engine/types';
import type { CareerView, NewsView, PublicLifeView, SoughtQuery } from '../../src/engine/viewTypes';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { SideNav } from '../../src/ui/components/SideNav';
import { ANSWERS } from '../../src/ui/components/publicLife/offerCards';
import { peopleText } from '../../src/ui/components/publicLife/words';
import { Notices } from '../../src/ui/components/Notices';
import { forgetRemembered } from '../../src/ui/useRemembered';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { PublicLife } from '../../src/ui/screens/PublicLife';
import { useStore } from '../../src/ui/store';
import { answerAll, character, fakeClient, giveSize, governance, position, RULES } from './helpers';
import { tableIn } from './samples/bargain';
import type { Says } from './samples/bargain';
import { CANDIDATES, CAREER } from './samples/career';
import { COMPANY_LED } from './samples/mandate';
import {
  FACES_SOUGHT, ME, NO_FACES, NO_PUBLIC_LIFE, OFFER, OFFER_CLASHING, OFFER_ON_CARD, PRIVATE_LIFE, PUBLIC_LIFE, publicIn, WITH_FACE,
} from './samples/publicLife';
import { soughtIn } from './samples/search';
import type { CompanyFacesView } from '../../src/engine/viewTypes';

vi.setConfig({ testTimeout: 30_000 });
const initial = useStore.getState();
beforeEach(() => {
  giveSize(400);
  history.replaceState(null, '');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useStore.setState(initial, true);
});

const text = (element: Element) => element.textContent!.replaceAll('\u00a0', ' ');
const all = () => text(document.body);
const dialog = () => screen.getAllByRole('dialog').at(-1)!;
const inside = () => within(dialog());
/** Nothing half said: no word left out of a sentence. */
const clean = () => expect(all()).not.toMatch(/[{}]|undefined|NaN|null\b/);

const LEADS: CareerView = { ...CAREER, posts: [{ companyId: 20, companyName: 'Alfa', kind: 'ceo', area: null, sinceIso: '2026-01-01', attention: 60, payM: 5_000_00, resign: null }] };
const NOTHING_LED: CareerView = { ...CAREER, posts: [] };
interface Setting { life?: PublicLifeView; faces?: CompanyFacesView; answers?: CommandResult[]; says?: Says[]; talks?: unknown[]; career?: CareerView; payer?: 'us' | 'them'; first?: number }

function game({ life, faces, answers, says = [], talks = [], career = NOTHING_LED, payer = 'them', first = OFFER.payM }: Setting = {}) {
  const client = fakeClient(answers), stage = publicIn(client.commands, life, faces);
  const table = tableIn(client.commands, { payM: first, sharesPermille: 0 }, says, { most: { payM: Math.floor(first * (payer === 'them' ? 1.35 : 1)), sharesPermille: 0 } }, payer);
  const company = { ...COMPANY_LED, row: { ...COMPANY_LED.row!, myStake: 0.6 }, governance: governance({ board: null, ceo: null }), position: position({ shares: 60_000 }), openMotions: [] };
  const known: Record<string, unknown> = {
    publicLife: stage.publicLife, companyFaces: stage.faces, popular: stage.popular, faces: [], talks, career, character: character({ id: ME.id }), rules: RULES, bargain: table.bargain, talksShut: table.talksShut, company, portfolio: [], candidates: CANDIDATES, news: { total: 0, rows: [] },
    sought: soughtIn([], FACES_SOUGHT),
  };
  return { ...client, known, reply: () => answerAll(client.asked, known) };
}
type Game = ReturnType<typeof game>;
async function page(setting?: Setting): Promise<Game> {
  const g = game(setting);
  render(<PublicLife />);
  await g.reply();
  return g;
}
async function company(setting?: Setting): Promise<Game> {
  const g = game({ payer: 'us', ...setting });
  render(<CompanyPage id={20} />);
  await g.reply();
  await g.reply();
  return g;
}
const press = async (g: Game, name: string | RegExp, where: { getByRole: typeof screen.getByRole } = screen) => {
  const button = where.getByRole('button', { name });
  button.focus();
  fireEvent.click(button);
  await g.reply();
};
const pick = async (g: Game, name: string | RegExp, where: { getByRole: typeof screen.getByRole } = screen) => {
  fireEvent.click(where.getByRole('radio', { name }));
  await g.reply();
};
const radio = (name: string | RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });

describe('how many people, in words', () => {
  test('exact while they are few, and round from ten thousand on', () => {
    const said = (n: number) => peopleText(n).replaceAll('\u00a0', ' ');
    expect([0, 1, 950, 6_400, 12_400, 148_000, 999_600, 1_000_000, 1_260_000, 12_400_000].map(said)).toEqual(['0', '1', '950', '6.400', '12 mila', '148 mila', '1 milione', '1 milione', '1,3 milioni', '12,4 milioni']);
  });
});

describe('a private life', () => {
  const life = PRIVATE_LIFE;

  test('one calm page: that it is fine so, and the one choice there is', async () => {
    await page({ life });
    expect(screen.getByRole('heading', { name: 'La tua è una vita riservata' })).toBeTruthy();
    expect(radio(/^Riservata/).checked).toBe(true);
    for (const what of ['offers', 'deals', 'popular', 'faces']) expect(screen.queryByTestId(`public-${what}`)).toBeNull();
    // What is as it is asks for nothing.
    expect(screen.queryByRole('button', { name: 'Comincia così' })).toBeNull();
    clean();
  });

  test('what each choice costs and leads to is read before, whoever sees to it; and it begins with one press', async () => {
    const g = await page({ life });
    const card = (name: RegExp) => text(radio(name).closest('label')!);
    expect(card(/^Normale/)).toContain('4 punti di attenzione');
    expect(card(/^Normale/)).toContain('Verso 2.500 follower, in una decina d’anni');
    expect(card(/^Molto presente/)).toContain('10 punti di attenzione');
    await pick(g, /^Normale/);
    await pick(g, /^Una persona pagata/);
    expect(card(/^Normale/)).toContain('1 punto di attenzione');
    expect(card(/^Normale/)).toContain('€ 500 al mese');
    // Not that it leaves them more: how much it takes, either way.
    expect(text(radio(/^Una persona pagata/).closest('label')!)).toContain('Ti prende 1 punto di attenzione invece di 4 punti.');
    expect(all()).toContain('Poi la presenza resta così per 6 mesi.');
    await press(g, 'Comincia così');
    expect(g.commands).toEqual([{ c: 'setProfile', presence: 'normal', care: 'paid' }]);
    expect(screen.getByRole('status').textContent).toContain('Il tuo profilo va avanti da sé');
    expect(screen.getByTestId('public-offers')).toBeTruthy();
    clean();
  });

  test('who begins from nothing reads how long it takes; and who has followers how many they are, that they fall, and what keeps them', async () => {
    await page({ life });
    expect(all()).toContain('la prima offerta di un’azienda arriva di solito nel terzo o nel quarto anno');
    cleanup();
    await page({ life: { ...life, followers: 37_000 } });
    expect(all()).toContain('Ti seguono 37 mila persone, e calano piano: se vuoi tenerle, scegli una presenza.');
    expect(all()).not.toContain('Se parti da zero');
    clean();
  });

  test('whoever leads a company may still pay somebody known for it, from here', async () => {
    const g = await page({ life, career: LEADS, payer: 'us' });
    expect(all()).toContain('Anche con una vita riservata');
    await press(g, 'Cerca un testimonial per Alfa');
    expect(screen.getByTestId('people-search')).toBeTruthy();
  });

  test('and with no company nothing is said of it', async () => {
    await page({ life });
    expect(all()).not.toContain('Anche con una vita riservata');
  });
});

describe('a public life', () => {
  test('how known they are, whether it goes up and why, and what there is to gain and to risk', async () => {
    await page();
    expect(screen.getByRole('heading', { name: 'Ti conosce molta gente' })).toBeTruthy();
    expect(all()).toContain('148 mila');
    expect(all()).toContain('9.000 in più da gennaio');
    expect(all()).toContain('La tua popolarità sale: guidi Alfa, che conoscono in molti, e ti fai vedere.');
    const now = text(screen.getByTestId('public-now'));
    expect(now).toContain('Viaggi Mirto ti offre € 1.900 al mese.');
    expect(now).toContain('Ti credono un po’ meno di prima.');
    clean();
  });

  test('where nothing moves it says so, and no sentence is left half', async () => {
    await page({ life: { ...PUBLIC_LIFE, moves: [], clients: null } });
    expect(within(screen.getByTestId('public-offers')).getByText('Viaggi Mirto')).toBeTruthy();
    expect(all()).toContain('La tua popolarità è stabile.');
    clean();
  });

  test('an offer: what it is, taken as it is', async () => {
    const g = await page();
    const offers = within(screen.getByTestId('public-offers'));
    expect(text(screen.getByTestId('public-offers'))).toContain('€ 1.900 al mese per un anno');
    await press(g, 'Accetta l’offerta di Viaggi Mirto', offers);
    // 26% of it is tax.
    expect(text(dialog())).toContain('€ 1.406');
    expect(text(dialog())).toContain('€ 22.800');
    expect(g.commands).toEqual([]);
    await press(g, 'Firma', inside());
    expect(g.commands).toEqual([{ c: 'signFace', companyId: 92, personId: 1, feeM: 1_900_00 }]);
    expect(screen.getByRole('status').textContent).toContain('Hai firmato con Viaggi Mirto.');
    expect(within(screen.getByTestId('public-deals')).getAllByRole('listitem')).toHaveLength(3);
  });

  test('to bargain one asks for more, and what is signed is what was agreed; the words are of a contract, not of a post', async () => {
    const g = await page({ says: ['halfway'] });
    await press(g, 'Tratta con Viaggi Mirto');
    expect(text(dialog())).toContain('Offre € 1.900 al mese.');
    fireEvent.change(inside().getByRole('textbox', { name: 'Compenso al mese' }), { target: { value: '2.200' } });
    await g.reply();
    await press(g, 'Fai la proposta', inside());
    expect(g.commands).toEqual([{ c: 'nameTerms', post: { kind: 'face', companyId: 92 }, personId: 1, payM: 2_200_00, sharesPermille: 0 }]);
    expect(text(dialog())).toContain('Viaggi Mirto ti viene incontro: € 2.050 al mese.');
    expect(text(dialog())).not.toMatch(/dirigente|posto/);
    await press(g, 'Accetta quello che offre', inside());
    expect(g.commands.at(-1)).toEqual({ c: 'signFace', companyId: 92, personId: 1, feeM: 2_050_00 });
  });

  test('of a company with a real name it is not said what whoever leads it is like', async () => {
    const why = { helps: [], hinders: ['character', 'skill'] } as const;
    for (const isReal of [false, true]) {
      const g = await page({ says: ['halfway'] }), bargain = g.known.bargain as (args: unknown[]) => object;
      g.known.bargain = (args: unknown[]) => ({ ...bargain(args), why });
      if (isReal) useStore.setState({ identities: { logos: { 92: null } } as never });
      await press(g, 'Tratta con Viaggi Mirto');
      await press(g, 'Fai la proposta', inside());
      expect(text(dialog()).includes('chi guida l’azienda tiene molto ai soldi')).toBe(!isReal);
      // Nor why it has said what it has: not even for what the player is like (R324).
      expect(text(dialog()).includes('non hai molta esperienza nel trattare')).toBe(!isReal);
      cleanup();
    }
  });

  test('refused, it is gone; and it is asked once', async () => {
    const g = await page();
    await press(g, 'Rifiuta l’offerta di Viaggi Mirto');
    await press(g, 'Rifiuta', inside());
    expect(g.commands).toEqual([{ c: 'leaveTalks', post: { kind: 'face', companyId: 92 }, personId: 1 }]);
    expect(text(screen.getByTestId('public-offers'))).toContain('Oggi non c’è nessuna offerta');
  });

  test('one that has come as a card of their life waits here too, and is answered here as there', async () => {
    const life = { ...PUBLIC_LIFE, offers: [OFFER_ON_CARD] }, open = () => page({ life });
    const g = await open();
    expect(text(screen.getByTestId('public-offers'))).not.toContain('Oggi non c’è nessuna offerta');
    expect(text(screen.getByTestId('public-now'))).toContain('Viaggi Mirto ti offre € 1.900 al mese.');
    await press(g, 'Accetta l’offerta di Viaggi Mirto');
    for (const what of ['Vuoi fare pubblicità a Viaggi Mirto?', '€ 22.800', '€ 1.406']) expect(text(dialog())).toContain(what);
    expect(g.commands).toEqual([]);
    await press(g, 'Firma', inside());
    expect(g.commands).toEqual([{ c: 'answerLife', cardId: 77, option: 2 }]);
    expect(within(screen.getByTestId('public-deals')).getAllByRole('listitem')).toHaveLength(3);
    cleanup();
    const no = await open();
    await press(no, 'Rifiuta l’offerta di Viaggi Mirto');
    await press(no, 'Rifiuta', inside());
    expect(no.commands).toEqual([{ c: 'answerLife', cardId: 77, option: 0 }]);
    expect(screen.getByRole('status').textContent).toContain('Hai rifiutato l’offerta di Viaggi Mirto.');
    cleanup();
    // To bargain it is put on the table, and the table is there at once.
    const talk = await open();
    await press(talk, 'Tratta con Viaggi Mirto');
    expect(talk.commands).toEqual([{ c: 'answerLife', cardId: 77, option: 1 }]);
    expect(text(dialog())).toContain('Offre € 1.900 al mese.');
    await press(talk, /^(Firma|Accetta quello che offre)$/, inside());
    expect(talk.commands.at(-1)).toEqual({ c: 'signFace', companyId: 92, personId: 1, feeM: 1_900_00 });
    clean();
  });

  test('gone in the meantime, it says so and opens nothing', async () => {
    const g = await page({ life: { ...PUBLIC_LIFE, offers: [OFFER_ON_CARD] }, answers: [{ ok: false, error: 'notFound' }] });
    await press(g, 'Tratta con Viaggi Mirto');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Questa offerta non c’è più.');
  });

  test('the cards of offers are answered by the same numbers, whichever it is, in games of before too', () => {
    for (const defs of [rawFittizioIt.lifeEvents, PUBLIC_CARDS_FOR_OLD_GAMES] as { needs: string[]; options: { always: { k: string; how?: string }[] }[] }[][]) {
      const offers = defs.filter(({ needs }) => needs.includes('offerWaits'));
      expect(offers.length).toBeGreaterThan(0);
      for (const { options } of offers) expect(options.map(({ always }) => always.find(({ k }) => k === 'face')?.how)).toEqual([undefined, 'talks', 'signs']);
    }
    expect(ANSWERS).toEqual({ refuse: 0, talk: 1, sign: 2 });
  });

  test('what was just done is said that day, and not years later', async () => {
    const g = await page();
    await press(g, 'Rifiuta l’offerta di Viaggi Mirto');
    await press(g, 'Rifiuta', inside());
    expect(all()).toContain('Hai rifiutato l’offerta');
    act(() => useStore.setState({ header: { ...useStore.getState().header, day: 99_999 } as never }));
    expect(all()).not.toContain('Hai rifiutato l’offerta');
  });

  test('where they are nearly as many as they will be it does not say that they are on the way', async () => {
    const g = await page({ life: { ...PUBLIC_LIFE, followers: 175_000 } });
    await press(g, 'Cambia');
    const card = (name: RegExp) => text(inside().getByRole('radio', { name }).closest('label')!);
    expect(card(/^Normale/)).toContain('Circa 180 mila follower, come oggi');
    expect(card(/^Molto presente/)).toContain('Verso 360 mila follower, in una decina d’anni');
  });

  test('a conflict with a company of theirs is read before anything is pressed, and again before it is signed', async () => {
    const g = await page({ life: { ...PUBLIC_LIFE, offers: [OFFER_CLASHING] } });
    const said = 'È dello stesso settore di Alfa, che è tua: ti crederebbero meno.';
    expect(text(screen.getByTestId('public-offers'))).toContain(said);
    expect(text(screen.getByTestId('public-now'))).toContain('Codice Aperto è del settore di una tua azienda');
    await press(g, 'Accetta l’offerta di Codice Aperto');
    expect(text(dialog())).toContain(said);
  });

  test('two offers take a line each, with their price, their day and a conflict; alone, one is told in full', async () => {
    await page({ life: { ...PUBLIC_LIFE, offers: [OFFER_CLASHING, OFFER] } });
    const [clashing, plain] = screen.getAllByTestId('public-offer').map(text);
    expect(clashing).toContain('Codice Aperto€ 2.600 al mesefino al 20 mar 2031Conflitto con Alfa, dello stesso settore.');
    expect(plain).toContain('Viaggi Mirto€ 1.900 al mesefino al 2 apr 2031');
    expect(screen.getByRole('button', { name: 'Accetta l’offerta di Viaggi Mirto' })).toBeTruthy();
    clean();
  });

  test('where a company of theirs pays less than was agreed it says how much it was, and why', async () => {
    await page({ life: { ...PUBLIC_LIFE, deals: [{ ...PUBLIC_LIFE.deals[0]!, feeM: 1_000_00, agreedM: 2_400_00 }] } });
    const deals = text(screen.getByTestId('public-deals'));
    expect(deals).toContain('€ 1.000 al mese');
    expect(deals).toContain('Erano € 2.400: oggi per l’azienda non vale di più.');
    clean();
  });

  test('a contract: what it has brought, whether it goes on, and to end it', async () => {
    const g = await page();
    const deals = within(screen.getByTestId('public-deals'));
    expect(text(screen.getByTestId('public-deals'))).toContain('Finora ti ha dato € 16.800');
    const renews = deals.getByRole<HTMLInputElement>('checkbox', { name: 'Rinnova il contratto con Sarvuna Moda quando finisce' });
    expect(renews.checked).toBe(false);
    fireEvent.click(renews);
    await g.reply();
    expect(g.commands).toEqual([{ c: 'keepFace', companyId: 90, personId: 1, renews: true }]);
    await press(g, 'Sciogli il contratto con Sarvuna Moda', deals);
    await press(g, 'Sciogli', inside());
    expect(g.commands.at(-1)).toEqual({ c: 'leaveFace', companyId: 90, personId: 1 });
    expect(deals.getAllByRole('listitem')).toHaveLength(1);
  });

  test('they may propose themself, to who would listen today, on the same terms and at the same table', async () => {
    const g = await page({ first: 1_700_00 });
    await press(g, 'Proponiti a un’azienda');
    await press(g, 'Proponiti a Onda Media', inside());
    expect(text(dialog())).toContain('Vuoi fare pubblicità a Onda Media?');
    await press(g, 'Firma', inside());
    expect(g.commands).toEqual([{ c: 'signFace', companyId: 94, personId: 1, feeM: 1_700_00 }]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('the profile is one line, changed in a window; right after a change only who sees to it can be', async () => {
    const g = await page({ life: { ...PUBLIC_LIFE, changesIso: '2031-08-14' } });
    expect(text(screen.getByTestId('public-profile'))).toContain('Lo curi tu: 4 punti di attenzione.');
    await press(g, 'Cambia');
    expect(inside().getByRole<HTMLInputElement>('radio', { name: /^Molto presente/ }).disabled).toBe(true);
    expect(text(dialog())).toContain('La presenza potrai cambiarla dal 14 ago 2031.');
    await pick(g, /^Una persona pagata/, inside());
    await press(g, 'Da oggi è così', inside());
    expect(g.commands).toEqual([{ c: 'setProfile', presence: 'normal', care: 'paid' }]);
    expect(text(screen.getByTestId('public-profile'))).toContain('Lo cura una persona pagata: € 500 al mese, 1 punto di attenzione.');
  });

  test('a refusal is said in words, and the window stays', async () => {
    const g = await page({ answers: [{ ok: false, error: 'noInterest' }] });
    await press(g, 'Accetta l’offerta di Viaggi Mirto');
    await press(g, 'Firma', inside());
    expect(inside().getByRole('alert').textContent).toBe('In questo momento non c’è un’offerta.');
  });

  test('the best known: the first few beside the rest, and all of them with their place', async () => {
    const g = await page();
    expect(within(screen.getByTestId('public-popular')).getAllByRole('listitem').length).toBeGreaterThanOrEqual(5);
    await press(g, 'I più popolari');
    expect(screen.getAllByTestId('popular')[0]!.textContent).toContain('Livia Serra');
    expect(text(screen.getAllByTestId('popular')[0]!)).toContain('12,4 milioni');
    clean();
  });

  test('nobody knows them, and nobody offers: said plainly', async () => {
    await page({ life: { ...PUBLIC_LIFE, popularity: 0, followers: 0, years: [], deals: [], earned: 0, belief: 'high', offers: [], listening: [], moves: [], clients: null } });
    expect(all()).toContain('Ti conosce solo chi lavora con te');
    expect(text(screen.getByTestId('public-now'))).toContain('Oggi niente. Le aziende si fanno avanti circa una volta l’anno.');

    expect(text(screen.getByTestId('public-now'))).toContain('Quasi niente: per ora ci metti solo 4 punti di attenzione.');
    clean();
  });

  test('until the first offer it says that it takes years, to who begins from nothing; not to who is known already', async () => {
    const nobody = { ...PUBLIC_LIFE, followers: 0, years: [], deals: [], earned: 0, offers: [], listening: [], moves: [], clients: null, hasHadOffers: false };
    for (const [popularity, says] of [[0, 'Per ora niente, ed è normale: chi parte da zero riceve la prima offerta di solito nel terzo o nel quarto anno. Intanto non devi fare nulla.'], [3, 'Per ora niente: nessuna azienda si è ancora fatta avanti.']] as const) {
      await page({ life: { ...nobody, popularity } });
      expect(text(screen.getByTestId('public-now'))).toContain(says);
      cleanup();
    }
  });
});

describe('what the news say of it', () => {
  const NEWS = { id: 1, day: 1, dateIso: '2031-03-04', companyId: 92, companyName: 'Viaggi Mirto', personId: null, personName: null, acquirer: null, founders: [], marks: [] };
  const line = (kind: NewsKind, data: NewsView['data']) => {
    fakeClient();
    const { container } = render(<NewsLine news={{ ...NEWS, kind, data } as unknown as NewsView} />), said = text(container);
    cleanup();
    return said;
  };
  test('who has signed with whom, and that it is over; and how popular who is played has become', () => {
    expect(line('faceSigned', { name: 'Livia Serra', feeM: 9_000_00 })).toContain('Livia Serra fa ora pubblicità a Viaggi Mirto, per € 9.000 al mese.');
    // Of the contracts of others nobody knows the price.
    expect(line('faceSigned', { name: 'Livia Serra' })).toContain('Livia Serra fa ora pubblicità a Viaggi Mirto.');
    expect(line('faceCut', { name: 'Livia Serra', feeM: 4_000_00 })).toContain('Viaggi Mirto paga € 4.000 al mese a Livia Serra per la pubblicità, meno di quanto deciso');
    expect(line('faceCut', { name: 'Livia Serra', feeM: 0 })).toContain('Viaggi Mirto per ora non paga Livia Serra per la pubblicità');
    expect(line('faceOver', { name: 'Livia Serra', how: 'over' })).toContain('È finito il contratto: Livia Serra non fa più pubblicità a Viaggi Mirto.');
    expect(line('popularityChanged', { stars: 2.5, way: 'up' })).toContain('La tua popolarità sale: 2,5 stelle su 5.');
    expect(line('popularityChanged', { stars: 0, way: 'down' })).toContain('La tua popolarità scende: nessuna stella.');
  });
});

describe('where there is none', () => {
  const nav = async (life: PublicLifeView) => {
    const g = game({ life });
    useStore.setState({ hasPlayer: true, header: useStore.getState().header });
    render(<SideNav />);
    await g.reply();
  };
  test('the menu has no such page in a game that has nothing to say of it, and has it in the others', async () => {
    await nav(NO_PUBLIC_LIFE);
    expect(screen.queryByRole('link', { name: 'Vita pubblica' })).toBeNull();
    cleanup();
    useStore.setState(initial, true);
    await nav(PRIVATE_LIFE);
    expect(screen.getByRole('link', { name: 'Vita pubblica' })).toBeTruthy();
  });

  test('to who goes on with a game of before it is said once that there is a page more; in a new one never', async () => {
    const notices = async (life: PublicLifeView) => { cleanup(); useStore.setState({ ...initial, screen: 'overview' }, true); const g = game({ life }); render(<Notices />); await g.reply(); await g.reply(); };
    const notice = () => screen.queryByTestId('added-notice'), old = { ...PRIVATE_LIFE, isAdded: true as const };
    localStorage.clear();
    forgetRemembered();
    await notices(PRIVATE_LIFE);
    expect(notice()).toBeNull();
    await notices(old);
    expect(text(notice()!)).toContain('Se non fai niente, giochi come prima.');
    // Over nothing that is being done elsewhere.
    act(() => useStore.getState().go('decisions'));
    expect(notice()).toBeNull();
    act(() => useStore.getState().go('overview'));
    fireEvent.click(within(notice()!).getByRole('button', { name: 'Chiudi' }));
    expect(notice()).toBeNull();
    await notices(old);
    expect(notice()).toBeNull();
    localStorage.clear();
    forgetRemembered();
  });

  test('the page of a company says nothing of it, and asks nothing', async () => {
    const g = await company({ life: NO_PUBLIC_LIFE });
    expect(screen.queryByTestId('company-faces')).toBeNull();
    expect(all()).not.toContain('testimonial');
    expect(g.asked.some(({ q }) => q === 'companyFaces')).toBe(false);
  });
});

describe('somebody known for a company of the player', () => {
  const panel = () => within(screen.getByTestId('company-faces'));
  const search = async (g: Game) => { await press(g, 'Cerca un testimonial'); await g.reply(); };
  const rows = () => within(screen.getByTestId('people-search')).getAllByTestId('sought');

  test('looked for in the window of the search: how known, how they suit, what they would bring and ask', async () => {
    const g = await company();
    await search(g);
    const sent = () => (g.known.sought as never, screen.getByTestId('people-search'));
    expect(text(sent())).toContain('3 persone direbbero di sì');
    const venosta = rows().find((row) => row.textContent!.includes('Carla Venosta'))!;
    for (const what of ['6,2 milioni', 'Va bene per il settore', 'fra il 2% e il 6%', 'guadagno: circa € 10.000 al mese', '€ 21.000 al mese', 'Direbbe di sì.']) expect(text(venosta)).toContain(what);
    expect(text(sent())).not.toMatch(/verrebbe|Verrebbe|Capacità/);
    clean();
  });

  test('of somebody with a real name it is not said what people think of them', async () => {
    const g = await company();
    // No look: it is not the game that made them up.
    g.known.faces = ([ids]: unknown[]) => (ids as number[]).map((id) => [id, id === 803 ? null : {}, 'f', 0, null]);
    useStore.setState({ faces: new Map() });
    await search(g);
    await g.reply();
    const of = (name: string) => text(rows().find((row) => row.textContent!.includes(name))!);
    expect(of('Carla Venosta')).toContain('Va bene per il settore');
    expect(of('Carla Venosta')).not.toContain('fiducia');
    expect(of('Tito Marangoni')).toContain('Ispira molta fiducia');
  });

  test('of who says no one reads why, and has nobody to choose', async () => {
    const g = await company();
    await search(g);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Solo chi direbbe di sì' }));
    await g.reply();
    const [serra, mori] = ['Livia Serra', 'Rita Mori'].map((name) => rows().find((row) => row.textContent!.includes(name))!);
    expect(text(serra!)).toContain('Direbbe di no: lavora per un’azienda dello stesso settore.');
    expect(text(mori!)).toContain('non ha una buona opinione di te');
    expect(within(serra!).queryByRole('button', { name: /^Scegli/ })).toBeNull();
  });

  test('before it is signed: what it costs in a year, and what it may bring; then it is on the page', async () => {
    const g = await company({ first: 21_000_00 });
    await search(g);
    await press(g, 'Scegli Carla Venosta');
    expect(text(dialog())).toContain('€ 252.000');
    expect(text(dialog())).toContain('fra il 2% e il 6%');
    // Not only what it would sell: what is left of it, and that it costs more.
    expect(text(dialog())).toContain('Di guadagno, più o meno€ 60.000 – € 180.000');
    expect(text(dialog())).toContain('Sono stime, non promesse.');
    expect(text(dialog())).toContain('l’azienda ci rimetterebbe');
    await press(g, 'Firma', inside());
    expect(g.commands).toEqual([{ c: 'signFace', companyId: 20, personId: 803, feeM: 21_000_00 }]);
    expect(screen.queryByTestId('people-search')).toBeNull();
    expect(text(screen.getByTestId('company-faces'))).toContain('Carla Venosta');
    clean();
  });

  test('for as much as it would be left with there is no warning; and to one that sells nothing yet it is said that they bring nothing', async () => {
    const g = await company({ first: 7_000_00 });
    g.known.sought = soughtIn([], FACES_SOUGHT.map((one) => (one.person.id === 806 ? { ...one, face: { ...one.face!, left: { low: 60_000_00, high: 100_000_00 } } } : one)));
    await search(g);
    await press(g, 'Scegli Ugo Berti');
    expect(text(dialog())).not.toContain('ci rimetterebbe');
    cleanup();
    const idea = await company({ first: 7_000_00, faces: { ...NO_FACES, sells: 'good', isUnsold: true } }), nothing = { low: 0, high: 0 };
    expect(text(screen.getByTestId('company-faces'))).toContain('Non vende ancora niente: per ora una persona nota non le porta clienti.');
    idea.known.sought = soughtIn([], FACES_SOUGHT.map((one) => ({ ...one, face: { ...one.face!, more: nothing, left: nothing } })));
    await search(idea);
    expect(text(screen.getByTestId('people-search'))).toContain('niente');
    expect(text(screen.getByTestId('people-search'))).not.toContain('0%');
    await press(idea, 'Scegli Ugo Berti');
    expect(text(dialog())).toContain('Vendite in più in un annoniente');
    expect(text(dialog())).toContain('ci rimetterebbe');
    clean();
  });

  test('to bargain the player names less, and the reasons are those of a contract', async () => {
    const g = await company({ first: 21_000_00, says: ['yes'] });
    await search(g);
    await press(g, 'Scegli Carla Venosta');
    await press(g, 'Tratta con Carla Venosta', inside());
    fireEvent.change(inside().getByRole('textbox', { name: 'Compenso al mese' }), { target: { value: '19.000' } });
    await g.reply();
    await press(g, 'Fai la proposta', inside());
    expect(text(dialog())).toContain('Carla Venosta accetta: € 19.000 al mese.');
    expect(text(dialog())).not.toContain('dirigente');
    await press(g, 'Firma', inside());
    expect(g.commands.at(-1)).toEqual({ c: 'signFace', companyId: 20, personId: 803, feeM: 19_000_00 });
  });

  test('a private player looks for one there too: one line and the button, after all that the company is led by, and nothing of themself', async () => {
    const g = await company({ life: PRIVATE_LIFE });
    const here = screen.getByTestId('company-faces');
    expect(within(here).getAllByRole('button').map((one) => one.textContent)).toEqual(['Cerca un testimonial']);
    const others = [...here.parentElement!.children];
    expect(others.indexOf(here)).toBe(others.length - 1);
    expect(others.length).toBeGreaterThan(2);
    await search(g);
    expect(rows().length).toBeGreaterThan(0);
  });

  test('the window asks for a face, for that company', async () => {
    const g = await company();
    const asked: SoughtQuery[] = [], answer = g.known.sought as (args: unknown[]) => unknown;
    g.known.sought = (args: unknown[]) => { asked.push(args[0] as SoughtQuery); return answer(args); };
    await search(g);
    expect(asked[0]).toMatchObject({ post: { kind: 'face', companyId: 20 }, sort: 'ability' });
  });

  test('one that is there: what it brings and has had, to go on or to end', async () => {
    const g = await company({ faces: WITH_FACE });
    expect(text(screen.getByTestId('company-faces'))).toContain('1 su 3');
    expect(text(screen.getByTestId('company-faces'))).toContain('Porta fra l’1,5% e il 4% di vendite in più');
    fireEvent.click(panel().getByRole('checkbox', { name: 'Rinnova il contratto con Tito Marangoni quando finisce' }));
    await g.reply();
    await press(g, 'Sciogli il contratto con Tito Marangoni', panel());
    await press(g, 'Sciogli', inside());
    expect(g.commands).toEqual([{ c: 'keepFace', companyId: 20, personId: 804, renews: true }, { c: 'leaveFace', companyId: 20, personId: 804 }]);
    clean();
  });

  test('the player as the face of it is spoken to, not of; and what is free is not € 0', async () => {
    const mine = { ...WITH_FACE.deals[0]!, person: ME, feeM: 0, paid: 0 }, g = await company({ faces: { ...WITH_FACE, own: null, deals: [mine] } }), here = () => text(screen.getByTestId('company-faces'));
    expect(here()).toContain('Gratis, fino al');
    expect(here()).toContain('Porti fra l’1,5% e il 4% di vendite in più.');
    expect(here()).not.toMatch(/€ 0|Non ha/);
    await press(g, 'Sciogli il contratto con Alfa', panel());
    expect(text(dialog())).toContain('Smetti di fare pubblicità ad Alfa?');
    expect(text(dialog())).not.toMatch(new RegExp(`${ME.name}|smette di pagar`));
    cleanup();
    const paid = await company({ faces: { ...WITH_FACE, own: null, deals: [{ ...mine, feeM: 200_00, paid: 400_00 }] } });
    expect(here()).toContain('Finora hai avuto € 400.');
    await press(paid, 'Sciogli il contratto con Alfa', panel());
    expect(text(dialog())).toContain('l’azienda smette di pagarti');
    expect(text(dialog())).toContain('Quello che hai già avuto resta tuo.');
    clean();
  });

  test('where it sells nothing to the public it is said before anybody is looked for', async () => {
    await company({ faces: { ...NO_FACES, sells: 'little' } });
    expect(text(screen.getByTestId('company-faces'))).toContain('Questa azienda non vende al pubblico');
  });

  test('why no more can be looked for is said, and the button is off', async () => {
    await company({ faces: { ...WITH_FACE, block: 'facesFull', own: null } });
    expect(panel().getByRole<HTMLButtonElement>('button', { name: 'Cerca un testimonial' }).disabled).toBe(true);
    expect(text(screen.getByTestId('company-faces'))).toContain('Questa azienda ha già tutti i testimonial che può avere.');
  });

  test('the player themself: for nothing at once, or for at most the half of another; and then the others vote', async () => {
    const g = await company();
    await press(g, 'Fai tu la pubblicità');
    const pay = () => inside().getByRole('textbox', { name: 'Compenso al mese' });
    expect(inside().getByRole<HTMLInputElement>('radio', { name: 'Gratis' }).checked).toBe(true);
    await pick(g, /^Fatti pagare/, inside());
    await pick(g, 'Gratis', inside());
    expect(text(dialog())).not.toContain('decidono gli altri soci');
    await pick(g, /^Fatti pagare/, inside());
    fireEvent.change(pay(), { target: { value: '1.000' } });
    await g.reply();
    expect(text(dialog())).toContain('Puoi chiedere al massimo € 900 al mese.');
    expect(inside().getByRole<HTMLButtonElement>('button', { name: 'Firma' }).disabled).toBe(true);
    fireEvent.change(pay(), { target: { value: '800' } });
    await g.reply();
    expect(text(dialog())).toContain('decidono gli altri soci');
    await press(g, 'Firma', inside());
    expect(g.commands).toEqual([{ c: 'signFace', companyId: 20, personId: 1, feeM: 800_00 }]);
  });

  test('time and keyboard: Escape leaves the window, and the button that opened it has the focus again', async () => {
    const g = await company();
    await search(g);
    fireEvent.keyDown(screen.getByTestId('people-search'), { key: 'Escape' });
    await act(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
    await g.reply();
    expect(document.activeElement?.textContent).toBe('Cerca un testimonial');
  });
});
