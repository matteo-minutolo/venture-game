/** The day who is played dies: time stops by itself, it is asked as whom to go on, and the game goes on as them; or, with nobody left, the book of the family opens on its last page. */
import { expect, test } from '@playwright/test';
import { openWorld, runTill, watchErrors } from './helpers';

test('one goes on as a child, who has the name, the shares and the days to come', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'lastMonth');
  const passage = page.getByTestId('passage');
  await runTill(page, async () => (await passage.count()) > 0, '2');
  await expect(passage).toContainText('Il tempo resta fermo finché vuoi.');
  await passage.getByRole('button', { name: 'Continua' }).click();
  await expect(passage).toContainText('Continui tu');
  await passage.getByRole('button', { name: 'Continua come Leo' }).click();
  await expect(passage).toHaveCount(0);
  await expect(page.getByTestId('date')).toHaveText('1 feb 2027');
  // Time runs again, for who is played now.
  await page.keyboard.press('2');
  await expect(page.getByTestId('date')).not.toHaveText('1 feb 2027');
  await page.keyboard.press('Space');
  await page.getByRole('navigation').getByRole('link', { name: /^Famiglia/ }).click();
  await page.getByRole('button', { name: 'Storia' }).click();
  await expect(page.getByTestId('story')).toContainText('Leo');
  expect(errors).toEqual([]);
});

test('with nobody left the story ends, and is there to be read', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'lastOfAll');
  const end = page.getByTestId('dynasty-end'), farewell = page.getByTestId('passage');
  await runTill(page, async () => (await farewell.count()) > 0, '2');
  await expect(farewell).toContainText('finisce la famiglia');
  await farewell.getByRole('button', { name: 'Apri il loro libro' }).click();
  await expect(end).toContainText('Qui finisce la storia');
  await expect(end).toContainText('Una generazione');
  await end.getByRole('button', { name: 'Pagina precedente' }).click();
  await expect(end).toContainText('Capitolo primo');
  await end.getByRole('button', { name: 'Comincia un’altra storia' }).click();
  await expect(end).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('in a game of before, who has nobody is told in time, and finds who comes from them', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await openWorld(page, 'lastInLine');
  const notice = page.getByTestId('family-notice');
  await runTill(page, async () => (await notice.count()) > 0, '1');
  await expect(notice).toContainText('Dopo di te non continuerebbe nessuno');
  await notice.getByRole('link', { name: 'Vai alla famiglia' }).click();
  await page.getByRole('button', { name: 'Cerca chi discende da te' }).click();
  await page.getByLabel('Nome 1').fill('Ada');
  await page.getByRole('button', { name: 'Ritrovali' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('family-asks')).toHaveCount(0);
  await page.getByRole('button', { name: 'Eredità' }).click();
  await expect(page.getByTestId('estate')).toContainText('Ada');
  expect(errors).toEqual([]);
});
