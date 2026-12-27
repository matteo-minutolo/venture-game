/** The group of the player: the first holding is founded, thirty companies on five levels are read in one window and walked with the arrows, and nothing is changed before it is seen what changes. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openWorld, runTill, watchErrors } from './helpers';

const go = (page: Page, name: RegExp) => page.getByRole('navigation').getByRole('link', { name }).click();
const dialog = (page: Page) => page.getByRole('dialog');
const confirm = (page: Page) => dialog(page).getByRole('button', { name: 'Conferma' }).click();
const onFocus = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-key') ?? '');

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`the first holding is founded in three steps, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'beforeGroup');
    await expect(page.getByRole('navigation').getByRole('link', { name: /^Partite/ })).toBeInViewport({ ratio: 1 });
    await go(page, /^Gruppo/);
    await expect(page.getByTestId('first-holding')).toContainText('La tua prima holding');
    await page.getByRole('link', { name: 'Crea la tua prima holding' }).click();
    await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Bruni Holding');
    await expect(page.getByText('Questo nome è libero.')).toBeVisible();
    await page.getByRole('button', { name: 'Scegli che cosa metterci' }).click();
    const inside = page.getByTestId('holding-picture').getByRole('listitem');
    await expect(inside).toHaveCount(5);
    await page.getByRole('checkbox').last().uncheck();
    await expect(inside).toHaveCount(4);
    await page.getByRole('button', { name: 'Guarda com’è' }).click();
    await expect(page.getByTestId('found-holding')).toContainText('Non devi chiedere niente a nessuno.');
    await expect(page.getByRole('button', { name: 'Crea Bruni Holding' })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Crea Bruni Holding' }).click();
    await expect(page.getByText('Benvenuta, Bruni Holding!')).toBeVisible();
    await expect(page.locator('.box-line')).toHaveCount(4);
    await expect(page.locator('.group-loose')).toContainText('In mano tua, fuori dalle holding');
    await expect(page.locator('.group-loose').getByRole('button')).toHaveCount(1);
    await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN/);
    expect(errors).toEqual([]);
  });

  test(`thirty companies on five levels are read in one window, at ${size.width} by ${size.height}`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'groupLarge');
    await go(page, /^Gruppo/);
    await expect(page.locator('.box-head')).toHaveCount(7);
    const map = page.getByTestId('group-map');
    expect(await map.evaluate((el) => [el.scrollWidth <= el.clientWidth, el.scrollHeight <= el.clientHeight + 24])).toEqual([true, true]);
    for (const one of await page.locator('.box-line').all()) await expect(one).toBeInViewport({ ratio: 0.5 });
    // From the first to the last level, and back, by the arrows.
    await page.locator('.box-head').first().focus();
    const first = await onFocus(page);
    for (let level = 0; level < 4; level++) {
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
    }
    expect(await onFocus(page)).toMatch(/^b-/);
    await expect(page.getByTestId('knot')).toContainText(/Ci metti \d+ euro su 100 e decidi tu\./);
    for (let level = 0; level < 4; level++) {
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
    }
    expect(await onFocus(page)).toBe(first);
    expect(errors).toEqual([]);
  });
}

test('a company is moved once it is seen what changes, and is then where it was said', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'groupLarge');
  await go(page, /^Gruppo/);
  const line = page.locator('.box-line:not(.opens)').first(), name = await line.locator('.line-name').innerText();
  await line.click();
  await page.getByRole('button', { name: 'Sposta' }).click();
  await dialog(page).getByLabel('Dove', { exact: true }).selectOption({ label: 'Sotto Bruni Energia' });
  await expect(page.getByTestId('change-preview')).toContainText('Non devi chiedere niente a nessuno');
  await expect(page.getByTestId('change-preview')).toContainText('Bruni Energia');
  for (const button of ['Conferma', 'Annulla']) await expect(dialog(page).getByRole('button', { name: button })).toBeInViewport({ ratio: 1 });
  await confirm(page);
  await expect(page.getByTestId('done-notice')).toContainText('il gruppo è cambiato');
  const energia = page.locator('.group-box', { has: page.locator('.box-head', { hasText: 'Bruni Energia' }) });
  await expect(energia.locator('.box-line', { hasText: name })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('the page of a holding says what it has, and buys with its own money', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'group');
  await go(page, /^Gruppo/);
  await page.getByRole('link', { name: 'Apri la pagina' }).click();
  await expect(page.getByTestId('holding-owned').getByRole('row')).toHaveCount(4);
  await expect(page.getByTestId('mandate')).toContainText('Guidi questa holding');
  await expect(page.getByRole('main')).not.toContainText(/[{}]|undefined|NaN|La tua squadra|Rotta/);
  await page.getByTestId('holding-owned').locator('.company-link').first().click();
  await expect(page.getByTestId('whose')).toContainText('Bruni Holding');
  const panel = page.getByTestId('action-panel');
  // The player has shares of it only through the holding: it begins from there.
  await expect(panel.getByLabel('Con quali soldi')).toHaveValue(/^9\d{8}$/);
  await expect(panel).toContainText('Bruni Holding ha');
  expect(errors).toEqual([]);
});

test('where the holders disagree, a price that waits is answered', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'groupBlocked');
  await go(page, /^Decisioni/);
  await page.getByTestId('buyouts').getByRole('link', { name: 'Rispondi' }).click();
  await expect(page.getByTestId('holding-blocked')).toContainText('non sono d’accordo');
  await page.getByRole('button', { name: 'Compra le sue' }).click();
  await confirm(page);
  await expect(page.getByTestId('holding-blocked')).toHaveCount(0);
  await go(page, /^Gruppo/);
  await expect(page.locator('.crown-one')).toHaveCount(1);
  expect(errors).toEqual([]);
});

/** To the page of the first holding of theirs. */
const toHolding = async (page: Page) => {
  await go(page, /^Gruppo/);
  await page.getByRole('link', { name: 'Apri la pagina' }).click();
  await expect(page.getByTestId('holding-owned')).toBeVisible();
};

