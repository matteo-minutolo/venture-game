/** What happens in the life of the player: a card answered, one left alone, whether it stops time; whom they know, and something asked of a friend. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openWorld, runTill, watchErrors } from './helpers';

const go = (page: Page, name: RegExp) => page.getByRole('navigation').getByRole('link', { name }).click();
const card = (page: Page) => page.getByTestId('life-card');

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`a card of life is answered by keyboard, and what came of it is told, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'life');
    await expect(page.getByTestId('pending-life')).toContainText('Un prestito chiesto a mezza voce');
    await go(page, /^Decisioni/);
    await expect(card(page).locator('.portrait-page svg:not(.waiting) path').first()).toBeAttached({ timeout: 30_000 });
    // All of it is seen at once, down to what happens to who does not answer.
    await expect(card(page).locator('.life-deadline')).toBeInViewport({ ratio: 1 });
    await expect(card(page)).not.toContainText(/[{}]|undefined|NaN/);
    await card(page).getByRole('button', { name: 'Presta la somma, sulla parola' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).focus();
    await page.keyboard.press('Enter');
    const told = page.locator('.life-new').getByRole('status');
    await expect(told).toContainText('ti abbraccia');
    await expect(told).toBeFocused();
    await expect(card(page)).toHaveCount(0);
    // The money has gone, and is owed.
    await go(page, /^Carriera/);
    await expect(page.getByTestId('career-loans').getByRole('listitem')).toHaveCount(2);
    expect(errors).toEqual([]);
  });
}

test('who does not answer is told what was done for them, with time never stopped', async ({ page }) => {
  await openWorld(page, 'lifeAlone');
  await go(page, /^Decisioni/);
  const stops = page.getByRole('checkbox', { name: 'Metti in pausa per gli eventi della tua vita' });
  // It changes once the game has answered.
  await stops.click();
  await expect(stops).not.toBeChecked();
  await expect(card(page)).toBeVisible();
  await runTill(page, async () => (await card(page).count()) === 0, '1');
  await expect(page.getByTestId('life-ends').getByRole('listitem').first()).toContainText('Non hai risposto: «Ringrazia, e di’ che non puoi».');
});

test('time stops when something happens in the life of the player, and says what', async ({ page }) => {
  test.setTimeout(120_000);
  await openWorld(page, 'lifeToCome');
  await page.keyboard.press('3');
  const notice = page.getByTestId('card-notice');
  await expect(notice).toContainText('Ti è successo qualcosa: «', { timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Pausa' })).toHaveAttribute('aria-pressed', 'true');
  await notice.getByRole('link', { name: 'Apri Decisioni' }).click();
  await expect(card(page)).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test('whom the player knows, what a friend thinks and why, and what they answer', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'life');
  await go(page, /^Persone/);
  await expect(page.getByTestId('known-person').first()).toBeVisible();
  await page.getByRole('button', { name: /^Amici/ }).click();
  await expect(page.getByTestId('known-person')).toHaveCount(1);
  await expect(page.getByTestId('known-person')).toContainText('Hai messo soldi nella sua azienda quando servivano');
  await page.getByTestId('known-person').getByRole('link').click();
  const panel = page.getByTestId('person-opinion');
  await expect(panel.locator('.opinion-weight').first()).toBeVisible();
  const weights = (await panel.locator('.opinion-weight').allTextContents()).map((text) => Number(text.replace('−', '-')));
  expect(weights.reduce((sum, one) => sum + one, 0)).toBe(Number((await panel.locator('.opinion-value').textContent())!.replace('−', '-')));
  await panel.getByRole('button', { name: 'Chiedi: Passate del tempo insieme' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(panel.getByRole('status')).toContainText(/passa(to|re) del tempo con/);
  // Not twice in a row.
  await expect(panel.getByRole('button', { name: 'Chiedi: Passate del tempo insieme' })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('button', { name: /^Amici/ })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('somebody says yes to teaching the player, and is mourned when they die', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await openWorld(page, 'lifeMentor');
  await go(page, /^Persone/);
  // Who thinks best of the player comes first.
  await page.getByTestId('known-person').first().getByRole('link').click();
  const panel = page.getByTestId('person-opinion');
  await panel.getByRole('button', { name: /^Chiedi: Chiedi di insegnarti/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(panel.getByRole('status')).toContainText('accetta di insegnarti');
  await expect(panel).toContainText('Ti insegna ');
  await go(page, /^Persone/);
  await page.getByRole('button', { name: 'Mentore e allievi 1' }).click();
  await expect(page.getByTestId('known-person')).toHaveCount(1);
  await runTill(page, async () => /2028/.test((await page.getByTestId('date').textContent())!), '4', 120_000);
  await expect(page.getByRole('button', { name: 'Mentore e allievi 0' })).toBeVisible();
  await go(page, /^Panoramica/);
  await expect(page.locator('.news-line').filter({ hasText: /^Hai perso .+, che ti faceva da mentore\.$/ })).toBeVisible();
  expect(errors).toEqual([]);
});

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`who has something to thank the player for may vote with them, and it is said when they do, at ${size.width} by ${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'friendVotes');
    await go(page, /^Decisioni/);
    const before = page.getByTestId('leanings');
    await expect(before).toContainText('Carla Caprioli potrebbe votare a tuo favore: ');
    await expect(before).toContainText('Non è una promessa');
    const recent = page.getByTestId('recent-motion');
    await runTill(page, async () => (await recent.count()) > 0, '2');
    await expect(recent.getByTestId('person-said')).toContainText('Carla Caprioli ha votato a tuo favore: ');
    await expect(before).toHaveCount(0);
    await go(page, /^Panoramica/);
    await expect(page.getByTestId('person-said').first()).toContainText('Carla Caprioli ha votato a tuo favore: ');
    // Why, where all of it is said.
    await page.getByTestId('person-said').first().getByRole('link').click();
    await expect(page.getByTestId('person-opinion')).toContainText('Hai messo soldi nella sua azienda quando servivano');
    expect(errors).toEqual([]);
  });
}
