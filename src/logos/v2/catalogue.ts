/** What each style offers: its shapes, ornaments, typefaces and palettes. The one place where a style is switched off. */
import { FACE_IDS } from './faces';
import { ORNAMENTS, SHAPES } from './frames';
import { PLAIN_SHAPES, PLAIN_SYMBOLS } from './plain';
import { SYMBOLS } from './styles';

export const STYLE_IDS = [
  'geometrico', 'linea', 'araldico', 'incisione', 'vintage', 'mascotte', 'sfumato', 'negativo', 'scritta', 'monogramma', 'intaglio', 'isometrico', 'deco', 'semplice',
] as const;
export type StyleId = (typeof STYLE_IDS)[number];

/**
 * SWITCH STYLES OFF HERE: put `false` and the style leaves the editor, with its drawings, shapes, ornaments and examples.
 * Logos already saved with it are still drawn. `semplice` is the old catalogue of pictograms.
 */
const ON: Record<StyleId, boolean> = {
  geometrico: true, linea: true, araldico: true, incisione: true, vintage: true, mascotte: true, sfumato: true, negativo: true,
  scritta: true, monogramma: true, intaglio: true, isometrico: true, deco: true, semplice: true,
};

export interface StyleKit {
  shapes: string[];
  ornaments: string[];
  /** The first one is that of new texts. */
  faces: string[];
  /** Main colour first, then the others from the most to the least used; the last one is for letters. */
  palettes: string[][];
}

const words = (list: string) => list.split(' ').filter((w) => w !== '');
const kit = (shapes: string, ornaments: string, faces: string, ...palettes: string[]): StyleKit => ({
  shapes: words(shapes), ornaments: words(ornaments), faces: words(faces), palettes: palettes.map((p) => words(p).map((c) => `#${c}`)),
});

const KITS: Record<StyleId, StyleKit> = {
  geometrico: kit('disco quadrato morbido esagono quadrifoglio quarto portale', 'puntini filetto', 'tondo grottesco medio',
    'f2a03d d9572b ffd98a 5a1f2b ffe9c9', 'ff6b57 2f6fed ffc845 10202b ffffff', '1fa88f 0f6f78 eafff6 ffcf5c eafff6', '8b7bff 4be0c2 ffd166 2a1f5c ffffff', 'e84a5f 2a363b fecea8 99b898 fff4e6'),
  linea: kit('cerchioAperto riquadroAperto anelli', 'svolazzo filetto', 'filo medio deco',
    '8fd3ff ffffff', 'f5efe2 c9b79c', 'ffb48a ffffff', 'e9c46a f6e7c3', 'a7e0b0 ffffff'),
  araldico: kit('scudo scudoFrancese scudoCapo scudoPartito scudoOvale', 'corona cartiglio stelle onde alloro', 'romano didone egizio',
    'e9c169 16356b c8402f f3e6c4 f7ecd0', 'edc46b 8f1d2c f7ecd0 3a2413 f7ecd0', 'f3e6c4 134b63 e2b85c 0f3f4a f3e6c4', 'e8edf2 2f5d3a b9791f 1b2a20 f3e6c4', 'd8c3f0 4a2a6b e9c169 241238 f4ecff'),
  incisione: kit('finestra etichetta moneta scudoOvale', 'filetto alloro cartiglio', 'romano didone egizio',
    'f1e7d0 1d2a22 f1e7d0', 'e6ebe4 1b3040 e6ebe4', 'f0dcb0 2a1a10 f0dcb0', 'efc985 3b2110 f7e6c4', 'dfe7ee 28223f dfe7ee'),
  vintage: kit('rondella corona losanga etichetta', 'fascia raggi onde stelle smerlo filetto', 'egizio stretto grottesco romano',
    'f0dcb4 a83a24 1f3440 c9a56a f0dcb4', 'f2dfb8 1f5a4c e8743b d9a066 f2dfb8', 'f5e4c3 4a2618 d98a3d b8392b fff6e2', 'f4e6c8 17506b d8452e c9b182 f4e6c8', 'f3cf73 3a2a4f e4582f b9772a fff2d0'),
  mascotte: kit('scoppio distintivo fumetto disco', 'baffo stelle', 'corsa massiccio tondo',
    'ffb629 e2541f fff4dc 2b120c ffd23f', '1c4fa0 ffb81c f4f8ff 101c3a ffffff', '35b6f2 ff6b4a ffffff 0d2b52 ffffff', '2fbf9b 7a3d1e fff6e6 23160f fff6e6', 'ff5fa2 7a3ff2 fff0f8 2a0f3d ffe14d'),
  sfumato: kit('velo ciottolo piastrella', 'sfumatura', 'medio tondo filo',
    '6fe3ff 1668e8 3a1fb8 ffffff ffffff', 'ff4f8b 8a2be2 ffb35c ffffff ffffff', 'ff7a3d e8306e 6a1fd0 fff1c4 ffffff', '37d6c5 0a86c9 1b3f8f e9fff7 ffffff', 'ffe27a ff8a5c d63a7a fff8e0 ffffff'),
  negativo: kit('disco triangolo goccia quadrato distintivo', 'filetto baffo', 'massiccio grottesco',
    'ffd23f', 'f4f7fa', 'ff7a59', '39d98a', '7cc7ff'),
  scritta: kit('barra pillola', 'filetto baffo', 'massiccio grottesco tecnico tondo',
    'ffffff ff8a1f ffffff', 'ffffff 2fb5a8 ffffff', 'ffffff 5cc2ff ffffff', 'ffe9d2 e0713a ffe9d2', 'ffffff ff4d5e ffffff'),
  monogramma: kit('anelli rombo ottagono moneta', 'alloro filetto corona', 'nastro romano didone grottesco',
    'f6e7c3 d9b56d f6e7c3', 'f0f3f5 7fb8a4 f0f3f5', 'fff2f0 e7a9b4 fff2f0', 'ffffff 8fa7c4 ffffff', 'ffe6d6 f2946f ffe6d6'),
  intaglio: kit('tondoTagliato quadroTagliato stendardo', 'pennellata', 'intaglio massiccio',
    'f6ead2 e2592b f6ead2', 'f6ead2 e8a628 f6ead2', 'f6ead2 4fa35b f6ead2', 'f6ead2 3f86b5 f6ead2', 'ffdf8c d9483b ffdf8c'),
  isometrico: kit('base cubo scatola esagono', 'mattonella', 'tecnico grottesco',
    'fff3e0 ff6b4a 2b3a67 58c08a ffffff', '4d8dff ffc53d ff6b57 1d2f66 ffffff', '6fc276 8b86a8 ffffff 2f8fd0 ffffff', '8c6bff 2ee6c8 ffd166 3a2a7a ffffff', 'ff8fa3 5b6cff ffe08a 3b2f63 ffffff'),
  deco: kit('arcoDeco scalini ottagono rombo', 'filettoDeco raggi', 'deco filo nastro',
    'e6c884 2c8c86 e6c884', 'e9d7b0 c8553d e9d7b0', 'dfe6ea 3f7fd1 dfe6ea', 'e6c884 8fae6a e6c884', 'e8b9a0 6b4a8f f6e3d6'),
  semplice: {
    shapes: Object.keys(PLAIN_SHAPES), ornaments: ['filetto'], faces: FACE_IDS.filter((f) => ['grottesco', 'massiccio', 'tondo', 'stretto', 'romano', 'egizio'].includes(f)),
    palettes: [['#1f4fbf', '#ffffff', '#5fb4ec'], ['#6fd3c7', '#0d4d5c', '#ffffff'], ['#f6cf47', '#5a3825', '#fff4d8'], ['#cf2f35', '#ffffff', '#fac7a0'], ['#6a45b8', '#ffffff', '#cdbcf0']],
  },
};

