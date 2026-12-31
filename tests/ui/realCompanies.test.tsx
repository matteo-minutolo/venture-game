// @vitest-environment jsdom
/**
 * Of a company with a real name nothing is made up: that there is an offer or a contract, on what terms and until when, and nothing of what it wants, thinks, likes or is about to do (R304, R324). Every text of public life and of bargaining that
 * names a company is listed here as one or the other: a new one is red until somebody has said which it is, and where a real company would be made to think there must be another way to say it.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import cards from '../../src/datapacks/fittizio-it/publicEvents.json';
import cardTexts from '../../src/datapacks/fittizio-it/publicEventTexts.json';
import type { CharacterView, LifeCardView, NewsView } from '../../src/engine/viewTypes';
import type { NewsKind } from '../../src/engine/types';
import { bargain } from '../../src/i18n/bargain';
import { lifeCardText } from '../../src/i18n/lifeEvents';
import { publicBlocks, publicNews, publicPlain, said as saidWords } from '../../src/i18n/publicLife';
import { publicPage } from '../../src/i18n/publicPage';
import { LifeCards } from '../../src/ui/components/LifeCard';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { Notices } from '../../src/ui/components/Notices';
import { PublicLife } from '../../src/ui/screens/PublicLife';
import { useStore } from '../../src/ui/store';
import { answerAll, character, fakeClient, giveSize, RULES } from './helpers';
import { tableIn } from './samples/bargain';
import type { Says } from './samples/bargain';
import { LIFE_CARD } from './samples/life';
import { ME, OFFER, PUBLIC_LIFE, publicIn } from './samples/publicLife';

const initial = useStore.getState();
beforeEach(() => giveSize(400));
afterEach(() => { cleanup(); useStore.setState(initial, true); });
const said = (at: Element = document.body) => at.textContent!.replaceAll('\u00a0', ' ');

/** What a company would have to want, think, like or plan for it to be true. */
const OF_THE_MIND = /vuol|vorreb|voler|pensa|ha scelto|scegli?er|\bcerca\b(?! un testimonial)|cercher|prepar|conoscere da|aspetta la tua|ascolt|interess|lascia(to)? perdere|incontro|accett[ai]\b(?! quello| l’offerta)|non (sale|scende) oltre|convint|non vale di più|non le rende|non ci sono più i soldi|opinione|piac|fotografi/i;

describe('every text that names a company', () => {
  const leaves = (of: unknown, at: string): [string, string][] => (typeof of === 'string' ? [[at, of]] : typeof of === 'object' && of !== null ? Object.entries(of).flatMap(([key, one]) => leaves(one, `${at}.${key}`)) : []);
  const all = [...leaves(bargain, 'bargain'), ...leaves(publicBlocks, 'blocks'), ...leaves(publicPlain, 'plain'), ...leaves(publicNews, 'news'), ...leaves(publicPage, 'page'), ...leaves(saidWords, 'said')].filter(([, text]) => /\{(company|name)\}/.test(text));
  /** Said only of a company the game has made up; of a real one, what stands beside it under `real`. */
  const OF_INVENTED = [
    'bargain.said.yes', 'bargain.said.halfway', 'bargain.said.stays.us', 'bargain.said.stays.them', 'bargain.said.left', 'news.faceCut.less', 'news.faceCut.nothing', 'news.faceOver.unpaid', 'page.offers.notice', 'page.offers.refuseText', 'said.notice.dropped',
  ];
  /** Of what a person asks of a company, not a company: people with a real name have their own rules (R310). */
  const OF_PEOPLE = ['bargain.card.gone'];

  test('says only facts, or has another way for a real one', () => {
    expect(all.length).toBeGreaterThan(40);
    expect(all.filter(([, text]) => OF_THE_MIND.test(text)).map(([at]) => at).sort()).toEqual([...OF_INVENTED, ...OF_PEOPLE].sort());
    const real = [...leaves(bargain.real, ''), ...leaves(publicNews.real, ''), ...leaves(publicPage.real, ''), ['', saidWords.notice.droppedPlain] as const, ['', saidWords.now.endedPlain] as const].map(([, text]) => text);
    expect(real.length).toBeGreaterThanOrEqual(OF_INVENTED.length - 1);
    for (const text of real) expect(text).not.toMatch(OF_THE_MIND);
  });

  test('no text of the page speaks for all the companies at once as if it knew what they think', () => {
    for (const [at, text] of [...leaves(publicPage, 'page'), ...leaves(publicBlocks, 'blocks')]) if (/aziend/.test(text) && !OF_INVENTED.includes(at)) expect(`${at}: ${text}`).not.toMatch(/ascolt|interessat|che cosa serve a loro/);
  });
});

