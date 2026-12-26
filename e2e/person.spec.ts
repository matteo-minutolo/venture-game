/** The card of a person and the faces beside the names, from a list to a relative and back. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openMine, openWorld, watchErrors } from './helpers';

/** Nothing of the page is wider than the window. */
const isWithin = async (page: Page) => expect(await page.evaluate(() => {
  const scroller = document.querySelector('.page') ?? document.documentElement;
  return scroller.scrollWidth - scroller.clientWidth;
})).toBe(0);

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`from a ranking to a person, to a relative and back, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'vote');
    await page.getByRole('link', { name: 'Classifiche', exact: true }).click();
    const drawn = page.locator('.faced .portrait svg:not(.waiting)');
    // They are drawn a few at a time, those on show first.
    const names = page.locator('.faced');
    await expect(names.first()).toBeVisible();
    await expect.poll(() => drawn.count(), { timeout: 30_000 }).toBeGreaterThan(12);

    // The first of them with relatives.
    const card = page.getByTestId('person-page');
    const title = card.getByRole('heading', { level: 1 });
    const family = page.getByTestId('person-relatives').getByRole('listitem').getByRole('link');
    for (let i = 0; ; i++) {
      expect(i, 'nobody of the first ten has a relative').toBeLessThan(10);
      const name = (await names.nth(i).textContent())!;
      await names.nth(i).click();
      await expect(title).toHaveText(name);
      if ((await family.count()) > 0) break;
      await page.goBack();
      await expect(names.first()).toBeVisible();
    }
    const first = (await title.textContent())!;
    await expect(card.locator('.portrait-page svg:not(.waiting) path').first()).toBeAttached();
    await expect(page.getByTestId('person-story')).toContainText('Nasce');
    await expect(card).not.toContainText(/[{}]|undefined|NaN|in arrivo/);
    await isWithin(page);

    const relative = (await family.first().textContent())!;
    await family.first().click();
    await expect(title).toHaveText(relative);
    await expect(card).not.toContainText(/[{}]|undefined|NaN|in arrivo/);
    // Whoever is a relative of one has that one among their own.
    await expect(family.filter({ hasText: first })).toHaveCount(1);
    await isWithin(page);

    await page.getByRole('link', { name: 'Indietro' }).or(page.getByRole('button', { name: 'Indietro' })).click();
    await expect(title).toHaveText(first);
    expect(errors).toEqual([]);
  });
}

test('whoever opens a card from far down a ranking comes back there', async ({ page }) => {
  await openWorld(page, 'small');
  await page.getByRole('link', { name: 'Classifiche', exact: true }).click();
  const list = page.getByRole('region', { name: 'Persone più ricche' });
  await expect(list.locator('.faced').first()).toBeVisible();
  await list.evaluate((element) => { element.scrollTop = 1500; });
  const row = list.locator('[data-index="48"] .faced');
  const name = (await row.textContent())!;
  await row.click();
  await expect(page.getByTestId('person-page').getByRole('heading', { level: 1 })).toHaveText(name);
  await page.goBack();
  await expect(row).toBeInViewport();
  expect(await list.evaluate((element) => element.scrollTop)).toBe(1500);
});

test('who sits on a board has a face there, the same each time the world is opened', async ({ page }) => {
  const errors = watchErrors(page);
  const seen: string[] = [];
  for (let i = 0; i < 2; i++) {
    await openWorld(page, 'vote');
    await openMine(page);
    const seat = page.locator('.gov-seats li').first();
    await seat.scrollIntoViewIfNeeded();
    const face = seat.locator('.portrait svg:not(.waiting)');
    await expect(face).toHaveCount(1, { timeout: 30_000 });
    seen.push(bare(await face.innerHTML()));
  }
  expect(seen[0]).toContain('<path');
  expect(seen[1]).toBe(seen[0]);
  expect(errors).toEqual([]);
});

/** Without the names of the parts of a picture, which are given in the order they are drawn. */
const bare = (svg: string) => svg.replaceAll(/(id="|url\(#|href="#)[^")]+/g, '$1');
