// @vitest-environment jsdom
/** The page «Vita pubblica», and whoever lends their face to a company of the player's; on samples (samples/publicLife.ts). */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { CommandResult, NewsKind } from '../../src/engine/types';
import type { CareerView, CompanySaidView, NewsView, TalkView, PublicLifeView, SoughtQuery } from '../../src/engine/viewTypes';
import { NewsList } from '../../src/ui/components/NewsList';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { SideNav } from '../../src/ui/components/SideNav';
import { ANSWERS } from '../../src/ui/components/publicLife/offerCards';
import { Notices } from '../../src/ui/components/Notices';
import { forgetRemembered } from '../../src/ui/useRemembered';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { peopleText } from '../../src/i18n/publicPage';
import { CompanyPage } from '../../src/ui/screens/CompanyPage';
import { NewsScreen } from '../../src/ui/screens/NewsScreen';
import { PublicLife } from '../../src/ui/screens/PublicLife';
import { answerText } from '../../src/ui/components/publicLife/said';
import { useStore } from '../../src/ui/store';
import { answerAll, character, fakeClient, giveSize, governance, position, RULES } from './helpers';
import { tableIn } from './samples/bargain';
import type { Says } from './samples/bargain';
import { CANDIDATES, CAREER } from './samples/career';
import { LIFE_CARD_SAID } from './samples/life';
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

  test('before one is ended it is said that the shares of the company may not be traded yet, where the player knows something; and nothing where there is nothing', async () => {
    const [first, second] = PUBLIC_LIFE.deals, trades = { block: { why: 'talk', left: true, dayIso: '2031-04-01', dayIs: 'exact' }, open: null } as const;
    const g = await page({ life: { ...PUBLIC_LIFE, deals: [{ ...first!, trades }, second!] } }), deals = within(screen.getByTestId('public-deals'));
    await press(g, 'Sciogli il contratto con Sarvuna Moda', deals);
    expect(text(dialog())).toContain('Quello che hai già ricevuto resta tuo. Per qualche mese non potrete riparlarne. Si parla di te, e l’azienda ne perde clienti: non potrai comprare o vendere le sue azioni fino ai prossimi conti trimestrali. Potrai farlo dal 1 apr 2031.');
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    await press(g, 'Sciogli il contratto con Fornace Lieta', deals);
    expect(text(dialog())).not.toContain('le sue azioni');
  });

  test('once there is nothing left to propose, no «Tratta» is offered: it is taken, or turned down', async () => {
    const g = game(), offer = PUBLIC_LIFE.offers[0]!, of = { post: { kind: 'face', companyId: offer.companyId }, companyName: offer.companyName, person: { id: ME.id, name: 'Anna Bruni', fameStars: 1 }, theirs: { payM: offer.payM, sharesPermille: 0 }, mine: null, untilIso: '2031-04-30' };
    for (const [roundsLeft, has] of [[1, true], [0, false]] as const) {
      Object.assign(g.known, { talks: [{ ...of, roundsLeft }] });
      render(<PublicLife />);
      for (let i = 0; i < 3; i++) await g.reply();
      const offers = within(screen.getByTestId('public-offers')), named = (what: string) => offers.queryByRole('button', { name: new RegExp(`^${what}.*${offer.companyName}`) }) !== null;
      expect([named('Tratta'), named('Accetta'), named('Rifiuta')]).toEqual([has, true, true]);
      cleanup();
    }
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
    expect(text(screen.getByTestId('public-now'))).toContain('Oggi niente. Le aziende si fanno avanti una volta ogni anno o due.');

    expect(text(screen.getByTestId('public-now'))).toContain('Quasi niente: per ora ci metti solo 4 punti di attenzione.');
    clean();
  });

  test('until the first offer it says that it takes years, to who begins from nothing; not to who is known already; and that is said beside what they have by then', async () => {
    const nobody = { ...PUBLIC_LIFE, followers: 0, years: [], deals: [], earned: 0, offers: [], listening: [], moves: [], clients: null, hasHadOffers: false }, doors = 'Chi cerchi per un posto ti ascolta un po’ più volentieri. ';
    for (const [popularity, says] of [
      [0, 'Per ora niente, ed è normale: chi parte da zero riceve la prima offerta di solito nel terzo o nel quarto anno. Intanto non devi fare nulla.'],
      [1.5, `${doors}Nessuna azienda si è ancora fatta avanti, ed è normale: chi parte da zero riceve la prima offerta di solito nel terzo o nel quarto anno.`], [3, `${doors}Nessuna azienda si è ancora fatta avanti.`],
    ] as const) {
      await page({ life: { ...nobody, popularity } });
      expect(text(screen.getByTestId('public-now'))).toContain(says);
      cleanup();
    }
    await page({ life: { ...nobody, popularity: 3, hasHadOffers: true } });
    expect(text(screen.getByTestId('public-now'))).toContain(`${doors}Oggi non ci sono offerte: arrivano una volta ogni anno o due.`);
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
    expect(line('publicTalk', { fact: 'bankruptcy', name: 'Alfa' })).toContain('Si parla del fallimento di Alfa, che guidavi tu.');
    expect(line('publicTalk', { fact: 'feud', name: 'Marini', beyond: 1 })).toContain('la famiglia Marini. E si racconta anche di più di quello che è successo.');
    expect(line('publicAnswer', { how: 'denies', went: 'bad' })).toContain('Hai negato, e se ne parla il doppio.');
    expect(line('faceCut', { name: 'Livia Serra', feeM: 0 })).toContain('Viaggi Mirto per ora non paga Livia Serra per la pubblicità');
    expect(line('faceOver', { name: 'Livia Serra', how: 'over' })).toContain('È finito il contratto: Livia Serra non fa più pubblicità a Viaggi Mirto.');
    expect(line('popularityChanged', { stars: 2.5, way: 'up' })).toContain('La tua popolarità sale: 2,5 stelle su 5.');
    expect(line('popularityChanged', { stars: 0, way: 'down' })).toContain('La tua popolarità scende: nessuna stella.');
  });
});