export const STYLES_ON: readonly StyleId[] = STYLE_IDS.filter((id) => ON[id]);
export const isStyleOn = (id: string) => (STYLES_ON as readonly string[]).includes(id);
export const kitOf = (style: string): StyleKit => KITS[style as StyleId] ?? KITS.semplice;

export const subjectOf = (id: string) => id.split('.')[0]!;
export const styleOf = (id: string) => id.split('.')[1] ?? '';

export interface Offer {
  kind: 'symbol' | 'shape' | 'ornament';
  id: string;
  /** A style that has it: the one asked for, where it does. */
  style: StyleId;
}

/** What there is of one kind: that of the style itself, and that of the other styles that are on. */
export function offersOf(kind: Offer['kind'], style: StyleId): { own: Offer[]; others: Offer[] } {
  const all: Offer[] = kind === 'symbol'
    ? [...Object.keys(SYMBOLS), ...Object.keys(PLAIN_SYMBOLS)].map((id) => ({ kind, id, style: styleOf(id) as StyleId })).filter((o) => isStyleOn(o.style))
    : listed(kind, style);
  return { own: all.filter((o) => o.style === style), others: all.filter((o) => o.style !== style) };
}

function listed(kind: 'shape' | 'ornament', style: StyleId): Offer[] {
  const from = [style, ...STYLES_ON.filter((s) => s !== style)];
  const seen = new Set<string>();
  const offers: Offer[] = [];
  for (const s of from) {
    for (const id of kind === 'shape' ? KITS[s].shapes : KITS[s].ornaments) {
      if (seen.has(id)) continue;
      seen.add(id);
      offers.push({ kind, id, style: s });
    }
  }
  return offers;
}

/** Those of the style first, then the rest. */
export const facesFor = (style: StyleId) => [...KITS[style].faces, ...FACE_IDS.filter((f) => !KITS[style].faces.includes(f))];

/** Names in the kits that no drawing answers to; empty, or a test says so. */
export const missingDrawings = () => STYLE_IDS.flatMap((s) => [
  ...KITS[s].shapes.filter((id) => !Object.hasOwn(SHAPES, id) && !Object.hasOwn(PLAIN_SHAPES, id)), ...KITS[s].ornaments.filter((id) => !Object.hasOwn(ORNAMENTS, id)),
  ...KITS[s].faces.filter((id) => !FACE_IDS.includes(id)),
]);
