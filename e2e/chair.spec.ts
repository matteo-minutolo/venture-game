/** What a post on a board brings: the Chair's desk, the reserved picture and the days on which shares cannot be traded. */
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openWorld, runUntil } from './helpers';

// Each waits for the part of the engine that answers it: whoever merges that part takes its line away.
const WAITS_FOR_CHAIR = 'Waits for Tasks 7 and 8: the commands of the Chair and the candidates are stubs';
const WAITS_FOR_INSIDE = 'Waits for Tasks 6 and 8: the reserved picture and the block on trades are stubs';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const desk = (page: Page) => page.getByTestId('chair-desk');

/** The page of the first company the player holds. */
async function openMine(page: Page): Promise<void> {
  await link(page, 'Portafoglio').click();
  await page.locator('.company-link').first().click();
  await expect(page.getByTestId('governance')).toBeVisible();
}

/** Opens a dialog and leaves it at each size of the window, its buttons whole inside; then opens it again and confirms. */
async function confirmAtEverySize(page: Page, opener: Locator): Promise<void> {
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

test.describe('the desk of the Chair', () => {
  test.skip(true, WAITS_FOR_CHAIR);

  test('a director stands for Chair, is elected at the next meeting and finds the desk', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await openWorld(page, 'director');
    await openMine(page);
    await expect(desk(page).getByRole('heading', { name: 'Il tuo posto in consiglio' })).toBeVisible();
    const stand = desk(page).getByRole('button', { name: 'Candidati alla presidenza' });
    await confirmAtEverySize(page, stand);
    await expect(desk(page).getByRole('status')).toContainText('La tua candidatura andrà al voto');
    // Once is enough: the button says why it cannot be pressed again.
    await expect(stand).toBeDisabled();
    await expect(desk(page)).toContainText('Il consiglio deve già votare chi lo presiede.');

    await runUntil(page, '2027-04-01', '2');
    const election = page.getByTestId('open-motions').locator('[data-kind="electChair"]');
    await election.getByRole('button', { name: 'Favorevole' }).click();
    // What a board approves is carried out the day after.
    await runUntil(page, '2027-04-03', '1');
    await expect(desk(page).getByRole('heading', { name: 'Il tavolo del Presidente' })).toBeVisible();
    await expect(desk(page).getByRole('button', { name: 'Candidati alla presidenza' })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a Chair puts the items in another order and one of them off, once', async ({ page }) => {
    const errors = watchErrors(page);
    await openWorld(page, 'chair');
    await openMine(page);
    const items = desk(page).locator('.agenda > li');
    await expect(items).toHaveCount(2);
    await expect(items.nth(1)).toContainText('Dividendo');
    await items.nth(1).getByRole('button', { name: /^Sposta prima: / }).click();
    await expect(desk(page).getByRole('status')).toContainText('è ora il punto 1.');
    await expect(items.first()).toContainText('Dividendo');

    const waiting = page.getByTestId('waiting-motions');
    const card = waiting.locator('[data-kind="course"]');
    const defer = card.getByRole('button', { name: /^Rinvia alla riunione dopo: / });
    await confirmAtEverySize(page, defer);
    await expect(card).toContainText('1 lug 2027');
    // Once only: the button stays, and cannot be pressed.
    await expect(defer).toBeDisabled();
    await expect(waiting.locator('[data-kind="dividend"]')).toContainText('1 apr 2027');
    expect(errors).toEqual([]);
  });

  test('a Chair proposes by name who should lead the company, and the item says it', async ({ page }) => {
    const errors = watchErrors(page);
    await openWorld(page, 'chair');
    await openMine(page);
    await desk(page).getByRole('button', { name: 'Vedi chi verrebbe a guidarla' }).click();
    const candidate = page.getByTestId('candidates-ceo').getByRole('listitem').first();
    await expect(candidate).toContainText(/Come guida.*[1-5](,5)? su 5/);
    const name = (await candidate.getByRole('link').first().textContent())!;
    await confirmAtEverySize(page, candidate.getByRole('button', { name: `Proponi: ${name}` }));
    await expect(desk(page).getByRole('status')).toContainText(`Hai proposto ${name}`);
    await expect(page.getByTestId('waiting-motions').locator('[data-kind="replaceCeo"]')).toContainText(name);
    expect(errors).toEqual([]);
  });

  test('a Chair leaves the chair and keeps the seat, then leaves the board', async ({ page }) => {
    const errors = watchErrors(page);
    await openWorld(page, 'chair');
    await openMine(page);
    await confirmAtEverySize(page, desk(page).getByRole('button', { name: 'Lascia la presidenza' }));
    await expect(desk(page).getByRole('heading', { name: 'Il tuo posto in consiglio' })).toBeVisible();
    await confirmAtEverySize(page, desk(page).getByRole('button', { name: 'Lascia il consiglio' }));
    await expect(page.getByText('Hai lasciato il consiglio.')).toBeVisible();
    await expect(desk(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe('what a post lets one know, and keeps one from doing', () => {
  test.skip(true, WAITS_FOR_INSIDE);

  test('who has a post sees the reserved picture, and who only has shares does not', async ({ page }) => {
    const errors = watchErrors(page);
    await openWorld(page, 'board');
    await link(page, 'Portafoglio').click();
    await page.locator('[data-index]').filter({ hasText: '20,0%' }).locator('.company-link').click();
    const picture = page.getByTestId('inside-picture');
    await expect(picture.getByRole('heading', { name: 'Quadro riservato' })).toBeVisible();
    await expect(picture).toContainText(/[1-5](,5)? su 5 · stima molto buona/);
    for (const part of ['Nei prossimi dodici mesi', 'Che cosa frena l’azienda']) await expect(picture.getByText(part, { exact: true })).toBeVisible();
    await expect(picture).not.toContainText(/[{}]|undefined|NaN/);

    await link(page, 'Portafoglio').click();
    await page.locator('[data-index]').filter({ hasText: '12,5%' }).locator('.company-link').click();
    await expect(page.getByTestId('governance')).toBeVisible();
    await expect(picture).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a director of a listed company trades in January and not in February, and reads why and until when', async ({ page }) => {
    const errors = watchErrors(page);
    await openWorld(page, 'listedSeat');
    await openMine(page);
    const panel = page.getByTestId('action-panel');
    const block = page.getByTestId('trading-block');
    await expect(panel.getByLabel('Numero di azioni')).toBeVisible();
    await expect(block).toHaveCount(0);

    await runUntil(page, '2027-02-02', '2');
    await expect(block).toContainText('solo nei primi 30 giorni di ogni trimestre');
    await expect(block).toContainText('Potrai farlo dal 1 apr 2027.');
    await expect(panel.getByRole('button', { name: 'Compra', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Vendi azioni', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Vendi', exact: true })).toBeDisabled();
    await expect(panel.getByLabel('Numero di azioni')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
