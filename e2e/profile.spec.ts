import { expect, test } from '@playwright/test';
import { openWorld } from './helpers';

test('the page of a company opens with its profile: who it is in a few sentences, then its story', async ({ page }) => {
  await openWorld(page, 'holder');
  // A company of the player, then one they hold nothing of: both have a profile.
  await page.getByRole('navigation').getByRole('link', { name: 'Portafoglio' }).click();
  await page.getByTestId('portfolio-table').locator('.company-link').first().click();
  const name = (await page.getByTestId('company-name').textContent())!;
  const profile = page.getByTestId('profile');
  await expect(profile.getByRole('heading', { name: 'Profilo' })).toBeVisible();
  const summary = page.getByTestId('profile-summary');
  await expect(summary).toContainText(name);
  // Founded somewhere in some year, and where it stands today.
  await expect(summary).toHaveText(/ (a|ad) [A-Z]/);
  await expect(summary).toHaveText(/\b(19|20)\d{2}\b/);
  await expect(summary).toHaveText(/(è|È) in borsa/);
  await expect(summary).not.toHaveText(/[{}]|undefined/);
  const sentences = (await summary.textContent())!.split(/(?<=\.)\s/);
  expect(sentences.length).toBeGreaterThanOrEqual(2);
  expect(sentences.length).toBeLessThanOrEqual(4);
  await expect(profile.getByRole('heading', { name: 'Storia' })).toBeVisible();
  const story = page.getByTestId('story').locator('li:not(.story-gap)');
  await expect(story.first()).toHaveText(/^[a-z]{3} \d{4}Nasce (a|ad) /);
  // At the top of the wide column, above the chart, in view without scrolling, and beside what the player can do.
  await expect(profile).toBeInViewport({ ratio: 1 });
  const box = (await profile.boundingBox())!;
  expect(box.y).toBeLessThan((await page.getByRole('heading', { name: 'Andamento' }).boundingBox())!.y);
  const actions = (await page.getByTestId('action-panel').boundingBox())!;
  expect(Math.abs(actions.y - box.y)).toBeLessThan(4);

  await page.getByRole('navigation').getByRole('link', { name: 'Mercato' }).click();
  await page.locator('.company-link').nth(3).click();
  await expect(page.getByTestId('profile-summary')).toHaveText(/\d{4}/);
  await expect(page.getByTestId('profile-summary')).not.toContainText(name);

  // It closes down to its header, from the keyboard too, and stays closed on the next company.
  const fold = page.getByTestId('profile').getByRole('button', { name: 'Nascondi il profilo' });
  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await fold.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('profile-summary')).toBeHidden();
  await expect(page.getByTestId('profile').getByRole('heading', { name: 'Profilo' })).toBeVisible();
  const closed = (await page.getByTestId('profile').boundingBox())!;
  expect(closed.height).toBeLessThan(70);
  await page.getByRole('navigation').getByRole('link', { name: 'Mercato' }).click();
  await page.locator('.company-link').nth(1).click();
  await expect(page.getByTestId('profile-summary')).toBeHidden();
  await page.getByTestId('profile').getByRole('button', { name: 'Mostra il profilo' }).click();
  await expect(page.getByTestId('profile-summary')).toBeVisible();
});
