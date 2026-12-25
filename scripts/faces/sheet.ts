/**
 * The sheets for the owner: `npx tsx scripts/faces/sheet.ts <folder>` makes one picture for each
 * style, the same invented people at four ages, a family, a list and a card in the colours of the
 * game, and one picture with the styles side by side.
 */
import { bornLook, GENES } from '../../src/engine/looks';
import type { GeneId, Look } from '../../src/engine/looks';
import type { Sex } from '../../src/faces/anatomy';
import { drawFace } from '../../src/faces/draw';
import type { Style } from '../../src/faces/draw';
import { FRAMES } from '../../src/faces/sizes';
import type { Dress, Size } from '../../src/faces/sizes';
import { shoot } from './shot';

interface Someone { name: string; role: string; sex: Sex; dress: Dress; look: Look; stars: string; age?: number }
const lookWith = (genes: Partial<Record<GeneId, number>>): Look => GENES.map(({ id, steps }) => Math.min(steps - 1, genes[id] ?? Math.floor(steps / 2)).toString(36)).join('');
const person = (name: string, role: string, sex: Sex, dress: Dress, stars: string, genes: Partial<Record<GeneId, number>>): Someone => ({ name, role, sex, dress, stars, look: lookWith(genes) });

/** Twelve people who do not exist. */
const PEOPLE: readonly Someone[] = [
  person('Elvira Corsanti', 'Presidente, Corsanti Tessuti', 'f', 'formal', '★★★★·', { skin: 1, shape: 4, jaw: 2, cheekbones: 4, eyeSize: 2, eyeColour: 5, brows: 1, noseLength: 3, noseWidth: 1, mouth: 3, hairColour: 3, hairKind: 1, style: 3, greying: 4, build: 1, dress: 2 }),
  person('Tommaso Berlengo', 'Amministratore delegato', 'm', 'formal', '★★★★☆', { skin: 3, shape: 3, jaw: 5, cheekbones: 2, eyeColour: 1, brows: 4, noseLength: 4, noseWidth: 2, mouth: 2, hairColour: 1, hairKind: 1, style: 4, beard: 3, greying: 3, build: 3, dress: 1 }),
  person('Amina Doukali', 'Fondatrice, energia solare', 'f', 'smart', '★★★☆☆', { skin: 5, shape: 3, jaw: 2, cheekbones: 3, eyeSize: 3, eyeSlant: 3, eyeColour: 0, brows: 3, noseLength: 3, noseWidth: 2, mouth: 4, hairColour: 0, hairKind: 3, style: 6, greying: 1, build: 2, dress: 5 }),
  person('Guido Sartelli', 'Operaio, poi socio', 'm', 'relaxed', '★★☆☆·', { skin: 2, shape: 1, jaw: 4, cheekbones: 1, eyeSize: 1, eyeColour: 4, brows: 5, noseLength: 2, noseWidth: 5, mouth: 3, hairColour: 4, hairKind: 2, style: 5, beard: 7, greying: 2, build: 5, dress: 0 }),
  person('Beatrix Halvorsen', 'Direttrice finanziaria', 'f', 'formal', '★★★★·', { skin: 0, shape: 5, jaw: 3, cheekbones: 3, eyeSize: 2, eyeSlant: 2, eyeColour: 6, brows: 1, noseLength: 4, noseWidth: 1, mouth: 2, hairColour: 6, hairKind: 0, style: 2, greying: 2, build: 1, dress: 6 }),
  person('Kwame Asantewa', 'Presidente, logistica', 'm', 'formal', '★★★★★', { skin: 8, shape: 3, jaw: 4, cheekbones: 3, eyeSize: 2, eyeColour: 0, brows: 3, noseLength: 2, noseWidth: 4, mouth: 4, hairColour: 0, hairKind: 4, style: 2, beard: 6, greying: 3, build: 3, dress: 3 }),
  person('Lucia Ferrabosco', 'Capo del prodotto', 'f', 'relaxed', '★★★☆·', { skin: 3, shape: 1, jaw: 1, cheekbones: 1, eyeSize: 4, eyeColour: 2, brows: 4, noseLength: 1, noseWidth: 3, mouth: 4, hairColour: 2, hairKind: 2, style: 1, greying: 1, build: 4, dress: 4 }),
  person('Hiroto Kanemura', 'Investitore', 'm', 'smart', '★★★★·', { skin: 2, shape: 4, jaw: 3, cheekbones: 4, eyeSize: 1, eyeSlant: 4, eyeColour: 0, brows: 2, noseLength: 2, noseWidth: 2, mouth: 3, hairColour: 0, hairKind: 0, style: 3, beard: 0, greying: 1, build: 1, dress: 7 }),
  person('Ngozi Adebari', 'Consigliera indipendente', 'f', 'formal', '★★★★☆', { skin: 9, shape: 2, jaw: 2, cheekbones: 4, eyeSize: 3, eyeSlant: 3, eyeColour: 0, brows: 2, noseLength: 2, noseWidth: 4, mouth: 5, hairColour: 0, hairKind: 4, style: 5, greying: 3, build: 3, dress: 4 }),
  person('Ettore Malvasio', 'Notaio di famiglia', 'm', 'formal', '★★☆··', { skin: 1, shape: 6, jaw: 1, cheekbones: 2, eyeSize: 2, eyeColour: 3, brows: 1, noseLength: 5, noseWidth: 1, mouth: 1, hairColour: 7, hairKind: 1, style: 2, beard: 4, greying: 5, build: 0, dress: 5 }),
  person('Priya Raghunat', 'Direttrice generale', 'f', 'smart', '★★★★☆', { skin: 6, shape: 3, jaw: 2, cheekbones: 2, eyeSize: 4, eyeSlant: 2, eyeColour: 1, brows: 4, noseLength: 3, noseWidth: 2, mouth: 3, hairColour: 0, hairKind: 1, style: 4, greying: 2, build: 2, dress: 1 }),
  person('Dario Venturoli', 'Fondatore, software', 'm', 'smart', '★★☆☆☆', { skin: 4, shape: 5, jaw: 3, cheekbones: 3, eyeSize: 3, eyeColour: 2, brows: 3, noseLength: 3, noseWidth: 3, mouth: 4, hairColour: 1, hairKind: 3, style: 6, beard: 5, greying: 1, build: 2, dress: 6 }),
];
const AGES = [25, 45, 65, 85];

