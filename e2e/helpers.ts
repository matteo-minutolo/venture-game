import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Of the development server. */
export const DEV_PORT = 4174;
export const SEED = 4217;
export const PLAYER = { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35 } as const;

/** Starts a game with a character, always in the same world. */
export async function newGame(page: Page, { start }: { start: 'modest' | 'medium' | 'large' }): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nuova partita' }).click();
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByLabel('Nome', { exact: true }).fill(PLAYER.firstName);
  await page.getByLabel('Cognome').fill(PLAYER.lastName);
  await page.getByRole('button', { name: 'Donna' }).click();
  await page.getByLabel('Età').fill(String(PLAYER.age));
  await page.getByTestId(`start-${start}`).click();
  await page.getByLabel('Numero del mondo').fill(String(SEED));
  await page.getByRole('button', { name: 'Inizia' }).click();
  // On a busy machine a whole world takes longer to make than what is usually waited for.
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 30_000 });
}

/** Opens one of the worlds of worlds.ts, on the overview. */
export async function openWorld(page: Page, name: string): Promise<void> {
  await page.goto(`http://localhost:${DEV_PORT}/?fixture=${name}`);
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 60_000 });
}

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

export async function dateOf(page: Page): Promise<string> {
  const [d, m, y] = (await page.getByTestId('date').textContent())!.split(' ') as [string, string, string];
  return `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
}

/** Lets time run until the day, or a little after: at one month a second, or with another key at another speed. */
export async function runUntil(page: Page, iso: string, key: '1' | '2' | '3' = '3'): Promise<void> {
  await page.keyboard.press(key);
  await expect.poll(async () => (await dateOf(page)) >= iso, { timeout: 60_000, intervals: [100] }).toBe(true);
  await page.keyboard.press('Space');
}
