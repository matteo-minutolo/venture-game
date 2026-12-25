/**
 * The sheets for the owner: `npx tsx scripts/faces/sheet.ts <folder>` makes the pictures of
 * twenty-four people, of six people at four ages and of a list, in the colours of the game.
 * They are the first ones that the generator gives: nobody is chosen or left out.
 */
import { bornLook } from '../../src/engine/looks';
import type { Look } from '../../src/engine/looks';
import type { Sex } from '../../src/faces/anatomy';
import { drawFace } from '../../src/faces/draw';
import { FRAMES } from '../../src/faces/sizes';
import type { Outfit, Size } from '../../src/faces/sizes';
import { shoot } from './shot';

interface Someone extends Outfit { role: string; sex: Sex; look: Look; age: number }
const ROLES: readonly (readonly [m: string, f: string, dress: Outfit['dress'], means: Outfit['means']])[] = [
  ['Presidente', 'Presidente', 'formal', 'rich'], ['Fondatore', 'Fondatrice', 'relaxed', 'comfortable'], ['Direttore generale', 'Direttrice generale', 'formal', 'comfortable'],
  ['Capo del prodotto', 'Capo del prodotto', 'smart', 'comfortable'], ['Investitore', 'Investitrice', 'smart', 'rich'], ['Capo officina', 'Capo officina', 'relaxed', 'modest'],
  ['Consigliere', 'Consigliera', 'formal', 'rich'], ['Responsabile vendite', 'Responsabile vendite', 'smart', 'modest'],
];
const SEED = 2;
const someone = (i: number, age = 30 + ((i * 17) % 41)): Someone => {
  const [m, f, dress, means] = ROLES[i % ROLES.length]!, sex = (i + Math.floor(i / 8)) % 2 === 0 ? 'f' : 'm';
  return { role: sex === 'f' ? f : m, sex, dress, means, age, look: bornLook(SEED, 100 + i, 200 + i) };
};

const face = (who: Someone, size: Size, width: number, age = who.age) => {
  const { box, width: w, height: h } = FRAMES[size];
  return `<svg class="f" width="${width}" height="${(width * h) / w}" viewBox="${box.join(' ')}">${drawFace(who.look, who.sex, age, size, who)}</svg>`;
};

const CSS = `*{box-sizing:border-box}body{margin:0;background:#0f1c22;color:#ece6d6;font:17px/1.35 'Segoe UI',system-ui,Inter,sans-serif;padding:26px}
h1{font:400 38px/1.1 'Palatino Linotype',Palatino,'URW Palladio L',Georgia,serif;margin:0 0 18px}.f{display:block;border-radius:6px}.grid{display:grid;gap:16px 12px}.tag{color:#a9b9ba;text-align:center;margin-top:5px}.tag b{color:#ece6d6;font-weight:400}
.head{color:#d8b067;font-size:19px;text-align:center}.list{background:#162830;border:1px solid #29434e;border-radius:6px}.row{display:grid;grid-template-columns:24px 1fr 60px;gap:12px;align-items:center;padding:7px 14px;border-top:1px solid #29434e;font-size:15px}.row:first-child{border:0}.row span{color:#a9b9ba}.row .f{border-radius:4px}`;
const sheet = (title: string, body: string) => `<!doctype html><html lang="it"><meta charset="utf-8"><style>${CSS}</style><body><h1>${title}</h1>${body}`;
const grid = (columns: number, items: string[]) => `<div class="grid" style="grid-template-columns:repeat(${columns},1fr)">${items.join('')}</div>`;
const people = Array.from({ length: 24 }, (_, i) => someone(i));

const folder = process.argv[2];
if (folder === undefined) throw new Error('say in which folder');
await shoot(sheet('Ventiquattro persone', grid(3, people.map((who) => `<div>${face(who, 'page', 234)}<div class="tag"><b>${who.role}</b>, ${who.age}</div></div>`))), `${folder}/a2-persone.png`, 780);
const AGES = [25, 45, 65, 85];
await shoot(sheet('Sei persone, quattro età', grid(4, [
  ...AGES.map((age) => `<div class="head">${age} anni</div>`), ...[24, 25, 26, 27, 28, 29].flatMap((i) => AGES.map((age) => `<div>${face(someone(i), 'page', 173, age)}</div>`)),
])), `${folder}/a2-eta.png`, 780);
const listed = Array.from({ length: 40 }, (_, i) => someone(30 + i, 24 + ((i * 23) % 63)));
const half = (from: number) => `<div class="list">${listed.slice(from, from + 20).map((who) => `<div class="row">${face(who, 'row', 24)}<div>${who.role}</div><span>${who.age}</span></div>`).join('')}</div>`;
await shoot(sheet('In un elenco, a grandezza vera', `${grid(2, [half(0), half(20)])}<div class="head" style="margin:22px 0 10px;text-align:left">Su una scheda piccola</div><div style="display:flex;gap:10px;flex-wrap:wrap">${listed.slice(0, 22).map((who) => face(who, 'card', 56)).join('')}</div>`), `${folder}/a2-elenco.png`, 780);