/** A family, with the genes that the game itself gives to relatives. */
const FAMILY_SEED = 16, FAMILY = 22;
const kin = (name: string, role: string, sex: Sex, age: number, id: number, dress: Dress): Someone => ({ name, role, sex, age, dress, stars: '', look: bornLook(FAMILY_SEED, FAMILY, id) });
const RELATIVES: readonly Someone[] = [
  kin('Clelia', 'la nonna, 84', 'f', 84, 1, 'smart'), kin('Renato', 'il padre, 60', 'm', 60, 2, 'formal'), kin('Ornella', 'la zia, 55', 'f', 55, 3, 'smart'),
  kin('Fabrizio', 'il figlio, 34', 'm', 34, 4, 'smart'), kin('Marina', 'la figlia, 28', 'f', 28, 5, 'relaxed'),
];

const NAMES: Record<Style, [letter: string, title: string, words: string]> = {
  painted: ['A', 'Dipinto', 'Luce e volume, come un ritratto a olio in uno studio.'],
  flat: ['B', 'Piatto', 'Poche forme nette e colori pieni, come un manifesto.'],
  engraved: ['C', 'Inciso', 'Un solo inchiostro, a tratti, come una banconota o una vecchia azione.'],
};

const face = (who: Someone, age: number, size: Size, style: Style, width: number, height: number, square = false) => {
  const [x, y, w, h] = FRAMES[size].box;
  return `<svg class="f" width="${width}" height="${height}" viewBox="${x} ${square ? y + 20 : y} ${w} ${square ? w : h}">${drawFace(who.look, who.sex, age, size, who.dress, style)}</svg>`;
};

const CSS = `*{box-sizing:border-box}body{margin:0;background:#0f1c22;color:#ece6d6;font:15px/1.4 'Segoe UI',system-ui,Inter,sans-serif;padding:26px}
h1{font:400 40px/1.1 'Palatino Linotype',Palatino,'URW Palladio L',Georgia,serif;margin:0}h1 b{color:#d8b067;font-weight:400}h2{font:400 24px/1.2 'Palatino Linotype',Palatino,'URW Palladio L',Georgia,serif;margin:30px 0 10px}
.lead{color:#a9b9ba;font-size:18px;margin:4px 0 18px}.f{display:block;border-radius:6px}.ages{display:grid;gap:8px}.four{grid-template-columns:repeat(4,1fr)}
.who{font-size:17px;margin:16px 0 6px}.who span{color:#a9b9ba;font-size:15px}.tag{font-size:15px;color:#a9b9ba;text-align:center;margin-top:4px}.head{color:#d8b067;font-size:17px;text-align:center}
.list{background:#162830;border:1px solid #29434e;border-radius:6px}.row{display:grid;grid-template-columns:24px 1fr 1fr 90px 40px;gap:12px;align-items:center;padding:6px 14px;border-top:1px solid #29434e;font-size:15px}.row:first-child{border:0}
.row span{color:#a9b9ba}.row i{font-style:normal;color:#d8b067;letter-spacing:1px}.row .f{border-radius:4px}
.card{display:grid;grid-template-columns:192px 1fr;gap:20px;background:#162830;border:1px solid #29434e;border-radius:8px;padding:18px;margin-top:14px}.card h3{font:400 28px/1.1 'Palatino Linotype',Palatino,'URW Palladio L',Georgia,serif;margin:0}
.card dl{display:grid;grid-template-columns:auto 1fr;gap:5px 16px;margin:12px 0}.card dt{color:#a9b9ba}.card dd{margin:0}.kin{display:flex;gap:10px;align-items:center;color:#a9b9ba;font-size:14px}`;
const html = (body: string) => `<!doctype html><html lang="it"><meta charset="utf-8"><style>${CSS}</style><body>${body}`;

