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
    // The day on which somebody was born stands over the rest until it is put away.
    await expect(page.getByTestId('great-day').getByRole('heading')).toHaveText('È nata Zoe, tua figlia.');
    await page.getByTestId('great-day').getByRole('button', { name: 'Chiudi' }).click();
    // Everybody at home is seen at once, with their face.
    await expect(page.locator('.family-frame .face:not(.waiting)')).toHaveCount(5, { timeout: 60_000 });
    await expect(tab(page, /^Zoe/)).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Scegli la scuola' }).click();
    await page.getByRole('button', { name: 'Scegli: Scuola privata' }).click();
    await confirm(page);
    await expect(page.getByTestId('family-school')).toContainText('scuola privata');
    await page.getByRole('button', { name: 'Scegli il nome' }).click();
    await page.getByLabel('Oppure un altro').fill('Marta');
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

test('a branch that is not on show is opened, and the tree of somebody else leads back to one’s own', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'familyLong');
  await go(page, /^Famiglia/);
  await page.getByRole('button', { name: 'Albero' }).click();
  await expect(page.locator('.tree-card.me')).toBeVisible();
  const cards = page.locator('.tree-card'), more = page.locator('.tree-card:has(.tree-more)');
  await expect(page.locator('.tree-card', { hasText: 'Ettore' })).toHaveCount(0);
  const before = await cards.count();
  await more.first().click();
  await page.getByRole('button', { name: 'Apri il ramo' }).click();
  await expect.poll(() => cards.count()).toBeGreaterThan(before);
  await page.locator('.tree-card', { hasText: 'Remo' }).click();
  await page.getByRole('button', { name: 'Il suo albero' }).click();
  await expect(page.getByText(/^L’albero di Remo/)).toBeVisible();
  await expect(page.locator('.tree-card', { hasText: 'Tullio' })).toBeVisible();
  await page.getByRole('button', { name: 'Torna al tuo albero' }).click();
  await expect(page.locator('.tree-card.me')).toBeVisible();
  expect(errors).toEqual([]);
});

test('time stops when somebody of the house falls seriously ill, and what care gives is read before it is chosen', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await openWorld(page, 'lifeIll');
  await go(page, /^Famiglia/);
  const ask = page.getByRole('button', { name: 'Scegli le cure' });
  await runTill(page, async () => (await ask.count()) > 0, '2');
  const day = await page.getByTestId('date').textContent();
  await page.waitForTimeout(1_500);
  expect(await page.getByTestId('date').textContent()).toBe(day);
  await ask.first().click();
  const health = page.getByTestId('family-health');
  await expect(health).toContainText('Una malattia grave');
  await expect(health).toContainText('Con cure migliori');
  await health.getByRole('button', { name: 'Scegli: I migliori centri' }).click();
  await confirm(page);
  await expect(health.locator('.family-now')).toContainText('I migliori centri');
  expect(errors).toEqual([]);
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
  await expect(page.getByTestId('family-wedding')).toContainText('È presto per parlarne.');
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
  // The day has a card of its own, with both of them.
  const day = page.getByTestId('great-day');
  await expect(day.getByRole('heading')).toHaveText('Tu e Elio vi siete sposati.');
  await expect(day.locator('.portrait-page')).toHaveCount(2);
  await expect(day).toBeInViewport({ ratio: 1 });
  await day.getByRole('button', { name: 'Chiudi' }).click();
  await expect(day).toHaveCount(0);
  await expect(tab(page, /^Elio/)).toContainText('Tuo marito');
  await expect(page.getByTestId('family-happened')).toContainText('Tu e Elio Neri vi siete sposati.');
  // Now a child may be born to the two.
  await tab(page, /^Avere un figlio/).click();
  await page.getByRole('button', { name: 'Provate ad avere un figlio' }).click();
  await confirm(page);
  await expect(page.getByTestId('family-wish')).toContainText('vorreste un figlio');
  await expect(page.locator('.family-hope')).toHaveText('Dal 1 gen 2027 sperate in un figlio.');
  await tab(page, /^Elio/).click();
  await page.getByRole('button', { name: 'Separarsi' }).click();
  await expect(page.getByRole('dialog')).toContainText('mai più della metà di quello che hai');
  await expect(page.getByRole('dialog')).toContainText(/Quello che Elio pensa di te\s*scende di \d+ punti/);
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

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`the days that one remembers are told large, and what was lived with a child stays, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'lifeGreatDays');
    await go(page, /^Famiglia/);
    const days = page.getByTestId('great-day');
    await expect(days.getByRole('heading')).toHaveText([/^È morta tua madre, \p{L}+\.$/u, /^Tuo figlio Vito ha sposato Vera \p{L}+\.$/u, 'È nata Zoe, tua figlia.']);
    await expect(days.first()).toBeInViewport({ ratio: 1 });
    await expect(days.first().locator('.portrait-dead .face:not(.waiting)')).toHaveCount(1, { timeout: 60_000 });
    for (let left = 3; left > 0; left--) {
      await days.first().getByRole('button', { name: 'Chiudi' }).click();
      await expect(days).toHaveCount(left - 1);
    }
    // Who has grown and left stands apart, with who they have married.
    await expect(tab(page, /^Vito/)).toContainText('Con Vera');
    await tab(page, /^Nina/).click();
    await expect(page.getByTestId('family-feels')).toContainText('Ti vuole bene');
    await expect(page.getByTestId('moments').getByRole('listitem')).toHaveCount(3);
    await page.getByRole('link', { name: 'Leggi perché' }).click();
    await expect(page.getByTestId('person-opinion')).toBeVisible();
    await expect(page.getByTestId('person-moments')).toContainText('Una bicicletta senza rotelle');
    await page.getByRole('link', { name: 'La tua scheda' }).or(page.getByTestId('person-relatives').getByRole('link', { name: 'Anna Bruni' })).first().click();
    await expect(page.getByTestId('person-story')).toContainText(/Muore tua madre, \p{L}+ Bruni, a \d+ anni/u);
    expect(errors).toEqual([]);
  });
}

/** Saves of before families, with and without a character. */
for (const [file, hasCharacter] of [['v1-eaf46b6', false], ['v8-f96b31a', false], ['v10-3590ae1', false], ['v11-5f1c9a2', true], ['v12-6465d7e', true]] as const) {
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
      // It leads there, and once there is a character there is a home.
      await page.getByTestId('family-choose').getByRole('link').click();
      await page.getByRole('button', { name: 'Scegli volto e carattere' }).click();
      const chooser = page.getByTestId('chooser');
      await chooser.getByRole('radio', { name: 'Volto 3', exact: true }).check({ force: true });
      for (const i of [0, 3]) await chooser.getByRole('checkbox').nth(i).check({ force: true });
      await chooser.getByRole('button', { name: 'Conferma volto e carattere' }).click();
      await confirm(page);
      await expect(page.getByTestId('choose-character')).toHaveCount(0);
      await go(page, /^Famiglia/);
      await expect(tab(page, /^Conoscere qualcuno/)).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}
