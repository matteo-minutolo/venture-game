// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { GroupPreview } from '../../src/engine/viewTypes';
import { Through, useThrough } from '../../src/ui/components/actions/ActionForm';
import type { Proposal } from '../../src/ui/components/ConfirmDialog';
import { ChangePreview } from '../../src/ui/components/group/ChangePreview';

afterEach(cleanup);

it('shares that may not go back yet: the refusal says from which day they may', () => {
  const worth = { low: 1, high: 2, exact: false };
  const preview: GroupPreview = {
    refusal: 'dealtLately', backIso: '2031-03-14', before: [], after: null, newShares: null, cash: 0, fees: 0, topUp: null, tax: 0, taxPutOff: 0, worthBefore: worth, worthAfter: worth, asks: [], hands: [], opened: [],
  };
  render(<ChangePreview preview={preview} asked="takeBranch" aboutId={1} names={{ company: '', owner: '', most: 5 }} />);
  expect(screen.getByRole('alert').textContent).toMatch(/meno di due anni.*Potranno farlo dal 14 (marzo|mar\.?) 2031/);
});

it('nor may be sold again to the holding they came from: the form says it with the day, and only of those', () => {
  const VIA = { holdingId: 2_000_000_000, name: 'Bruni Holding', cash: 1_000_00, boardFrom: null };
  const usual = { title: '', text: '', facts: [], done: '', refusals: { notAllowed: 'Non ora.' }, command: { c: 'offerBuyPrivate', companyId: 1, sellerId: 2, shares: 1, pricePerShare: 1 } } as Proposal;
  let made: Proposal | null = null;
  const Form = () => { made = useThrough(usual); return null; };
  render(<Through.Provider value={{ via: VIA, price: null, near: [], backIn: '2031-03-14' }}><Form /></Through.Provider>);
  expect(made!.refusals).toEqual({ notAllowed: 'Non ora.', dealtLately: expect.stringMatching(/Bruni Holding.*dal 14 (marzo|mar\.?) 2031/) });
  render(<Through.Provider value={{ via: VIA, price: null, near: [] }}><Form /></Through.Provider>);
  expect(made!.refusals).toEqual({ notAllowed: 'Non ora.' });
});
