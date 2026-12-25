import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { it } from '../src/i18n/it';
import { dateOf, DEV_PORT, newGame, openWorld, runTill, runUntil } from './helpers';

/** The first screen where the ready-made worlds are stored too. */
const SMALL_HOME = `http://localhost:${DEV_PORT}/`;

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const slot = (page: Page, n: number | 'auto') => page.getByTestId(`slot-${n}`);
const dialog = (page: Page) => page.getByRole('dialog');
const done = (page: Page) => page.getByTestId('done-notice');
const status = (page: Page) => page.getByTestId('save-status');
const worthOf = (page: Page) => page.getByTestId('net-worth').textContent();
const goToGames = (page: Page) => page.getByRole('link', { name: 'Partite' }).click();
const importFile = (page: Page, path: string) => page.getByTestId('import-file').setInputFiles(path);

const monthsBetween = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / (30.44 * 86_400_000);

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** A small game, some days in, paused and saved by itself. */
async function smallGame(page: Page): Promise<void> {
  await openWorld(page, 'small');
  await runUntil(page, '2027-01-20');
  await expect(status(page)).toHaveText('Salvato');
}

async function saveInFirstPlace(page: Page): Promise<void> {
  await button(page, 'Salva').click();
  await expect(done(page)).toHaveText('Partita salvata nel posto 1');
}

async function exportRunning(page: Page): Promise<{ path: string; name: string }> {
  await goToGames(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'), button(page, 'Esporta la partita in corso').click(),
  ]);
  const path = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(path);
  return { path, name: download.suggestedFilename() };
}

test('autosave survives closing the tab', async ({ context, page }) => {
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await runUntil(page, '2027-07-01');
  // Time has stopped and the game is saved at once: the word is only there once it is true.
  await expect(status(page)).toHaveText('Salvato');
  const d = await dateOf(page);
  await page.close();
  const p2 = await context.newPage();
  await p2.goto('/');
  await button(p2, 'Continua').click();
  await expect(p2.getByTestId('date')).toBeVisible();
  expect(await dateOf(p2)).toBe(d);
  expect(errors).toEqual([]);
});

test('closing the tab while time runs loses at most a quarter or ten seconds of play', async ({ context, page }) => {
  await newGame(page, { start: 'medium' });
  // One month a second: quarters go by faster than saves.
  const end = Date.now() + 14_000;
  const isRunning = async () => (await page.getByRole('button', { name: '1 mese/s' }).getAttribute('aria-pressed')) === 'true';
  await runTill(page, async () => Date.now() >= end && (await isRunning()));
  const d = await dateOf(page);
  await page.close();
  const p2 = await context.newPage();
  await p2.goto('/');
  await button(p2, 'Continua').click();
  await expect(p2.getByTestId('date')).toBeVisible();
  const saved = await dateOf(p2);
  expect(saved > '2027-01-01').toBe(true);
  // Ten seconds are ten months; two more for the save itself and for this machine.
  expect(monthsBetween(saved, d)).toBeLessThanOrEqual(12);
});

test('a save by hand gives back the same game after a reload', async ({ page }) => {
  const errors = watchErrors(page);
  await newGame(page, { start: 'medium' });
  await runUntil(page, '2027-02-15');
  await page.keyboard.press('Control+s');
  await expect(done(page)).toHaveText('Partita salvata nel posto 1');
  const [date, worth] = [await dateOf(page), await worthOf(page)];
  await page.reload();
  await expect(page.getByTestId('resume')).toContainText('Salvata oggi alle');
  await button(page, 'Continua').click();
  await expect(page.getByTestId('net-worth')).toHaveText(worth!);
  expect(await dateOf(page)).toBe(date);
  expect(errors).toEqual([]);
});