/** The cards on which a company offers something, however many they come to be. */
const OFFERS = cards.filter(({ needs }) => needs.includes('offerWaits')).map(({ id }) => id);
const COMPANY = OFFER.companyName;

describe('the card of an offer', () => {
  test('all of them are the same few facts, whatever they say of an invented company', () => {
    expect(OFFERS.length).toBeGreaterThanOrEqual(2);
    for (const id of OFFERS) {
      expect(Object.hasOwn(cardTexts, id)).toBe(true);
      const { title, situation, options } = lifeCardText(id, { person: null, company: COMPANY, isReal: true })!, whole = [title, situation, ...options.flatMap(({ label, good, bad = '' }) => [label, good, bad])].join('\n');
      expect(whole).not.toMatch(OF_THE_MIND);
      expect(situation).toBe(`${COMPANY} ti offre un contratto per la pubblicità.`);
      // Refused, talked about, signed; and what comes of each names nothing else.
      expect(options).toHaveLength(3);
      expect(lifeCardText(id, { person: null, company: COMPANY })!.situation).not.toBe(situation);
    }
  });

  const option = { trait: null, risk: 'sure' as const, money: null, attention: null, stakes: [], block: null };
  const cardOf = (defId: string): LifeCardView => ({
    ...LIFE_CARD, defId, theme: 'public', person: null, tie: null, relation: null, company: { id: OFFER.companyId, name: COMPANY, isReal: true }, offer: { ...OFFER, isReal: true }, options: [0, 1, 2].map((one) => ({ ...option, option: one })), prudent: 0,
  });
  const news = (kind: NewsKind, data: NewsView['data']): NewsView => ({
    id: 5, dateIso: '2031-03-04', kind, companyId: OFFER.companyId, companyName: COMPANY, isReal: true, personId: null, personName: null, founders: [], acquirer: null, about: null, concernsPlayer: true, data,
  });

  test('on the page of the decisions; and whatever comes of it, there, in a notice and in the news', async () => {
    for (const id of OFFERS) {
      const client = fakeClient(), rows = [0, 1, 2].flatMap((one) => (['player', 'silence'] as const).map((by) => ({ ...news('lifeSettled', { def: id, option: one, result: 'good', by }), id: 10 * one + Number(by === 'player') })));
      rows.push(...(['companyEnded', 'changed'] as const).map((why, i) => ({ ...news('lifeClosed', { def: id, why }), id: 100 + i })));
      useStore.setState({ header: { ...useStore.getState().header, dateIso: '2031-03-04', day: 1 } as never });
      render(<LifeCards cards={[cardOf(id)]} />);
      await answerAll(client.asked, { news: { total: rows.length, rows }, character: character() as CharacterView, person: null, faces: [] });
      expect(said()).toContain(`${COMPANY} ti offre un contratto per la pubblicità.`);
      expect(said()).toContain('€ 1.900 al mese');
      expect(said()).not.toMatch(OF_THE_MIND);
      cleanup();
      for (const row of rows) {
        fakeClient();
        const { container } = render(<NewsLine news={row} />);
        if (row.data.why !== 'changed') expect(said(container)).toContain(COMPANY);
        expect(said(container), JSON.stringify(row.data)).not.toMatch(OF_THE_MIND);
        cleanup();
      }
      fakeClient();
      useStore.setState({ cardNews: [{ cardId: 1, defId: id, person: null, companyName: COMPANY, payM: OFFER.payM, isReal: true, stopped: false }] });
      render(<Notices />);
      expect(said(screen.getByTestId('card-notice'))).toContain(`${COMPANY} ti offre un contratto per la pubblicità: € 1.900 al mese.`);
      expect(said(screen.getByTestId('card-notice'))).not.toMatch(OF_THE_MIND);
      cleanup();
      useStore.setState({ cardNews: [] });
    }
  });

  test('what the news say of a contract: signed, renewed, cut, and over in every way there is', () => {
    const lines: [NewsKind, NewsView['data']][] = [
      ['faceSigned', { name: 'Lia Moro' }], ['faceSigned', { name: 'Lia Moro', feeM: 100_00 }], ['faceCut', { name: 'Lia Moro', feeM: 100_00 }], ['faceCut', { name: 'Lia Moro', feeM: 0 }],
      ...Object.keys(publicNews.faceOver).map((how): [NewsKind, NewsView['data']] => ['faceOver', { name: 'Lia Moro', how }]),
    ];
    for (const [kind, data] of lines) {
      fakeClient();
      const { container } = render(<NewsLine news={news(kind, data)} />);
      expect(said(container)).toContain('Lia Moro');
      expect(said(container)).not.toMatch(OF_THE_MIND);
      cleanup();
    }
  });
});

