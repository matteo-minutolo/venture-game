/** `npx tsx scripts/logos/v2/autoSheet.ts <file.png> [seed]`: 60 companies as the game would show them, in a list and large. */
import { chromium } from '@playwright/test';
import names from '../../../src/datapacks/fittizio-it/names.json';
import sectors from '../../../src/datapacks/fittizio-it/sectors.json';
import { hash01 } from '../../../src/engine/rng';
import { generateLogo } from '../../../src/logos/v2/generate';
import { logoSvg, renderLogo } from '../../../src/logos/v2/render';
import type { LayeredLogo } from '../../../src/logos/v2/model';
import '../../../src/logos/v2/styles';

const [out = 'automatici.png', seed = '1'] = process.argv.slice(2);
const from = (list: string[], ...at: number[]) => list[Math.floor(hash01(...at) * list.length)]!;
/** Fitted in a square, as in the game. */
const square = (logo: LayeredLogo, side: number, small: boolean) => {
  const { body, box } = renderLogo(logo, { size: small ? 20 : 100 });
  return `<svg width="${side}" height="${side}" viewBox="${box.join(' ')}">${body}</svg>`;
};
const cells = Array.from({ length: 60 }, (_, i) => {
  const sector = sectors[i % sectors.length]!;
  const name = `${from(names.companyPrefix, Number(seed), i, 1)} ${from(names.companySuffix, Number(seed), i, 2)}`;
  const logo = generateLogo(Number(seed), i, name, sector.id);
  return { sector: sector.name, name, logo };
});
void logoSvg;
const html = `<style>body{margin:0;padding:18px;width:1564px;background:#0f1c22;color:#ece6d6;font:13px Inter,sans-serif}.g{display:grid;grid-template-columns:repeat(10,1fr);gap:8px}.c{background:#162830;padding:8px;text-align:center}.c small{color:#a9b9ba;display:block;font-size:11px}
.l{display:grid;grid-template-columns:repeat(6,1fr);gap:2px 14px;margin-top:18px}.r{display:flex;align-items:center;gap:9px;background:#162830;padding:4px 8px;white-space:nowrap;overflow:hidden}</style>
<div class="g">${cells.map((c) => `<div class="c">${square(c.logo, 132, false)}<small>${c.sector} · ${c.logo.style}</small></div>`).join('')}</div>
<div class="l">${cells.map((c) => `<div class="r">${square(c.logo, 24, true)}${c.name}</div>`).join('')}</div>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.setContent(html);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
