/** Creating the character, in the browser: five steps that fit the window, the face that changes live, and all of it by keyboard. */
import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { checkCovered, SEED, watchErrors } from './helpers';

async function toCreation(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nuova partita' }).click();
  await page.getByLabel('Numero del mondo').fill(String(SEED));
  await page.getByRole('button', { name: 'Avanti' }).click();
  await expect(page.getByTestId('creation')).toBeVisible();
}
/** What is drawn large on the card. */
const portrait = (page: Page) => page.getByTestId('creation-card').locator('.live-face .face-now');
/** The picture itself, shortened: two different ones may well be as long as each other. */
const pictureOf = async (page: Page) => createHash('sha256').update(await portrait(page).innerHTML()).digest('hex').slice(0, 16);
/** The picture once it is no longer changing: that of a choice made just before may still be on its way. */
async function settledPicture(page: Page): Promise<string> {
  let last = '';
  await expect.poll(async () => {
    const before = last;
    last = await pictureOf(page);
    return last === before;
  }, { timeout: 15_000, intervals: [400] }).toBe(true);
  return last;
}

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`the five steps at ${size.width} by ${size.height}: the card and what goes on are always in sight`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await toCreation(page);
    await expect(portrait(page)).toBeVisible({ timeout: 30_000 });
    for (const next of ['la famiglia', 'gli studi', 'il carattere', 'il riepilogo', null]) {
      for (const id of ['card-name', 'card-difficulty', 'card-abilities', 'card-cash']) await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
      const go = page.getByRole('button', { name: next === null ? 'Inizia la partita' : `Avanti: ${next}` });
      await expect(go).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId('creation')).not.toContainText(/[{}]|undefined|NaN/);
      // Nothing is wider than its place.
      expect(await page.evaluate(() => [...document.querySelectorAll('.creation-scroll, .creation-card, .creation')]
        .filter((one) => one.scrollWidth > one.clientWidth + 1).map((one) => one.className))).toEqual([]);
      if (next !== null) await go.click();
    }
    expect(errors).toEqual([]);
  });
}

test('the large face follows every choice, and the game begins with it', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await toCreation(page);
  await expect(portrait(page)).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Nome', { exact: true }).fill('Anna');
  await page.getByLabel('Cognome').fill('Bruni');
  await page.getByRole('button', { name: 'Uomo' }).click();
  await page.getByRole('button', { name: 'Donna' }).click();
  await expect(page.getByTestId('card-name')).toHaveText('Anna Bruni');
  const changes = [
    () => page.getByLabel('Età').fill('62'),
    () => checkCovered(page.getByRole('radio', { name: 'Volto 3', exact: true })),
    // To the other end from where it happens to be.
    async () => {
      const jaw = page.getByRole('slider', { name: 'Mascella' });
      await jaw.press(Number(await jaw.inputValue()) > 3 ? 'Home' : 'End');
    },
  ];
  for (const change of changes) {
    const before = await settledPicture(page);
    await change();
    await expect.poll(() => pictureOf(page), { timeout: 15_000 }).not.toBe(before);
  }
  await page.getByRole('button', { name: 'Inizia subito' }).click();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 60_000 });
  await page.getByRole('link', { name: 'Personaggio', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Anna Bruni' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('from the first step to the game with the keyboard alone', async ({ page }) => {
  test.setTimeout(90_000);
  await toCreation(page);
  const title = page.getByRole('heading', { level: 2 });
  /** Goes on with Tab until it is there. */
  const reach = async (what: string) => {
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate((name) => {
        const at = document.activeElement as HTMLElement;
        return [at.getAttribute('aria-label'), at.closest('label')?.textContent, at.textContent].some((text) => text?.includes(name));
      }, what)) return;
    }
    throw new Error(`${what} is not reached`);
  };
  await expect(title).toBeFocused();
  await reach('Con un’eredità');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('card-cash')).toHaveText(/5\.000\.000/);
  await reach('Nome');
  await page.keyboard.type('Ada');
  await page.keyboard.press('Enter');
  await expect(title).toHaveText('Da che famiglia vieni?');
  await expect(title).toBeFocused();
  await reach('Famosa');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('family-business').getByRole('radio')).toBeChecked();
  await reach('Avanti');
  await page.keyboard.press('Enter');
  await expect(title).toBeFocused();
  await reach('Avanti');
  await page.keyboard.press('Enter');
  await expect(title).toHaveText('Che carattere hai?');
  await reach('Prudente');
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'Prudente' })).toBeChecked();
  await reach('Avanti');
  await page.keyboard.press('Enter');
  await expect(title).toHaveText('Ecco chi sei');
  await expect(page.getByTestId('card-name')).toContainText('Ada');
  await reach('Inizia la partita');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 60_000 });
});

test('in a hurry: from the world to the game in one press, and the card seen before is who they are after', async ({ page }) => {
  test.setTimeout(90_000);
  await toCreation(page);
  const stars = (where: string) => page.locator(`${where} .stars-text`).allTextContents();
  const [name, cash] = [(await page.getByTestId('card-name').textContent())!, (await page.getByTestId('card-cash').textContent())!];
  // The five abilities, then fame.
  const before = await stars('[data-testid=card-abilities]');
  const traits = (await page.locator('.creation-card .card-traits li').allTextContents()).map((text) => text.trim());
  await page.getByRole('button', { name: 'Inizia subito' }).click();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 60_000 });
  await expect(page.getByTestId('cash')).toHaveText(cash);
  await page.getByRole('link', { name: 'Personaggio', exact: true }).click();
  await page.getByRole('link', { name: 'La tua scheda' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  expect((await page.getByTestId('person-traits').locator('summary').allTextContents()).map((text) => text.trim())).toEqual(traits);
  expect(await page.getByTestId('person-fame').innerText()).toBe(before[5]);
  const after = await stars('[data-testid=abilities]');
  expect([...after].sort()).toEqual(before.slice(0, 5).sort());
  // Two parents, with a face.
  for (const tie of ['madre', 'padre']) await expect(page.getByTestId('person-relatives').getByText(tie)).toHaveCount(1);
});
