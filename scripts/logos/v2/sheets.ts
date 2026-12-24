/** `npx tsx scripts/logos/v2/sheets.ts <folder>`: the sheets for whoever has to choose the styles. */
import { chromium, type Browser } from '@playwright/test';
import { logoSvg } from '../../../src/logos/v2/render';
import type { LayeredLogo } from '../../../src/logos/v2/model';
import { SYMBOLS } from '../../../src/logos/v2/styles';
import { COMBINATIONS, STYLES } from '../../../src/logos/v2/examples';

const out = process.argv[2] ?? '.';
const CSS = `*{box-sizing:border-box}body{margin:0;padding:28px;width:1600px;background:#0f171c;color:#e8eef1;font-family:Inter,sans-serif}
h1{font-size:26px;margin:0 0 20px}h2{font-size:20px;margin:26px 0 10px}.row{display:grid;grid-template-columns:200px repeat(5,minmax(0,1fr));gap:10px;margin-bottom:10px}
.six{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}.cell{background:#162027;border-radius:6px;padding:14px 10px 8px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:8px}
.cell svg{display:block}.cap{font-size:13px;color:#a9b8c0;text-align:center}.head b{font-size:40px;display:block;color:#5fc6b6;line-height:1}.head strong{font-size:19px;display:block;margin:8px 0 6px}.head span{font-size:14px;color:#a9b8c0;line-height:1.4;display:block}.head{padding-top:18px}`;

/** As large as the cell allows, wide logos included. */
const fitted = (logo: LayeredLogo, height: number, width: number) => logoSvg(logo, Math.min(height, (width * 100) / logo.width));

async function shot(browser: Browser, name: string, body: string) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent(`<style>${CSS}</style><body>${body}</body>`);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  await page.close();
}

const browser = await chromium.launch();
const row = (s: (typeof STYLES)[number], i: number) => `<div class="row"><div class="head"><b>${i + 1}</b><strong>${s.title}</strong><span>${s.note}</span></div>${s.samples
  .map((x) => `<div class="cell"><div style="height:216px;display:flex;align-items:center">${fitted(x.logo, 214, 240)}</div><div class="cap">${x.name} · ${x.trade}</div></div>`).join('')}</div>`;
const half = Math.ceil(STYLES.length / 2);
await shot(browser, 'stili-1', `<h1>Stili di logo, da 1 a ${half}</h1>${STYLES.slice(0, half).map(row).join('')}`);
await shot(browser, 'stili-2', `<h1>Stili di logo, da ${half + 1} a ${STYLES.length}</h1>${STYLES.slice(half).map((s, i) => row(s, i + half)).join('')}`);
await shot(browser, 'combinazioni', `<h1>Più elementi in un solo logo</h1>${COMBINATIONS.map((g) => `<h2>${g.title}</h2><div class="six">${g.logos
  .map((x) => `<div class="cell">${fitted(x.logo, 220, 220)}<div class="cap">${x.note}</div></div>`).join('')}</div>`).join('')}`);
await shot(browser, 'piccoli', `<h1>In piccolo: 64 e 32 pixel, a grandezza vera. A destra la forma semplice, vista da vicino</h1>${STYLES.map((s, i) => `<div class="row"><div class="head" style="padding-top:26px"><strong>${i + 1}. ${s.title}</strong></div>${s.samples
  .map((x) => `<div class="cell" style="flex-direction:row;gap:10px;justify-content:center;padding:12px 6px">${logoSvg(x.logo, x.logo.width > 180 ? 46 : 64)}${logoSvg(x.logo, 32)}<div style="width:78px;height:78px">${logoSvg(x.logo, 32).replace(' height="32"', ' height="78"').replace(/ width="32"/, ' width="78"')}</div></div>`).join('')}</div>`).join('')}`);
const SUBJECTS: [string, string[]][] = [
  ['Leone', ['lion']], ['Uccello', ['bird']], ['Ancora e onde', ['anchor', 'wave']], ['Albero', ['tree']], ['Montagna', ['mountain']], ['Ingranaggio', ['gear']],
  ['Grano e pane', ['wheat']], ['Chiave e casa', ['key', 'house']], ['Razzo', ['rocket']], ['Goccia', ['drop']], ['Tazza', ['cup']], ['Segno astratto', ['mark']],
];
const INKS: Record<string, string[]> = {
  geometrico: ['#f2a03d', '#d9572b', '#ffd98a', '#5a1f2b'], linea: ['#8fd3ff'], araldico: ['#e9c169', '#f7ecd0', '#b3263a'], incisione: ['#f1e2c0', '#2a1d14'], vintage: ['#f3dfb6', '#c98f4e', '#d8452e', '#2f6f62'],
  mascotte: ['#ffb629', '#e2541f', '#fff4dc', '#2b120c'], sfumato: ['#6fe3ff', '#1668e8', '#3a1fb8', '#ffffff'], negativo: ['#39d98a'], scritta: ['#ffffff', '#ff8a1f', '#ffffff'], intaglio: ['#f6ead2', '#e2592b'],
  isometrico: ['#6f8cff', '#ffc53d', '#fff3e0', '#3f9f78'], deco: ['#e6c884', '#2c8c86'],
};
const drawn = SUBJECTS.map(([title, names]) => ({ title, list: Object.keys(SYMBOLS).filter((id) => names.includes(id.split('.')[0]!)) }));
await shot(browser, 'soggetti', `<h1>Lo stesso soggetto, ridisegnato in ogni stile</h1>${drawn.map(({ title, list }) => `<div style="display:grid;grid-template-columns:150px repeat(9,1fr);gap:8px;margin-bottom:8px"><strong style="padding-top:44px">${title}</strong>${list
  .map((id) => { const style = id.split('.')[1]!; return `<div class="cell" style="padding:10px 4px 6px">${logoSvg({ style, width: 100, elements: [{ kind: 'symbol', id, x: 50, y: 50, size: style === 'isometrico' ? 76 : 86, colours: INKS[style]! }] }, 112)}<div class="cap">${style}</div></div>`; }).join('')}</div>`).join('')}`);
await browser.close();
