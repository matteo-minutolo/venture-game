/** All the styles at once, for tests and for the pages the drawings are judged on. The game loads them one by one. */
import type { Drawing } from '../pen';
import { addPack, drawnIn, type Pack } from '../packs';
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

const PACKS: Record<string, Pack> = {
  geometrico: GEOMETRICO, linea: LINEA, araldico: ARALDICO, incisione: INCISIONE, vintage: VINTAGE, mascotte: MASCOTTE,
  sfumato: SFUMATO, negativo: NEGATIVO, scritta: SCRITTA, intaglio: INTAGLIO, isometrico: ISOMETRICO, deco: DECO,
};
for (const [style, pack] of Object.entries(PACKS)) addPack(style, pack);

/** `subject.style`: the same subject is another drawing in every style. */
export const SYMBOLS: Record<string, Drawing> = Object.fromEntries(Object.values(PACKS).flatMap((pack) => Object.keys(pack)).map((id) => [id, drawnIn(id)!]));
