/** Bargaining over what somebody asks, in the confirmation itself: with an executive, with who is to lead a company, and with who leaves. Names and figures are read in the page: what each would give up is for the game to choose. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { beginCompany, newGame, openWorld, watchErrors } from './helpers';

const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }];
const asked = (page: Page) => page.getByRole('dialog').last();
const pay = (page: Page) => asked(page).getByRole('textbox', { name: 'Compenso al mese' });
const said = (page: Page) => asked(page).getByRole('status');
const propose = (page: Page) => asked(page).getByRole('button', { name: 'Fai la proposta' });

async function openFirst(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
}

/** Nothing of the window, nor of the page, is wider or higher than there is room for; and nothing in it scrolls. */
async function isWhole(page: Page): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(asked(page)).toBeInViewport({ ratio: 1 });
    await expect(asked(page)).not.toContainText(/[{}]|undefined|NaN/);
    expect(await asked(page).evaluate((box) => {
      const body = box.querySelector('.dialog-body')!, root = document.documentElement;
      return [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight, body.scrollWidth - body.clientWidth, body.scrollHeight - body.clientHeight, root.scrollWidth - innerWidth, root.scrollHeight - innerHeight];
    })).toEqual([0, 0, 0, 0, 0, 0]);
  }
  await page.setViewportSize(SIZES[0]!);
}

/** They answer once that is saved, for which the page waits two seconds at most: on a busy machine the simulation may need as long again to begin. */
const ANSWER = { timeout: 20_000 };

/** The least that may be named, which the page says to whoever writes less: many leave at once. */
async function nameTheLeast(page: Page): Promise<void> {
  await pay(page).fill('1');
  const least = /Scegli da €\s([\d.]+) a /.exec((await asked(page).getByText(/^Scegli da /).textContent())!)![1]!;
  await pay(page).fill(least);
  await expect(asked(page).getByText(/^Scegli da /)).toHaveCount(0);
}

test('an executive is bargained with by keyboard alone, while time stands still; what is agreed is what they are paid', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await openFirst(page);
  await page.getByRole('button', { name: '1 giorno/s' }).click();
  await page.getByRole('button', { name: /^Scegli chi assumere/ }).first().click();
  await page.getByRole('button', { name: /^Assumi: / }).first().focus();
  await page.keyboard.press('Enter');
  const day = await page.getByTestId('date').textContent();
  await isWhole(page);
  await asked(page).getByRole('button', { name: /^Tratta con / }).focus();
  await page.keyboard.press('Enter');
  await expect(pay(page)).toBeFocused();
  await expect(asked(page)).toContainText('Se lascia perdere, potrete riparlarne solo il mese prossimo.');
  await expect(asked(page).getByTestId('likely')).toHaveText(/^(Probabile che accetti|Incerto)$/);
  await isWhole(page);

  // A little less than they ask: whoever is not far from it says yes, or comes some of the way.
  const first = Number(/€\s([\d.]+) al mese/.exec((await asked(page).getByTestId('bargain').textContent())!)![1]!.replaceAll('.', ''));
  await pay(page).fill(String(Math.round(first * 0.98)));
  await page.keyboard.press('Enter');
  await expect(said(page)).toBeFocused(ANSWER);
  await expect(said(page)).toContainText(/accetta: |ti viene incontro: |non scende oltre: /);
  await isWhole(page);
  // A second Enter hires nobody.
  await page.keyboard.press('Enter');
  await expect(asked(page)).toBeVisible();
  const agreed = /€\s[\d.]+ al mese/.exec((await said(page).textContent())!)![0];
  expect(await page.getByTestId('date').textContent()).toBe(day);
  await asked(page).getByRole('button', { name: /^(Conferma|Accetta quello che chiede)$/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.mandate-pay').filter({ hasText: agreed.replace(' al mese', '') })).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('whoever is asked too much leaves: it is said, and then in the list and on their card, until when', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'leading');
  await openFirst(page);
  await page.getByRole('button', { name: /^Scegli chi assumere/ }).first().click();
  await page.getByRole('button', { name: 'Cerca qualcun altro' }).click();
  const search = page.getByTestId('people-search');
  await search.getByRole('button', { name: 'Tutto il mercato' }).click();
  let name = '';
  // Not everybody leaves: one after the other, until somebody does.
  for (let i = 0; i < 30 && name === ''; i++) {
    await search.locator('.table-scroll').evaluate((list, top) => list.scrollTo(0, top), 74 * i);
    const choose = search.locator(`[data-index="${i}"]`).getByRole('button', { name: /^Scegli / });
    await expect(choose).toBeVisible();
    const who = (await choose.getAttribute('aria-label'))!.replace('Scegli ', '');
    await choose.click();
    const talk = asked(page).getByRole('button', { name: /^Tratta con / });
    if (await talk.waitFor({ timeout: 2_000 }).then(() => true, () => false)) {
      await talk.click();
      await expect(propose(page)).toBeVisible();
      await nameTheLeast(page);
      if (i === 0) await expect(asked(page).getByTestId('likely')).toHaveText('Rischioso: può lasciar perdere');
      await propose(page).click();
      await expect(said(page)).toBeFocused(ANSWER);
      if ((await said(page).textContent())!.includes('lascia perdere')) name = who;
    }
    if (name === '') await page.keyboard.press('Escape');
  }
  expect(name).not.toBe('');
  await expect(said(page)).toContainText(/Potrete riparlarne dopo il 3?\d+ \p{L}+ 2027\./u);
  await isWhole(page);
  await expect(asked(page).getByRole('button')).toHaveText(['Chiudi']);
  await page.keyboard.press('Escape');
  // The window of the search is still there, and says who has left; they come no more.
  const told = search.getByTestId('talks-shut');
  await expect(told).toContainText(`${name} ha lasciato perdere`);
  await expect(told).toBeFocused();
  await search.getByLabel('Solo chi verrebbe').uncheck();
  await search.getByPlaceholder('Cerca una persona o un’azienda').fill(name);
  await expect(search.getByTestId('sought').first()).toContainText('ne avete già parlato');
  await search.getByRole('link', { name, exact: true }).first().click();
  await expect(page.getByTestId('talks-with')).toContainText('ha lasciato perdere: potrete riparlarne dopo il');
  expect(errors).toEqual([]);
});

test('who is to lead a new company comes on the terms agreed, from their card', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'wantedIdea', /./);
  await beginCompany(page, 'Carriera', 'Officine Riva');
  await page.getByRole('button', { name: 'Avanti: chi la guida' }).click();
  const talk = page.locator('.found-leaders').getByRole('button', { name: /^Tratta con / }).first(), name = (await talk.getAttribute('aria-label'))!.replace('Tratta con ', '');
  await talk.click();
  await expect(pay(page)).toBeFocused();
  await isWhole(page);
  await propose(page).click();
  await expect(said(page)).toBeFocused(ANSWER);
  test.skip((await said(page).textContent())!.includes('lascia perdere'), 'they have left');
  const agreed = /€\s[\d.]+ al mese/.exec((await said(page).textContent())!)![0];
  await asked(page).getByRole('button', { name: /^(Scegli|Accetta quello che chiede)$/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('radio', { name })).toBeChecked();
  const card = page.locator('.found-leader').filter({ hasText: name });
  await expect(card).toContainText(agreed);
  await expect(card).toContainText('dopo aver trattato');
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
  await page.getByRole('button', { name: 'Avanti: i soldi' }).click();
  await expect(page.getByRole('heading', { level: 2 })).not.toHaveText('Chi la guida ogni giorno?');
  await page.getByLabel('Quanto ci metti di tasca tua').fill('800.000');
  await expect(page.locator('main')).toContainText(agreed.replace(' al mese', ''));
  await page.getByRole('button', { name: 'Fonda Officine Riva' }).click();
  await expect(page.getByTestId('company-name')).toHaveText('Officine Riva');
  await expect(page.locator('main')).toContainText(name);
  await expect(page.locator('main')).toContainText(agreed.replace(' al mese', ''));
  expect(errors).toEqual([]);
});

