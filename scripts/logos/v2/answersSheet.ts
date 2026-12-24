/** `npx tsx scripts/logos/v2/answersSheet.ts <file.png> [from] [count]`: the eight answers to sample descriptions, one a row. */
import { chromium } from '@playwright/test';
import { understand } from '../../../src/logos/understand';
import { proposeLogos } from '../../../src/logos/v2/propose';
import { renderLogo } from '../../../src/logos/v2/render';
import type { LayeredLogo } from '../../../src/logos/v2/model';
import '../../../src/logos/v2/styles';
import { HARD, HELD_OUT, NEW_GROUND, SAMPLES } from '../../../tests/logos/descriptions';

const [out = 'risposte.png', start = '0', count = '14'] = process.argv.slice(2);
const OWN = [
  { name: 'Leonetti', sector: 'fintech', text: 'un leone con la corona' }, { name: 'Leonetti', sector: 'fintech', text: 'un leone con la corona, blu e oro, elegante' },
  { name: 'Porto Azzurro', sector: 'turismo', text: 'un’ancora con le onde, blu' }, { name: 'Società Più', sector: 'software', text: 'una mascotte, un gufo viola' },
  { name: 'Medusina', sector: 'turismo', text: 'una medusa' }, { name: 'Alvella Officine', sector: 'industria', text: '' },
];
const LIST = start === 'own' ? OWN : [...SAMPLES, ...HELD_OUT, ...HARD, ...NEW_GROUND].slice(Number(start), Number(start) + Number(count));
const draw = (logo: LayeredLogo, side: number, small: boolean) => { const { body, box } = renderLogo(logo, { size: small ? 20 : 100 }); return `<svg width="${side}" height="${side}" viewBox="${box.join(' ')}">${body}</svg>`; };
const rows = LIST.map((s) => {
  const { wishes, brands, nearest } = understand(s.text, s.name);
  const { logos } = proposeLogos({ name: s.name, sector: s.sector, wishes, avoid: brands.flatMap((b) => b.symbols), pictureColours: [] }, 0);
  return `<section><p><b>${s.name}</b> ${s.text}<br><i>${nearest.map((n) => `${n.word} → ${n.symbols.join(', ')}`).join('; ')}</i></p>${logos.map((l) => `<span>${draw(l, 128, false)}${draw(l, 20, true)}</span>`).join('')}</section>`;
});
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1420, height: 900 } });
await page.setContent(`<style>body{margin:0;padding:10px;background:#0f1c22;color:#ece6d6;font:12px Inter,sans-serif}section{display:flex;gap:6px;align-items:center;margin-bottom:6px;background:#162830;padding:6px}p{width:190px;margin:0}span{display:flex;align-items:end}i{color:#d6a27c}</style>${rows.join('')}`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