describe('what they say of the others', () => {
  const PERSON = { personId: 412, personName: 'Ada Riva' };
  const line = (id: number, kind: NewsKind, data: NewsView['data'], more = {}) => {
    fakeClient();
    const { container } = render(<NewsLine news={{ id, dateIso: '2031-03-01', kind, companyId: 92, companyName: 'Viaggi Mirto', ...PERSON, acquirer: null, founders: [], marks: [], data, ...more } as unknown as NewsView} />), said = text(container);
    cleanup();
    return said;
  };
  test('what has happened, of whom and where, in one of two ways that are always the same for the same entry; as of the rest of the world, and never as of who is played', () => {
    const facts = { bankruptcy: { name: 'Viaggi Mirto' }, feud: { name: 'Marini' }, badChoice: { name: 'Viaggi Mirto', def: 'scioperoInVista' }, fallingSales: { name: 'Viaggi Mirto' } };
    const all = Object.entries(facts).flatMap(([fact, data]) => [-7_881_299_347_898_755, -7_881_299_347_898_756].map((id) => { const said = line(id, 'publicTalk', { fact, who: 'Ada Riva', ...data }); expect(line(id - 2, 'publicTalk', { fact, who: 'Ada Riva', ...data })).toBe(said); return [fact, said] as const; }));
    expect(new Set(all.map(([, said]) => said)).size).toBe(8);
    for (const [fact, said] of all) {
      expect(said).toContain('Ada Riva');
      expect(said).toContain(fact === 'feud' ? 'la famiglia Marini' : 'Viaggi Mirto');
      expect(said).not.toMatch(/[{}]|undefined|guidavi|\btu\b/);
      expect(said.length).toBeLessThanOrEqual(150);
    }
    expect(line(1, 'publicTalk', { fact: 'badChoice', who: 'Ada Riva', name: 'Viaggi Mirto', def: 'mai scritto' })).toContain('per come è finito un imprevisto');
    // Who is no longer remembered is still called by their name, and not by that of the company.
    expect(line(2, 'publicTalk', { fact: 'fallingSales', who: 'Ada Riva', name: 'Viaggi Mirto' }, { personId: null, personName: null })).toContain('Ada Riva');
  });
  test('of a face of a company of the player’s, also what it may cost them', () => {
    const facts = { bankruptcy: ['Forno Alba', 'è fallita'], feud: ['Marini', 'in lite'], badChoice: ['Forno Alba', 'finita male'], fallingSales: ['Forno Alba', 'vendite'] } as const;
    for (const [fact, [name, why]] of Object.entries(facts)) {
      const said = line(2, 'publicTalk', { fact, who: 'Ada Riva', name, ...(fact !== 'feud' && { company: name }), ...(fact === 'badChoice' && { def: 'scioperoInVista' }), face: 1 });
      expect(said).toContain('Critiche ad Ada Riva, che fa pubblicità a Viaggi Mirto: ');
      expect(said).toContain(name);
      expect(said).toContain(why);
      expect(said).not.toMatch(/[{}]|undefined/);
    }
    // In a list of one line each, what it means comes before why.
    fakeClient();
    const { container } = render(<NewsLine isBrief news={{ id: 1, dateIso: '2031-03-04', companyId: 92, companyName: 'Viaggi Mirto', personId: 640, personName: 'Ada Riva', acquirer: null, founders: [], concernsPlayer: true, kind: 'publicTalk', data: { fact: 'feud', who: 'Ada Riva', name: 'Marini', face: 1 } } as unknown as NewsView} />);
    expect(text(container)).toContain('Critiche ad Ada Riva, che fa pubblicità a Viaggi Mirto: può perdere clienti.');
  });
  test('a prize, with what it is for', () => {
    expect([1, 2, -1, -2].map((id) => line(id, 'publicPrize', { name: 'Ada Riva' })).every((said) => said.includes('Ada Riva') && said.includes('Viaggi Mirto') && said.includes('premio'))).toBe(true);
  });
});

