/** The character in a game: people the family knows, a course begun and left, and a face and traits given in a game begun before there were any. */
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openMine, openWorld, runTill, watchErrors } from './helpers';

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

for (const file of ['v8-presidente', 'v10-3590ae1']) test(`in a game begun before characters (${file}) a face and some traits are given once`, async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Nuova partita' })).toBeVisible();
  await page.getByTestId('import-file').setInputFiles(`tests/fixtures/${file}.vgsave`);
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

/** The page of the company they lead, on what everybody may read of it. */
async function openMineAsLeader(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
  await page.getByRole('button', { name: 'L’azienda', exact: true }).click();
}

/** Each mark of a trait is a line of its own, whole, beside or under the name it is of, and inside its row. */
async function areSound(row: Locator): Promise<void> {
  const marks = row.locator('.trait-badges li');
  await expect(marks).toHaveCount(2);
  await expect(marks.filter({ hasNotText: /\p{L}/u })).toHaveCount(0);
  await marks.first().scrollIntoViewIfNeeded();
  const [box, name] = [(await row.boundingBox())!, (await row.getByRole('link').first().boundingBox())!];
  for (const mark of await marks.all()) {
    const { x, y, width, height } = (await mark.boundingBox())!;
    expect(height, 'one line').toBeLessThan(26);
    expect(x).toBeGreaterThanOrEqual(box.x - 1);
    expect(x + width).toBeLessThanOrEqual(box.x + box.width + 1);
    // Never over the name.
    expect(y >= name.y + name.height - 3 || x >= name.x + name.width || x + width <= name.x).toBe(true);
    expect(await mark.evaluate((li) => li.scrollWidth - li.clientWidth)).toBeLessThanOrEqual(1);
  }
}
/** The name stands beside the face, near it: nothing else has taken its place. */
async function isBesideFace(row: Locator): Promise<void> {
  const [face, name] = [(await row.locator('.portrait').first().boundingBox())!, (await row.getByRole('link').first().boundingBox())!];
  expect(name.x - (face.x + face.width)).toBeLessThan(20);
}

for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
  test(`at ${size.width} by ${size.height} the traits known are beside who works for a company, who sits there and who would come`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.setViewportSize(size);
    await openWorld(page, 'acquainted');
    await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
    await page.locator('.company-link').first().click();
    await page.getByRole('button', { name: /^Scegli chi assumere/ }).first().click();
    await areSound(page.locator('.hiring tbody tr').first().locator('th'));
    await areSound(page.locator('.mandate-team > ul > li').filter({ hasText: 'Manda via' }).first());
    await page.getByRole('button', { name: 'L’azienda', exact: true }).click();
    const post = page.locator('.gov-post').filter({ has: page.locator('.trait-badges') }).nth(1);
    await areSound(post);
    await isBesideFace(post);
    for (const i of [0, 1]) {
      const seat = page.getByTestId('board-seats').locator('> li').nth(i);
      await areSound(seat);
      await isBesideFace(seat);
    }

    await page.getByRole('link', { name: /^Carriera/ }).first().click();
    await page.getByRole('link', { name: 'Fonda un’azienda' }).click();
    await page.getByLabel('Come si chiama?').fill('Vattela');
    await page.getByRole('radio', { name: /^Software/ }).check({ force: true });
    await page.getByRole('button', { name: 'Avanti: il logo' }).click();
    await expect(page.getByRole('radio', { name: 'Proposta 1' })).toBeChecked();
    await page.getByRole('button', { name: 'Avanti: chi la guida' }).click();
    await areSound(page.locator('.found-leaders > li').first());

    await openWorld(page, 'acquaintedChair');
    await openMine(page);
    await page.getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }).first().click();
    await areSound(page.locator('.candidates > li').first());
    expect(errors).toEqual([]);
  });
}

test('a trait is discovered the day after two people begin to work together', async ({ page }) => {
  await openWorld(page, 'leading');
  await openMineAsLeader(page);
  const seats = page.getByTestId('board-seats');
  // Of the player everything is known from the first moment.
  const others = seats.locator('> li').filter({ hasNotText: 'Il tuo posto' });
  const known = others.locator('.trait-badges');
  // Those who sit there for the player are known already, once the marks are there; the others are not.
  await expect(known).toHaveCount(2);
  const all = await others.count();
  expect(all).toBeGreaterThan(2);
  const first = (await page.getByTestId('date').textContent())!;
  await runTill(page, async () => (await page.getByTestId('date').textContent()) !== first, '1');
  // While time runs a page asks again the more seldom the slower the machine is (pace.ts): once it stands still, at once.
  await page.getByRole('button', { name: 'Pausa', exact: true }).click();
  await expect(known).toHaveCount(all);
});

test('a course to its end: it is told in a notice, in the news and among the studies', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await page.getByRole('link', { name: /^Carriera/ }).first().click();
  await page.getByRole('button', { name: 'Vedi i corsi' }).click();
  await page.getByRole('button', { name: 'Iscriviti: Corso breve, Guida' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Conferma' }).click();
  await expect(page.getByTestId('study-now')).toContainText('Finisce il 1 apr 2027');
  await page.getByRole('link', { name: 'Panoramica', exact: true }).click();
  const notice = page.getByTestId('work-notice').filter({ hasText: 'Corso breve' });
  await runTill(page, () => notice.isVisible());
  await page.keyboard.press('Space');
  await expect(notice).toContainText(/^Finisci Corso breve, Guida: (passi da|hai imparato qualcosa)/);
  await expect(page.getByRole('main')).toContainText('Finisci Corso breve, Guida');
  await notice.getByRole('link', { name: 'Apri Carriera' }).click();
  await expect(page.getByTestId('study-past')).toContainText('Corso breve, Guida');
  await expect(page.getByTestId('study-now')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('who has led for a year a company that fails is changed by it, and is told how', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await openWorld(page, 'sinking');
  const notice = page.getByTestId('work-notice').filter({ hasText: 'Il tuo carattere è cambiato' });
  await runTill(page, () => notice.isVisible());
  await page.keyboard.press('Space');
  await expect(notice).toContainText('dopo il fallimento di un’azienda: ora sei anche Temprata. Sei più forte in Guida');
  await notice.getByRole('link', { name: 'La tua scheda' }).click();
  await expect(page.getByTestId('person-traits')).toContainText('Temprata');
  // Among the news about them, too.
  await page.getByRole('link', { name: 'Panoramica', exact: true }).click();
  await expect(page.locator('.company-news .news-item').filter({ hasText: 'ora sei anche Temprata.' })).toBeVisible();
  expect(errors).toEqual([]);
});
