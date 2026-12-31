/** Public life with the real game behind it: somebody known is hired for the advertising of a company after bargaining; an offer is turned down; and another is bargained upwards and signed. Names and figures are read in the page. */
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { checkCovered, openWorld, watchErrors } from './helpers';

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

test('what is said of the player says what it is about, and is answered once', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'lifeSaid', /./);
  await page.getByRole('link', { name: /^Decisioni/ }).click();
  const card = page.getByTestId('life-card');
  await expect(card.getByTestId('life-said')).toContainText(/^Si parla di .+, che ha perso il posto in .+ quando guidavi tu\./);
  await expect(card).not.toContainText(/[{}]|undefined|NaN/);
  await card.getByRole('button', { name: /^Spiega come sono andate le cose/ }).click();
  await asked(page).getByRole('button', { name: 'Conferma', exact: true }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('life-cards')).toContainText(/Hai spiegato/);
  await page.getByRole('link', { name: 'Notizie', exact: true }).click();
  await expect(page.locator('main')).toContainText('che ha perso il posto in');
  await expect(page.locator('main')).not.toContainText(/[{}]|undefined|NaN/);
  expect(errors).toEqual([]);
});

test('it is answered on the page of public life too, which says before what each answer may cost, and after what it has', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'lifeSaid', /./);
  await openPublicLife(page);
  const talk = page.getByTestId('public-talk'), answers = talk.getByRole('button');
  await expect(talk).toContainText(/Si parla di .+Se non rispondi ti costa circa .+ follower/);
  await expect(answers).toHaveCount(4);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(answers.last()).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize(SIZES[0]!);
  // By the keyboard alone.
  await talk.getByRole('button', { name: /^Tieni per te quello che ne pensi/ }).focus();
  await page.keyboard.press('Enter');
  await expect(asked(page)).toContainText('Ti costa quello che hai letto, né più né meno.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('.public-life').getByRole('status')).toBeFocused();
  await expect(talk).toContainText(/Ti è costato circa .+ follower\..+ in meno ogni mese, fino al /);
  await expect(answers).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/[{}]|undefined|NaN/);
  // The company they lead says it too, and leads back here.
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
  await page.getByTestId('company-said').getByRole('link', { name: 'Vai a «Vita pubblica»' }).click();
  await expect(talk).toBeVisible();
  expect(errors).toEqual([]);
});

test('an invitation says whom they have met there, and no more of them than that', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'lifeInvite', /./);
  await page.getByRole('link', { name: /^Decisioni/ }).click();
  const card = page.getByTestId('life-card');
  await expect(card).toContainText('Un cartellino con il tuo nome');
  await expect(card).not.toContainText(/[{}]|undefined|NaN/);
  await card.getByRole('button', { name: /^Vai, e siediti al tuo posto/ }).click();
  await asked(page).getByRole('button', { name: 'Conferma', exact: true }).click();
  await expect(card).toHaveCount(0);
  const cards = page.getByTestId('life-cards'), met = cards.getByTestId('life-met');
  await expect(cards).toContainText('hai conosciuto una persona che guida una grande azienda.');
  await expect(met).toHaveText(/^Hai conosciuto \S.+\.$/);
  // From there to who they are.
  await met.getByRole('button').or(met.getByRole('link')).last().click();
  await expect(page.locator('main')).toContainText('Passate del tempo insieme');
  await expect(page.locator('body')).not.toContainText(/[{}]|undefined|NaN/);
  expect(errors).toEqual([]);
});

