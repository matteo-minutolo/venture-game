/** Public life with the real game behind it: somebody known is hired for the advertising of a company after bargaining; an offer is turned down; and another is bargained upwards and signed. Names and figures are read in the page. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openWorld, watchErrors } from './helpers';

const SIZES = [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }];
const asked = (page: Page) => page.getByRole('dialog').last();
const pay = (page: Page) => asked(page).getByRole('textbox', { name: 'Compenso al mese' });
const said = (page: Page) => asked(page).getByRole('status');
const propose = (page: Page) => asked(page).getByRole('button', { name: 'Fai la proposta' });
const ANSWER = { timeout: 20_000 };
const euros = (text: string) => Number(/€\s([\d.]+)/.exec(text)![1]!.replaceAll('.', ''));
const openPublicLife = (page: Page) => page.getByRole('link', { name: 'Vita pubblica', exact: true }).click();

/** Nothing of the window is beyond the screen, and no sentence is left half. */
async function isWhole(page: Page): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(asked(page)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('body')).not.toContainText(/[{}]|undefined|NaN/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
  await page.setViewportSize(SIZES[0]!);
}

test('somebody known is found for the advertising of a company, bargained with, and signs for what was agreed', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'popular');
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
  const panel = page.getByTestId('company-faces');
  await panel.getByRole('button', { name: /^Cerca un testimonial/ }).click();
  const search = page.getByTestId('people-search');
  await search.getByRole('button', { name: 'Tutte le persone note' }).click();
  await expect(search.getByTestId('sought').first()).toContainText('Direbbe di sì');
  await expect(search.getByTestId('sought').first()).toContainText(/fra il? ?l?’?[\d,]+%/);
  await expect(page.locator('body')).not.toContainText(/[{}]|undefined|NaN/);
  let agreed = 0, name = '';
  // Whoever leaves the table leaves it: then somebody else.
  for (let i = 0; agreed === 0; i++) {
    const choose = search.locator(`[data-index="${i}"]`).getByRole('button', { name: /^Scegli / });
    name = (await choose.getAttribute('aria-label'))!.replace('Scegli ', '');
    await choose.click();
    await asked(page).getByRole('button', { name: /^Tratta con / }).click();
    await expect(propose(page)).toBeVisible();
    if (i === 0) await isWhole(page);
    const first = euros((await asked(page).getByTestId('bargain').textContent())!);
    await pay(page).fill(String(Math.round(first * 0.95)));
    await propose(page).click();
    await expect(said(page)).toBeFocused(ANSWER);
    const words = (await said(page).textContent())!;
    if (!words.includes('lascia perdere')) agreed = euros(words);
    else await page.keyboard.press('Escape');
  }
  await asked(page).getByRole('button', { name: /^(Firma|Accetta quello che chiede)$/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(panel).toContainText(name);
  expect(euros((await panel.locator('li').filter({ hasText: name }).textContent())!)).toBe(agreed);
  expect(errors).toEqual([]);
});

test('an offer is read whole on its card, and turned down: nothing comes of it', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'lifeOffer');
  await page.getByRole('link', { name: /^Decisioni/ }).click();
  const card = page.getByTestId('life-card');
  await expect(card.getByTestId('life-offer')).toContainText(/€\s[\d.]+ al mese per un anno, prima delle tasse\./);
  await expect(card).not.toContainText(/[{}]|undefined|NaN/);
  await card.getByRole('button', { name: /^Ringrazia, e di’ di no/ }).click();
  await asked(page).getByRole('button', { name: 'Conferma', exact: true }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('life-cards')).toContainText('cercherà qualcun altro');
  await openPublicLife(page);
  await expect(page.getByTestId('public-deals')).toContainText('Non fai pubblicità a nessuno.');
  expect(errors).toEqual([]);
});

