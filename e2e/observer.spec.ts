import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function startGame(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nuova partita' }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByRole('button', { name: 'Osserva soltanto' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 30_000 });
}

test('watch the world run', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await startGame(page);
  await page.keyboard.press('4'); // max speed
  await expect(page.getByTestId('date')).not.toHaveText(/2027/, { timeout: 30_000 });
  await page.keyboard.press('Space');
  await page.getByRole('link', { name: 'Mercato' }).click();
  await expect(page.getByRole('row')).not.toHaveCount(0);
  await page.getByRole('row').nth(1).click();
  await expect(page.getByTestId('company-name')).toBeVisible();
  await page.getByRole('link', { name: 'Notizie' }).click();
  await expect(page.getByTestId('news-item').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('time follows the keyboard, but not while writing', async ({ page }) => {
  await startGame(page);
  const date = page.getByTestId('date');
  const speed = (name: string) => page.getByRole('button', { name });

  await page.keyboard.press('3');
  await expect(speed('1 mese/s')).toHaveAttribute('aria-pressed', 'true');
  await expect(date).not.toHaveText('1 gen 2027');
  await page.keyboard.press('Space');
  await expect(speed('Pausa')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Space');
  await expect(speed('1 mese/s')).toHaveAttribute('aria-pressed', 'true');

  // With a button in focus Space still only pauses, and does not press the button.
  await speed('1 giorno/s').click();
  await page.keyboard.press('Space');
  await expect(speed('Pausa')).toHaveAttribute('aria-pressed', 'true');

  const search = page.getByRole('searchbox');
  await search.fill('a');
  await search.press('Space');
  await search.press('4');
  await expect(search).toHaveValue('a 4');
  await expect(speed('Pausa')).toHaveAttribute('aria-pressed', 'true');
});

test('filters, sorting and the way back to the same place in the market', async ({ page }) => {
  await startGame(page);
  const rows = page.locator('[data-index]');
  const names = page.locator('[data-index] .company-link');
  await expect(rows.first()).toBeVisible();

  await page.getByRole('button', { name: 'Azienda', exact: true }).click();
  const byName = async () =>
    (await names.allTextContents()).every((n, i, all) => i === 0 || all[i - 1]!.localeCompare(n, 'it') <= 0);
  await expect.poll(byName).toBe(true);

  await page.getByRole('button', { name: 'Settori' }).click();
  await page.getByRole('checkbox', { name: 'Energia' }).check();
  await page.keyboard.press('Escape');
  await expect.poll(async () => new Set(await page.locator('[data-index] .sector').allTextContents()))
    .toEqual(new Set(['Energia']));

  // By how revenue is going, as far as can be told from outside; the page of a company says the same.
  await page.getByRole('button', { name: 'Azzera filtri' }).click();
  await page.locator('.menu').getByRole('button', { name: 'Andamento' }).click();
  await page.getByRole('checkbox', { name: 'In forte crescita' }).check();
  await page.keyboard.press('Escape');
  await expect.poll(async () => new Set(await page.locator('[data-index]').getByTestId('trend').allTextContents()))
    .toEqual(new Set(['In forte crescita']));
  await names.first().click();
  await expect(page.getByTestId('trend')).toHaveText('In forte crescita');
  await expect(page.getByTestId('trend')).toHaveAttribute('title', /impressione da fuori/);
  await page.getByRole('button', { name: 'Indietro' }).click();

  // Far down the list, rows that were not there at first are fetched.
  await page.getByRole('button', { name: 'Azzera filtri' }).click();
  await expect(page.locator('.count')).toHaveText(/^\d\.\d{3} aziende$/); // the whole list is back
  await page.getByRole('table').hover();
  await page.mouse.wheel(0, 34 * 1000);
  const middle = page.locator('[data-index="1005"] .company-link');
  await expect(middle).toBeVisible();
  const name = await middle.textContent();
  await middle.click();
  await expect(page.getByTestId('company-name')).toHaveText(name!);
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(middle).toHaveText(name!);

  // The browser's back button does not throw the game away.
  await page.goBack();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027');
});

test('the news always say their day, and are found again where they were left', async ({ page }) => {
  await startGame(page);
  await page.keyboard.press('4');
  await expect(page.getByTestId('date')).toHaveText(/2028/, { timeout: 30_000 });
  await page.keyboard.press('Space');
  await page.getByRole('link', { name: 'Notizie' }).click();
  const group = page.getByRole('button', { name: 'Aumenti di capitale' });
  await group.click();

  const list = page.getByRole('group', { name: 'Notizie', exact: true });
  await list.hover();
  // The wheel takes a moment to be felt, and the list starts again from the top if the
  // chosen kind arrives after it: scrolled again only if it has not stayed down.
  const scrolled = () => list.evaluate((e) => e.scrollTop);
  await expect(async () => {
    await page.mouse.wheel(0, 36 * 40 + 10);
    await expect.poll(scrolled, { timeout: 2_000 }).toBeGreaterThan(1000);
  }).toPass({ timeout: 15_000 });
  const link = page.getByTestId('news-item').locator('a').nth(12);
  await expect(page.getByTestId('news-day')).toHaveText(/^\d+ \w{3} \d{4}$/);
  // Once it has come to rest.
  let top = -1;
  await expect.poll(async () => {
    const before = top;
    top = await scrolled();
    return top === before;
  }, { intervals: [300] }).toBe(true);
  expect(top).toBeGreaterThan(1000);
  await link.click();
  await expect(page.getByTestId('company-name')).toBeVisible();
  await page.getByRole('button', { name: 'Indietro' }).click();
  await expect(group).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => list.evaluate((e) => e.scrollTop)).toBe(top);
});

test('when the simulation breaks, time stops for good and the player can start again', async ({ page }) => {
  // The clock of the worker breaks down after a while, in the middle of a slice.
  await page.route('**/sim.worker*.js', async (route) => {
    const response = await route.fetch();
    const breakClock = `{ const now = performance.now.bind(performance); let reads = 0;
      performance.now = () => { if (++reads === 300) throw new Error('orologio rotto'); return now(); }; }`;
    await route.fulfill({ response, body: breakClock + (await response.text()) });
  });
  await startGame(page);
  await page.keyboard.press('4');
  const notice = page.getByRole('alert');
  await expect(notice).toContainText('orologio rotto', { timeout: 20_000 });
  const date = await page.getByTestId('date').textContent();
  expect(date).not.toBe('1 gen 2027');

  await page.keyboard.press('4');
  await page.getByRole('link', { name: 'Notizie' }).click();
  await expect(page.getByTestId('news-item').first()).toBeVisible();
  await page.getByRole('link', { name: 'Mercato' }).click();
  await page.locator('[data-index] .company-link').first().click();
  await expect(page.getByTestId('company-name')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId('date')).toHaveText(date!);
  await page.screenshot({ path: test.info().outputPath('errore.png') });

  await notice.getByRole('button', { name: 'Nuova partita' }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByRole('button', { name: 'Osserva soltanto' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027');
  await expect(notice).toHaveCount(0);
});
