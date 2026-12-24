/** The subjects the styles draw, and how the words the program knows lead to them. */
import { DRAWINGS } from './drawings';

/** Every subject drawn in some style. */
export const SUBJECT_IDS: readonly string[] = [...new Set(Object.keys(DRAWINGS).map((id) => id.split('.')[0]!))];
const known = new Set(SUBJECT_IDS);
export const isSubject = (id: string) => known.has(id);

/**
 * Words are filed under the things of a larger list, older than the drawings. Most of them are subjects by the same name;
 * these few are not. `=` is the same thing under another; without it, the nearest there is, which the player is told about.
 */
const LEADS = 'mountains =mountain|bottle =wine|splitCoin coins|rosette petals sunflower|clover shamrock|horizon =horizon|fold =mark|tangram =mark|arcs =mark|zigzag =mark|halves =mark|beams =mark|pillars =mark|quarters =mark|pinwheel =mark|spiral =mark|halftone =mark';

export interface Lead { exact: boolean; to: string[] }

const leads = new Map<string, Lead>(LEADS.split('|').map((entry) => {
  const [from, ...to] = entry.split(' ');
  return [from!, { exact: to[0]!.startsWith('='), to: to.map((id) => id.replace('=', '')).filter(isSubject) }];
}));
export const leadOf = (id: string): Lead => leads.get(id) ?? (isSubject(id) ? { exact: true, to: [id] } : { exact: false, to: [] });
/** From things of the older list to subjects, the best first. */
export const subjectsFor = (ids: readonly string[]): string[] => [...new Set(ids.flatMap((id) => leadOf(id).to))];

/** Words for what the older list had no picture of. */
const NEW_WORDS: Record<string, string> = {
  wolf: 'lupo, lupetto, branco, husky', eagle: 'aquila, falco, poiana, condor, rapace', sunflower: 'girasole, fiore', tulip: 'fiore', petals: 'fiore, petalo', eye: 'occhio, sguardo, pupilla, iride', robot: 'robot, androide, automa, robottino',
  wine: 'vino, calice, enoteca, bottiglia di vino, sommelier, spumante, prosecco', towers: 'grattacielo, torre, palazzo, condominio', tools: 'attrezzo, attrezzi, utensile, utensili, cassetta degli attrezzi',
  mark: 'segno astratto, simbolo astratto, intreccio, nodo', planet: 'saturno, pianeta', gear: 'rotella, ruota dentata', bolt: 'saetta, lampo', tent: 'campeggio', horse: 'cavallo, destriero', shieldCheck: 'scudo con spunta', deer: 'cervo, daino, renna', mountain: 'vetta, cima, alpi, dolomiti, appennino',
  castle: 'rocca, fortezza, torrione', book: 'libro, volume', heart: 'cuoricino', waves: 'onda, marea', wheat: 'spiga, grano, covone', rose: 'fiore', bird: 'uccello, uccellino, colibrì', owl: 'civetta, gufo', dog: 'cane, cagnolino', loaf: 'pagnotta, filone, baguette',
};
export const DIRECT_WORDS: [word: string, subject: string][] = Object.entries(NEW_WORDS).filter(([id]) => isSubject(id)).flatMap(([id, list]) => list.split(', ').map((word): [string, string] => [word, id]));

/** Refused by kind, these are all kept out. */
export const KIND_MEMBERS: Record<string, string[]> = Object.fromEntries((
  'animale:lion eagle wolf bear horse deer elephant owl fox bird swallow butterfly whale dolphin bee ladybird fish cat dog cow bull pig sheep rabbit monkey rooster duck penguin octopus crab turtle snail snake frog paw shell'
  + '|insetto:bee butterfly ladybird|fiore:rose sunflower tulip lotus petals|pianta:tree pine palm cactus leaf sprout rose sunflower tulip lotus olive wheat shamrock mushroom'
  + '|cibo:apple lemon citrus cherries strawberry pineapple tomato carrot grapes chilli pizza burger cheese loaf croissant cupcake egg noodles iceCream beer wine cup coffeeBean|frutta:apple lemon citrus cherries strawberry pineapple grapes|persona:person people'
).split('|').flatMap((line) => { const [kind = '', list = ''] = line.split(':'); const all = list.split(' '); return [kind, kind === 'frutta' ? kind : `${kind.slice(0, -1)}${kind.endsWith('a') ? 'e' : 'i'}`].map((word) => [word, all]); }));

/** What a figure is put on, or beside, when it comes second: "un leone con la corona". */
export const COMPANIONS: Record<string, 'above' | 'below' | 'sky' | 'beside'> = {
  crown: 'above', waves: 'below', sun: 'sky', moon: 'sky', star: 'sky', cloud: 'sky',
};
/** Ornaments that say the same as a subject, in the styles that do not draw it. */
export const AS_ORNAMENT: Record<string, string> = { crown: 'corona', waves: 'onde', star: 'stelle' };
