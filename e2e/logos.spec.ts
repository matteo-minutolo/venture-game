/** The automatic logos beside the names: on every screen, in games of every age, without the page standing still or moving. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { newGame, runUntil } from './helpers';

const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS === undefined) return;
  for (const [width, height] of [[1280, 720], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${SHOTS}/${name}-${width}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
};

const go = (page: Page, name: string) => page.getByRole('link', { name, exact: true }).first().click();

/** Every mark in view has its picture, and the browser has drawn it. */
const drawn = (page: Page) => expect.poll(() => page.evaluate(() => {
  const inView = [...document.querySelectorAll('.mark-row, .mark-page')].filter((m) => {
    const { top, bottom } = m.getBoundingClientRect();
    return bottom > 0 && top < innerHeight;
  });
  const missing = inView.filter((m) => {
    const img = m.querySelector('img');
    return img === null || !img.complete || img.naturalWidth === 0;
  });
  return inView.length === 0 ? 'no marks' : missing.length;
}), { timeout: 20_000 }).toBe(0);

const nameOf = (page: Page) => page.locator('[role=row][data-index="0"] .company-link').textContent();
const markOf = (page: Page, place: string) => page.locator(place).locator('.mark img').first().getAttribute('src');

test('logos: beside every name, the same after a reload, asked of nobody else', async ({ page }) => {
  test.setTimeout(120_000);
  const elsewhere: string[] = [];
  const loaded: string[] = [];
  page.on('request', (r) => {
    if (!/^(blob:|data:|http:\/\/localhost)/.test(r.url())) elsewhere.push(r.url());
    loaded.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Nuova partita' })).toBeVisible();
  // The first page does not wait for what draws them.
  expect(loaded.filter((url) => /CompanyDrawing|GeneratedMark|geometrico|mascotte/.test(url))).toEqual([]);
  await newGame(page, { start: 'large' });
  await go(page, 'Mercato');
  await drawn(page);
  expect(loaded.some((url) => url.includes('CompanyDrawing'))).toBe(true);
  await shot(page, 'mercato');
  const name = await nameOf(page);
  const inList = await markOf(page, '[role=row][data-index="0"]');
  await page.getByRole('link', { name: name!, exact: true }).click();
  await drawn(page);
  await expect(page.getByTestId('company-name')).toHaveText(name!);
  await expect(page.getByRole('heading', { level: 1, name: name!, exact: true })).toBeVisible();
  const onPage = await markOf(page, '[data-testid=company-name]');
  await shot(page, 'azienda');
  await go(page, 'Classifiche');
  await drawn(page);
  await shot(page, 'classifiche');
  await go(page, 'Operazioni');
  await drawn(page);
  await shot(page, 'operazioni');
  await runUntil(page, '2027-03-01');
  await go(page, 'Notizie');
  await expect(page.locator('.mark-text img').first()).toBeVisible();
  await shot(page, 'notizie');

  await page.keyboard.press('Control+s');
  await expect(page.getByText(/Partita salvata/)).toBeVisible();
  await page.reload();
  await page.getByTestId('resume').getByRole('button').click();
  await go(page, 'Mercato');
  await page.getByRole('searchbox').fill(name!);
  await expect.poll(() => nameOf(page)).toBe(name);
  await drawn(page);
  expect(await markOf(page, '[role=row][data-index="0"]')).toBe(inList);
  await page.getByRole('link', { name: name!, exact: true }).click();
  await drawn(page);
  expect(await markOf(page, '[data-testid=company-name]')).toBe(onPage);
  expect(elsewhere).toEqual([]);
});

test('logos: the whole market scrolls to its end without standing still, and no row moves when they come', async ({ page }) => {
  test.setTimeout(120_000);
  await newGame(page, { start: 'large' });
  await go(page, 'Mercato');
  await expect(page.getByRole('row').nth(3)).toBeVisible();
  const { frames, rows, moved } = await page.evaluate(async () => {
    const list = document.querySelector('.table-scroll')!;
    const frame = () => new Promise<number>((done) => requestAnimationFrame(done));
    const frames: number[] = [];
    let moved = 0;
    /** Where the names stand in their rows: always the same place. */
    const place = () => document.querySelector('[role=row][data-index] .company-link')?.getBoundingClientRect().left;
    let left = place();
    let last = await frame();
    // As fast as a hand can turn a wheel: fifteen rows at each frame.
    while (list.scrollTop + list.clientHeight < list.scrollHeight - 1) {
      list.scrollTop += 510;
      const now = await frame();
      frames.push(now - last);
      last = now;
      const next = place();
      if (left !== undefined && next !== undefined && next !== left) moved += 1;
      left = next ?? left;
    }
    for (let i = 0; i < 60; i++) {
      const now = await frame();
      frames.push(now - last);
      last = now;
    }
    return { frames: frames.sort((a, b) => a - b), rows: Number(document.querySelector('[role=table]')!.getAttribute('aria-rowcount')) - 1, moved };
  });
  const worst = frames.at(-1)!;
  console.log(`${rows} companies, ${frames.length} frames: median ${frames[frames.length >> 1]!.toFixed(0)} ms, 95% within ${frames[Math.floor(frames.length * 0.95)]!.toFixed(0)} ms, longest ${worst.toFixed(0)} ms`);
  expect(moved).toBe(0);
  // At most 100 on a quiet machine: those of the tests are busy.
  expect(worst).toBeLessThan(300);
  await drawn(page);
});

/** The names in view that lose a piece at the edge of their column. */
const cutNames = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[role=row][data-index] .company-link')].filter((link) => {
  const ink = document.createRange();
  ink.selectNodeContents(link);
  return ink.getBoundingClientRect().right > link.closest('[role=cell]')!.getBoundingClientRect().right + 0.5;
}).map((link) => link.textContent));