describe('the page «Vita pubblica», with a real company that offers', () => {
  async function page(says: Says[] = [], name = 'Accetta l’offerta di Viaggi Mirto') {
    const client = fakeClient(), stage = publicIn(client.commands, { ...PUBLIC_LIFE, offers: [{ ...OFFER, isReal: true }], deals: [{ ...PUBLIC_LIFE.deals[0]!, isReal: true, agreedM: 3_000_00 }] });
    const table = tableIn(client.commands, { payM: OFFER.payM, sharesPermille: 0 }, says, { most: { payM: 2_565_00, sharesPermille: 0 } }, 'them');
    const reply = () => answerAll(client.asked, {
      publicLife: stage.publicLife, popular: stage.popular, faces: [], talks: [], career: { posts: [] }, character: character({ id: ME.id }), rules: RULES, bargain: (args: unknown[]) => ({ ...(table.bargain as (args: unknown[]) => object)(args), why: { helps: ['others', 'skill'], hinders: ['opinion', 'others'] } }), talksShut: table.talksShut,
    });
    useStore.setState({ identities: { packId: 'x', title: 'x', logos: { [OFFER.companyId]: null } } as never });
    render(<PublicLife />);
    await reply();
    const press = async (what: string | RegExp, where: { getByRole: typeof screen.getByRole } = screen) => { fireEvent.click(where.getByRole('button', { name: what })); await reply(); };
    await press(name);
    return { press, reply, box: () => screen.getAllByRole('dialog').at(-1)! };
  }
  /** But for the general words of the page around it, which are of no company. */
  const isOfFacts = () => { for (const at of [screen.getByTestId('public-offers'), screen.getByTestId('public-deals'), ...screen.queryAllByRole('dialog')]) expect(said(at)).not.toMatch(OF_THE_MIND); };

  test('the offer, the contract, and what is asked before it is signed or turned down', async () => {
    await page();
    isOfFacts();
    expect(said(screen.getByTestId('public-deals'))).toContain('Erano € 3.000.');
    cleanup();
    const { press, box } = await page([], 'Rifiuta l’offerta di Viaggi Mirto');
    expect(said(box())).toContain('L’offerta finisce qui.');
    isOfFacts();
    await press('Rifiuta', within(box()));
    expect(said()).toContain('Hai rifiutato l’offerta di Viaggi Mirto.');
  });

  test('at the table: before anything is named, while it is waited for, and whatever comes of it, with no reason for it', async () => {
    const answers: Record<string, string> = {
      yes: 'L’accordo con Viaggi Mirto c’è: € 2.300 al mese.', halfway: 'L’offerta di Viaggi Mirto adesso è:', stays: 'L’offerta di Viaggi Mirto resta: € 1.900 al mese.', left: 'La trattativa con Viaggi Mirto è finita. Può riaprirsi dopo il',
    };
    for (const [how, says] of Object.entries(answers)) {
      const { press, reply, box } = await page([how as Says], 'Tratta con Viaggi Mirto');
      isOfFacts();
      fireEvent.change(within(box()).getByRole('textbox', { name: 'Compenso al mese' }), { target: { value: '2.300' } });
      await reply();
      isOfFacts();
      act(() => void fireEvent.click(within(box()).getByRole('button', { name: 'Fai la proposta' })));
      isOfFacts();
      await reply();
      expect(said(box()), how).toContain(says);
      expect(said(box())).not.toContain('Può aver contato');
      isOfFacts();
      void press;
      cleanup();
    }
  });
});
