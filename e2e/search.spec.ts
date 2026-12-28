/** Who is to lead a company, or to join its executives, looked for among everybody: from each place that asks for somebody. Names and figures are read in the page. */
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { beginCompany, newGame, openWorld, watchErrors } from './helpers';

const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }];
const search = (page: Page) => page.getByTestId('people-search');
const rows = (page: Page) => search(page).getByTestId('sought');
const chosen = (page: Page) => search(page).getByRole('button', { name: /^Scegli / });
const nameOf = async (button: Locator) => (await button.getAttribute('aria-label'))!.replace('Scegli ', '');
/** The one asked before anybody is taken, over the search. */
const asked = (page: Page) => page.getByRole('dialog').last();

async function openFirst(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
}

/** At each size the window is whole in the page, only its list scrolls, and no word of it is broken or pushed out. */
async function isWhole(page: Page): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(rows(page).first()).toBeVisible();
    await expect(search(page)).toBeInViewport({ ratio: 1 });
    await expect(search(page)).not.toContainText(/[{}]|undefined|NaN/);
    expect(await search(page).evaluate((box) => {
      const list = box.querySelector('.table-scroll')!, root = document.documentElement;
      return [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight, list.scrollWidth - list.clientWidth, root.scrollWidth - innerWidth, root.scrollHeight - innerHeight];
    })).toEqual([0, 0, 0, 0, 0]);
    // The rows on show, and what each cell says.
    expect(await rows(page).evaluateAll((all) => all.flatMap((row) => [...row.children].filter((cell) => cell.scrollHeight > row.clientHeight).map((cell) => cell.textContent)))).toEqual([]);
  }
  await page.setViewportSize(SIZES[0]!);
}

test('whoever founds a company looks for who leads it among everybody, reads of one, and comes back to where they were', async ({ page }) => {
  const errors = watchErrors(page);
  await newGame(page, { start: 'large' });
  await beginCompany(page, 'Carriera', 'Officine Riva');
  await page.getByRole('button', { name: 'Avanti: chi la guida' }).click();
  const few = page.locator('.found-leaders li');
  await expect(few.first()).toBeVisible();
  const before = await few.count();
  await page.getByRole('button', { name: 'Cerca qualcun altro' }).click();
  await expect(rows(page).first()).toBeVisible();
  await search(page).getByRole('button', { name: 'Tutto il mercato' }).click();
  await expect(search(page).getByRole('status')).toContainText('persone verrebbero');
  await isWhole(page);

  await search(page).getByRole('combobox').selectOption({ label: 'Quanto chiede' });
  await search(page).locator('.table-scroll').evaluate((list) => list.scrollTo(0, 74 * 60));
  const one = search(page).locator('[data-index="62"] a');
  const name = (await one.textContent())!;
  await one.click();
  await expect(search(page)).toHaveCount(0);
  await expect(page.locator('main')).toContainText(name);
  await page.goBack();
  await expect(search(page).getByRole('link', { name, exact: true })).toBeFocused();
  await expect(search(page).getByRole('link', { name, exact: true })).toBeInViewport();
  await expect(search(page).getByRole('combobox')).toHaveValue('pay');

  await search(page).locator('[data-index="62"]').getByRole('button', { name: /^Scegli / }).click();
  await expect(asked(page)).toContainText('Quote che ti restano');
  await asked(page).getByRole('button', { name: 'Scegli', exact: true }).click();
  await expect(search(page)).toHaveCount(0);
  await expect(page.getByRole('radio', { name, exact: true })).toBeChecked();
  await expect(few).toHaveCount(before + 1);
  await page.getByRole('button', { name: 'Avanti: i soldi' }).click();
  await page.getByLabel('Quanto ci metti di tasca tua').fill('100000');
  await expect(page.getByTestId('money-lasts')).toContainText('i soldi bastano per');
  await page.getByRole('button', { name: 'Fonda Officine Riva' }).click();
  await expect(page.getByTestId('company-name')).toHaveText('Officine Riva');
  await expect(page.locator('main')).toContainText(name);
  expect(errors).toEqual([]);
});

test('an executive found by name, with the keyboard alone', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await openFirst(page);
  await page.getByRole('button', { name: /^Scegli chi assumere/ }).first().click();
  await page.getByRole('button', { name: 'Cerca qualcun altro' }).focus();
  await page.keyboard.press('Enter');
  await expect(search(page).getByLabel('Cerca un nome')).toBeFocused();
  await isWhole(page);
  const name = await nameOf(chosen(page).first());
  await page.keyboard.type(name);
  await expect(rows(page)).toHaveCount(1);
  await search(page).getByRole('link', { name, exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(chosen(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(asked(page)).toContainText('Compenso al mese');
  // Escape leaves what is asked, and then the search.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(chosen(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await asked(page).getByRole('button', { name: 'Conferma' }).click();
  await expect(search(page)).toHaveCount(0);
  await expect(page.getByTestId('mandate')).toContainText(`${name} lavora ora per l’azienda.`);
  await expect(page.getByTestId('mandate').getByRole('link', { name, exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a company of one’s own is handed over today, and the board is told whom to choose for another', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'wantedIdea', /./);
  await openFirst(page);
  await page.getByRole('button', { name: 'Cerca chi la guidi' }).click();
  await isWhole(page);
  const lead = await nameOf(chosen(page).first());
  await chosen(page).first().click();
  for (const words of ['da oggi', 'Tu lasci la guida oggi', 'Le quote che chiede escono dalle tue', 'nasce un consiglio', 'Le tue quote']) await expect(asked(page)).toContainText(words);
  await asked(page).getByRole('button', { name: 'Conferma' }).click();
  await expect(search(page)).toHaveCount(0);
  await expect(page.locator('main')).toContainText(`${lead} diventa amministratore delegato`);

  await openWorld(page, 'chair');
  await openFirst(page);
  await page.getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }).click();
  await page.getByRole('button', { name: 'Cerca qualcun altro' }).click();
  await isWhole(page);
  const name = await nameOf(chosen(page).first());
  await chosen(page).first().click();
  await expect(asked(page)).toContainText('Decide il consiglio, alla prossima riunione.');
  await asked(page).getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('waiting-motions')).toContainText(name);
  await expect(page.getByTestId('waiting-motions')).toContainText('al mese');
  expect(errors).toEqual([]);
});

test('while time runs the search stays open, and the days go by', async ({ page }) => {
  await openWorld(page, 'leading');
  await openFirst(page);
  await page.getByRole('button', { name: /^Scegli chi assumere/ }).first().click();
  await page.keyboard.press('2');
  await page.getByRole('button', { name: 'Cerca qualcun altro' }).click();
  await search(page).getByRole('button', { name: 'Tutto il mercato' }).click();
  const day = await page.getByTestId('date').textContent();
  await expect(page.getByTestId('date')).not.toHaveText(day!, { timeout: 20_000 });
  await expect(rows(page).first()).toBeVisible();
});
