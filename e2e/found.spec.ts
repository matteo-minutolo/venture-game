/**
 * Founding a company, from the first of the four steps to its end. What the game chooses is read in the page:
 * who would lead it, what they ask, how long the money lasts.
 */
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
  beginCompany, checkCovered, confirmAtEverySize, finishCompany, logoOnPage, newGame, openWorld, runTill, runUntil, saveAndReload, watchErrors,
} from './helpers';

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const isSound = (page: Page) => expect(page.locator('main, #root').first()).not.toContainText(/[{}]|undefined|NaN/);
const inEuros = (text: string) => Number(/€\s*([\d.]+)/.exec(text)![1]!.replaceAll('.', ''));

/** Goes there with the Tab key alone. */
async function tabTo(page: Page, there: Locator): Promise<void> {
  const isThere = () => there.evaluate((e) => e === document.activeElement);
  for (let i = 0; i < 120 && !(await isThere()); i++) await page.keyboard.press('Tab');
  await expect(there).toBeFocused();
}

test('found: from the career, with the keyboard alone, leading it', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  const press = async (there: Locator, key: string) => {
    await tabTo(page, there);
    await page.keyboard.press(key);
  };
  await press(link(page, 'Carriera'), 'Enter');
  await press(link(page, 'Fonda un’azienda'), 'Enter');
  await tabTo(page, page.getByLabel('Come si chiama?'));
  await page.keyboard.type('Verde Oro');
  await expect(page.getByText('Il nome è libero.')).toBeVisible();
  await press(page.getByRole('radio').first(), 'Space');
  // What is left to choose is said; here nothing is.
  await press(button(page, 'Avanti: il logo'), 'Enter');
  await expect(page.getByRole('heading', { name: 'Dalle una faccia' })).toBeFocused();
  await tabTo(page, page.getByRole('radio', { name: 'Proposta 1' }));
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Proposta 2' })).toBeChecked();
  await press(button(page, 'Avanti: chi la guida'), 'Enter');
  await press(page.getByRole('radio', { name: 'Tu', exact: true }), 'Space');
  await press(button(page, 'Avanti: i soldi'), 'Enter');
  await tabTo(page, page.getByLabel('Quanto ci metti di tasca tua'));
  await page.keyboard.type('100000');
  await expect(page.getByTestId('found-company')).toContainText('Quanto è buona l’idea lo capirai solo dopo la fondazione');
  await isSound(page);
  await press(button(page, 'Fonda Verde Oro'), 'Enter');

  await expect(page.getByTestId('company-name')).toHaveText('Verde Oro');
  await expect(page.getByTestId('company-name')).toBeFocused();
  await expect(page.getByText('Hai fondato Verde Oro: in bocca al lupo!')).toBeVisible();
  // What was put in is less the costs, and is no longer in the pocket.
  await expect(page.getByTestId('founder-desk')).toContainText('È tutta tua');
  await expect(page.locator('.company-head + .figures')).toContainText('€ 95.000');
  await expect(page.getByTestId('mandate')).toBeVisible();
  await isSound(page);
  // Back to where they came from, not to four empty steps.
  await page.goBack();
  await expect(page.getByTestId('career-posts')).toContainText('Verde Oro');
  await expect(page.getByTestId('job-search')).toContainText('Hai guidato solo aziende appena nate');
  expect(errors).toEqual([]);
});

test('found: what is pressed where it was first seen is what is chosen, however late the rest of the page is known', async ({ page }) => {
  const errors = watchErrors(page), LATE_MS = 800;
  // A game that is slow to answer whatever is not the page itself.
  await page.addInitScript((late) => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: { t?: string; q?: string }) {
      if (message.t === 'query' && message.q !== 'founding' && location.hash.includes('fonda')) setTimeout(() => post.call(this, message), late);
      else post.call(this, message);
    } as typeof post;
  }, LATE_MS);
  await openWorld(page, 'acquainted');
  await page.getByRole('link', { name: /^Carriera/ }).first().click();
  await link(page, 'Fonda un’azienda').click();
  const sector = page.getByRole('radio', { name: /^Software/ }), card = page.locator('.found-sector', { has: sector });
  const { x, y, width } = (await card.boundingBox())!;
  await page.waitForTimeout(2 * LATE_MS);
  // Near its upper edge: above it there is the title, or another sector.
  await page.mouse.click(x + width / 2, y + 4);
  await expect(sector).toBeChecked();
  expect((await card.boundingBox())!.y).toBe(y);
  expect(errors).toEqual([]);
});