test('export then import restores the game', async ({ page }) => {
  const errors = watchErrors(page);
  await smallGame(page);
  const [date, worth] = [await dateOf(page), await worthOf(page)];
  const { path, name } = await exportRunning(page);
  expect(name).toBe(`small ${date}.vgsave`);

  // Next to the first game, under another name.
  await importFile(page, path);
  await dialog(page).getByLabel('Nome della partita').fill('Copia');
  await dialog(page).getByRole('button', { name: 'Importa' }).click();
  await expect(page.getByTestId('game')).toHaveCount(2);
  await expect(page.getByText('2 di 10')).toBeVisible();

  // And after everything has been deleted.
  for (const left of [1, 0]) {
    const game = page.getByTestId('game').last();
    const saves = game.getByRole('button', { name: /^Salvataggi/ });
    if ((await saves.getAttribute('aria-expanded')) === 'false') await saves.click();
    await game.getByRole('button', { name: 'Elimina la partita' }).click();
    await dialog(page).getByRole('button', { name: 'Elimina tutto' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByTestId('game')).toHaveCount(left);
  }
  await expect(page.getByTestId('date')).toHaveCount(0);
  await importFile(page, path);
  await expect(dialog(page).getByLabel('Nome della partita')).toHaveValue('small');
  await dialog(page).getByRole('button', { name: 'Importa' }).click();
  await button(page, 'Continua').click();
  await expect(page.getByTestId('net-worth')).toHaveText(worth!);
  expect(await dateOf(page)).toBe(date);
  expect(errors).toEqual([]);
});

/**
 * Games saved by the real code of published versions: the first one, the last before
 * companies had a team, the first with one, whose teams and courses count, the last
 * where what people can do never changes, and the last where the player could not lead a company.
 */
for (const [version, file, teamsCount] of [
  ['first', 'v1-eaf46b6', false], ['last teamless', 'v5-f7bf1d2', false], ['first with teams', 'v6-f0413f1', true],
  ['last before abilities were five', 'v7-9e248bf', true], ['last without work for the player', 'v8-f96b31a', true],
] as const) {
  test(`a game saved with the ${version} published version opens, shows who governs its companies, says what becomes of abilities, and goes on`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await page.goto('/');
    await importFile(page, `tests/fixtures/${file}.vgsave`);
    await dialog(page).getByRole('button', { name: 'Importa' }).click();
    await button(page, 'Continua').click();
    await expect(page.getByTestId('date')).toBeVisible({ timeout: 60_000 });
    await expect(button(page, 'Pausa')).toHaveAttribute('aria-pressed', 'true');
    const opened = await dateOf(page);

    // Any company: boards, posts and courses are there, with the line that says they do not move the accounts here.
    await page.getByRole('link', { name: 'Mercato' }).click();
    await page.locator('[data-index] .company-link').first().click();
    const governo = page.getByTestId('governance');
    await expect(governo.getByRole('heading', { name: 'Governo' })).toBeVisible();
    if (teamsCount) await expect(governo).not.toContainText(it.governance.oldGame);
    else await expect(governo).toContainText(it.governance.oldGame);
    for (const part of ['Rotta', 'Chi la guida', 'Consiglio di amministrazione', 'Amministratore delegato', 'Finanza']) {
      await expect(governo.getByText(part, { exact: true })).toBeVisible();
    }
    await expect(governo).toContainText(/Maggioranza: (fondatori|investitori|nessuno)/);
    // A course that changes nothing is not offered to be asked for; nor to who holds nothing of the company.
    await expect(governo.getByTestId('course-control')).toHaveCount(0);
    await expect(governo).not.toContainText(/[{}]|undefined|NaN/);
    // What the player holds is still theirs, and its page opens too.
    await page.getByRole('link', { name: 'Portafoglio' }).click();
    if ((await page.locator('[data-index] .company-link').count()) > 0) {
      await page.locator('[data-index] .company-link').first().click();
      if (teamsCount) await expect(page.getByTestId('governance')).toBeVisible();
      else await expect(page.getByTestId('governance')).toContainText(it.governance.oldGame);
    }

    // Nothing is promised that will not come.
    await page.getByRole('link', { name: 'Carriera' }).click();
    const abilities = page.getByTestId('abilities');
    await expect(abilities.getByRole('listitem')).toHaveCount(5);
    const stayStill = 'In questa partita, cominciata prima, le capacità non cambiano nel tempo.';
    if (file.startsWith('v8')) {
      await expect(abilities).not.toContainText(stayStill);
      await expect(abilities).toContainText('può arrivare a');
      // Work can be looked for here too.
      await expect(page.getByRole('button', { name: 'Vedi chi cerca qualcuno' })).toBeVisible();
    } else {
      await expect(abilities).toContainText(stayStill);
      await expect(abilities).not.toContainText('può arrivare a');
    }

    // Two months on, stopping for whatever asks for the player: the game runs, saves and is the same game after a reload.
    const until = new Date(Date.parse(opened) + 60 * 86_400_000).toISOString().slice(0, 10);
    await expect(async () => {
      if ((await button(page, 'Pausa').getAttribute('aria-pressed')) === 'true') await page.keyboard.press('3');
      expect((await dateOf(page)) >= until).toBe(true);
    }).toPass({ timeout: 60_000, intervals: [200] });
    if ((await button(page, 'Pausa').getAttribute('aria-pressed')) !== 'true') await page.keyboard.press('Space');
    await expect(button(page, 'Pausa')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(status(page)).toHaveText('Salvato');
    await expect(page.getByTestId('save-trouble')).toHaveCount(0);
    const [date, worth] = [await dateOf(page), await worthOf(page)];
    await page.reload();
    await button(page, 'Continua').click();
    await expect(page.getByTestId('net-worth')).toHaveText(worth!);
    expect(await dateOf(page)).toBe(date);
    expect(errors).toEqual([]);
  });
}

test('importing a wrong file shows an Italian error', async ({ page }) => {
  await smallGame(page);
  await goToGames(page);
  const before = await page.getByTestId('game').allTextContents();
  await importFile(page, 'e2e/fixtures/not-a-save.txt');
  await expect(page.getByRole('alert')).toHaveText(it.errors.saveCorrupt);
  await expect(dialog(page)).toHaveCount(0);
  expect(await page.getByTestId('game').allTextContents()).toEqual(before);

  await page.goto(SMALL_HOME);
  await expect(page.getByTestId('game')).toHaveCount(1);
  await importFile(page, 'e2e/fixtures/not-a-save.txt');
  await expect(page.getByRole('alert')).toHaveText(it.errors.saveCorrupt);
  await expect(page.getByTestId('game')).toHaveCount(1);
});

test('what is said of saving is true at every moment', async ({ page }) => {
  await smallGame(page);
  const saved = await page.getByTestId('date').textContent();
  await page.keyboard.press('1');
  await expect(page.getByTestId('date')).not.toHaveText(saved!);
  await expect(status(page)).toHaveText(`Ultimo salvataggio: ${saved}`);
  await page.keyboard.press('Space');
  await expect(status(page)).toHaveText('Salvato');
  const present = await page.getByTestId('date').textContent();

  // Nothing the player deletes leaves the game without a save of the present.
  await saveInFirstPlace(page);
  await goToGames(page);
  for (const n of ['auto', 1] as const) {
    await slot(page, n).getByRole('button', { name: 'Elimina' }).click();
    await dialog(page).getByRole('button', { name: 'Elimina' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(slot(page, 'auto')).toContainText(present!);
    await expect(status(page)).toHaveText('Salvato');
  }
  await expect(slot(page, 1)).toContainText('Vuoto');
  await page.goto(SMALL_HOME);
  await expect(page.getByTestId('resume')).toContainText(present!);
});

test('a place in use is replaced only after a confirmation', async ({ page }) => {
  await smallGame(page);
  await saveInFirstPlace(page);
  const first = await page.getByTestId('date').textContent();
  await page.keyboard.press('1');
  await expect(page.getByTestId('date')).not.toHaveText(first!);
  await page.keyboard.press('Space');
  const second = await page.getByTestId('date').textContent();
  await goToGames(page);

  await slot(page, 1).getByRole('button', { name: 'Salva qui' }).click();
  await expect(dialog(page)).toContainText('Sostituire il posto 1?');
  await expect(dialog(page)).toContainText(`Il salvataggio del ${first}`);
  await expect(dialog(page)).toContainText(`com’è oggi, ${second}`);
  await page.keyboard.press('Escape');
  await expect(slot(page, 1)).toContainText(first!);
  await slot(page, 1).getByRole('button', { name: 'Salva qui' }).click();
  await dialog(page).getByLabel('Nota (facoltativa)').fill('prima del voto');
  await page.keyboard.press('Enter');
  await expect(slot(page, 1)).toContainText(second!);
  await expect(slot(page, 1)).toContainText('prima del voto');
});

test('a second tab cannot open the same game', async ({ context, page }) => {
  await smallGame(page);
  const second = await context.newPage();
  await second.goto(SMALL_HOME);
  await button(second, 'Continua').click();
  await expect(second.getByRole('alert')).toContainText(it.errors.openElsewhere);
  await expect(second.getByTestId('date')).toHaveCount(0);
  // The first one goes on as before, and once it is closed the game is free.
  await page.bringToFront();
  await saveInFirstPlace(page);
  await page.close();
  await button(second, 'Continua').click();
  await expect(second.getByTestId('date')).toBeVisible();
});

test('without space the game goes on and the save there was can still be loaded', async ({ page }) => {
  // The browser refuses every save while `isFull` is true, exactly as it does without room.
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'saves' && (window as unknown as { isFull?: boolean }).isFull) {
        throw new DOMException('full', 'QuotaExceededError');
      }
      return put.apply(this, args);
    };
  });
  await smallGame(page);
  await saveInFirstPlace(page);
  const kept = await page.getByTestId('date').textContent();
  await page.evaluate(() => void Object.assign(window, { isFull: true }));
  await page.keyboard.press('3');
  const trouble = page.getByTestId('save-trouble');
  await expect(trouble).toContainText(it.errors.storageFull, { timeout: 20_000 });
  await expect(status(page)).toHaveText('Non salvato');
  const then = await page.getByTestId('date').textContent();
  await expect(page.getByTestId('date')).not.toHaveText(then!);
  await page.keyboard.press('Space');

  await trouble.getByRole('button', { name: 'Vai a Partite' }).click();
  await slot(page, 1).getByRole('button', { name: 'Carica' }).click();
  await expect(dialog(page)).toContainText('progressi non salvati');
  await dialog(page).getByRole('button', { name: 'Carica' }).click();
  await expect(page.getByTestId('date')).toHaveText(kept!);
});