describe('what is said of the player', () => {
  const WHAT = LIFE_CARD_SAID.fact!, what = { kind: WHAT.kind, name: WHAT.name, companyName: WHAT.companyName!, about: WHAT.about!, isBeyond: true as const };
  const WAITS: TalkView = { what, sinceIso: '2030-03-01', cardId: LIFE_CARD_SAID.id, answered: null, companies: [] };
  const OVER: TalkView = { what, sinceIso: '2030-03-01', cardId: null, answered: { how: 'explains', went: 'bad', dateIso: '2030-03-04', lost: 13_500, ended: [] }, companies: [{ id: 20, name: 'Alfa', lostM: 0.0034, untilIso: '2030-10-01' }] };
  const talked = async (talk: TalkView, life = PUBLIC_LIFE) => {
    const g = game({ life: { ...life, talk } });
    g.known.decisions = { life: [LIFE_CARD_SAID] };
    render(<PublicLife />);
    await g.reply();
    await g.reply();
    return g;
  };
  const band = () => within(screen.getByTestId('public-talk'));

  test('no box, and no word of it, while nothing is said', async () => {
    await page();
    expect(screen.queryByTestId('public-talk')).toBeNull();
    expect(all()).not.toMatch(/si dice di te|si è detto/);
  });

  test('what it is, whether it is true, what silence takes, and the one answer, given from there', async () => {
    const g = await talked(WAITS), said = text(screen.getByTestId('public-talk'));
    for (const one of ['Che cosa si dice di te', 'dal 1 mar 2030', 'Si parla di Ugo Prati, che ha perso il posto in Alfa quando guidavi tu.', 'ma si racconta anche di più', 'Se non rispondi ti costa circa 11 mila follower', 'Rispondi entro il 15 mar 2030. Se non rispondi: «Tieni per te quello che ne pensi».']) expect(said).toContain(one);
    expect(band().getByRole('link', { name: 'Ugo Prati' })).toBeTruthy();
    expect(band().getAllByRole('button')).toHaveLength(4);
    expect(text(screen.getByTestId('public-now'))).toContain('Si parla di te');
    await press(g, /^Nega tutto\. /, band());
    expect(g.commands).toEqual([]);
    expect(text(dialog())).toContain('Non ti costa niente se va bene, il doppio se va male.');
    await press(g, 'Conferma', inside());
    expect(g.commands).toEqual([{ c: 'answerLife', cardId: LIFE_CARD_SAID.id, option: 3 }]);
    clean();
  });

  test('once answered: how it went, what it has cost, and what it still costs and until when', async () => {
    await talked(OVER);
    const said = text(screen.getByTestId('public-talk'));
    for (const one of ['Che cosa si è detto di te', 'Hai spiegato come sono andate le cose, e non è servito.', 'Ti è costato circa 14 mila follower.', 'Alfa vende circa lo 0,3% in meno ogni mese, fino al 1 ott 2030.', 'I clienti persi così non tornano da soli.']) expect(said).toContain(one);
    expect(band().queryByRole('button')).toBeNull();
    clean();
  });

  test('beside it, who loses customers is called by name, and contracts are spoken of only where there are any', async () => {
    const risk = () => text(screen.getByTestId('public-now'));
    await talked(OVER);
    expect(risk()).toContain('Si è parlato di te, e Alfa perde clienti.');
    cleanup();
    await talked({ ...OVER, companies: [...OVER.companies, { ...OVER.companies[0]!, id: 21, name: 'Onda Media' }] });
    expect(risk()).toContain('Si è parlato di te, e perdono clienti Alfa e Onda Media.');
    for (const [deals, says] of [[PUBLIC_LIFE.deals, 'Ogni altro contratto pesa.'], [[], 'Con il tempo la fiducia torna.']] as const) {
      cleanup();
      await page({ life: { ...PUBLIC_LIFE, talk: null, offers: [], belief: 'fair', deals: [...deals] } });
      expect(risk()).toContain(`Ti credono un po’ meno di prima. ${says}`);
      expect(risk().includes('contratto pesa')).toBe(deals.length > 0);
    }
  });

  test('a contract that has ended for the answer is told there; of a company with a real name only that it is over', async () => {
    const answered = { ...OVER.answered!, ended: [{ id: 20, name: 'Alfa' }, { id: 21, name: 'Onda Media', isReal: true as const }] };
    await talked({ ...OVER, answered, companies: [] });
    expect(text(screen.getByTestId('public-talk'))).toContain('Alfa ha sciolto il contratto con te.Il contratto con Onda Media è finito.');
    expect(band().getByRole('link', { name: 'Onda Media' })).toBeTruthy();
  });

  test('who has turned private is still told of it, above the one choice they have', async () => {
    await talked(WAITS, PRIVATE_LIFE);
    expect(band().getAllByRole('button')).toHaveLength(4);
    expect(screen.getByRole('heading', { name: 'La tua è una vita riservata' })).toBeTruthy();
  });
});

