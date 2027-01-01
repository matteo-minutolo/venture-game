/**
 * Nothing that can be pressed moves once it has been shown: who sees a button and goes for it would press another. Each page is opened with the answers of the game held back one after the other, as on a slow machine, and the places of all that can be
 * pressed are read at every frame: what has been seen still for a moment must stay where it is.
 */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openWorld, watchErrors } from './helpers';

/** Each answer so long after the one before: in development everything is asked twice, so what comes comes at twice as much. More, and a page would be shown before it is whole (`LONGEST_MS`, whole.tsx). */
const LATE_MS = 110;
/** Whoever sees something for less has no time to go for it; and so many pixels nobody notices. */
const SEEN_MS = 90, LEAST = 2;

declare global {
  interface Window { still: { late: number; begin(): void; moved(): string[]; titleAfter(): number | null; isQuiet(): boolean } }
}

async function prepare(page: Page): Promise<void> {
  await page.addInitScript(({ seen, least }) => {
    let next = 0, open = 0, lastAt = 0;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: { t?: string }) {
      if (message.t !== 'query' || window.still.late === 0) return post.call(this, message);
      const now = performance.now();
      next = Math.max(now, next) + window.still.late;
      open += 1;
      setTimeout(() => { open -= 1; lastAt = performance.now(); post.call(this, message); }, next - now);
    } as typeof post;
    interface Place { x: number; y: number; since: number }
    let places = new Map<Element, Place>(), moved: string[] = [], scrolledAt = -Infinity, beganAt = 0, titleAt: number | null = null;
    // From the press itself.
    document.addEventListener('click', () => { beganAt = performance.now(); }, true);
    document.addEventListener('scroll', () => { scrolledAt = performance.now(); }, true);
    const nameOf = (e: Element) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40) || (e as HTMLInputElement).type;
    const look = () => {
      const now = performance.now(), seenNow = new Map<Element, Place>();
      // Until the page is whole only its title is seen, or that it is coming: it stays where it is too.
      if (titleAt === null && [...document.querySelectorAll('main h1, main .whole-moment')].some((e) => e.checkVisibility({ opacityProperty: true }) && e !== old)) titleAt = now;
      for (const e of document.querySelectorAll('main :is(h1, button, a[href], input, select), [role=dialog] :is(button, a[href], input, select)')) {
        if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || (e.tagName !== 'H1' && e.closest('.coming') !== null)) continue;
        const { x, y, width } = e.getBoundingClientRect(), before = places.get(e);
        if (width === 0) continue;
        const isStill = before !== undefined && Math.abs(before.x - x) <= least && Math.abs(before.y - y) <= least;
        if (before !== undefined && !isStill && now - before.since >= seen && now - scrolledAt > 100) moved.push(`${nameOf(e)}: ${Math.round(x - before.x)}, ${Math.round(y - before.y)}`);
        seenNow.set(e, isStill ? before : { x, y, since: now });
      }
      places = seenNow;
      requestAnimationFrame(look);
    };
    let old: Element | null = null;
    requestAnimationFrame(look);
    window.still = { late: 0, begin: () => { places = new Map(); moved = []; lastAt = performance.now(); titleAt = null; old = document.querySelector('main h1'); }, titleAfter: () => (titleAt === null ? null : titleAt - beganAt), moved: () => moved, isQuiet: () => open === 0 && performance.now() - lastAt > 500 };
  }, { seen: SEEN_MS, least: LEAST });
}

/** What moves from when that is done until everything asked for has come. */
async function watched(page: Page, act: () => Promise<unknown>): Promise<string[]> {
  await page.evaluate((late) => { window.still.begin(); window.still.late = late; }, LATE_MS);
  await act();
  await page.waitForTimeout(300);
  await expect.poll(() => page.evaluate(() => window.still.isQuiet()), { timeout: 60_000, intervals: [100] }).toBe(true);
  const moved = await page.evaluate(() => { window.still.late = 0; return window.still.moved(); });
  return moved;
}

const link = (page: Page, name: string | RegExp) => page.getByRole('link', { name, exact: typeof name === 'string' }).first();
const open = (page: Page, name: string | RegExp) => () => link(page, name).click();

/** One after the other in the same world: what is opened, and what may be opened from there. */
async function allStill(page: Page, steps: readonly (readonly [string, () => Promise<unknown>, (() => Promise<unknown>)?])[]): Promise<void> {
  const all: Record<string, string[]> = {};
  for (const [what, act, before] of steps) {
    await before?.();
    const moved = await watched(page, act);
    if (moved.length > 0) all[what] = [...new Set(moved)].slice(0, 8);
  }
  expect(all).toEqual({});
}