test('where nothing can be stored the game is played, exported and imported', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('denied', 'SecurityError');
    };
  });
  await openWorld(page, 'small');
  await expect(page.getByTestId('save-trouble')).toContainText(it.errors.storageUnavailable);
  await runUntil(page, '2027-01-20');
  const { path } = await exportRunning(page);
  // Read only now: the last day may be shown a moment after the pause.
  const date = await dateOf(page);
  await page.goto(SMALL_HOME);
  await expect(page.getByText(it.errors.storageUnavailable)).toBeVisible();
  await importFile(page, path);
  await dialog(page).getByRole('button', { name: 'Apri' }).click();
  await expect(page.getByTestId('date')).toBeVisible();
  expect(await dateOf(page)).toBe(date);

  // A game from the form is told the same, though nothing slows its start down.
  await newGame(page, { start: 'medium' });
  await expect(page.getByTestId('save-trouble')).toContainText(it.errors.storageUnavailable);
});

test('after the simulation breaks the last save can be loaded', async ({ page }) => {
  // The clock of the worker breaks down after a while, in the middle of a slice.
  await page.route('**/sim.worker*.js', async (route) => {
    const response = await route.fetch();
    const breakClock = `{ const now = performance.now.bind(performance); let reads = 0;
      performance.now = () => { if (++reads === 300) throw new Error('orologio rotto'); return now(); }; }`;
    await route.fulfill({ response, body: breakClock + (await response.text()) });
  });
  await newGame(page, { start: 'medium' });
  const notice = page.getByRole('alert');
  await runTill(page, () => notice.isVisible(), '4', 20_000);
  await expect(notice).toContainText('orologio rotto');
  const broken = await dateOf(page);
  // What is left of it can be taken out, to have it examined.
  await expect(notice).toContainText('L’ultimo salvataggio buono è al sicuro');
  const copy = button(page, it.save.damaged.copy);
  await expect(copy).toBeInViewport({ ratio: 1 });
  const [download] = await Promise.all([page.waitForEvent('download'), copy.click()]);
  const written = JSON.parse(gunzipSync(await readFile(await download.path())).toString()) as { damaged: unknown };
  expect(written.damaged).toMatchObject({
    broken: 'Error: orologio rotto', app: expect.stringMatching(/^sim\.worker-.+\.js$/),
  });
  await page.screenshot({ path: test.info().outputPath('crash.png') });
  await notice.getByRole('button', { name: 'Carica l’ultimo salvataggio' }).click();
  await expect(notice).toHaveCount(0);
  const loaded = await dateOf(page);
  expect(loaded <= broken).toBe(true);
  await page.keyboard.press('1');
  await expect.poll(() => dateOf(page)).not.toBe(loaded);
});

