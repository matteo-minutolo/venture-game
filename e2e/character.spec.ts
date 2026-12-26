/** The character in a game: people the family knows, a course begun and left, and a face and traits given in a game begun before there were any. */
import { expect, test } from '@playwright/test';
import { openWorld, watchErrors } from './helpers';

test('whom the family knows is on the page of the character, with the trait that is known of each', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await page.getByRole('link', { name: 'Personaggio', exact: true }).click();
  const contacts = page.getByTestId('family-contacts');
  const first = contacts.locator('li.beside-face').first();
  // Its name comes with the face, which says whether it is of a man or of a woman.
  const badge = first.locator('.trait-badges li').first();
  await expect(badge).toHaveText(/\p{L}/u);
  const trait = (await badge.textContent())!.trim();
  const name = (await first.getByRole('link').first().textContent())!;
  await first.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.getByText('Conoscente di famiglia')).toBeVisible();
  const card = page.getByTestId('person-traits');
  await card.getByText(trait, { exact: true }).click();
  await expect(card).toContainText('Per te:');
  await expect(card).not.toContainText(/[{}]|undefined/);
  expect(errors).toEqual([]);
});

test('a course is begun on the terms that are read, weighs on the attention, and can be left', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await page.getByRole('link', { name: /^Carriera/ }).first().click();
  const studies = page.getByTestId('studies');
  await studies.getByRole('button', { name: 'Vedi i corsi' }).click();
  await studies.getByRole('radio', { name: /^Master/ }).check({ force: true });
  await studies.getByRole('radio', { name: 'Finanza' }).check({ force: true });
  const after = /Dopo ne useresti\s*(\d+) su/.exec((await studies.textContent())!)![1]!;
  await studies.getByRole('button', { name: 'Iscriviti: Master, Finanza' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('study-now')).toContainText('Stai seguendo: Master, Finanza');
  // What was said before is how it is.
  await expect(page.getByTestId('career-attention')).toContainText(`${after} su`);
  await page.getByRole('button', { name: 'Lascia il corso' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('study-now')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('in a game begun before characters a face and some traits are given once', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Nuova partita' })).toBeVisible();
  await page.getByTestId('import-file').setInputFiles('tests/fixtures/v8-presidente.vgsave');
  await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
  await page.getByTestId('resume').getByRole('button').click();
  await page.getByTestId('can-choose').getByRole('link').click();
  await page.getByRole('button', { name: 'Scegli volto e carattere' }).click();
  const chooser = page.getByTestId('chooser');
  const act = chooser.getByRole('button', { name: 'Conferma volto e carattere' });
  await expect(act).toBeDisabled();
  await chooser.getByRole('radio', { name: 'Volto 3', exact: true }).check({ force: true });
  for (const i of [0, 3]) await chooser.getByRole('checkbox').nth(i).check({ force: true });
  await act.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('choose-character')).toHaveCount(0);
  await page.getByRole('link', { name: 'La tua scheda' }).click();
  await expect(page.getByTestId('person-traits').locator('summary')).toHaveCount(2);
  await expect(page.getByTestId('person-traits')).toContainText('In questa partita il carattere conta solo in ciò che riguarda te');
  expect(errors).toEqual([]);
});