test('found: a name in use and too little money are said at once, and what was written stays', async ({ page }) => {
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await link(page, 'Mercato').click();
  const taken = (await page.locator('[role=row][data-index="0"] .company-link').textContent())!;
  await link(page, 'Portafoglio').click();
  await link(page, 'Fonda un’azienda').click();
  await page.getByLabel('Come si chiama?').fill(taken);
  await expect(page.getByText('C’è già un’azienda con questo nome')).toBeVisible();
  await button(page, 'Avanti: il logo').click();
  await expect(page.getByTestId('found-problem')).not.toBeEmpty();
  await expect(page.getByRole('heading', { name: 'Che azienda vuoi creare?' })).toBeVisible();
  await beginCompany(page, 'Portafoglio', 'Verde Oro');
  await button(page, 'Avanti: chi la guida').click();
  await checkCovered(page.getByRole('radio', { name: 'Tu', exact: true }));
  await button(page, 'Avanti: i soldi').click();
  await page.getByLabel('Quanto ci metti di tasca tua').fill('1000');
  await button(page, 'Fonda Verde Oro').click();
  await expect(page.getByTestId('found-problem')).not.toBeEmpty();
  await expect(page.getByTestId('found-company')).toBeVisible();
  // Another screen and back: nothing is lost.
  await link(page, 'Notizie').click();
  await link(page, 'Carriera').click();
  await link(page, 'Fonda un’azienda').click();
  await expect(page.getByRole('complementary').or(page.getByTestId('found-company')).first()).toContainText('Verde Oro');
  // Nor through a reload of the page, half way.
  await saveAndReload(page);
  await page.getByRole('link', { name: /^Carriera/ }).click();
  await link(page, 'Fonda un’azienda').click();
  await expect(page.getByLabel('Quanto ci metti di tasca tua')).toHaveValue('1000');
  await expect(page.getByTestId('found-company')).toContainText('Verde Oro');
  expect(errors).toEqual([]);
});

test('found: from the portfolio, with who is hired to lead it, and closed by a vote with them', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await beginCompany(page, 'Portafoglio', 'Pane di Luna', 'Alimentare');
  const leader = (await finishCompany(page, 'Pane di Luna', { hired: true, euros: 150_000 }))!;
  await expect(page.getByTestId('governance')).toContainText(leader);
  // All theirs on the first day; from the next the leader has the shares they asked for.
  await expect(button(page, 'Chiudi l’azienda')).toBeVisible();
  await runTill(page, async () => (await button(page, 'Chiudi l’azienda').count()) === 0, '1');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('founder-desk')).toContainText('votano, ma non possono impedirti di chiudere');
  await expect(page.getByTestId('founder-desk')).toContainText('per i dirigenti');
  await isSound(page);

  await confirmAtEverySize(page, page.getByTestId('propose-vote').getByRole('button', { name: /Liquidazione/ }));
  const motion = page.getByTestId('motion-card').filter({ hasText: 'Liquidazione' });
  // Whoever leads it was given their shares: they vote, and cannot keep it open.
  await expect(motion).toContainText('votano, ma non possono impedirti di chiudere');
  await motion.getByRole('button', { name: 'Favorevole' }).click();
  // The vote of who has nearly all settles it; the company ends the day after.
  await expect(page.getByText('la proposta è approvata. Ha effetto il giorno dopo.')).toBeVisible();
  await runTill(page, async () => (await page.getByTestId('company-ended').count()) === 1, '1');
  await link(page, 'Decisioni').click();
  await expect(page.getByText('Approvata').first()).toBeVisible();
  await isSound(page);
  expect(errors).toEqual([]);
});