test('a damaged game can be taken out and left for the last good save, which nothing has replaced', async ({ page }) => {
  // The worker keeps hold of the world it opens, and puts a cent too many in it when told to.
  await page.route('**/sim.worker*', async (route) => {
    const response = await route.fetch();
    const spoil = `{ const parse = JSON.parse; let world;
      JSON.parse = (...args) => { const x = parse(...args); if (x?.companyIds) world = x; return x; };
      new BroadcastChannel('spoil').onmessage = () => { world.cash[world.companyIds[0]] += 1; }; }`;
    await route.fulfill({ response, body: spoil + (await response.text()) });
  });
  await smallGame(page);
  const good = await page.getByTestId('date').textContent();
  await page.evaluate(() => {
    const channel = new BroadcastChannel('spoil');
    channel.postMessage('now');
    channel.close();
  });
  await page.keyboard.press('1');
  await expect(page.getByTestId('date')).not.toHaveText(good!);
  await page.keyboard.press('Space');

  const trouble = page.getByTestId('save-trouble');
  await expect(trouble).toContainText(it.errors.gameDamaged, { timeout: 20_000 });
  await expect(trouble).toContainText(`arriva al ${good} di gioco`);
  await expect(status(page)).toHaveText('Non salvato');
  const damaged = await dateOf(page);

  // All of it is in view, and within reach of the keyboard.
  const [back, copy] = [button(page, it.save.damaged.goBack), button(page, it.save.damaged.copy)];
  for (const target of [trouble, back, copy]) await expect(target).toBeInViewport({ ratio: 1 });
  await back.focus();
  await page.keyboard.press('Tab');
  await expect(copy).toBeFocused();
  const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  expect(download.suggestedFilename()).toBe(`small ${damaged} DANNEGGIATA.vgsave`);
  await expect(done(page)).toHaveText(it.save.damaged.copied);
  await expect(copy).toBeFocused();
  const path = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(path);
  await page.screenshot({ path: test.info().outputPath('banner.png') });

  await goToGames(page);
  await expect(slot(page, 'auto')).toContainText(good!);
  await importFile(page, path);
  await expect(page.locator('.game-actions').getByRole('alert')).toHaveText(it.errors.saveDamaged);
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByTestId('game')).toHaveCount(1);

  await back.focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toContainText('progressi non salvati');
  await page.screenshot({ path: test.info().outputPath('dialog.png') });
  await dialog(page).getByRole('button', { name: 'Carica' }).click();
  await expect(page.getByTestId('date')).toHaveText(good!);
  await expect(trouble).toHaveCount(0);

  // It is a game like any other: it goes on and is saved.
  await page.keyboard.press('1');
  await expect(page.getByTestId('date')).not.toHaveText(good!);
  await page.keyboard.press('Space');
  await expect(status(page)).toHaveText('Salvato');
});
