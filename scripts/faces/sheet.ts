/**
 * The sheets for the owner: `npx tsx scripts/faces/sheet.ts <folder>` makes the pictures of
 * twenty-four people, of six people at four ages, of a family and of a list, in the colours of the game.
 * They are the first ones that the generator gives: nobody is chosen or left out. With a second
 * folder, that of another copy of the project, six of them are drawn by both, side by side.
 */
import { bornLook, HEAD, SEED_LENGTH } from '../../src/engine/looks';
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

const face = (who: Someone, size: Size, width: number, age = who.age, draw = drawFace) => {
  const { box, width: w, height: h } = FRAMES[size];
  return `<svg class="f" width="${width}" height="${(width * h) / w}" viewBox="${box.join(' ')}">${draw(who.look, who.sex, age, size, who)}</svg>`;
};

const CSS = `*{box-sizing:border-box}body{margin:0;background:#0f1c22;color:#ece6d6;font:17px/1.35 'Segoe UI',system-ui,Inter,sans-serif;padding:26px}
h1{font:400 38px/1.1 'Palatino Linotype',Palatino,'URW Palladio L',Georgia,serif;margin:0 0 18px}.f{display:block;border-radius:6px}.grid{display:grid;gap:16px 12px}.tag{color:#a9b9ba;text-align:center;margin-top:5px}.tag b{color:#ece6d6;font-weight:400}
.head{color:#d8b067;font-size:19px;text-align:center}.list{background:#162830;border:1px solid #29434e;border-radius:6px}.row{display:grid;grid-template-columns:24px 1fr 60px;gap:12px;align-items:center;padding:7px 14px;border-top:1px solid #29434e;font-size:15px}.row:first-child{border:0}.row span{color:#a9b9ba}.row .f{border-radius:4px}`;
const sheet = (title: string, body: string) => `<!doctype html><html lang="it"><meta charset="utf-8"><style>${CSS}</style><body><h1>${title}</h1>${body}`;
const grid = (columns: number, items: string[]) => `<div class="grid" style="grid-template-columns:repeat(${columns},1fr)">${items.join('')}</div>`;
const people = Array.from({ length: 24 }, (_, i) => someone(i));

const [, , folder, other] = process.argv;
if (folder === undefined) throw new Error('say in which folder');
/** Only some of the sheets: their names after a comma. */
const only = process.env['ONLY']?.split(',');
const make = async (name: string, title: string, body: () => string, width = 780) => {
  if (only === undefined || only.includes(name)) await shoot(sheet(title, body()), `${folder}/${name}.png`, width);
};
const named = (who: Someone, drawing: string, said = who.role) => `<div>${drawing}<div class="tag"><b>${said}</b>, ${who.age}</div></div>`;
await make('persone', 'Ventiquattro persone', () => grid(3, people.map((who) => named(who, face(who, 'page', 234)))));
const AGES = [25, 45, 65, 85];
await make('eta', 'Sei persone, quattro età', () => grid(4, [
  ...AGES.map((age) => `<div class="head">${age} anni</div>`), ...[24, 25, 26, 27, 28, 29].flatMap((i) => AGES.map((age) => `<div>${face(someone(i), 'page', 173, age)}</div>`)),
]));
const FAMILY = [['Il nonno', 'm', 78], ['La nonna', 'f', 74], ['Il padre', 'm', 52], ['La zia', 'f', 47], ['Il fratello', 'm', 29], ['La sorella', 'f', 24]] as const;
await make('famiglia', 'Una famiglia', () => grid(3, FAMILY.map(([said, sex, age], i) => {
  const who: Someone = { ...someone(i), sex, age, look: bornLook(SEED, 31, 900 + i) };
  return named(who, face(who, 'page', 234), said);
})));
const listed = Array.from({ length: 40 }, (_, i) => someone(30 + i, 24 + ((i * 23) % 63)));
const half = (from: number) => `<div class="list">${listed.slice(from, from + 20).map((who) => `<div class="row">${face(who, 'row', 24)}<div>${who.role}</div><span>${who.age}</span></div>`).join('')}</div>`;
await make('elenco', 'In un elenco, a grandezza vera', () => `${grid(2, [half(0), half(20)])}<div class="head" style="margin:22px 0 10px;text-align:left">Su una scheda piccola</div><div style="display:flex;gap:10px;flex-wrap:wrap">${listed.slice(0, 22).map((who) => face(who, 'card', 56)).join('')}</div>`);
if (other !== undefined) {
  const { drawFace: old } = await import(`${other}/src/faces/draw.ts`) as { drawFace: typeof drawFace };
  const { isLook: isOld } = await import(`${other}/src/engine/looks.ts`) as { isLook: (x: unknown) => boolean };
  // Before the first published faces a look was its genes alone.
  const before: typeof drawFace = (look, ...rest) => old(isOld(look) ? look : look.slice(HEAD + SEED_LENGTH), ...rest);
  await make('prima-dopo', 'Prima e dopo', () => grid(4, [...['prima', 'dopo', 'prima', 'dopo'].map((x) => `<div class="head">${x}</div>`), ...[0, 3, 5, 7, 16, 20].flatMap((i) => {
    const who = people[i]!;
    return [named(who, face(who, 'page', 173, who.age, before)), named(who, face(who, 'page', 173))];
  })]));
}
