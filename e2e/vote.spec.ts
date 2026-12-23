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
const cards = (page: Page) => page.getByTestId('motion-card');

test('vote on a decision, then put another one on the agenda', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'vote');
  await expect(page.getByRole('button', { name: 'Pausa' })).toHaveAttribute('aria-pressed', 'true');
  await link(page, '1 decisione in attesa').click();

  await expect(cards(page)).toHaveCount(1);
  const yes = page.getByRole('button', { name: 'Favorevole' });
  await expect(yes).toBeInViewport({ ratio: 1 });
  await yes.click();
  await expect(yes).toHaveAttribute('aria-pressed', 'true');
  // The board counts heads, not shares.
  await expect(cards(page)).toContainText(/Sì 1, no 0 su \d consiglieri/);
  await expect(link(page, '0 decisioni in attesa')).toBeVisible();

  await cards(page).getByRole('link').first().click();
  await expect(cards(page)).toHaveCount(1);
  const agenda = page.getByTestId('propose-vote');
  await expect(agenda.getByRole('listitem')).toHaveCount(6);
  await expect(agenda.getByRole('button', { name: 'Proponi: Cambio' })).toBeDisabled();

  // Proposed while time runs: it stops, for the player has still to vote.
  await page.keyboard.press('1');
  await expect(page.getByRole('button', { name: '1 giorno/s' })).toHaveAttribute('aria-pressed', 'true');
  await agenda.getByRole('button', { name: 'Proponi: Ricerca di un compratore' }).click();
  await expect(page.getByRole('dialog')).toContainText('due terzi dei voti espressi');
  await page.getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pausa' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('decision-notice')).toBeVisible();
  await expect(agenda.getByRole('status')).toContainText('la votazione è aperta');
  await expect(link(page, '1 decisione in attesa')).toBeVisible();
  const date = (await page.getByTestId('date').textContent())!;
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('date')).toHaveText(date);

  // The others settle it the day after, but it waits for the player.
  const sale = page.locator('[data-kind="seekSale"]');
  await page.keyboard.press('1');
  await expect(sale).toContainText('L’esito è già deciso dagli altri soci', { timeout: 10_000 });
  await page.keyboard.press('Space');
  await expect(link(page, '1 decisione in attesa')).toBeVisible();
  await sale.getByRole('button', { name: 'Contrario' }).click();
  await expect(sale).toHaveCount(0);
  await expect(page.getByTestId('open-motions')).toContainText('la votazione si è chiusa');
  await expect(agenda.getByRole('status')).toHaveCount(0);
  await link(page, 'Decisioni').click();
  await expect(page.getByTestId('recent-motion')).toHaveCount(2);
  await expect(page.getByTestId('recent-motion').filter({ hasText: 'Hai votato a favore' })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('each kind of decision has a card, which fits on the page of the company too', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'everyKind');
  await link(page, 'Decisioni').click();
  await expect(cards(page)).toHaveCount(8);
  const kinds = await cards(page).evaluateAll((all) => all.map((c) => (c as HTMLElement).dataset.kind));
  expect(new Set(kinds).size).toBe(7);
  for (let i = 0; i < 8; i++) {
    await expect(cards(page).nth(i)).not.toContainText(/[{}]|undefined|NaN/);
    await cards(page).nth(i).getByRole('link').first().click();
    const card = cards(page).first();
    await expect(card).toBeVisible();
    // Nothing runs under the box where the vote is cast.
    const spills = await card.evaluate((c) =>
      [...c.querySelectorAll('dd')].some(
        (d) => d.getBoundingClientRect().right > c.firstElementChild!.getBoundingClientRect().right + 1));
    expect(spills, kinds[i]).toBe(false);
    await page.goBack();
    await expect(cards(page)).toHaveCount(8);
  }

  // More than half of the shares: one click settles it.
  await cards(page).last().getByRole('button', { name: 'Favorevole' }).click();
  await expect(cards(page)).toHaveCount(7);
  await expect(page.getByTestId('open-motions')).toContainText('la proposta è approvata');
  await expect(page.getByTestId('recent-motion')).toContainText('Approvata');
  expect(errors).toEqual([]);
});

test('a decision approved on the day the company is sold is explained, not contradicted by the news', async ({ page }) => {
  await openWorld(page, 'sold');
  await link(page, 'Decisioni').click();
  await expect(cards(page)).toHaveCount(2);
  for (const left of [1, 0]) {
    await cards(page).first().getByRole('button', { name: 'Favorevole' }).click();
    await expect(cards(page)).toHaveCount(left);
  }
  await expect(page.getByTestId('open-motions').getByRole('status')).toContainText('Ha effetto il giorno dopo');
  await page.keyboard.press('1');
  const recent = page.getByTestId('recent-motion');
  await expect(recent.filter({ hasText: 'Annullata' })).toContainText('l’azienda è stata venduta o chiusa', { timeout: 10_000 });
  await page.keyboard.press('Space');
  await expect(recent.filter({ hasText: 'Vendita' })).toContainText('Approvata');
  await expect(page.getByText('Ha effetto il giorno dopo')).toHaveCount(0);
  await link(page, 'Panoramica').click();
  // The sale was approved and done; the other vote, approved too, came to nothing with it, and the news says so.
  await expect(page.locator('.news-line').filter({ hasText: 'Votazione conclusa: approvata.' })).toHaveCount(1);
  await expect(page.locator('.news-line').filter({ hasText: 'Decade il voto dei soci' })).toHaveCount(1);
});

test('time stops when a decision arrives, unless the player says not to', async ({ page }) => {
  test.setTimeout(120_000);
  await openWorld(page, 'holder');
  await page.keyboard.press('3');
  const notice = page.getByTestId('decision-notice');
  await expect(notice).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Pausa' })).toHaveAttribute('aria-pressed', 'true');
  const date = await page.getByTestId('date').textContent();
  await page.waitForTimeout(500);
  await expect(page.getByTestId('date')).toHaveText(date!);
  await notice.getByRole('link', { name: 'Apri Decisioni' }).click();
  await expect(cards(page)).not.toHaveCount(0);

  const box = page.getByLabel('Metti in pausa quando c’è una decisione o un aumento di capitale in una tua azienda');
  await box.click();
  await expect(box).not.toBeChecked();
  // The box just ticked does not keep the keys to itself.
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: '1 mese/s' })).toHaveAttribute('aria-pressed', 'true');
  await expect(box).not.toBeChecked();
  await page.keyboard.press('4');
  await expect(page.getByTestId('date')).toHaveText(/2028/, { timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Massima' })).toHaveAttribute('aria-pressed', 'true');
  await expect(notice).toHaveCount(0);
});

test('the published game has no ready-made worlds', async ({ page }) => {
  await page.goto('/?fixture=vote');
  await expect(page.getByRole('button', { name: 'Nuova partita' })).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(page.getByTestId('date')).toHaveCount(0);
});
