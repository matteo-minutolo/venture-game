/** People and what they can do, the career of the player, and the way from a seat on a board to its chair. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { confirmAtEverySize, openMine, openWorld, runUntil } from './helpers';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

test('a director becomes Chair, puts an item off and names a successor', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'contender');
  await openMine(page);
  const desk = page.getByTestId('chair-desk');
  await confirmAtEverySize(page, desk.getByRole('button', { name: 'Candidati alla presidenza' }));
  await runUntil(page, '2027-04-01', '2');
  await page.getByTestId('open-motions').locator('[data-kind="electChair"]').getByRole('button', { name: 'Favorevole' }).click();
  await runUntil(page, '2027-04-03', '1');
  await expect(desk.getByRole('heading', { name: 'Il tavolo del Presidente' })).toBeVisible();
  await expect(desk).not.toContainText('andrà al voto');

  const course = page.getByTestId('waiting-motions').locator('[data-kind="course"]');
  await expect(course).toContainText('1 lug 2027');
  await confirmAtEverySize(page, course.getByRole('button', { name: /^Rinvia alla riunione dopo: / }));
  await expect(course).toContainText('1 ott 2027');

  await desk.getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }).click();
  const candidate = page.getByTestId('candidates-ceo').getByRole('listitem').first();
  const name = (await candidate.getByRole('link').first().textContent())!;
  await confirmAtEverySize(page, candidate.getByRole('button', { name: `Proponi: ${name}` }));
  await expect(page.getByTestId('waiting-motions').locator('[data-kind="replaceCeo"]')).toContainText(name);

  // Chair since the election, not since the day they sat down.
  await link(page, 'Carriera').click();
  await expect(page.getByTestId('career-posts').getByRole('listitem')).toContainText(/Presidente.*dal [12] apr 2027/);
  expect(errors).toEqual([]);
});

test('the person page tells ability, reach and how sure the estimate is', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'promising');
  await openMine(page);
  await page.getByTestId('governance').locator('.gov-post').first().getByRole('link').click();
  const abilities = page.getByTestId('abilities');
  await expect(abilities.getByRole('listitem')).toHaveCount(5);
  // The one their post asks for comes first.
  await expect(abilities.getByRole('listitem').first()).toContainText('Guida');
  for (const row of await abilities.getByRole('listitem').all()) {
    await expect(row).toContainText(/[1-5](,5)? su 5, può arrivare a [1-5](,5)?/);
    await expect(row.locator('[data-part="maybe"]')).toHaveCount(1);
  }
  await expect(abilities).toContainText('stima molto buona');
  await expect(abilities).toContainText('quelle trasparenti fin dove può arrivare');

  // Somebody the player has nothing to do with is seen from afar.
  await link(page, 'Classifiche').click();
  await page.getByRole('button', { name: 'Fama', exact: true }).click();
  await page.getByTestId('fame-row').first().getByRole('link').first().click();
  await expect(page.getByTestId('person-page')).toBeVisible();
  await expect(abilities).toContainText('stima incerta');
  await expect(page.getByTestId('person-page')).not.toContainText(/[{}]|undefined|NaN/);
  expect(errors).toEqual([]);
});

test('Carriera shows posts, attention and growth after five years', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'career', '1 gen 2032');
  await link(page, 'Carriera').click();
  await expect(page.getByTestId('career-posts').getByRole('listitem')).toHaveCount(1);
  await expect(page.getByTestId('career-posts')).toContainText(/Presidente.*dal 1 gen 2032/);
  await expect(page.getByTestId('career-attention')).toContainText('10 su 100');
  await expect(page.getByTestId('abilities').getByRole('listitem')).toHaveCount(5);

  const history = page.getByTestId('career-history');
  await expect(history.getByRole('listitem')).toHaveCount(6);
  await expect(history).toContainText('Nel 2032');
  // One line a year, for who has them read aloud.
  await expect(history.locator('tbody tr')).toHaveCount(5);
  await expect(page.getByTestId('career-head')).toContainText('Studi: ');
  for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    expect(await page.evaluate(() => {
      const scroller = document.querySelector('.page')!;
      return scroller.scrollWidth - scroller.clientWidth;
    })).toBe(0);
  }
  await expect(page.locator('main')).not.toContainText(/[{}]|undefined|NaN/);
  expect(errors).toEqual([]);
});
