/** `npx tsx scripts/logos/v2/shot.ts <file.png> [style …]`: large proofs, to be judged one style at a time. */
import { chromium } from '@playwright/test';
import { logoSvg } from '../../../src/logos/v2/render';
import { STYLES } from '../../../src/logos/v2/examples';

const [out = 'proof.png', ...only] = process.argv.slice(2);
const cell = (svg: string) => `<div style="padding:14px;background:#141d23;display:flex;align-items:center;justify-content:center">${svg}</div>`;
const html = `<body style="margin:0;padding:10px;background:#0f171c;display:flex;flex-direction:column;gap:10px;width:max-content">${STYLES.filter((s) => only.length === 0 || only.includes(s.id))
  .map((s) => `<div style="display:flex;gap:10px">${s.samples.map((x) => cell(logoSvg(x.logo, 330))).join('')}</div>`).join('')}</body>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
await page.setContent(html);
await page.locator('body').screenshot({ path: out });
await browser.close();
