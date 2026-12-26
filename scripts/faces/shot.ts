/** Takes a picture of a page of drawings: `shoot(html, file, width)`. */
import { chromium } from '@playwright/test';

export async function shoot(html: string, file: string, width: number, scale = 2): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: scale });
    await page.setContent(html);
    await page.screenshot({ path: file, fullPage: true });
  } finally {
    await browser.close();
  }
}
