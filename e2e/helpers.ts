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
  await page.getByLabel('Numero del mondo').fill(String(SEED));
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByLabel('Nome', { exact: true }).fill(PLAYER.firstName);
  await page.getByLabel('Cognome').fill(PLAYER.lastName);
  await page.getByRole('button', { name: 'Donna' }).click();
  await page.getByLabel('Età').fill(String(PLAYER.age));
  await page.getByTestId(`start-${start}`).click();
  await page.getByRole('button', { name: 'Inizia subito' }).click();
  // On a busy machine a whole world takes longer to make than what is usually waited for.
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 30_000 });
}

/** Checks what is covered by its own picture, and so must be forced: then nobody waits for the page to be seen (src/ui/whole.tsx), and until it is a press is of nothing. */
export async function checkCovered(one: Locator): Promise<void> {
  await expect(one.page().locator('.coming')).toHaveCount(0);
  await one.check({ force: true });
}

/** Opens one of the worlds of worlds.ts, on the overview. */
export async function openWorld(page: Page, name: string, date: string | RegExp = '1 gen 2027'): Promise<void> {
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

/** False too where a page has just taken the place of everything, the buttons of time with it: whoever waited for them would wait for ever. */
const isStill = async (page: Page) =>
  (await page.getByRole('button', { name: 'Pausa', exact: true }).getAttribute('aria-pressed', { timeout: 1_000 }).catch(() => null)) === 'true';

/**
 * Lets time run until that is so. Where something stops time on the way (a job offer, say), it goes on:
 * which days those are is for the game to say.
 */
export async function runTill(page: Page, isOver: () => Promise<boolean>, key: Speed = '3', timeout = 60_000): Promise<void> {
  await expect.poll(async () => {
    if (await isOver()) return true;
    if (!(await isStill(page))) return false;
    // Time may have stopped by itself just now, with the reason not yet on the page, longer on a slow machine: pressing at once would run past it.
    for (let wait = 0; wait < 4; wait++) {
      await page.waitForTimeout(150);
      if (await isOver()) return true;
    }
    if (await isStill(page)) await page.keyboard.press(key);
    return false;
  }, { timeout, intervals: [100] }).toBe(true);
}

/** Lets time run until the day, or a little after: at one month a second, or with another key at another speed. */
export async function runUntil(page: Page, iso: string, key: Speed = '3', timeout = 60_000): Promise<void> {
  await runTill(page, async () => (await dateOf(page)) >= iso, key, timeout);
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

/** The messages of the errors of the page, as they come: at the end there must be none. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** The first of the four steps, from the screen of that name, up to the choice of the logo. */
export async function beginCompany(page: Page, from: 'Carriera' | 'Portafoglio', name: string, sector = 'Software'): Promise<void> {
  // With the number of the offers beside it, if there are any.
  await page.getByRole('link', { name: new RegExp(`^${from}`) }).click();
  await page.getByRole('link', { name: 'Fonda un’azienda' }).click();
  await page.getByLabel('Come si chiama?').fill(name);
  await checkCovered(page.getByRole('radio', { name: new RegExp(`^${sector}`) }));
  await page.getByRole('button', { name: 'Avanti: il logo' }).click();
  await expect(page.getByRole('radio', { name: 'Proposta 1' })).toBeChecked();
}

/** From the choice of the logo to the page of the new company: led by the player, or by the first who would come, whose name it gives back. */
export async function finishCompany(page: Page, name: string, { hired = false, euros = 100_000 } = {}): Promise<string | null> {
  await page.getByRole('button', { name: 'Avanti: chi la guida' }).click();
  const leader = hired ? page.getByRole('radio').nth(1) : page.getByRole('radio', { name: 'Tu', exact: true });
  await expect(leader).toBeVisible();
  const who = hired ? (await page.locator('.found-leaders strong').first().textContent())! : null;
  await checkCovered(leader);
  await page.getByRole('button', { name: 'Avanti: i soldi' }).click();
  await page.getByLabel('Quanto ci metti di tasca tua').fill(String(euros));
  await expect(page.getByTestId('money-lasts')).toContainText('i soldi bastano per');
  await page.getByRole('button', { name: `Fonda ${name}` }).click();
  await expect(page.getByTestId('company-name')).toHaveText(name);
  return who;
}

/** The picture beside the name on the page of a company, once it is drawn. */
export async function logoOnPage(page: Page): Promise<string> {
  const picture = page.getByTestId('company-name').locator('.mark img');
  await expect(picture).toBeVisible();
  return (await picture.getAttribute('src'))!;
}

/** Saves, closes the page and opens it again on the same game. */
export async function saveAndReload(page: Page): Promise<void> {
  await page.keyboard.press('Control+s');
  await expect(page.getByText(/Partita salvata/)).toBeVisible();
  await page.reload();
  await page.getByTestId('resume').getByRole('button').click();
}
