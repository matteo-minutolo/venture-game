import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { company, filesOf, inventedPack, person } from '../tests/pack/invented';
import type { Invented } from '../tests/pack/invented';
import { zip } from '../tests/pack/zip';
import { cutFigures, widenFont, widthOfFont } from './helpers';

/** Where to leave pictures to look at; nowhere unless asked. */
const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS === undefined) return;
  for (const [width, height] of [[1280, 720], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${SHOTS}/${name}-${width}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
};

const packFile = (what?: Invented) => ({ name: 'nomi.zip', mimeType: 'application/zip', buffer: Buffer.from(inventedPack(what)) });
const INVENTED = 'Mondo inventato';
const REAL = 'Mondo di prova';
const world = (page: Page, name: string) => page.getByRole('radio', { name });
const TRUTH = 'Nomi e loghi sono reali; conti, prezzi e storia sono inventati dal gioco.';
const NOT_YET = 'Per ora il gioco usa solo nomi, loghi e persone. I valori reali arriveranno più avanti.';

async function toNewGame(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Nuova partita' }).click();
  await expect(page.getByRole('button', { name: 'Carica un mondo reale…' })).toBeEnabled();
}

async function start(page: Page): Promise<void> {
  await page.getByLabel('Numero del mondo').fill('4217');
  await page.getByRole('button', { name: 'Avanti' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Anna');
  await page.getByLabel('Cognome').fill('Bruni');
  await page.getByRole('button', { name: 'Donna' }).click();
  await page.getByRole('button', { name: 'Inizia subito' }).click();
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 60_000 });
}

test('real names: load the file, play with it, save, come back, take the file away', async ({ page }) => {
  test.setTimeout(120_000);
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    if (!/^(blob:|data:|http:\/\/localhost)/.test(r.url())) elsewhere.push(r.url());
  });
  await toNewGame(page);
  await expect(world(page, INVENTED)).toBeChecked();
  await shot(page, 'passo1-inventato');
  await page.getByTestId('pack-file').setInputFiles(packFile());
  await expect(world(page, REAL)).toBeChecked();
  const card = page.getByTestId('world');
  await expect(card).toContainText('Aziende: 42 · persone: 14 · loghi: 42');
  await expect(card).toContainText('valore di borsa per 42 aziende su 42 · ricavi per nessuna azienda');
  await expect(card).toContainText(TRUTH);
  await expect(card).toContainText(NOT_YET);
  await shot(page, 'passo1-reale');
  await page.getByRole('button', { name: 'Avanti' }).click();
  await expect(page.getByTestId('world-chosen')).toContainText(REAL);
  await shot(page, 'passo2');
  // Everything there is to press can be reached without scrolling, in both steps.
  await expect(page.getByRole('button', { name: 'Inizia subito' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Cambia mondo' }).click();
  await expect(world(page, REAL)).toBeChecked();
  await expect(page.getByRole('button', { name: 'Avanti' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('heading', { name: 'Nuova partita' })).toBeInViewport({ ratio: 1 });
  await start(page);

  await page.getByRole('link', { name: 'Mercato' }).click();
  await expect(page.getByTestId('company-logo').first()).toBeVisible();
  await shot(page, 'mercato');
  await page.getByRole('searchbox').fill('Zorblax 13');
  await page.getByRole('link', { name: 'Zorblax 13', exact: true }).click();
  await expect(page.getByTestId('company-name')).toHaveText('Zorblax 13');
  const drawn = () => page.getByTestId('company-name').getByTestId('company-logo')
    .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
  await expect.poll(drawn).toBe(true);
  await expect(page.getByTestId('real-company')).toContainText('Nome e logo sono reali; settore, dirigenti, soci, conti, prezzi e storia sono inventati dal gioco.');
  await expect(page.getByTestId('profile-summary')).toContainText('a Vattelapesca');
  await shot(page, 'azienda');
  await page.getByRole('link', { name: 'Quixo13 Brambazza13' }).first().click();
  await expect(page.getByTestId('real-person')).toBeVisible();
  // The game invents neither a face nor a character for who has the name of a real person.
  await expect(page.locator('.portrait-page')).toHaveText('QB');
  await expect(page.locator('.portrait-page svg')).toHaveCount(0);
  await expect(page.getByTestId('person-traits')).toHaveCount(0);
  await shot(page, 'persona');
  await page.getByRole('link', { name: 'Notizie' }).click();
  await expect(page.getByTestId('news-item').first()).toBeVisible();
  await expect(page.getByTestId('invented-notice')).toBeVisible();
  await shot(page, 'notizie');

  await page.keyboard.press('Control+s');
  await expect(page.getByText(/Partita salvata/)).toBeVisible();
  await page.reload();
  await page.getByTestId('resume').getByRole('button').click();
  await page.getByRole('link', { name: 'Mercato' }).click();
  await expect(page.getByTestId('company-logo').first()).toBeVisible();

  // Among the games, with no need to begin another.
  await page.getByRole('link', { name: 'Partite' }).click();
  await page.getByRole('button', { name: 'Mondi reali' }).click();
  const shelf = page.getByTestId('world-shelf');
  await expect(shelf).toContainText(REAL);
  await shot(page, 'partite');
  await shelf.getByRole('button', { name: `Rimuovi ${REAL}` }).click();
  await expect(shelf).toContainText('Non c’è ancora nessun mondo reale');
  await page.getByRole('link', { name: 'Mercato' }).click();
  await expect(page.locator('.mark-initials').first()).toBeVisible();
  await expect(page.getByTestId('company-logo')).toHaveCount(0);
  await page.getByRole('searchbox').fill('Zorblax 13');
  await page.getByRole('link', { name: 'Zorblax 13', exact: true }).click();
  await expect(page.getByTestId('real-company')).toContainText('manca il file «Mondo di prova»');
  await expect(page.getByTestId('company-name').locator('.mark-initials')).toHaveText('Z1');
  await shot(page, 'azienda-senza-file');
  expect(elsewhere).toEqual([]);
});

test('real names: whatever is written in the file stays text and pictures', async ({ page }) => {
  test.setTimeout(90_000);
  const alarm = '<img src=x onerror="window.hacked=1">';
  const svg = (inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9">${inside}</svg>`;
  /** Each level draws ten times the one below: read in a moment, drawn never. */
  const bomb = Array.from({ length: 8 }, (_, i) =>
    `<g id="l${i}">${i === 0 ? '<path d="M0 0h1v1z"/>' : `<use href="#l${i - 1}"/>`.repeat(10)}</g>`).join('');
  const logos: Record<string, string> = {
    'logos/zorb-0.svg': svg('<script>top.hacked=1</script><rect width="9" height="9"/>'),
    'logos/zorb-1.svg': svg(bomb),
  };
  const files = filesOf({
    companies: [company(0, { shortName: alarm, city: alarm }), company(1), company(2)],
    people: [person(0, 'zorb-0', { firstName: alarm })],
    title: alarm,
  }).map((f) => ({ ...f, data: logos[f.name] ?? f.data }));
  await toNewGame(page);
  await page.getByTestId('pack-file').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from(zip(files)) });
  await expect(page.getByTestId('world')).toContainText(alarm);
  // Two are not to be trusted: they are left out, and the rest is loaded.
  await expect(page.getByTestId('world')).toContainText('loghi: 1 (2 scartati)');
  await start(page);
  await page.getByRole('link', { name: 'Mercato' }).click();
  await page.getByRole('searchbox').fill('onerror');
  await page.getByRole('link', { name: alarm }).click();
  await expect(page.getByTestId('company-name').locator('.mark-initials')).toBeVisible();
  await page.getByRole('link', { name: 'Mercato' }).click();
  await page.getByRole('searchbox').fill('Zorblax 2');
  await page.getByRole('link', { name: 'Zorblax 2', exact: true }).click();
  // Opened by itself too, it is a picture and nothing else.
  const type = await page.getByTestId('company-name').getByTestId('company-logo')
    .evaluate(async (img: HTMLImageElement) => (await fetch(img.src)).headers.get('content-type'));
  expect(type).toBe('image/png');
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
});

test('real names: a new game with the keyboard alone, there and back', async ({ page }) => {
  test.setTimeout(90_000);
  await toNewGame(page);
  await page.getByTestId('pack-file').setInputFiles(packFile());
  await expect(world(page, REAL)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(world(page, INVENTED)).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('world-chosen')).toContainText(INVENTED);
  // From the title of the step the first of the ready starts, then the name.
  await expect(page.getByRole('heading', { level: 2 })).toBeFocused();
  for (let i = 0; i < 2; i++) await page.keyboard.press('Tab');
  await expect(page.getByLabel('Nome', { exact: true })).toBeFocused();
  await page.keyboard.type('Anna');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Bruni');
  await page.getByRole('button', { name: 'Cambia mondo' }).focus();
  await page.keyboard.press('Enter');
  await expect(world(page, INVENTED)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('world-chosen')).toContainText(REAL);
  await expect(page.getByLabel('Cognome')).toHaveValue('Bruni');
  await page.getByRole('button', { name: 'Inizia subito' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('date')).toHaveText('1 gen 2027', { timeout: 60_000 });
});

test('real names: a bad file is refused in words', async ({ page }) => {
  await toNewGame(page);
  await page.getByTestId('pack-file').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('ciao') });
  await expect(page.getByRole('alert')).toContainText('non è un file ZIP');
  await shot(page, 'passo1-errore');
  await expect(world(page, INVENTED)).toBeChecked();
});

test('real names: thousands of companies load while the page goes on', async ({ page }) => {
  test.setTimeout(240_000);
  const companies = Array.from({ length: 5500 }, (_, n) => company(n));
  const people = companies.slice(0, 3000).map((c, n) => person(n, c.id));
  await toNewGame(page);
  // The longest the page has gone without drawing.
  await page.evaluate(() => {
    const seen = { last: performance.now(), longest: 0 };
    Object.assign(window, { seen });
    const beat = () => {
      const now = performance.now();
      seen.longest = Math.max(seen.longest, now - seen.last);
      seen.last = now;
      requestAnimationFrame(beat);
    };
    beat();
  });
  const longest = () => page.evaluate(() => {
    const { seen } = window as unknown as { seen: { longest: number } };
    const value = seen.longest;
    seen.longest = 0;
    return value;
  });
  await page.getByTestId('pack-file').setInputFiles(packFile({ companies, people }));
  const since = Date.now();
  await expect(page.locator('.world-load')).toContainText('Loghi preparati finora', { timeout: 60_000 });
  await expect(page.getByTestId('world')).toContainText('loghi: 5.500', { timeout: 120_000 });
  const loading = await longest();
  console.log(`loaded in ${Date.now() - since} ms, longest pause ${Math.round(loading)} ms`);
  expect(loading).toBeLessThan(1000);
  await start(page);
  console.log(`longest pause while starting ${Math.round(await longest())} ms`);
  await page.getByRole('link', { name: 'Mercato' }).click();
  await expect(page.getByTestId('company-logo').first()).toBeVisible();
});

for (const font of ['the font of the system', 'a font 15% wider'] as const) {
  test(`real names, at 1280x720 in ${font}: no list cuts an estimate, however long the names`, async ({ page }) => {
    test.setTimeout(180_000);
    if (font !== 'the font of the system') await widenFont(page);
    /** Every list with estimates in it, from its top. */
    const lists = async (game: string) => {
      const check = async (where: string) => {
        await expect(page.locator('.estimate, .range').first()).toBeVisible();
        await expect.poll(() => cutFigures(page), { message: `${game}, ${where}` }).toEqual([]);
      };
      await page.getByRole('link', { name: 'Mercato' }).click();
      await expect(page.getByRole('table').locator('.estimate').first()).toBeVisible();
      await check('Mercato');
      await page.getByRole('button', { name: 'Aumento aperto' }).click();
      await expect(page.getByRole('table').locator('.range').first()).toBeVisible();
      await check('Mercato, aumenti aperti');
      await page.getByRole('button', { name: 'Aumento aperto' }).click();
      await page.getByRole('link', { name: 'Operazioni' }).click();
      await expect(page.getByTestId('open-round').first()).toBeVisible();
      await check('Operazioni');
      for (const name of ['Portafoglio', 'Classifiche', 'Panoramica', 'Personaggio']) {
        await page.getByRole('link', { name, exact: true }).click();
        await check(name);
      }
    };
    const longName = (n: number) => `Zorblax Internazionale Compagnia Riunita ${n}`;
    const companies = Array.from({ length: 700 }, (_, n) => company(n, { name: `${longName(n)} S.p.A.`, shortName: longName(n) }));
    const people = companies.slice(0, 300).map((c, n) => person(n, c.id, { firstName: `Quixofrediana${n}`, lastName: `Brambazzaferri della Vattelapesca${n}` }));
    await toNewGame(page);
    if (font !== 'the font of the system') expect(await widthOfFont(page)).toBeCloseTo(1.15, 2);
    await page.getByTestId('pack-file').setInputFiles(packFile({ companies, people }));
    await expect(world(page, REAL)).toBeChecked({ timeout: 60_000 });
    await start(page);
    await lists('nomi lunghi');
    // Two games that have been played: the first with real names, the second with a portfolio, and in the red.
    for (const file of ['v7-nomi', 'v2-7c29552']) {
      await page.goto('/');
      await page.getByTestId('import-file').setInputFiles(`tests/fixtures/${file}.vgsave`);
      await page.getByRole('dialog').getByRole('button', { name: 'Importa' }).click();
      await page.getByTestId('game').filter({ hasText: file }).getByRole('button', { name: file }).first().click();
      await expect(page.getByTestId('date')).toBeVisible({ timeout: 60_000 });
      await lists(file);
    }
    // Returns of thousands of times what was paid, which take years to see.
    await page.getByRole('link', { name: 'Portafoglio' }).click();
    await page.locator('[role=cell] .range').first().evaluate((gain) => (gain.firstChild!.textContent = '+140.151% – +144.268%'));
    expect(await cutFigures(page)).toEqual([]);
    // The words that say the game is stopped do not end up under the button beside them.
    const [hint, save] = await Promise.all([page.locator('.top-hint').boundingBox(), page.locator('.save-button').boundingBox()]);
    expect(hint!.x + hint!.width).toBeLessThanOrEqual(save!.x);
  });
}
