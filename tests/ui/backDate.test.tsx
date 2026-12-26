// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { GroupPreview } from '../../src/engine/viewTypes';
import { ChangePreview } from '../../src/ui/components/group/ChangePreview';

afterEach(cleanup);

it('shares that may not go back yet: the refusal says from which day they may', () => {
  const worth = { low: 1, high: 2, exact: false };
  const preview: GroupPreview = {
    refusal: 'dealtLately', backIso: '2031-03-14', before: [], after: null, newShares: null, cash: 0, fees: 0, topUp: null, tax: 0, taxPutOff: 0, worthBefore: worth, worthAfter: worth, asks: [],
  };
  render(<ChangePreview preview={preview} aboutId={1} names={{ company: '', owner: '', most: 5 }} />);
  expect(screen.getByRole('alert').textContent).toMatch(/meno di due anni.*Potranno farlo dal 14 (marzo|mar\.?) 2031/);
});