test('of who is in the advertising of a company of the player’s it is read what has happened, and what it may cost', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'faceSaid', /./);
  await page.getByRole('link', { name: 'Notizie', exact: true }).click();
  const main = page.locator('main'), of = main.locator('.news-line').filter({ hasText: 'che fa pubblicità a' });
  await expect(of).toHaveCount(1);
  await expect(of).toContainText(/^Critiche a.+: può perdere clienti\.$/);
  // Once, and not of them alone too.
  await expect(main.locator('.news-line').filter({ hasText: /critiche a/i })).toHaveCount(1);
  await expect(main).not.toContainText(/[{}]|undefined|NaN/);
  // Among the news of public life alone, and all on the narrowest window.
  await main.getByRole('button', { name: 'Vita pubblica', exact: true }).click();
  await expect(of).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  // On the page of the company: why, what it takes, why its shares may not be traded; and the contract is ended there.
  await page.getByRole('link', { name: 'Portafoglio', exact: true }).click();
  await page.locator('.company-link').first().click();
  const said = page.getByTestId('company-said');
  await expect(said).toContainText(/finita male per .+ vende circa .+ in meno ogni mese, fino al .+non puoi comprare o vendere le sue azioni\./);
  await said.getByRole('button', { name: /^Sciogli il contratto con / }).click();
  await isWhole(page);
  await expect(asked(page)).toContainText('I clienti già persi non tornano.');
  await asked(page).getByRole('button', { name: 'Sciogli', exact: true }).click();
  await expect(said.getByRole('status')).toBeFocused();
  await expect(said).toContainText('Il contratto è finito.');
  await expect(said.getByRole('button')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the day somebody in their advertising is criticised a notice says it, once, while time goes on; and it leads to the company', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'faceSaidTomorrow', /./);
  const date = page.getByTestId('date'), day = page.getByRole('button', { name: '1 giorno/s' }), notice = page.getByTestId('work-notice').filter({ hasText: 'Critiche a' });
  const eve = await date.textContent();
  await expect(notice).toHaveCount(0);
  await day.click();
  await expect(notice).toHaveCount(1);
  await expect(notice).toContainText(/^Critiche ad? .+, che fa pubblicità ad? .+: l’azienda perde un po’ di clienti fino al .+\d{4}\./);
  await expect(page.locator('body')).not.toContainText(/[{}]|undefined|NaN/);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(notice).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize(SIZES[0]!);
  // Days go by, and it is not said again.
  const then = await date.textContent();
  expect(then).not.toBe(eve);
  await expect(date).not.toHaveText(then!);
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await expect(notice).toHaveCount(1);
  await notice.getByRole('link', { name: 'Vai all’azienda' }).click();
  // The notice has gone with the link: the keyboard goes on from the title.
  await expect(page.getByTestId('company-name')).toBeFocused();
  await expect(page.getByTestId('company-said')).toContainText('Per questo ');
  await expect(notice).toHaveCount(0);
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
  await checkCovered(page.getByRole('radio', { name: 'Elio' }));
  await expect(page.getByTestId('heir-known')).toContainText(/circa un terzo di chi seguiva lei: \d+\smila persone/, ANSWER);
  const many = /(\d+\smila) persone/.exec((await page.getByTestId('heir-known').textContent())!)![1]!;
  await page.getByRole('button', { name: 'Continua come Elio' }).click();
  await openPublicLife(page);
  await expect(page.locator('.public-private')).toContainText(`Ti seguono ${many} persone, e calano piano`);
  expect(errors).toEqual([]);
});

test('what is said of them comes before the offer that waits, and both can be answered without looking for them', async ({ page }) => {
  const errors = watchErrors(page);
  await openWorld(page, 'lifeSaidAndOffer', /./);
  await openPublicLife(page);
  const answers = page.getByTestId('public-talk').getByRole('button'), offer = page.getByTestId('public-offer').getByRole('button', { name: /^Accetta l’offerta/ });
  for (const size of [...SIZES].reverse()) {
    await page.setViewportSize(size);
    await expect(answers).toHaveCount(4);
    for (const one of [answers.first(), answers.last(), offer]) await expect(one).toBeInViewport({ ratio: 1 });
    expect((await answers.last().boundingBox())!.y).toBeLessThan((await offer.boundingBox())!.y);
  }
  await answers.first().click();
  await asked(page).getByRole('button', { name: 'Conferma', exact: true }).click();
  await expect(page.getByTestId('public-talk')).toContainText('Che cosa si è detto di te');
  await expect(offer).toBeVisible();
  expect(errors).toEqual([]);
});