function sheetOf(style: Style): string {
  const [letter, title, words] = NAMES[style];
  const rows = PEOPLE.map((who) => `<div class="who">${who.name} <span>· ${who.role}</span></div><div class="ages four">${AGES.map((age) => face(who, age, 'page', style, 176, 176, true)).join('')}</div>`).join('');
  const family = RELATIVES.map((who) => `<div>${face(who, who.age!, 'page', style, 140, 175)}<div class="tag">${who.name}<br>${who.role}</div></div>`).join('');
  const listed = PEOPLE.map((who, i) => ({ ...who, age: 31 + ((i * 17) % 50) }));
  const list = listed.map((who) => `<div class="row">${face(who, who.age, 'row', style, 24, 24)}<div>${who.name}</div><span>${who.role}</span><i>${who.stars}</i><span>${who.age}</span></div>`).join('');
  const boss = PEOPLE[style === 'flat' ? 2 : style === 'painted' ? 5 : 1]!;
  const card = `<div class="card">${face(boss, 52, 'page', style, 192, 240)}<div><h3>${boss.name}</h3><div style="color:#a9b9ba">52 anni · ${boss.role}</div>
    <dl><dt>Capacità</dt><dd style="color:#d8b067">${boss.stars}</dd><dt>Patrimonio stimato</dt><dd>tra € 18 e 26 milioni</dd><dt>Possiede</dt><dd>41% dell’azienda che guida</dd></dl>
    <div class="kin">Famiglia ${RELATIVES.slice(1, 5).map((who) => face(who, who.age!, 'card', style, 56, 56)).join('')}</div></div></div>`;
  return html(`<h1><b>${letter}</b> ${title}</h1><p class="lead">${words}</p>
    <div class="ages four">${AGES.map((age) => `<div class="head">${age} anni</div>`).join('')}</div>${rows}
    <h2>Una famiglia: si somigliano, ma non sono copie</h2><div class="ages" style="grid-template-columns:repeat(5,1fr)">${family}</div>
    <h2>In un elenco, a grandezza vera</h2><div class="list">${list}</div><h2>Sulla scheda di una persona</h2>${card}`);
}

function comparison(): string {
  const four: [number, number][] = [[2, 30], [1, 47], [4, 66], [5, 78]];
  const part = (style: Style) => {
    const [letter, title] = NAMES[style];
    return `<h2 style="font-size:28px"><b style="color:#d8b067;font-weight:400">${letter}</b> ${title}</h2><div class="ages four">${four.map(([i, age]) => `<div>${face(PEOPLE[i]!, age, 'page', style, 176, 220)}</div>`).join('')}</div>
      <div style="display:flex;gap:8px;margin-top:8px;align-items:center">${PEOPLE.map((who, i) => face(who, 28 + ((i * 19) % 55), 'row', style, 24, 24)).join('')}${PEOPLE.slice(6, 11).map((who, i) => face(who, 34 + i * 9, 'card', style, 56, 56)).join('')}</div>`;
  };
  return html(`<h1>Tre stili, le stesse persone</h1><p class="lead">${four.map(([i, age]) => `${PEOPLE[i]!.name}, ${age}`).join(' · ')}</p>${(Object.keys(NAMES) as Style[]).map(part).join('')}`);
}

const folder = process.argv[2];
if (folder === undefined) throw new Error('say in which folder');
const only = process.argv[3];
for (const style of Object.keys(NAMES) as Style[]) if (only === undefined || only === style) await shoot(sheetOf(style), `${folder}/stile-${NAMES[style][0].toLowerCase()}.png`, 780);
if (only === undefined || only === 'confronto') await shoot(comparison(), `${folder}/confronto.png`, 780);
