/** The logo of a founded company: drawn by hand, described in words, changed later, and still the same after a reload and in an exported game. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { beginCompany, finishCompany, logoOnPage, newGame, saveAndReload, watchErrors } from './helpers';

const editor = (page: Page) => page.getByRole('dialog', { name: /^Il logo di/ });
const inEditor = (page: Page, name: string | RegExp) => editor(page).getByRole('button', { name });
const canvas = (page: Page) => editor(page).getByRole('application');
const use = 'Usa questo logo';
const openCompany = async (page: Page) => {
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
};
/** Adds a disc behind or before what there is. */
async function addDisc(page: Page): Promise<void> {
  await editor(page).getByText('Forme', { exact: true }).click();
  await inEditor(page, /^Aggiungi: Disco/).first().click();
}
/** What the drawing is, wherever it is shown. */
const drawing = (page: Page) => canvas(page).evaluate((e) => e.innerHTML);

test('logo editor: a logo drawn by hand is the one of the company, everywhere and after a reload', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await beginCompany(page, 'Carriera', 'Verde Oro');
  await page.getByRole('button', { name: /^Disegnalo tu/ }).click();
  await expect(inEditor(page, use)).toBeVisible();
  const elements = editor(page).getByRole('button', { name: /^Seleziona / });
  const before = await elements.count();
  await addDisc(page);
  await expect(elements).toHaveCount(before + 1);
  await inEditor(page, 'Annulla').click();
  await expect(elements).toHaveCount(before);
  await inEditor(page, 'Ripeti').click();
  await expect(elements).toHaveCount(before + 1);
  // By keyboard: what is selected moves.
  const still = await drawing(page);
  await canvas(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => drawing(page)).not.toBe(still);
  // Fits the smallest window it is made for.
  await expect(inEditor(page, use)).toBeInViewport({ ratio: 1 });
  await inEditor(page, use).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Il tuo' })).toBeChecked();
  await finishCompany(page, 'Verde Oro');
  const logo = await logoOnPage(page);
  await saveAndReload(page);
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await expect(page.locator('.mark-row img').first()).toBeVisible();
  await openCompany(page);
  expect(await logoOnPage(page)).toBe(logo);
  expect(errors).toEqual([]);
});

test('logo editor: described in words, then changed on the page of the company, exported and imported', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await beginCompany(page, 'Portafoglio', 'Verde Oro');
  await page.getByRole('button', { name: /^Descrivilo a parole/ }).click();
  await editor(page).getByLabel('Che cosa fa l’azienda e che logo immagini').fill('una rondine blu, elegante');
  await inEditor(page, 'Proponi 8 loghi').click();
  await expect(editor(page)).toContainText('Ho capito:');
  const options = editor(page).getByRole('list', { name: 'Proposte' }).getByRole('button', { name: /^Proposta \d/ });
  await expect(options).toHaveCount(8);
  await options.first().click();
  await inEditor(page, use).click();
  await expect(page.getByRole('radio', { name: 'Il tuo' })).toBeChecked();
  await finishCompany(page, 'Verde Oro');
  const first = await logoOnPage(page);

  // Left with Escape: it asks, and nothing changes.
  const change = page.getByRole('button', { name: 'Cambia logo' });
  await change.click();
  await expect(inEditor(page, use)).toBeVisible();
  await addDisc(page);
  await page.keyboard.press('Escape');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Resta qui' }).click();
  await expect(editor(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Esci senza salvare' }).click();
  await expect(editor(page)).toHaveCount(0);
  await expect(change).toBeFocused();
  expect(await logoOnPage(page)).toBe(first);

  await change.click();
  await expect(inEditor(page, use)).toBeVisible();
  await addDisc(page);
  await inEditor(page, use).click();
  await expect(page.getByText('Il logo nuovo è al suo posto.')).toBeVisible();
  await expect.poll(() => logoOnPage(page)).not.toBe(first);
  const second = await logoOnPage(page);

  await page.getByRole('link', { name: 'Partite', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Esporta la partita in corso' }).click();
  await page.getByTestId('import-file').setInputFiles(await (await download).path());
  await page.getByRole('dialog').getByLabel('Nome della partita').fill('Copia');
  await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
  await page.getByTestId('game').filter({ hasText: 'Copia' }).getByRole('button', { name: 'Copia' }).first().click();
  await openCompany(page);
  expect(await logoOnPage(page)).toBe(second);
  expect(errors).toEqual([]);
});

/** Every size from the smallest window the game is made for to a large one, with those a little taller or wider than where the columns change. */
const SIZES = [[1280, 720], [1366, 768], [1536, 864], [1600, 900], [1599, 1000], [1600, 940], [1680, 1050], [1920, 953], [1920, 1080], [2560, 1440]] as const;

test('logo editor: at every size of the window each panel has its room, and nothing runs out of the editor', async ({ page }) => {
  test.setTimeout(120_000);
  await newGame(page, { start: 'medium' });
  await beginCompany(page, 'Carriera', 'Verde Oro');
  await page.getByRole('button', { name: /^Disegnalo tu/ }).click();
  await expect(inEditor(page, use)).toBeVisible();
  await addDisc(page);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    const room = await editor(page).evaluate((dialog) => {
      const box = (css: string) => dialog.querySelector(css)!.getBoundingClientRect();
      const [frame, side, middle, right, drawn] = ['.logo-editor', '.layer-side', '.layer-middle', '.layer-right', '.logo-canvas'].map(box);
      // Anything wider than the box that holds it is cut, or covers what is beside it.
      const spilling = [...dialog.querySelectorAll('.layer-side, .layer-middle, .layer-right, .layer-right *')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).textOverflow !== 'ellipsis' && getComputedStyle(e).display !== 'inline')
        .map((e) => `${e.tagName}.${e.className}`);
      return {
        inside: frame!.left >= 0 && frame!.right <= innerWidth && frame!.top >= 0 && frame!.bottom <= innerHeight,
        order: side!.right <= middle!.left && middle!.right <= right!.left && right!.right <= frame!.right,
        side: side!.width, right: right!.width, drawn: drawn!.width - middle!.width, spilling,
      };
    });
    expect(room, `${width}x${height}`).toMatchObject({ inside: true, order: true, spilling: [] });
    expect(room.right, `${width}x${height}: elements and colours`).toBeGreaterThanOrEqual(360);
    expect(room.side, `${width}x${height}: what can be added`).toBeGreaterThanOrEqual(340);
    expect(room.drawn, `${width}x${height}: the drawing`).toBeLessThanOrEqual(0);
    await expect(inEditor(page, use)).toBeInViewport({ ratio: 1 });
  }
});
