/**
 * Work offered to the player, asked for, paid and left. What a world has is read in the page: figures, names and
 * days are for the game to choose.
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
  // Yes or no is for the game: a yes is a post, a no is folded away with its reason, unless nobody was wanted any more.
  await expect(applications).toHaveCount(0);
  const hired = page.getByTestId('career-posts').filter({ hasText: company });
  const refused = page.getByRole('button', { name: '1 candidatura respinta o ritirata' });
  if (await refused.isVisible()) {
    await refused.click();
    await expect(applications).toContainText(/Potrai riprovare dal/);
  } else if (!(await hired.isVisible())) {
    await expect(page.getByTestId('work-notice')).toContainText('per ora non prende nessuno');
  }
  await isSound(page);
  expect(errors).toEqual([]);
});

test('an offer refused says first that the company will not come back for a year', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'offer');
  await openCareer(page);
  const offer = page.getByTestId('job-offer');
  await offer.getByRole('button', { name: /^Rifiuta/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Per un anno non ti cercherà più');
  await dialog.getByRole('button', { name: 'Conferma' }).click();
  await expect(offer).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('time stops for an offer of work only for who has no post, until they say otherwise in Decisioni', async ({ page }) => {
  const errors = watchErrors(page);
  const box = page.getByLabel('Metti in pausa per le offerte di lavoro');
  await openWorld(page, 'small');
  await page.getByRole('link', { name: /^Decisioni/ }).first().click();
  await expect(box).toBeChecked();
  // A seat on a board is a post.
  await openWorld(page, 'vote');
  await page.getByRole('link', { name: /^Decisioni/ }).first().click();
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
  const others = page.getByLabel('Metti in pausa per decisioni, aumenti di capitale e imprevisti');
  await others.click();
  await expect(others).not.toBeChecked();
  await expect(box).toBeChecked();
  expect(errors).toEqual([]);
});

test('whoever looks after the finance is paid each month, may ask for capital, and does not choose the course', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await openWorld(page, 'offer');
  await openCareer(page);
  const offer = page.getByTestId('job-offer');
  await offer.getByRole('button', { name: /^Accetta/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  const pay = page.getByTestId('career-pay');
  await expect(pay).toContainText('Lo stipendio base non arriva');
  const euros = (text: string | null) => Number(/€\s*([\d.]+)/.exec(text!)![1]!.replaceAll('.', ''));
  const net = euros(await pay.textContent());
  const cash = page.getByTestId('cash');
  const before = euros(await cash.textContent());
  await runUntil(page, '2027-02-02', '2');
  // The pay has come in and the expenses of a month have gone out: as much as the overview says of a month.
  const change = euros(await cash.textContent()) - before;
  await link(page, 'Panoramica').click();
  const month = page.locator('main').getByText('Bilancio del mese').locator('..');
  await expect(month).toContainText(Math.abs(change).toLocaleString('it-IT', { useGrouping: true }));
  expect(net).toBeGreaterThan(0);

  await openCareer(page);
  await page.getByTestId('career-posts').getByRole('link').first().click();
  const desk = page.getByTestId('mandate');
  await expect(desk).toContainText('Il tuo incarico: Finanza');
  await expect(desk).toContainText('Il resto lo decide chi guida l’azienda: persone, rotta');
  await expect(desk.getByRole('button', { name: 'Chiedi capitale' })).toBeEnabled();
  await expect(desk.getByRole('button', { name: 'Cambia rotta' })).toHaveCount(0);
  await isSound(page);
  expect(errors).toEqual([]);
});
