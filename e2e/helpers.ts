import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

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
export async function openWorld(page: Page, name: string, date = '1 gen 2027'): Promise<void> {
  await page.goto(`http://localhost:${DEV_PORT}/?fixture=${name}`);
  await expect(page.getByTestId('date')).toHaveText(date, { timeout: 60_000 });
}

/** The page of the first company the player holds. */
export async function openMine(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
  await expect(page.getByTestId('governance')).toBeVisible();
}

/** Opens a dialog and leaves it at each size of the window, its buttons whole inside; then opens it again and confirms. */
export async function confirmAtEverySize(page: Page, opener: Locator): Promise<void> {
  const dialog = page.getByRole('dialog');
  for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size);
    await opener.click();
    await expect(dialog).not.toContainText(/[{}]|undefined|NaN/);
    for (const name of ['Conferma', 'Annulla']) {
      await expect(dialog.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
    await dialog.getByRole('button', { name: 'Annulla', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  }
  await opener.click();
  await dialog.getByRole('button', { name: 'Conferma', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

/** The first day written in a text, as the page writes days or as this does; so many days later, if asked. */
export function dayOf(text: string, later = 0): string {
  const [, d, m, y] = /(\d{1,2}) ([a-z]{3}) (\d{4})/.exec(text) ?? [];
  const iso = d === undefined ? text : `${y}-${String(MONTHS.indexOf(m!) + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
  return new Date(Date.parse(iso) + later * 86_400_000).toISOString().slice(0, 10);
}

export const dateOf = async (page: Page): Promise<string> => dayOf((await page.getByTestId('date').textContent())!);

type Speed = '1' | '2' | '3' | '4';

const isStill = async (page: Page) =>
  (await page.getByRole('button', { name: 'Pausa', exact: true }).getAttribute('aria-pressed')) === 'true';

/**
 * Lets time run until that is so. Where something stops time on the way (a job offer, say), it goes on:
 * which days those are is for the game to say.
 */
export async function runTill(page: Page, isOver: () => Promise<boolean>, key: Speed = '3', timeout = 60_000): Promise<void> {
  await expect.poll(async () => {
    if (await isOver()) return true;
    if (await isStill(page)) await page.keyboard.press(key);
    return false;
  }, { timeout, intervals: [100] }).toBe(true);
}

/** Lets time run until the day, or a little after: at one month a second, or with another key at another speed. */
export async function runUntil(page: Page, iso: string, key: Speed = '3'): Promise<void> {
  await runTill(page, async () => (await dateOf(page)) >= iso, key);
  // It may have stopped by itself on that very day, and Space would start it again.
  if (!(await isStill(page))) await page.keyboard.press('Space');
}

/** From now on the page is written in a font 15% wider than here: the one of the player's system may be. */
export async function widenFont(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // The first the page asks for: drawn from the one these tests are always run with.
    const face = "@font-face { font-family: 'Segoe UI'; src: local('Inter Regular'), local('Inter-Regular'); size-adjust: 115%; }";
    addEventListener('DOMContentLoaded', () => {
      document.head.append(Object.assign(document.createElement('style'), { textContent: face }));
    });
  });
}

/** The estimates and ranges on the page that lose a piece outside their row, their box or the window: all must be read whole, unit included. */
export const cutFigures = (page: Page): Promise<string[]> => page.evaluate(() => {
  const cut: string[] = [];
  for (const figure of document.querySelectorAll('.estimate, .range')) {
    const ink = document.createRange();
    ink.selectNodeContents(figure);
    const box = (figure.closest('[role=cell], .fact, .top') ?? document.body).getBoundingClientRect();
    // The box of a line is a little taller than its figures.
    const row = figure.closest('[role=row]')?.getBoundingClientRect() ?? box;
    for (const line of ink.getClientRects()) {
      if (line.left < box.left - 1 || line.right > box.right + 1 || line.top < row.top - 3 || line.bottom > row.bottom + 3) {
        cut.push(`${figure.textContent} (${Math.round(line.width)} px in ${Math.round(box.width)})`);
        break;
      }
    }
  }
  return cut;
});

/** How much wider a line is than in the font of the system. */
export const widthOfFont = (page: Page): Promise<number> => page.evaluate(async () => {
  await document.fonts.ready;
  const brush = document.createElement('canvas').getContext('2d')!;
  const width = (font: string) => {
    brush.font = `100px ${font}`;
    return brush.measureText('Chiedi un posto in consiglio').width;
  };
  return width("'Segoe UI'") / width('system-ui');
});