test('the page of public life and that of the company they lead, while they are talked about', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page), tab = (name: string) => () => page.getByRole('button', { name, exact: true }).first().click();
  await prepare(page);
  await openWorld(page, 'lifeSaidAndOffer', /./);
  const own = async () => { await link(page, 'Portafoglio').click(); await page.locator('.company-link').first().waitFor(); };
  await allStill(page, [
    ['Vita pubblica', open(page, 'Vita pubblica')],
    ['the window of an offer', () => page.getByRole('button', { name: /^Accetta l’offerta/ }).click()],
    ['bargaining over it', () => page.getByRole('button', { name: /^Tratta con / }).last().click()],
    ['all who are known', tab('I più popolari'), async () => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); }],
    ['the company they lead', () => page.locator('.company-link').first().click(), own],
    ['its other half', tab('L’azienda')],
    ['back to the first', tab('La tua guida')],
    ['who may be its face', () => page.getByRole('button', { name: /^Cerca un testimonial/ }).click()],
  ]);
  expect(errors).toEqual([]);
});

const press = (page: Page, name: string | RegExp) => () => page.locator('main, [role=dialog]').getByRole('button', { name, exact: typeof name === 'string' }).first().click();
const close = (page: Page) => async () => { while (await page.getByRole('dialog').count() > 0) await page.keyboard.press('Escape'); };

test('the pages of the companies of others, and what is done with one’s own shares', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page), row = () => page.locator('[role=row][data-index="0"] .company-link').click();
  const market = (which: string) => async () => { await link(page, 'Mercato').click(); await press(page, which)(); await page.locator('[role=row][data-index="0"] .company-link').waitFor(); await page.waitForTimeout(300); };
  await prepare(page);
  await openWorld(page, 'group', /./);
  await allStill(page, [
    ['a listed company', row, market('In borsa')],
    ['one that is not', row, market('Non quotate')],
    ['Gruppo', open(page, 'Gruppo')],
    ['Gruppo, as a list', press(page, 'Elenco')],
    ['a company put in the holding', press(page, /^Metti dentro /), press(page, 'Mappa')],
    ['a holding', () => page.locator('main').getByRole('link').first().click(), async () => { await close(page)(); await press(page, 'Elenco')(); await page.waitForTimeout(300); }],
  ]);
  expect(errors).toEqual([]);
});

test('a company they lead: its shares offered to a partner, and somebody looked for', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page), own = async () => { await link(page, 'Portafoglio').click(); await page.locator('.company-link').first().waitFor(); };
  await prepare(page);
  await openWorld(page, 'popular', /./);
  await allStill(page, [
    ['the company they lead', () => page.locator('.company-link').first().click(), own],
    ['its shares offered to a partner', press(page, 'Offri a un socio')],
    ['its shares sold', press(page, 'Vendi azioni')],
    ['who may be hired among all', press(page, 'Cerca qualcun altro'), async () => { await press(page, /^Scegli chi assumere/)(); await page.waitForTimeout(500); }],
  ]);
  expect(errors).toEqual([]);
});

test('who would lead a company that is founded', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await prepare(page);
  await openWorld(page, 'acquainted');
  await allStill(page, [
    ['Carriera', open(page, /^Carriera/)],
    ['the founding', open(page, 'Fonda un’azienda')],
    ['the logo', press(page, 'Avanti: il logo'), async () => { await page.getByRole('radio', { name: /^Software/ }).check(); await page.getByLabel('Come si chiama?').fill('Verde Oro'); await page.getByText('Il nome è libero.').waitFor(); }],
    ['who leads it', press(page, 'Avanti: chi la guida')],
    ['the money', press(page, 'Avanti: i soldi'), () => page.getByRole('radio', { name: 'Tu', exact: true }).check()],
  ]);
  expect(errors).toEqual([]);
});

test('every page of the menu', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = watchErrors(page);
  await prepare(page);
  await openWorld(page, 'groupLarge', /./);
  const pages = ['Panoramica', 'Portafoglio', 'Gruppo', 'Mercato', 'Settori', 'Operazioni', 'Decisioni', 'Notizie', 'Classifiche', 'Personaggio', 'Famiglia', 'Carriera', 'Persone', 'Vita pubblica', 'Partite'];
  await allStill(page, pages.map((name) => [name, open(page, new RegExp(`^${name}`))] as const));
  expect(errors).toEqual([]);
});

test('of a page that is late the title is seen at once, where it stays; and of one that has none yet, that it is coming', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page), titleAfter = () => page.evaluate(() => window.still.titleAfter());
  await prepare(page);
  await openWorld(page, 'groupLarge', /./);
  for (const name of ['Portafoglio', 'Gruppo', 'Mercato', 'Settori', 'Decisioni', 'Notizie', 'Classifiche', 'Famiglia', 'Carriera', 'Persone', 'Vita pubblica', 'Panoramica']) {
    expect(await watched(page, open(page, new RegExp(`^${name}`))), name).toEqual([]);
    expect(await titleAfter(), name).toBeLessThan(LATE_MS);
  }
  // The name of a company is part of what is waited for.
  await link(page, 'Portafoglio').click();
  await page.locator('.company-link').first().waitFor();
  await page.evaluate(() => { window.still.begin(); window.still.late = 1_200; });
  await page.locator('.company-link').first().click();
  const moment = page.getByRole('status').filter({ hasText: 'Un momento…' });
  await expect(moment).toBeVisible();
  await expect(page.getByTestId('company-name')).toBeVisible({ timeout: 15_000 });
  await expect(moment).toBeHidden();
  await page.evaluate(() => { window.still.late = 0; });
  expect(errors).toEqual([]);
});
