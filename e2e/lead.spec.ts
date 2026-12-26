/**
 * A company led by the player, from its page and from what happens to it. What a world has is read in the page:
 * figures, names and days are for the game to choose.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { confirmAtEverySize, dayOf, openWorld, runTill, runUntil } from './helpers';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const openCareer = (page: Page) => page.getByRole('link', { name: /^Carriera/ }).first().click();
/** The page of the one company they hold: that of who leads it opens on what they do there. */
async function openMine(page: Page): Promise<void> {
  await link(page, 'Portafoglio').click();
  await page.locator('.company-link').first().click();
  await expect(page.getByTestId('mandate')).toBeVisible();
}
const isSound = (page: Page) => expect(page.locator('main, #root').first()).not.toContainText(/[{}]|undefined|NaN/);

test('who leads a company fills an empty post', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await openMine(page);
  const desk = page.getByTestId('mandate');
  const choose = desk.getByRole('button', { name: /^Scegli chi assumere/ });
  const before = await choose.count();
  expect(before).toBeGreaterThan(0);
  await choose.first().click();
  const hire = desk.getByRole('table').getByRole('button', { name: /^Assumi: / }).first();
  const name = (await hire.getAttribute('aria-label'))!.replace('Assumi: ', '');
  await confirmAtEverySize(page, hire);
  await expect(desk.getByRole('status')).toContainText(name);
  await expect(choose).toHaveCount(before - 1);
  await expect(desk.getByRole('link', { name, exact: true })).toBeVisible();
  await isSound(page);
  expect(errors).toEqual([]);
});

test('a setback is answered, and says at once how it went', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'setback');
  await page.getByRole('link', { name: /^Decisioni/ }).first().click();
  const card = page.getByTestId('setback-card');
  await expect(card).toHaveCount(1);
  const options = card.getByRole('button', { name: /^Scegli: / });
  // The words on the last button shown are those of what is then done.
  const label = (await options.last().getAttribute('aria-label'))!.replace('Scegli: ', '');
  await isSound(page);
  await confirmAtEverySize(page, options.last());
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('setback-outcomes')).toContainText(/È andata (bene|male)/);
  await expect(page.getByTestId('setback-outcomes')).toContainText(`Hai scelto: «${label}»`);
  // The keyboard goes on from what came of it, not from the top of the page.
  await expect(page.getByTestId('setback-outcomes').locator('li > div').first()).toBeFocused();
  await isSound(page);
  expect(errors).toEqual([]);
});

test('three companies at once, and what a fourth would take, before saying yes and after', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'manyPosts');
  await openCareer(page);
  const posts = page.getByTestId('career-posts');
  await expect(posts).toContainText('Presidente');
  expect(new Set(await posts.locator('.company-link').allTextContents()).size).toBe(3);
  for (const role of ['Amministratore delegato', 'Presidente', 'Consigliere']) await expect(posts).toContainText(role);
  const attention = page.getByTestId('career-attention');
  const [used, limit] = (await attention.locator('strong').textContent())!.match(/\d+/g)!.map(Number) as [number, number];
  expect(used).toBeLessThanOrEqual(limit);
  await expect(attention).toContainText('Sei dentro il limite');

  // What it will be is said on the offer, and is what it then is.
  const offer = page.getByTestId('job-offer');
  const [, after] = /Dopo ne useresti\s*(\d+) su/.exec((await offer.textContent())!)!;
  expect(Number(after)).toBeGreaterThan(limit);
  await expect(offer).toContainText('Oltre il limite');
  await offer.getByRole('button', { name: /^Accetta/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(attention.locator('strong')).toHaveText(`${after} su ${limit}`);
  await expect(attention).toContainText('Oltre il limite: dove guidi un’azienda');
  await isSound(page);
  expect(errors).toEqual([]);
});

test('who has a certain trait may do something that others may not: the choice says why, and how it went', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'setbackByTrait');
  await page.getByRole('link', { name: /^Decisioni/ }).first().click();
  const mark = page.getByTestId('setback-trait');
  await expect(mark).toHaveText('Puoi farlo perché sei Spregiudicata');
  await expect(mark.locator('svg')).toBeVisible();
  const choice = page.getByTestId('setback-card').getByRole('button', { name: 'Scegli: Fagli capire che senza di voi resterebbe a mani vuote' });
  for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    await mark.scrollIntoViewIfNeeded();
    await expect(choice).toBeInViewport({ ratio: 1 });
    await isSound(page);
  }
  await confirmAtEverySize(page, choice);
  await expect(page.getByTestId('setback-outcomes')).toContainText('Hai scelto: «Fagli capire che senza di voi resterebbe a mani vuote»');
  expect(errors).toEqual([]);
});

test('a setback left without an answer ends by the prudent choice, and the page says so', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await openWorld(page, 'setback');
  await page.getByRole('link', { name: /^Decisioni/ }).first().click();
  const card = page.getByTestId('setback-card');
  const [, prudent] = /Se non rispondi, si fa la scelta più prudente: «([^»]+)»/.exec((await card.textContent())!)!;
  await runTill(page, async () => (await card.count()) === 0, '1');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('setback-outcomes')).toContainText(`Non hai risposto, e si è fatta la scelta prudente: «${prudent}»`);
  await isSound(page);
  expect(errors).toEqual([]);
});

test('a CEO whom the board votes out is told at once, and leads nothing any more', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'votedOut');
  await openCareer(page);
  const posts = page.getByTestId('career-posts');
  await expect(posts).toContainText('Amministratore delegato');
  await page.keyboard.press('1');
  const notice = page.getByTestId('work-notice');
  await expect(notice).toContainText('ti ha tolto l’incarico: amministratore delegato', { timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Pausa', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(posts).not.toContainText('Amministratore delegato');
  await isSound(page);
  expect(errors).toEqual([]);
});

test('a seat left to somebody else is taken back from the day the page says, not before', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await openMine(page);
  await confirmAtEverySize(page, page.getByTestId('chair-desk').getByRole('button', { name: 'Lascia il consiglio' }));
  const theirs = page.getByTestId('seat-delegated');
  const back = theirs.getByRole('button', { name: 'Torna nel consiglio' });
  await expect(back).toBeDisabled();
  await runUntil(page, dayOf((await theirs.textContent())!), '2');
  await expect(back).toBeEnabled();
  await confirmAtEverySize(page, back);
  await expect(page.getByTestId('chair-desk')).toBeVisible();
  await expect(theirs).toHaveCount(0);
  await expect(link(page, 'Portafoglio')).toBeVisible();
  expect(errors).toEqual([]);
});