test('a company that would pay for the player’s face is asked for more, and what it comes to is what is signed', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'popular');
  await openPublicLife(page);
  const offers = page.getByTestId('public-offers'), offer = offers.getByTestId('public-offer').first(), first = euros((await offer.locator('.public-price').textContent())!);
  await expect(page.locator('body')).not.toContainText(/[{}]|undefined|NaN/);
  await offer.getByRole('button', { name: /^Tratta con / }).click();
  await expect(pay(page)).toBeFocused();
  // A little more than is offered, in a round figure.
  await pay(page).fill(String(Math.ceil((first * 1.04) / 100) * 100));
  await isWhole(page);
  await propose(page).click();
  await expect(said(page)).toBeFocused(ANSWER);
  const words = (await said(page).textContent())!;
  expect(words).not.toContain('lascia perdere');
  const agreed = euros(words);
  expect(agreed).toBeGreaterThanOrEqual(first);
  await asked(page).getByRole('button', { name: /^(Firma|Accetta quello che offre)$/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(offers).toContainText('Oggi non c’è nessuna offerta.');
  expect(euros((await page.getByTestId('public-deals').locator('li').first().textContent())!)).toBe(agreed);
  expect(errors).toEqual([]);
});

test('an offer that waits is on the page too, with who makes it and how much; talked about from there, it is on the table at once', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'lifeOffer');
  await openPublicLife(page);
  const offers = page.getByTestId('public-offers'), offer = offers.getByTestId('public-offer'), first = euros((await offer.locator('.public-price').textContent())!);
  await expect(offers).not.toContainText('nessuna offerta');
  await expect(page.getByTestId('public-now')).toContainText('ti offre');
  await offer.getByRole('button', { name: /^Accetta l’offerta/ }).click();
  await isWhole(page);
  await page.keyboard.press('Escape');
  await offer.getByRole('button', { name: /^Tratta con / }).click();
  await expect(asked(page).getByTestId('bargain')).toContainText(/Offre €\s[\d.]+ al mese/);
  expect(euros((await asked(page).getByTestId('bargain').textContent())!)).toBe(first);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: /^Decisioni/ }).click();
  await expect(page.getByTestId('life-card')).toHaveCount(0);
  await openPublicLife(page);
  await offer.getByRole('button', { name: /^Rifiuta l’offerta/ }).click();
  await asked(page).getByRole('button', { name: 'Rifiuta', exact: true }).click();
  await expect(offers).toContainText('Oggi non c’è nessuna offerta.');
  expect(errors).toEqual([]);
});

test('the player asks to be paid by a company of theirs: the card says how much, has nothing to press, and the others decide', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'popular');
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
  const panel = page.getByTestId('company-faces');
  await panel.getByRole('button', { name: 'Fai tu la pubblicità' }).click();
  await asked(page).getByRole('radio', { name: /^Fatti pagare/ }).check();
  await pay(page).fill('200');
  await isWhole(page);
  await asked(page).getByRole('button', { name: 'Firma' }).click();
  const card = page.getByTestId('motion-card');
  await expect(card).toContainText(/Chiedi €\s200 al mese per fare tu la pubblicità dell’azienda\./);
  await expect(card).toContainText('Qui tu non voti, perché l’affare è anche tuo.');
  await expect(card.getByRole('button')).toHaveCount(0);
  await expect(card).not.toContainText('Il tuo voto pesa');
  await page.getByRole('button', { name: '1 giorno/s' }).click();
  await expect(card).toHaveCount(0, ANSWER);
  await expect(panel).toContainText('Tu');
  await expect(panel).not.toContainText('Hai chiesto un compenso');
  expect(errors).toEqual([]);
});

test('whoever goes on after somebody known reads how many follow them, and that the contract is over', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'knownLast');
  await page.getByRole('button', { name: '1 mese/s' }).click();
  await page.getByTestId('passage').waitFor({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Continua', exact: true }).click();
  const yours = page.getByTestId('passage-yours');
  await expect(yours).toContainText(/Il contratto di pubblicità con .+ finisce\./, ANSWER);
  await expect(yours).toContainText('Chi seguiva lei per ora non segue te');
  await page.getByRole('radio', { name: 'Elio' }).check({ force: true });
  await expect(page.getByTestId('heir-known')).toContainText(/circa un terzo di chi seguiva lei: \d+\smila persone/, ANSWER);
  const many = /(\d+\smila) persone/.exec((await page.getByTestId('heir-known').textContent())!)![1]!;
  await page.getByRole('button', { name: 'Continua come Elio' }).click();
  await openPublicLife(page);
  await expect(page.locator('.public-private')).toContainText(`Ti seguono ${many} persone, e calano piano`);
  expect(errors).toEqual([]);
});
