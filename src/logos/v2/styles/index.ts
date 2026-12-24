import type { Drawing } from '../pen';
import { ARALDICO } from './araldico';
import { DECO } from './deco';
import { GEOMETRICO } from './geometrico';
import { INCISIONE } from './incisione';
import { INTAGLIO } from './intaglio';
import { ISOMETRICO } from './isometrico';
import { LINEA } from './linea';
import { MASCOTTE } from './mascotte';
import { NEGATIVO } from './negativo';
import { SCRITTA } from './scritta';
import { SFUMATO } from './sfumato';
import { VINTAGE } from './vintage';

/** `subject.style`: the same subject is another drawing in every style. */
export const SYMBOLS: Record<string, Drawing> = {
  ...GEOMETRICO, ...LINEA, ...ARALDICO, ...INCISIONE, ...VINTAGE, ...MASCOTTE,
  ...SFUMATO, ...NEGATIVO, ...SCRITTA, ...INTAGLIO, ...ISOMETRICO, ...DECO,
};
