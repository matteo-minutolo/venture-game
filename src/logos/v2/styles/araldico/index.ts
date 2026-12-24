/** The charges by subject: name, what each colour paints, colours they start with. */
import type { Drawing } from '../../pen';
import { BULL, DEER, HORSE, WOLF } from './beasts';
import { EAGLE, ROOSTER } from './birds';
import { put } from './kit';
import { BALANCE, CASTLE, GRAPES, ROSE, STAR } from './things';

interface Entry { name: string; parts: string[]; inks: string[]; drawing: Drawing }
const entry = (name: string, parts: string, inks: string, drawing: Drawing): Entry => ({ name, parts: parts.split(', '), inks: inks.split(' ').map((c) => `#${c}`), drawing });

export const CATALOGUE: Record<string, Entry> = {
  'eagle.araldico': entry('Aquila', 'Piume, Becco artigli e ramo', 'e9c169 f7ecd0', put(EAGLE, -0.59, 10.62, 0.91)),
  'horse.araldico': entry('Cavallo', 'Mantello, Criniera e coda', 'eef1f4 e9c169', put(HORSE, -2.45, 2.94, 0.98)),
  'bull.araldico': entry('Toro', 'Mantello, Corna e ciuffo', 'd9523c f7ecd0', put(BULL, 1.05, -0.66, 0.98)),
  'wolf.araldico': entry('Lupo', 'Pelo, Lingua e occhio, Denti', 'c9d3dc d9523c ffffff', put(WOLF, 4.77, 5.66, 0.94)),
  'rooster.araldico': entry('Gallo', 'Piume, Cresta becco e zampe', 'e9c169 d9523c', put(ROOSTER, 0.05, 7.2, 0.9)),
  'deer.araldico': entry('Cervo', 'Mantello, Corna', 'e9c169 f7ecd0', put(DEER, 1.85, 10.65, 0.9)),
  'rose.araldico': entry('Rosa', 'Petali, Foglie, Bottone', 'd8485a 5da36a e9c169', put(ROSE, -0.56, -3.49, 1.01)),
  'grapes.araldico': entry('Uva', 'Acini, Foglia e tralcio', '9b6bc4 7fae5c', put(GRAPES, -7.58, 1.42, 1.07)),
  'star.araldico': entry('Stella', 'Punte, Fiamme', 'e9c169 d9523c', put(STAR, 0.98, 2.94, 0.98)),
  'castle.araldico': entry('Castello', 'Mura, Bandiere e grata', 'e9e2cf d9523c', put(CASTLE, 2.34, 4.67, 0.95)),
  'balance.araldico': entry('Bilancia', 'Lama e catene, Giogo piatti ed elsa', 'dfe6ec e9c169', put(BALANCE, 3.01, 3.76, 0.94)),
};
