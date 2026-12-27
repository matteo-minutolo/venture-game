// @vitest-environment jsdom
/** That what somebody thinks of the player has counted is said where it has, with who and why; and before a vote, only who it may move. */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { NOTE_KINDS } from '../../src/engine/types';
import type { LeanView, MarkView } from '../../src/engine/viewTypes';
import { leanText, mayText } from '../../src/i18n/leanings';
import { MotionCard } from '../../src/ui/components/MotionCard';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { useStore } from '../../src/ui/store';
import { answerAll, character, fakeClient, motion, news, RULES } from './helpers';

const initial = useStore.getState();
afterEach(() => {
  cleanup();
  useStore.setState(initial, true);
});

type OfPerson = Extract<MarkView, { who: unknown }>;
const LIA: LeanView = { who: { id: 301, name: 'Lia Sala', isPerson: true, sex: 'f' }, way: 'helped', why: 'opinion', reason: 'savedCompany' };
const FUND: LeanView = { who: { id: 9, name: 'Fondo Arno', isPerson: false }, way: 'helped', why: 'awe' };
const WHATS = ['vote', 'price', 'team', 'post'] as const;

describe('the words', () => {
  test('say who did what and why, for every reason there is, both ways and in the right gender', () => {
    for (const what of WHATS) for (const way of ['helped', 'hurt'] as const) for (const reason of [...NOTE_KINDS, 'character', undefined] as const) {
      for (const sex of ['m', 'f'] as const) for (const which of [0, 1]) for (const setting of [{}, { isBid: true }, { isRefusal: true }]) {
        const mark: OfPerson = { ...LIA, who: { ...LIA.who, sex }, way, what, ...(reason === undefined ? { reason: undefined } : { reason }) };
        const text = mark.who.name + leanText(mark, which, setting);
        expect(text, `${what} ${way} ${reason}`).toMatch(/^Lia Sala [^{}|]+: [^{}|]+\.$/);
        expect(text).not.toContain('undefined');
        expect(text.length, text).toBeLessThan(125);
      }
    }
    expect(leanText({ ...LIA, what: 'vote', reason: 'hired' })).toContain('le hai dato');
    expect(leanText({ ...LIA, what: 'vote', reason: 'hired', who: { ...LIA.who, sex: 'm' } })).toContain('gli hai dato');
  });

  test('each kind of thing in somebody’s mind has words of its own on the side it pulls', () => {
    const against = ['votedAgainst', 'dismissed', 'hardDeal', 'pushedOut', 'lostMoney', 'brokeWord', 'left', 'wishDenied', 'passedOver', 'ownDeal', 'slighted'];
    for (const reason of NOTE_KINDS) {
      const way = against.includes(reason) ? 'hurt' : 'helped';
      expect(leanText({ ...LIA, what: 'vote', way, reason }), reason).not.toContain('opinione di te');
    }
  });

  test('of what there is between two families say since when, or that it is over; and of two others, for whom', () => {
    const tied: LeanView = { who: LIA.who, way: 'hurt', why: 'house', sinceIso: '2071-03-02' };
    expect(leanText({ ...tied, what: 'vote' })).toBe(' ha votato contro di te: le vostre famiglie sono in lite dal 2071.');
    expect(mayText({ ...tied, way: 'helped' })).toBe(' potrebbe votare a tuo favore: le vostre famiglie sono alleate dal 2071.');
    expect(leanText({ who: LIA.who, way: 'hurt', why: 'house', what: 'price' })).toBe(' non ti è venuta incontro: le vostre famiglie erano in lite.');
    expect(leanText({ ...tied, what: 'vote', towards: { id: 5, name: 'Dino Serpieri' } })).toBe(' ha votato contro quello che chiedeva Dino Serpieri: le loro famiglie sono in lite dal 2071.');
  });

  test('of a fund speak of fame alone, and of a vote to come promise nothing', () => {
    expect(leanText({ ...FUND, what: 'vote' })).toBe(' ha votato a tuo favore: la tua fama conta.');
    expect(mayText(LIA)).toMatch(/^ potrebbe votare a tuo favore: /);
    expect(mayText({ ...LIA, way: 'hurt', reason: 'pushedOut' })).toMatch(/^ potrebbe votare contro di te: /);
  });
});

describe('on the page', () => {
  test('a line of the news has one line under it for whoever counted most, beside that of the trait', async () => {
    const { asked } = fakeClient();
    const marks: MarkView[] = [{ trait: 'generoso', way: 'helped', what: 'vote', size: 'some' }, { ...LIA, what: 'vote' }, { ...FUND, what: 'vote' }];
    render(<NewsLine news={news('motionResolved', { id: 4, data: { motion: 'capitalIncrease', outcome: 'passed', body: 'assembly' }, marks })} />);
    await answerAll(asked, { character: character({ sex: 'f' }), rules: RULES, faces: [] });
    expect(screen.getAllByTestId('trait-said')).toHaveLength(1);
    expect(screen.getAllByTestId('person-said')).toHaveLength(1);
    expect(screen.getByTestId('person-said').textContent).toContain('Lia Sala ha votato a tuo favore: non dimentica i soldi');
    expect(within(screen.getByTestId('person-said')).getByRole('link').getAttribute('href')).toBe('#/persona/301');
  });

  test('in the long list there is the face alone, and it says the same to who asks', async () => {
    const { asked } = fakeClient();
    render(<NewsLine isBrief news={news('bidReceived', { id: 4, marks: [{ ...LIA, what: 'price' }] })} />);
    await answerAll(asked, { character: character({ sex: 'f' }), rules: RULES, faces: [] });
    expect(screen.queryByTestId('person-said')).toBeNull();
    expect(screen.getByRole('img', { name: /^Lia Sala ti offre di più: / })).toBeTruthy();
  });

  test('a vote under way names who may be led by it, for and against, and says that it is no promise; none, no box', () => {
    const card = (leanings: LeanView[] | undefined) =>
      render(<ul><MotionCard motion={motion({ kind: 'capitalIncrease', ...(leanings && { leanings }) })} holding={undefined} showCompany={false} onVote={() => {}} /></ul>);
    const { unmount } = card([LIA, { ...LIA, who: { id: 302, name: 'Elio Neri', isPerson: true, sex: 'm' }, way: 'hurt', reason: 'dismissed' }]);
    const box = screen.getByTestId('leanings');
    expect(within(box).getAllByRole('listitem').map((li) => li.className)).toEqual(['for-good', 'for-bad']);
    expect(box.textContent).toContain('Elio Neri potrebbe votare contro di te: non dimentica l’incarico che ha perso per causa tua.');
    expect(box.textContent).toContain('Non è una promessa');
    unmount();
    card(undefined);
    expect(screen.queryByTestId('leanings')).toBeNull();
  });
});
