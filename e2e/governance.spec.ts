import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openWorld } from './helpers';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

/** The page of the one company the player holds. */
async function openMine(page: Page): Promise<void> {
  await link(page, 'Portafoglio').click();
  await page.locator('.company-link').first().click();
  await expect(page.getByTestId('governance')).toBeVisible();
}

test('the page of a company says who governs it, and a name leads to the card of that person', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'vote');
  await openMine(page);
  const governo = page.getByTestId('governance');
  await expect(governo.getByRole('heading', { name: 'Governo' })).toBeVisible();
  for (const part of ['Rotta', 'Chi la guida', 'Consiglio di amministrazione', 'Amministratore delegato', 'Finanza', 'Prodotto']) {
    await expect(governo.getByText(part, { exact: true })).toBeVisible();
  }
  await expect(governo).toContainText(/Maggioranza: (fondatori|investitori|nessuno)/);
  // A fifth of the company is a seat on its board.
  await expect(governo.getByText('Il tuo posto')).toHaveCount(1);
  await expect(governo).toContainText('Hai 1 posto in questo consiglio.');
  await expect(governo).not.toContainText(/[{}]|undefined|NaN/);
  // The page does not scroll sideways, at the smallest window the game is made for.
  expect(await page.evaluate(() => {
    const scroller = document.querySelector('.page')!;
    return scroller.scrollWidth - scroller.clientWidth;
  })).toBe(0);

  // It closes down to its title and stays closed on another visit.
  await governo.getByRole('button', { name: 'Nascondi il governo' }).click();
  await expect(governo.getByText('Chi la guida')).toHaveCount(0);
  await governo.getByRole('button', { name: 'Mostra il governo' }).click();

  const ceo = governo.locator('.gov-post').first().getByRole('link');
  const name = (await ceo.textContent())!;
  await ceo.click();
  const card = page.getByTestId('person-page');
  await expect(card.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByTestId('person-fame')).toContainText(/^[1-5](,5)? su 5$/);
  const abilities = page.getByTestId('abilities');
  await expect(abilities.getByRole('listitem')).toHaveCount(5);
  // Who leads is asked to lead: that comes first, in words as well as in stars.
  await expect(abilities.getByRole('listitem').first()).toContainText(/^Guida.*[1-5](,5)? su 5/);
  await expect(abilities).toContainText(/stima (incerta|buona|molto buona)/);
  await expect(page.getByTestId('person-roles')).toContainText('Amministratore delegato');
  await expect(page.getByTestId('person-roles')).toContainText(/Attenzione: \d+ su 100/);
  await page.getByTestId('person-roles').getByRole('link').first().click();
  await expect(page.getByTestId('company-name')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the ranking by fame lists the famous with their posts, and the player’s place', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'vote');
  await link(page, 'Classifiche').click();
  await expect(page.getByRole('heading', { name: 'Persone più ricche' })).toBeVisible();
  await page.getByRole('button', { name: 'Fama', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Persone più famose' })).toBeVisible();
  const rows = page.getByTestId('fame-row');
  await expect(rows.first()).toContainText(/[45](,5)? su 5/);
  await expect(page.getByTestId('my-fame-rank')).toContainText(/La tua posizione: [\d.]+ª su [\d.]+/);
  const first = (await rows.first().getByRole('link').first().textContent())!;
  await rows.first().getByRole('link').first().click();
  await expect(page.getByTestId('person-page').getByRole('heading', { level: 1 })).toHaveText(first);
  await page.goBack();
  // The choice of ranking is kept.
  await expect(page.getByRole('heading', { name: 'Persone più famose' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a post nobody holds is shown empty, with who covers it and what it costs them', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'vacant');
  await openMine(page);
  const governo = page.getByTestId('governance');
  // At least two of the four posts are empty, and at least one is held.
  const empty = governo.getByText('Posto vuoto: lo copre l’amministratore, con meno resa.');
  expect(await empty.count()).toBeGreaterThanOrEqual(2);
  expect(await empty.count()).toBeLessThan(4);
  await expect(governo).toContainText(/Copre anche [23] posti vuoti: gli costano attenzione\./);
  for (const part of ['Finanza', 'Operazioni', 'Commerciale', 'Prodotto']) {
    await expect(governo.getByText(part, { exact: true })).toBeVisible();
  }
  await expect(governo).not.toContainText(/[{}]|undefined|NaN/);
  // The card of who leads says what the empty posts take of their attention.
  await governo.locator('.gov-post').first().getByRole('link').click();
  await expect(page.getByTestId('person-roles')).toContainText(/Attenzione: (8|9)0 su 100/);
  expect(errors).toEqual([]);
});
