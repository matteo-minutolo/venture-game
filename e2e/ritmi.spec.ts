import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { test } from '@playwright/test'; import type { Page } from '@playwright/test';
const YEARS = '20', file = join(tmpdir(), `anni${YEARS}.vgsave`), TURNS = 3, SECS = 8, PAGES = ['Testamento', 'Ritirarsi', 'Donazioni', 'Casa', 'Albero', 'Storia', 'Portafoglio', 'Mercato', 'Persone'];
const M: Record<string, number> = { gen: 0, feb: 1, mar: 2, apr: 3, mag: 4, giu: 5, lug: 6, ago: 7, set: 8, ott: 9, nov: 10, dic: 11 };
const btn = (p: Page, name: string | RegExp, o = {}) => p.getByRole('button', { name, ...o }), nav = (p: Page, name: string) => p.getByRole('navigation').getByRole('link', { name: new RegExp(`^${name}`) }).first().click();
const day = async (p: Page) => { const [d, m, y] = (await p.getByTestId('date').textContent())!.split(/\s/); return Number(y) * 12 + M[m!]! + (Number(d!.replace(/\D/g, '')) - 1) / 30.4; };
const show = async (p: Page, name: string) => { if (!PAGES.slice(0, 6).includes(name)) return nav(p, name); await nav(p, 'Famiglia'); if (['Casa', 'Albero', 'Storia'].includes(name)) return btn(p, name, { exact: true }).click(); await btn(p, 'Eredità', { exact: true }).click(); await btn(p, name, { exact: true }).click(); };
const still = async (p: Page) => await btn(p, 'Pausa').getAttribute('aria-pressed') === 'true';
test.beforeAll(() => { test.setTimeout(600_000); execFileSync('npx', ['tsx', 'e2e/mondoci.mts', YEARS, file], { stdio: 'inherit' }); });
for (const speed of ['4', '3']) test(`ritmi ${speed}`, async ({ browser }) => {
  test.setTimeout(1_500_000); const rows: string[] = [];
  for (const name of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(60_000); await page.goto('http://localhost:4173/'); await page.locator('input[type=file]').first().waitFor({ state: 'attached' }); await page.locator('input[type=file]').first().setInputFiles(file);
    await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click(); await page.waitForTimeout(3000); const go = page.getByRole('button', { name: /Continua|Carica|Gioca/ }).first(); if (await go.count() > 0) await go.click(); await page.getByTestId('date').waitFor(); await page.waitForTimeout(1000);
    const got: number[] = [];
    for (let i = 0; i < TURNS; i++) { await show(page, i % 2 === 1 ? name : 'Partite'); if (await still(page)) await page.keyboard.press(speed); await page.waitForTimeout(2500);
      const from = await day(page), t0 = Date.now(); while (Date.now() - t0 < SECS * 1000) { await page.waitForTimeout(150); if (await still(page)) await page.keyboard.press(speed); }
      got.push((await day(page) - from) / ((Date.now() - t0) / 1000)); }
    const mean = (k: number) => { const v = got.filter((_, i) => i % 2 === k); return v.reduce((x, y) => x + y, 0) / v.length; }; rows.push(`${name} ${mean(0).toFixed(2)} ${mean(1).toFixed(2)} ${Math.round(100 * mean(1) / mean(0))}%`); await page.close();
  }
  throw new Error(`RITMI anni ${YEARS} velocita ${speed}: ${rows.join(' | ')}`);
});