test('found: goes on after a reload, gets more of the player’s own money and takes on an executive', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await beginCompany(page, 'Carriera', 'Verde Oro');
  await finishCompany(page, 'Verde Oro', { euros: 200_000 });
  const logo = await logoOnPage(page);
  await saveAndReload(page);
  await link(page, 'Portafoglio').click();
  await page.locator('.company-link').first().click();
  expect(await logoOnPage(page)).toBe(logo);

  // The first day too it says how long the money lasts.
  const theirs = page.getByTestId('founder-desk');
  const had = inEuros((await page.getByTestId('cash').textContent())!);
  await theirs.getByRole('button', { name: 'Metti altri soldi tuoi' }).click();
  await theirs.getByLabel('Quanto ci metti ancora').fill('50000');
  await expect(theirs).toContainText(/€\s50\.000: senza vendite, circa \d+ mesi in più\./);
  await confirmAtEverySize(page, theirs.getByRole('button', { name: 'Mettili' }));
  await expect(theirs.getByRole('status')).toContainText('sono nella cassa di Verde Oro');
  await expect.poll(async () => had - inEuros((await page.getByTestId('cash').textContent())!)).toBeGreaterThan(49_000);
  await expect(page.locator('.company-head + .figures')).toContainText('€ 239.');

  const desk = page.getByTestId('mandate');
  await desk.getByRole('button', { name: /^Scegli chi assumere/ }).first().click();
  await confirmAtEverySize(page, desk.getByRole('table').getByRole('button', { name: /^Assumi: / }).first());
  await expect(desk.getByRole('status')).toBeVisible();
  await runUntil(page, '2027-02-15');
  await isSound(page);

  // The executive had a part of the shares kept aside: it is no longer all theirs, and closing takes a vote.
  await expect(theirs).toContainText('proponi la liquidazione');
  await expect(button(page, 'Chiudi l’azienda')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('found: who has it all closes it at once, and gets back what is left', async ({ page }) => {
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await beginCompany(page, 'Carriera', 'Verde Oro');
  await finishCompany(page, 'Verde Oro', { euros: 200_000 });
  const cash = async () => inEuros((await page.getByTestId('cash').textContent())!);
  const [logo, before] = [await logoOnPage(page), await cash()];
  await confirmAtEverySize(page, button(page, 'Chiudi l’azienda'));
  await expect(page.getByTestId('company-ended')).toBeVisible();
  // What was done and what follows from it are told together, and neither is over the other.
  const [done, told] = [page.locator('.done-place .notice'), page.getByTestId('work-notice')];
  await expect(told).toBeVisible();
  const [a, b] = [(await done.boundingBox())!, (await told.boundingBox())!];
  expect(a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
  // Founding cost a twentieth, which does not come back.
  await expect.poll(cash).toBe(before + 190_000);
  expect(await logoOnPage(page)).toBe(logo);
  await isSound(page);
  expect(errors).toEqual([]);
});

/** `isPoor`: its player has less than nothing, and is told so. */
for (const [file, isPoor] of [
  ['v1-eaf46b6', true], ['v2-7c29552', true], ['v4-5237c85', false], ['v5-f7bf1d2', false],
  ['v6-f0413f1', false], ['v7-9e248bf', false], ['v8-f96b31a', false], ['v9-77d8abf', false],
] as const) {
  test(`found: in a game saved by a version published before, ${file}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.goto('/');
    await page.getByTestId('import-file').setInputFiles(`tests/fixtures/${file}.vgsave`);
    await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
    await page.getByRole('button', { name: 'Continua', exact: true }).click();
    await expect(page.getByTestId('date')).toBeVisible({ timeout: 60_000 });
    if (isPoor) {
      await page.getByRole('link', { name: /^Carriera/ }).click();
      await link(page, 'Fonda un’azienda').click();
      await expect(page.getByTestId('found-company')).toContainText('Con i soldi che hai non puoi ancora fondare un’azienda');
    } else {
      await beginCompany(page, 'Carriera', 'Verde Oro');
      await finishCompany(page, 'Verde Oro', { euros: 60_000 });
      const day = await page.getByTestId('date').textContent();
      await runTill(page, async () => (await page.getByTestId('date').textContent()) !== day, '1');
    }
    await isSound(page);
    expect(errors).toEqual([]);
  });
}

test('found: new capital opens at the price and for the part that were confirmed', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await openWorld(page, 'wantedIdea', /./);
  await link(page, 'Portafoglio').click();
  await page.locator('.company-link').first().click();
  const desk = page.getByTestId('mandate');
  const part = async (place: Locator) => /(\d+(?:,\d+)?)%/.exec((await place.locator('.pairs').filter({ hasText: 'Parte che va a chi investe' }).textContent())!)![1]!;
  await desk.getByRole('button', { name: 'Chiedi capitale' }).click();
  // Less than the most there is: at another price, once, than the one that was confirmed.
  await desk.getByLabel('Quanto raccogliere').fill('40000');
  const only = desk.getByTestId('only-price');
  const field = desk.getByLabel('Prezzo per azione');
  await expect(only.or(field)).toBeVisible();
  if (await field.isVisible()) {
    const [, least] = /da €\s([\d.,]+) a/.exec((await desk.locator('.amount', { has: page.getByLabel('Prezzo per azione') }).textContent())!)!;
    await field.fill(least!);
  }
  const sold = await part(desk);
  await desk.getByRole('button', { name: 'Continua' }).click();
  const dialog = page.getByRole('dialog');
  const [, price] = /a (€\s[\d.,]*\d) per azione/.exec((await dialog.textContent())!)!;
  await expect(dialog).toContainText(`${sold}%`);
  await dialog.getByRole('button', { name: 'Conferma', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  // The terms of the round, on the page of the company.
  const opened = page.locator('dl.pairs').filter({ hasText: 'Ingresso minimo' });
  await runTill(page, async () => (await opened.count()) > 0, '1');
  await expect(opened).toContainText(price!);
  await expect(opened).toContainText(/€\s40\.000/);
  expect(errors).toEqual([]);
});
