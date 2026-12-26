/** The family of the player: what waits at home is answered there, somebody is met, and the tree is walked with the arrows alone. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { newGame, openWorld, runTill, watchErrors } from './helpers';

const go = (page: Page, name: RegExp) => page.getByRole('navigation').getByRole('link', { name }).click();
const tab = (page: Page, name: RegExp) => page.getByRole('tab', { name });
const confirm = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
const onFocus = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`what waits at home is answered there, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'family');
    // The menu has room for all its entries, and counts what waits.
    await expect(page.getByRole('navigation').getByRole('link', { name: /^Partite/ })).toBeInViewport({ ratio: 1 });
    await go(page, /^Famiglia/);
    await expect(page.getByTestId('family-asks').getByRole('listitem')).toHaveCount(3);
    // Everybody at home is seen at once, with their face.
    await expect(page.locator('.family-frame .face:not(.waiting)')).toHaveCount(5, { timeout: 60_000 });
    await expect(tab(page, /^Zoe/)).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Scegli la scuola' }).click();
    await page.getByRole('button', { name: 'Scegli: Scuola privata' }).click();
    await confirm(page);
    await expect(page.getByTestId('family-school')).toContainText('scuola privata');
    await page.getByRole('button', { name: 'Scegli il nome' }).click();
    await page.getByLabel('Come si chiama').fill('Marta');
    await page.getByRole('button', { name: 'Dai questo nome' }).click();
    await confirm(page);
    await expect(tab(page, /^Marta/)).toBeVisible();
    await page.getByRole('button', { name: 'Scegli le cure' }).click();
    await page.getByRole('button', { name: 'Scegli: Specialisti' }).click();
    await confirm(page);
    await expect(page.getByTestId('family-asks')).toHaveCount(0);
    await tab(page, /^Anna/).click();
    await expect(page.getByTestId('family-costs')).toContainText('Le cure');
    await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN/);
    expect(errors).toEqual([]);
  });
}

test('the tree is walked with the arrows alone, and leads to the card of anybody', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'family');
  await go(page, /^Famiglia/);
  await page.getByRole('button', { name: 'Albero' }).click();
  await page.locator('.tree-card.me').focus();
  for (const [key, relation] of [['ArrowUp', /padre|madre/], ['ArrowDown', /, Tu,/], ['ArrowDown', /figli/], ['ArrowUp', /, Tu,/], ['ArrowRight', /marito/]] as const) {
    await page.keyboard.press(key);
    await expect.poll(() => onFocus(page), { message: key }).toMatch(relation);
  }
  // A small family is all on show.
  for (const one of await page.locator('.tree-card').all()) await expect(one).toBeInViewport({ ratio: 1 });
  await page.getByTestId('tree-chosen').getByRole('link', { name: 'Apri la scheda' }).click();
  await expect(page.getByTestId('person-relatives')).toContainText('moglie');
  await page.getByRole('link', { name: 'Il suo albero di famiglia' }).click();
  await expect(page.getByText('L’albero di Elio Neri')).toBeVisible();
});

test('from the first day one may meet somebody, and spend time together', async ({ page }) => {
  const errors = watchErrors(page);
  await newGame(page, { start: 'large' });
  await go(page, /^Famiglia/);
  await expect(tab(page, /^Adottare un bambino/)).toBeVisible();
  await tab(page, /^Conoscere qualcuno/).click();
  await page.getByRole('button', { name: 'In città' }).click();
  const first = page.getByTestId('partner').first();
  await expect(first.locator('.face:not(.waiting)')).toBeAttached({ timeout: 60_000 });
  const name = (await first.locator('.family-met-name').innerText()).split(' ')[0]!;
  await first.getByRole('button').click();
  await confirm(page);
  await expect(tab(page, new RegExp(`^${name}`))).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Una serata insieme' }).click();
  await confirm(page);
  await expect(page.getByText('Avete passato una serata insieme.')).toBeVisible();
  await expect(page.getByTestId('family-wedding')).toContainText(/direbbe di no|ancora presto/);
  expect(errors).toEqual([]);
});

test('two who love each other marry, and part: before each it is said what it takes', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'courting');
  await go(page, /^Famiglia/);
  await expect(page.getByTestId('family-wedding')).toContainText('direbbe di sì');
  await page.getByRole('button', { name: 'Chiedi a Elio di sposarvi' }).click();
  await expect(page.getByRole('dialog')).toContainText('Costo della festa');
  await confirm(page);
  await expect(tab(page, /^Elio/)).toContainText('Tuo marito');
  await expect(page.getByTestId('family-happened')).toContainText('Tu e Elio Neri vi siete sposati.');
  // Now a child may be born to the two.
  await tab(page, /^Avere un figlio/).click();
  await page.getByRole('button', { name: 'Provate ad avere un figlio' }).click();
  await confirm(page);
  await expect(page.getByTestId('family-wish')).toContainText('vorreste un figlio');
  await tab(page, /^Elio/).click();
  await page.getByRole('button', { name: 'Separarsi' }).click();
  await expect(page.getByRole('dialog')).toContainText('mai più della metà di quello che hai');
  await page.getByRole('dialog').getByRole('button', { name: 'Separarsi' }).click();
  await expect(tab(page, /^Conoscere qualcuno/)).toBeVisible();
  await expect(tab(page, /^Elio/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Albero' }).click();
  await expect(page.locator('.tree-card').filter({ hasText: 'Elio Neri' })).toContainText('ex marito');
  expect(errors).toEqual([]);
});

test('time stops for the choice of a school, and the notice leads home', async ({ page }) => {
  await openWorld(page, 'lifeSchool');
  await runTill(page, async () => (await page.getByTestId('family-notice').count()) > 0);
  await expect(page.getByTestId('family-notice')).toContainText('C’è da scegliere la scuola per Nina Bruni.');
  await expect(page.getByRole('button', { name: 'Pausa', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await go(page, /^Decisioni/);
  await expect(page.getByTestId('family-waiting')).toContainText('In famiglia c’è una scelta da fare.');
  await page.getByTestId('family-notice').getByRole('link', { name: 'Vai alla famiglia' }).click();
  await expect(page.getByTestId('family-notice')).toHaveCount(0);
  await expect(tab(page, /^Nina/)).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('family-school')).toContainText('Se non scegli, resta alla scuola di oggi.');
});

/** Saves of before families, with and without a character. */
for (const [file, hasCharacter] of [['v1-eaf46b6', false], ['v8-f96b31a', false], ['v10-3590ae1', false], ['v11-5f1c9a2', true], ['v12-6e023b1', true]] as const) {
  test(`in a game begun before families (${file}) ${hasCharacter ? 'there is a home at once' : 'a family waits for a character'}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.goto('/');
    await page.getByTestId('import-file').setInputFiles(`tests/fixtures/${file}.vgsave`);
    await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
    await page.getByTestId('resume').getByRole('button').first().click();
    await expect(page.getByTestId('date')).toBeVisible({ timeout: 60_000 });
    await go(page, /^Famiglia/);
    if (hasCharacter) {
      await expect(tab(page, /^Conoscere qualcuno/)).toBeVisible();
      await page.getByRole('button', { name: 'Albero' }).click();
      await expect(page.locator('.tree-card.me')).toBeVisible();
    } else {
      await expect(page.getByTestId('family-choose')).toContainText('scegli prima il tuo personaggio');
      await expect(page.getByRole('tab')).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}
