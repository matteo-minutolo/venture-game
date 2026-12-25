/** `npx tsx scripts/logos/v2/mannerSheet.ts <folder> [seed]`: for each sector the companies that follow each of its manners, some that do not, and a list. */
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import names from '../../../src/datapacks/fittizio-it/names.json';
import sectors from '../../../src/datapacks/fittizio-it/sectors.json';
import { hash01 } from '../../../src/engine/rng';
import { generateLogo, mannerOf } from '../../../src/logos/v2/generate';
import type { LayeredLogo } from '../../../src/logos/v2/model';
import { renderLogo } from '../../../src/logos/v2/render';
import { tasteOf } from '../../../src/logos/v2/sectors';
import '../../../src/logos/v2/styles';

const [folder = '.', seed = '1'] = process.argv.slice(2);
/** What each manner is, for who looks at the sheet. */
const TITLES: Record<string, string> = {
  scudo: 'Scudo con animale', emblema: 'Emblema tondo', corsa: 'Scritta da corsa', intreccio: 'Iniziali intrecciate', sartoria: 'Nome sottile e spaziato', atletico: 'Abbigliamento sportivo', insegna: 'Nome colorato e spesso',
  cartello: 'Nome su cartello', reparto: 'Simbolo del negozio', icona: 'Icona sfumata', minuscolo: 'Segno piatto e minuscole', parola: 'Nome in minuscolo', sobrio: 'Nome sobrio', segno: 'Piccolo segno e nome', istituto: 'Istituto antico',
  molecola: 'Molecola sfumata', provetta: 'Laboratorio al tratto', farmaco: 'Nome da medicinale', cura: 'Cura delle persone', raggiante: 'Sole, fiamma, foglia', centrale: 'Nome da compagnia elettrica', blocco: 'Nome a blocco',
  officina: 'Officina', etichetta: 'Vecchia etichetta', confezione: 'Nome da confezione', allegria: 'Personaggio', dispensa: 'Intagliato a mano', testata: 'Testata', canale: 'Segno da canale', gioco: 'Lettera che diventa figura',
  profilo: 'Profilo di edifici', residenza: 'Residenza elegante', corriere: 'Nome in corsa', rotta: 'Segno del viaggio', cartolina: 'Cartolina', villeggiatura: 'Villeggiatura al tratto', albergo: 'Grande albergo',
};
const from = (list: string[], ...at: number[]) => list[Math.floor(hash01(...at) * list.length)]!;
const picture = (logo: LayeredLogo, wide: number, high: number, small: boolean) => {
  const { body, box } = renderLogo(logo, { size: small ? 20 : 100 });
  return `<svg width="${wide}" height="${high}" viewBox="${box.join(' ')}">${body}</svg>`;
};
const company = (sector: string, i: number) => {
  const name = `${from(names.companyPrefix, Number(seed), i, 1)} ${from(names.companySuffix, Number(seed), i, 2)}`;
  return { name, logo: generateLogo(Number(seed), i, name, sector), manner: mannerOf(Number(seed), i, name, sector)?.id ?? '' };
};
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1240, height: 700 }, deviceScaleFactor: 2 });
const style = `<style>body{margin:0;padding:18px;width:1204px;background:#0f1c22;color:#ece6d6;font:13px Inter,sans-serif}h1{font:22px Georgia,serif;margin:4px 0 8px}h2{font-size:13px;margin:10px 0 5px;color:#e0c48a}
.g{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}.c{background:#162830;padding:8px 4px;text-align:center;height:104px;display:flex;align-items:center;justify-content:center}
.l{display:grid;grid-template-columns:repeat(6,1fr);gap:2px 10px;margin-top:4px}.r{display:flex;align-items:center;gap:8px;background:#162830;padding:3px 8px;white-space:nowrap;overflow:hidden}</style>`;
const sheet = async (list: typeof sectors, file: string) => {
  const blocks = list.map(({ id, name }) => {
    const all = Array.from({ length: 400 }, (_, i) => company(id, i));
    const row = (title: string, manner: string) => `<h2>${title}</h2><div class="g">${all.filter((c) => c.manner === manner).slice(0, 8).map((c) => `<div class="c">${picture(c.logo, 136, 100, false)}</div>`).join('')}</div>`;
    return `<h1>${name}</h1>${tasteOf(id).manners.map(([m]) => row(TITLES[m.id] ?? m.id, m.id)).join('')}${row('Fuori dalle maniere', '')}<h2>Un elenco come viene</h2><div class="l">${all.slice(0, 24).map((c) => `<div class="r">${picture(c.logo, 24, 24, true)}${c.name}</div>`).join('')}</div>`;
  });
  await page.setContent(`${style}${blocks.join('')}`);
  await page.screenshot({ path: `${folder}/${file}.png`, fullPage: true });
};
for (const sector of sectors) await sheet([sector], sector.id);
await browser.close();
