// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { it as text } from '../../src/i18n/it';
import { AmountInput } from '../../src/ui/components/AmountInput';

afterEach(cleanup);

const CASH = 500_000_00;

/** A form as the action panels make them: its button works only with a valid amount. */
function setup(props: Partial<Parameters<typeof AmountInput>[0]> = {}) {
  const onValid = vi.fn();
  function Form({ available }: { available: number }) {
    const [amount, setAmount] = useState<number | null>(null);
    return (
      <>
        <AmountInput
          label="Importo"
          available={available}
          {...props}
          onValid={(value) => {
            onValid(value);
            setAmount(value);
          }}
        />
        <button disabled={amount === null}>Avanti</button>
      </>
    );
  }
  const { rerender } = render(<Form available={CASH} />);
  return {
    onValid,
    setAvailable: (available: number) => rerender(<Form available={available} />),
    type: (value: string) => fireEvent.change(screen.getByLabelText('Importo'), { target: { value } }),
    confirm: screen.getByRole<HTMLButtonElement>('button', { name: 'Avanti' }),
  };
}
const alert = () => screen.queryByRole('alert')?.textContent;

test('reads Italian amounts and echoes them; refuses the rest and says why', () => {
  const { onValid, type, confirm } = setup();
  expect(confirm.disabled).toBe(true);
  expect(alert()).toBeUndefined();

  type('10.000,50');
  expect(onValid).toHaveBeenLastCalledWith(10_000_50);
  expect(confirm.disabled).toBe(false);
  expect(screen.getByText('€ 10.000,50')).toBeTruthy();

  for (const bad of ['abc', '0', '-5', '1.5']) {
    type(bad);
    expect(alert(), bad).toBe(text.errors.invalidAmount);
    expect(confirm.disabled, bad).toBe(true);
    expect(onValid, bad).toHaveBeenLastCalledWith(null);
  }

  type('999.999.999');
  expect(alert()).toBe(text.errors.insufficientCash);
  expect(confirm.disabled).toBe(true);

  type('');
  expect(alert()).toBeUndefined();
  expect(confirm.disabled).toBe(true);
});

test('an amount stops being valid when the cash for it goes', () => {
  const { type, confirm, setAvailable } = setup();
  type('400 mila');
  expect(confirm.disabled).toBe(false);
  setAvailable(100_000_00);
  expect(alert()).toBe(text.errors.insufficientCash);
  expect(confirm.disabled).toBe(true);
});

test('counts whole shares, with a button for all of them and other limits', () => {
  const { onValid, type } = setup({
    unit: 'shares', available: 1_200, tooMuch: 'troppe', fillAll: 'Tutte',
    check: (n) => (n < 10 ? 'poche' : null),
  });
  type('1,5');
  expect(alert()).toBe(text.errors.invalidShares);
  type('1.201');
  expect(alert()).toBe('troppe');
  type('9');
  expect(alert()).toBe('poche');
  expect(onValid).toHaveBeenLastCalledWith(null);
  fireEvent.click(screen.getByRole('button', { name: 'Tutte' }));
  expect(onValid).toHaveBeenLastCalledWith(1_200);
  expect(screen.getByLabelText<HTMLInputElement>('Importo').value).toBe('1.200');
});