test('a holding is born under another with what is in her, and its page opens', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'group');
  await toHolding(page);
  await page.getByRole('button', { name: /^Crea una sotto-holding/ }).click();
  await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('Bruni Tecnica');
  await page.getByRole('button', { name: 'Scegli che cosa metterci' }).click();
  // Under the one it was asked from, with nothing chosen among what she has.
  await expect(page.getByText('Quello che c’è in Bruni Holding')).toBeVisible();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: 'Guarda com’è' }).click();
  await page.getByRole('button', { name: 'Crea Bruni Tecnica' }).click();
  await expect(page.getByText('Benvenuta, Bruni Tecnica! Sta sotto Bruni Holding')).toBeVisible();
  // The keyboard is on what was born, and opens it.
  await expect.poll(() => onFocus(page)).toMatch(/^b-/);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('company-name')).toContainText('Bruni Tecnica');
  await expect(page.getByRole('main')).toContainText('Fondatori: Bruni Holding');
  await expect(page.getByRole('navigation').getByRole('link', { name: /^Gruppo/ })).toBeVisible();
  // It is not united with the one above: it is dissolved into her.
  await expect(page.getByRole('button', { name: /^Unisci due holding/ })).toBeDisabled();
  await page.getByRole('button', { name: /^Scioglila/ }).click();
  await expect(page.getByTestId('change-preview')).toContainText('vanno a Bruni Holding, che le sta sopra');
  expect(errors).toEqual([]);
});

test('a holding pays just the dividend that it has shown', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'groupFriend', /apr 2027/);
  await toHolding(page);
  await page.locator('#power-dividend').click();
  const form = page.locator('.mandate-form');
  await form.getByRole('button', { name: 'Un quarto' }).click();
  await expect(form).toContainText('Ai soci, in tutto');
  const keeps = (await form.locator('.fact', { hasText: 'Resta in cassa' }).locator('dd').innerText()).trim();
  await form.getByRole('button', { name: 'Continua' }).click();
  await confirm(page);
  await expect(page.locator('.figures .fact', { hasText: 'In cassa' }).locator('dd')).toHaveText(keeps);
  expect(errors).toEqual([]);
});

test('whoever is invited in changes the holding, and that is said first', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'groupFriend', /apr 2027/);
  await toHolding(page);
  await page.getByRole('button', { name: /^Invita un socio/ }).click();
  await dialog(page).getByLabel('Chi', { exact: true }).selectOption({ index: 1 });
  const preview = page.getByTestId('change-preview');
  await expect(preview.locator('.change-of').first()).toHaveText('Bruni Holding');
  await expect(preview).toContainText('non sei più solo tu. Per cambiare il gruppo servirà anche il sì degli altri soci. Nasce un consiglio');
  const after = (await preview.locator('tbody').first().locator('tr').nth(1).locator('td').last().innerText()).trim();
  await confirm(page);
  await expect(page.getByTestId('done-notice')).toContainText('il gruppo è cambiato');
  await expect(page.locator('.figures .fact', { hasText: 'La tua parte' }).locator('dd')).toContainText(new RegExp(`^${after.slice(0, 1)}\\d,\\d%`));
  expect(errors).toEqual([]);
});

test('a holding with little money stops time before it has to sell, and says what can be done', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'groupShort');
  await runTill(page, () => page.getByTestId('work-notice').isVisible());
  await expect(page.getByTestId('work-notice')).toContainText(/Bruni Holding ha soldi per meno di sei mesi\. Se non ne arrivano altri, il .* dovrà vendere/);
  await expect(page.getByTestId('work-notice')).toContainText('Il tempo è in pausa.');
  await page.getByTestId('work-notice').getByRole('link').first().click();
  const short = page.getByTestId('holding-short');
  await expect(short).toContainText('Che cosa puoi fare');
  await short.getByRole('button', { name: 'Metti altri soldi tuoi' }).click();
  await short.getByLabel('Totale').fill('100.000');
  await short.getByRole('button', { name: 'Metti altri soldi tuoi' }).last().click();
  await confirm(page);
  await expect(short).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a price named to a partner is answered, in large, and time stands still', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openWorld(page, 'groupQuarrel');
  await toHolding(page);
  await page.getByRole('button', { name: /^Fai un prezzo/ }).click();
  await dialog(page).getByLabel('Prezzo di un’azione').fill('9');
  await confirm(page);
  await expect(page.getByTestId('holding-blocked')).toContainText('risponde: compra le tue quote, ti vende le sue, oppure dice di no');
  await go(page, /^Mercato/);
  await runTill(page, () => page.getByTestId('buyout-notice').isVisible());
  await expect(page.getByTestId('buyout-notice')).toContainText('Il tempo è in pausa.');
  await expect(page.getByTestId('buyout-notice')).toContainText('Non ha i soldi per comprare, e il prezzo è troppo basso per vendere.');
  await page.getByTestId('buyout-notice').getByRole('link', { name: 'Vedi la holding' }).click();
  await expect(page.getByTestId('change-group')).toContainText('dopo tre mesi se ne può fare un altro');
  expect(errors).toEqual([]);
});