describe('what is said that weighs on a company of the player', () => {
  const of = { id: 804, name: 'Tito Marangoni', fameStars: 3 };
  const FACE: CompanySaidView = { who: of, sinceIso: '2031-03-01', loss: { lostM: 0.01, untilIso: '2031-10-01' }, isThere: true, tradesIso: '2031-04-01', told: { fact: 'fallingSales', who: of.name, name: 'Officine Marangoni', company: 'Officine Marangoni', face: 1 } };
  const banner = () => within(screen.getByTestId('company-said'));

  test('no line of it while nothing is said', async () => {
    await company({ faces: WITH_FACE });
    expect(screen.queryByTestId('company-said')).toBeNull();
  });

  test('of a face: why, what it loses, why its shares are not traded, and the contract ended from there', async () => {
    const g = await company({ faces: { ...WITH_FACE, said: [FACE] } }), said = text(screen.getByTestId('company-said'));
    expect(said).toContain('Critiche a Tito Marangoni, che fa pubblicità a Alfa'.replace('a Alfa', 'ad Alfa'));
    expect(said).toContain('le vendite di Officine Marangoni scendono da un anno. Per questo Alfa vende circa l’1% in meno ogni mese, fino al 1 ott 2031.');
    expect(said).toContain('fino al 1 apr 2031 non puoi comprare o vendere le sue azioni');
    await press(g, 'Sciogli il contratto con Tito Marangoni', banner());
    // That it brings nobody back is read before.
    expect(text(dialog())).toContain('Sciogliere non ferma questa perdita: dura lo stesso fino al 1 ott 2031. I clienti già persi non tornano.');
    await press(g, 'Sciogli', inside());
    expect(g.commands).toEqual([{ c: 'leaveFace', companyId: 20, personId: 804 }]);
    clean();
  });

  test('of a face who is there no more nothing is left to do, and it is still told', async () => {
    await company({ faces: { ...NO_FACES, said: [{ ...FACE, isThere: false }] } });
    expect(text(screen.getByTestId('company-said'))).toContain('Il contratto è finito.');
    expect(banner().queryByRole('button')).toBeNull();
  });

  test('of who was played before the player: what it loses, and nothing to answer', async () => {
    await company({ faces: { ...NO_FACES, said: [{ who: null, isBefore: true, sinceIso: '2031-04-01', loss: { lostM: 0.01, untilIso: '2031-10-01' }, isThere: false, tradesIso: '2031-04-01' }] } });
    const said = text(screen.getByTestId('company-said'));
    expect(said).toContain('Si è parlato di chi c’era prima di te, e Alfa perde clienti: vende circa l’1% in meno ogni mese, fino al 1 ott 2031.');
    expect(said).toContain('fino al 1 apr 2031 non puoi comprare o vendere le sue azioni');
    expect(banner().queryByRole('link', { name: 'Vai a «Vita pubblica»' })).toBeNull();
    clean();
  });

  test('of the player, the way to where it is answered', async () => {
    const mine: CompanySaidView = { who: null, sinceIso: '2031-03-01', loss: null, isThere: true, tradesIso: null, waits: true };
    await company({ faces: { ...NO_FACES, said: [mine] } });
    expect(text(screen.getByTestId('company-said'))).toContain('Si parla di te: Alfa può perdere clienti. Dipende da che cosa rispondi. Finché non rispondi non puoi comprare o vendere le sue azioni.');
    expect(banner().getByRole('link', { name: 'Vai a «Vita pubblica»' })).toBeTruthy();
  });

  test('what those people know bring today, beside each contract', async () => {
    await company({ faces: { ...WITH_FACE, drawn: 0.034 } });
    expect(text(screen.getByTestId('company-faces'))).toContain('Oggi vende circa il 3,4% in più, grazie a chi la gente conosce');
  });

  test('from the news of it the contract is ended too, and of nobody else', async () => {
    const g = game({ faces: { ...WITH_FACE, said: [FACE] } }), news = (personId: number) => ({ id: personId, dateIso: '2031-03-01', kind: 'publicTalk', companyId: 20, companyName: 'Alfa', personId, personName: 'Tito Marangoni', acquirer: null, founders: [], marks: [], concernsPlayer: true, data: FACE.told! }) as unknown as NewsView;
    render(<NewsList news={[news(804), news(805)]} empty="" />);
    await g.reply();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await press(g, 'Sciogli il contratto con Tito Marangoni');
    await press(g, 'Sciogli', inside());
    expect(g.commands).toEqual([{ c: 'leaveFace', companyId: 20, personId: 804 }]);
    expect(useStore.getState().done).toMatchObject({ text: 'Tito Marangoni non fa più pubblicità ad Alfa.' });
  });

  test('said and answered on one day, it is one line of the news: what was said, and how it went', () => {
    const talk = { fact: 'dismissal', name: 'Ugo Prati', company: 'Alfa' }, news = { id: 1, dateIso: '2031-03-04', kind: 'publicAnswer' as const, companyId: null, companyName: null, personId: ME.id, personName: 'Anna Bruni', acquirer: null, founders: [], concernsPlayer: true, data: { how: 'denies', went: 'good' } };
    fakeClient();
    const { container, rerender } = render(<NewsLine news={{ ...news, talk }} />);
    expect(text(container)).toContain('Hai negato, e se ne parla già meno. Si parla di Ugo Prati, che ha perso il posto in Alfa quando guidavi tu.');
    rerender(<NewsLine news={news} />);
    expect(text(container)).not.toContain('Ugo Prati');
  });

  test('in a game that tells only of the player, who stays private is not told to wait for news of it', async () => {
    for (const [life, says] of [[{ ...PRIVATE_LIFE, isAdded: true as const }, 'Qui non arriva niente finché la tua vita resta riservata'], [PRIVATE_LIFE, 'Nessuna notizia, per ora.'], [{ ...PUBLIC_LIFE, isAdded: true as const }, 'Nessuna notizia, per ora.']] as const) {
      const g = game({ life });
      Object.assign(g.known, { houses: null, news: { total: 0, rows: [] } });
      useStore.setState({ news: { ...useStore.getState().news, group: 'public' } });
      render(<NewsScreen />);
      for (let i = 0; i < 3; i++) await g.reply();
      expect(all()).toContain(says);
      expect(screen.queryByRole('link', { name: 'Vai a «Vita pubblica»' }) !== null).toBe(says.startsWith('Qui'));
      cleanup();
      useStore.setState(initial, true);
    }
  });

  test('the news have a filter for it, where there is a public life', async () => {
    for (const [life, has] of [[NO_PUBLIC_LIFE, false], [PRIVATE_LIFE, true]] as const) {
      const g = game({ life });
      Object.assign(g.known, { houses: null });
      render(<NewsScreen />);
      await g.reply();
      await g.reply();
      expect(screen.queryByRole('button', { name: 'Vita pubblica' }) !== null).toBe(has);
      if (has) {
        fireEvent.click(screen.getByRole('button', { name: 'Vita pubblica' }));
        expect(g.asked.filter(({ q }) => q === 'news').at(-1)!.args.flat(2)).toEqual(expect.arrayContaining(['publicTalk', 'faceSigned', 'publicPrize']));
      }
      cleanup();
      useStore.setState(initial, true);
    }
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

test('what an answer takes is said against silence, in words that tell a little more from half as much again', () => {
  const say = (good: number, bad: number) => answerText({ answer: { how: 'sorry', good, bad } });
  expect([say(0.5, 1), say(0.3, 1.2), say(0.5, 1.5), say(0.8, 1.5), say(0.3, 2)]).toEqual([
    'Ti costa la metà se va bene, lo stesso se va male.', 'Ti costa un terzo se va bene, un po’ di più se va male.', 'Ti costa la metà se va bene, una volta e mezzo se va male.',
    'Ti costa quasi lo stesso se va bene, una volta e mezzo se va male.', 'Ti costa un terzo se va bene, il doppio se va male.',
  ]);
});
