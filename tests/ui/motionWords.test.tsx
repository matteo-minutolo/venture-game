// @vitest-environment jsdom
/** The card of a vote, for every kind of it: no word of its sentence is missing, and there is nothing to press where the player's vote does not count. */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { MotionKind } from '../../src/engine/types';
import type { MotionView } from '../../src/engine/viewTypes';
import { MotionCard } from '../../src/ui/components/MotionCard';
import { useStore } from '../../src/ui/store';
import { fakeClient, motion } from './helpers';

const missing: string[] = [];
vi.mock('../../src/ui/components/Sentence', async (load) => {
  const { Sentence } = await load<typeof import('../../src/ui/components/Sentence')>();
  return { Sentence: (props: Parameters<typeof Sentence>[0]) => { for (const [, word] of props.template.matchAll(/\{(\w+)\}/g)) if (props.words[word!] === undefined) missing.push(`${word} of «${props.template}»`); return Sentence(props); } };
});

const initial = useStore.getState();
beforeEach(() => { missing.length = 0; fakeClient(); });
afterEach(() => { cleanup(); useStore.setState(initial, true); });

const show = (change: Partial<MotionView>) => { cleanup(); render(<ul><MotionCard motion={motion(change)} holding={undefined} showCompany={false} onVote={() => {}} /></ul>); return screen.getByTestId('motion-card').textContent!.replaceAll('\u00a0', ' '); };
const buttons = () => screen.queryAllByRole('button', { name: /^(Favorevole|Contrario)$/ }).length;

/** What the engine gives with each (`termsOf`, `prospectsOf`), as far as its sentence needs it. */
const DEAL = { targetId: 30, targetName: 'Beta', fromId: 31, fromName: 'Ugo Prati', toId: 20, toName: 'Alfa', shares: 100, pricePerShare: 10_00 };
const PERSON = { personId: 7, personName: 'Lia Moro' };
const SUMMARIES: Record<MotionKind, MotionView['summary']> = {
  acquisition: { acquirerId: 40, acquirerName: 'Gamma', acquirerKind: 'company', pricePerShare: 10_00, myProceeds: 1_000_00 }, capitalIncrease: { targetAmount: 500_000_00 }, ipo: {}, liquidation: { cashPerShareLow: 1, cashPerShareHigh: 2 }, seekSale: {},
  dividend: { total: 100_000_00, perShare: 1_00, myGross: 100_00 }, replaceCeo: { ceoId: 8, ceoName: 'Ugo Riva', ceoStarsLow: 2, ceoStarsHigh: 4 }, course: { course: 0, currentCourse: 0 }, ceoPay: { payM: 5_000_00, ceoId: 8, ceoName: 'Ugo Riva', currentPayM: 4_000_00 },
  electChair: PERSON, acquire: { targetId: 30, targetName: 'Beta', premium: 0.2 }, appointIndependent: PERSON, revokeIndependent: PERSON,
  related: DEAL, reshape: { reshape: 'merge', targetId: 30, targetName: 'Beta', toId: 31, toName: 'Delta', shares: 0, newShares: 0 }, face: { ...PERSON, payM: 200_00 },
};

test('of every kind every word is there', () => {
  for (const [kind, summary] of Object.entries(SUMMARIES) as [MotionKind, MotionView['summary']][]) {
    for (const proposer of [{ proposer: null, proposerId: null }, { proposer: 'Anna Bruni', proposerId: 1 }]) expect(show({ kind, summary, ...proposer }), kind).not.toMatch(/[{}]|undefined|NaN/);
  }
  expect(missing).toEqual([]);
});

test('the pay of a relative is said with their name; that of the player as theirs', () => {
  const ask = { kind: 'face' as const, proposer: 'Anna Bruni', proposerId: 1, myStake: 0 };
  expect(show({ ...ask, summary: SUMMARIES.face })).toContain('Lia Moro farebbe pubblicità all’azienda per € 200 al mese. È della tua famiglia.');
  const mine = show({ ...ask, summary: { personId: 1, personName: 'Anna Bruni', payM: 200_00 } });
  expect(mine).toContain('Il tuo compenso per la pubblicità');
  expect(mine).toContain('Chiedi € 200 al mese per fare tu la pubblicità dell’azienda.');
});

test('where their vote weighs nothing there are no buttons and no weight, and it is said who decides; where it does there are', () => {
  for (const [kind, summary] of Object.entries(SUMMARIES) as [MotionKind, MotionView['summary']][]) {
    const said = show({ kind, summary, myStake: 0, waitsForMe: false });
    expect([kind, buttons()]).toEqual([kind, 0]);
    expect(said).not.toContain('Il tuo voto pesa');
    const isTheirs = ['related', 'reshape', 'face'].includes(kind);
    expect(said).toContain(isTheirs ? 'Qui tu non voti, perché l’affare è anche tuo.' : 'Qui tu non hai un voto. Decidono i soci.');
    expect(said).toContain('15 gen 2027');
    show({ kind, summary, myStake: 0.1 });
    expect([kind, buttons()]).toEqual([kind, 2]);
  }
  // A seat on a board is a vote whatever shares they have.
  show({ kind: 'course', summary: SUMMARIES.course, body: 'board', myStake: 0, seats: 3, heads: { yes: 0, no: 0 }, myVotes: 1, boardVotes: [] });
  expect(buttons()).toBe(2);
});
