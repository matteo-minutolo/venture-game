/** The drawings of the styles, each style loaded the first time something in it is to be shown. */
import type { Drawing } from './pen';

/** A drawing, or how to make it: engravings take some work, and are made one at a time. */
export type Pack = Record<string, Drawing | (() => Drawing)>;

const LOADERS: Record<string, () => Promise<Pack>> = {
  geometrico: () => import('./styles/geometrico').then((m) => m.GEOMETRICO),
  linea: () => import('./styles/linea').then((m) => m.LINEA),
  araldico: () => import('./styles/araldico').then((m) => m.ARALDICO),
  incisione: () => import('./styles/incisione').then((m) => m.INCISIONE),
  vintage: () => import('./styles/vintage').then((m) => m.VINTAGE),
  mascotte: () => import('./styles/mascotte').then((m) => m.MASCOTTE),
  sfumato: () => import('./styles/sfumato').then((m) => m.SFUMATO),
  negativo: () => import('./styles/negativo').then((m) => m.NEGATIVO),
  scritta: () => import('./styles/scritta').then((m) => m.SCRITTA),
  intaglio: () => import('./styles/intaglio').then((m) => m.INTAGLIO),
  isometrico: () => import('./styles/isometrico').then((m) => m.ISOMETRICO),
  deco: () => import('./styles/deco').then((m) => m.DECO),
};

export const DRAWN_STYLES: readonly string[] = Object.keys(LOADERS);

const packs = new Map<string, Pack>();
const loading = new Map<string, Promise<void>>();

export const addPack = (style: string, pack: Pack): void => { packs.set(style, pack); };
export const hasPack = (style: string): boolean => packs.has(style) || LOADERS[style] === undefined;

export function loadPack(style: string): Promise<void> {
  const loader = LOADERS[style];
  if (loader === undefined || packs.has(style)) return Promise.resolve();
  let started = loading.get(style);
  if (started === undefined) {
    // A failed attempt, as with no network, may be made again.
    started = loader().then((pack) => { packs.set(style, pack); }, (error: unknown) => { loading.delete(style); throw error; });
    loading.set(style, started);
  }
  return started;
}
export const loadPacks = (styles: readonly string[]): Promise<void> => Promise.all(styles.map(loadPack)).then(() => undefined);

/** The drawing called `subject.style`; undefined as long as its style has not been loaded. */
export function drawnIn(id: string): Drawing | undefined {
  const pack = packs.get(id.slice(id.indexOf('.') + 1));
  if (pack === undefined || !Object.hasOwn(pack, id)) return undefined;
  const found = pack[id]!;
  if (typeof found !== 'function') return found;
  const made = found();
  pack[id] = made;
  return made;
}