test('a board votes on somebody on the terms agreed, and not on those first asked', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'chair');
  await openFirst(page);
  await page.getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }).click();
  const few = page.getByTestId('candidates-ceo').getByRole('button', { name: /^Proponi: / });
  let agreed = '';
  for (let i = 0; agreed === ''; i++) {
    await few.nth(i).click();
    await asked(page).getByRole('button', { name: /^Tratta con / }).click();
    await propose(page).click();
    await expect(said(page)).toBeFocused(ANSWER);
    const words = (await said(page).textContent())!;
    if (/accetta: |ti viene incontro: /.test(words)) agreed = /€\s[\d.]+ al mese/.exec(words)![0];
    else await page.keyboard.press('Escape');
  }
  await asked(page).getByRole('button', { name: /^(Conferma|Accetta quello che chiede)$/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('waiting-motions')).toContainText(`Chiede ${agreed}`);
  expect(errors).toEqual([]);
});

test('who opens the page again as soon as they have read an answer finds that answer, and no more proposals than they had', async ({ page }) => {
  const errors = watchErrors(page);
  // The game itself, with its saves: the ready-made worlds have none.
  await newGame(page, { start: 'large' });
  await beginCompany(page, 'Carriera', 'Officine Riva');
  await page.getByRole('button', { name: 'Avanti: chi la guida' }).click();
  const talk = page.locator('.found-leaders').getByRole('button', { name: /^Tratta con / }).first(), name = (await talk.getAttribute('aria-label'))!.replace('Tratta con ', '');
  await talk.click();
  await nameTheLeast(page);
  await propose(page).click();
  await expect(said(page)).toBeFocused(ANSWER);
  const hasLeft = (await said(page).textContent())!.includes('lascia perdere'), agreed = hasLeft ? '' : /€\s[\d.]+ al mese/.exec((await said(page).textContent())!)![0];
  await page.reload();
  await page.getByTestId('resume').getByRole('button').click();
  // What was being founded is still there, at the step where they were.
  await page.getByRole('link', { name: /^Carriera/ }).click();
  await page.getByRole('link', { name: 'Fonda un’azienda' }).click();
  await expect(page.getByRole('heading', { name: 'Chi la guida ogni giorno?' })).toBeVisible();
  if (hasLeft) await expect(page.getByTestId('talks-shut')).toContainText(`${name} ha lasciato perdere`);
  else await expect(page.locator('.found-leader').filter({ hasText: name })).toContainText(agreed);
  expect(errors).toEqual([]);
});