test('logos: at 1280x720 they take no room from the names', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByTestId('import-file').setInputFiles('tests/fixtures/v2-7c29552.vgsave');
  await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
  await page.getByTestId('game').filter({ hasText: 'v2-7c29552' }).getByRole('button', { name: 'v2-7c29552' }).first().click();
  await expect(page.getByTestId('date')).toBeVisible({ timeout: 60_000 });
  for (const screen of ['Mercato', 'Operazioni', 'Portafoglio', 'Classifiche']) {
    await go(page, screen);
    await drawn(page);
    // As many as before there were logos.
    expect(await cutNames(page), screen).toEqual([]);
  }
});

test('logos: while the list moves they wait, and come when it rests', async ({ page }) => {
  test.setTimeout(120_000);
  await newGame(page, { start: 'large' });
  await go(page, 'Mercato');
  await drawn(page);
  /** Down for a second, a few rows at each frame; then how many of the rows in view have their logo. */
  const seen = await page.evaluate(async () => {
    const list = document.querySelector('.table-scroll')!;
    const from = performance.now();
    while (performance.now() - from < 1000) {
      list.scrollTop += 340;
      await new Promise(requestAnimationFrame);
    }
    return document.querySelectorAll('.table-row .mark img').length;
  });
  expect(seen).toBe(0);
  await drawn(page);
  // Those already drawn are there at once.
  const again = await page.evaluate(async () => {
    const list = document.querySelector('.table-scroll')!;
    list.scrollTop = 0;
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
    return document.querySelectorAll('.table-row .mark img').length;
  });
  expect(again).toBeGreaterThan(15);
});

test('logos: games of every version published before have them', async ({ page }) => {
  test.setTimeout(180_000);
  for (const file of ['v1-eaf46b6', 'v2-7c29552', 'v4-5237c85', 'v5-f7bf1d2', 'v6-f0413f1', 'v7-9e248bf']) {
    await page.goto('/');
    await page.getByTestId('import-file').setInputFiles(`tests/fixtures/${file}.vgsave`);
    await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
    await page.getByTestId('game').filter({ hasText: file }).getByRole('button', { name: file }).first().click();
    await expect(page.getByTestId('date')).toBeVisible({ timeout: 60_000 });
    await go(page, 'Mercato');
    await drawn(page);
    if (file !== 'v2-7c29552') continue;
    await go(page, 'Portafoglio');
    await drawn(page);
    await shot(page, 'portafoglio');
    await go(page, 'Decisioni');
    await shot(page, 'decisioni');
    await go(page, 'Panoramica');
    await shot(page, 'panoramica');
  }
});
