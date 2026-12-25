/**
 * The working life of the player, from the first button to what comes of it: offers, applications, leaving,
 * a company they lead. What a world has is read in the page: figures, names and days are for the game to choose.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { confirmAtEverySize, dayOf, openWorld, runUntil } from './helpers';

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

test('an offer accepted is a post, and a post can be left, knowing first what it costs', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'offer');
  await openCareer(page);
  const offer = page.getByTestId('job-offer');
  const company = (await offer.getByRole('link').first().textContent())!.trim();
  await expect(offer).toContainText(/Al mese, prima delle tasse/);
  await isSound(page);
  await confirmAtEverySize(page, offer.getByRole('button', { name: /^Accetta/ }));
  await expect(offer).toHaveCount(0);
  const posts = page.getByTestId('career-posts');
  await expect(posts).toContainText(company);

  await posts.getByRole('button', { name: /^Dimettiti/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(/fama/);
  await expect(dialog).toContainText(/comprare (e|o) vendere/);
  await dialog.getByRole('button', { name: 'Conferma' }).click();
  await expect(posts.getByRole('button', { name: /^Dimettiti/ })).toHaveCount(0);
  await isSound(page);
  expect(errors).toEqual([]);
});

test('an application is answered by the day it says', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await openWorld(page, 'renowned');
  await openCareer(page);
  await page.getByRole('button', { name: 'Vedi chi cerca qualcuno' }).click();
  const ask = page.getByTestId('open-posts').getByRole('button', { name: /^Candidati: Dirigente/, disabled: false }).first();
  await expect(ask).toBeEnabled();
  await confirmAtEverySize(page, ask);
  const applications = page.getByTestId('applications').getByRole('listitem');
  await expect(applications).toHaveCount(1);
  const company = (await applications.getByRole('link').first().textContent())!.trim();
  // The day it was made may be there too: the answer comes after it.
  const due = (await applications.textContent())!.match(/\d{1,2} [a-z]{3} \d{4}/g)!.map((day) => dayOf(day)).sort().at(-1)!;

  await runUntil(page, due, '1');
  await runUntil(page, dayOf(due, 2), '1');
  // Yes or no is for the game: a yes is a post, a no is written where the question was, with its reason.
  const hired = page.getByTestId('career-posts').filter({ hasText: company });
  const refused = applications.filter({ hasText: /Potrai riprovare|riprovare dal/ });
  await expect(hired.or(refused).first()).toBeVisible();
  await isSound(page);
  expect(errors).toEqual([]);
});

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
