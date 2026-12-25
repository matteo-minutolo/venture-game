/** The charges by subject: name, what each colour paints, colours they start with. */
import type { Drawing } from '../../pen';
import * as arnesi from './arnesi';
import { BULL, DEER, HORSE, WOLF } from './beasts';
import { EAGLE, ROOSTER } from './birds';
import * as insegne from './insegne';
import { put } from './kit';
import { BALANCE, CASTLE, GRAPES, ROSE, STAR } from './things';

interface Entry { name: string; parts: string[]; inks: string[]; drawing: Drawing }
const entry = (name: string, parts: string, inks: string, drawing: Drawing): Entry => ({ name, parts: parts.split(', '), inks: inks.split(' ').map((c) => `#${c}`), drawing });

export const CATALOGUE: Record<string, Entry> = {
  'eagle.araldico': entry('Aquila', 'Piume, Becco e artigli', 'e9c169 f7ecd0', put(EAGLE, 5.64, 3.3, 0.89)),
  'horse.araldico': entry('Cavallo', 'Mantello, Criniera e coda', 'eef1f4 e9c169', put(HORSE, 2.7, 9.01, 0.9)),
  'bull.araldico': entry('Toro', 'Mantello, Corna e ciuffo', 'd9523c f7ecd0', put(BULL, 1.04, -0.53, 0.97)),
  'wolf.araldico': entry('Lupo', 'Pelo, Lingua e occhio, Denti', 'c9d3dc d9523c ffffff', put(WOLF, 4.77, 5.66, 0.94)),
  'rooster.araldico': entry('Gallo', 'Piume, Cresta becco e zampe', 'e9c169 d9523c', put(ROOSTER, 0.05, 7.2, 0.9)),
  'deer.araldico': entry('Cervo', 'Mantello, Corna', 'e9c169 f7ecd0', put(DEER, 1.84, 10.65, 0.9)),
  'rose.araldico': entry('Rosa', 'Petali, Foglie, Bottone', 'd8485a 5da36a e9c169', put(ROSE, -0.56, -3.49, 1.01)),
  'grapes.araldico': entry('Uva', 'Acini, Foglia e tralcio', '9b6bc4 7fae5c', put(GRAPES, -7.58, 1.42, 1.07)),
  'star.araldico': entry('Stella', 'Punte, Fiamme', 'e9c169 d9523c', put(STAR, 0.98, 2.94, 0.98)),
  'castle.araldico': entry('Castello', 'Mura, Bandiere e grata', 'e9e2cf d9523c', put(CASTLE, 2.34, 4.67, 0.95)),
  'balance.araldico': entry('Bilancia', 'Lama e catene, Giogo piatti ed elsa', 'dfe6ec e9c169', put(BALANCE, 3.01, 3.76, 0.94)),
  'coins.araldico': entry('Moneta', 'Pile di monete, Moneta con la corona', 'e9c169 dfe6ec', put(insegne.COINS, 0, -9.5, 1)),
  'vault.araldico': entry('Cassaforte', 'Legno, Ferri e serratura', 'b9793f e9c169', insegne.VAULT),
  'columns.araldico': entry('Tempio', 'Marmo, Capitelli e fregi', 'e9e2cf e9c169', put(insegne.COLUMNS, 0, -2, 1)),
  'laurel.araldico': entry('Alloro', 'Foglie, Nastro e bacche', '7fae5c e9c169', put(insegne.LAUREL, 5, 1, 0.9)),
  'shieldCheck.araldico': entry('Scudo', 'Scudo, Segno di conferma', 'dfe6ec d9523c', put(insegne.SHIELD, 1.5, 1.5, 0.97)),
  'padlock.araldico': entry('Lucchetto', 'Corpo, Arco e volute', 'e9c169 f7ecd0', insegne.PADLOCK),
  'gradCap.araldico': entry('Tocco', 'Tocco, Nappa e pergamena', '5f8fc4 f7ecd0', put(arnesi.GRADCAP, 0, -1, 1)),
  'medal.araldico': entry('Medaglia', 'Raggiera, Nastro e stella', 'e9c169 d9523c', put(arnesi.MEDAL, 1, 1, 0.98)),
  'trophy.araldico': entry('Coppa', 'Coppa, Stella e nodo', 'e9c169 d9523c', put(arnesi.TROPHY, 0, -1.5, 1)),
  'hourglass.araldico': entry('Clessidra', 'Clessidra, Ali e sabbia', 'e9c169 f7ecd0', arnesi.HOURGLASS),
  'compass.araldico': entry('Bussola', 'Rosa dei venti e anello, Giglio e punte minori', 'e9c169 d9523c', put(arnesi.COMPASS, 2, 3, 0.96)),
  'dividers.araldico': entry('Compasso', 'Aste, Snodo e arco', 'dfe6ec e9c169', put(arnesi.DIVIDERS, 1.5, 3, 0.97)),
  'candle.araldico': entry('Candela', 'Cera e stoppino, Fiamma e bugia', 'f7ecd0 e9a13b', put(arnesi.CANDLE, -4, 3, 1)),
  'belltower.araldico': entry('Campanile', 'Pietra, Tetto e campana', 'e9e2cf d9523c', put(arnesi.BELLTOWER, 2, 3, 0.96)),
  'jewel.araldico': entry('Anello', 'Anello e foglie, Pietra', 'e9c169 8fd0ea', arnesi.JEWEL),
  'perfume.araldico': entry('Profumo', 'Vetro e tappo, Essenza e collo', 'f7ecd0 c77fb0', put(arnesi.PERFUME, 1, 2.5, 0.97)),
  'acorn.araldico': entry('Ghianda', 'Ghianda, Foglie e gambo', 'd99a4e 7fae5c', put(arnesi.ACORN, 1.5, 1.5, 0.97)),
  'pine.araldico': entry('Pino', 'Rami, Radici', '5da36a b9793f', arnesi.PINE),
  'swallow.araldico': entry('Rondine', 'Dorso e ali, Gola e becco, Ventre', '5f8fc4 d9523c f7ecd0', put(arnesi.SWALLOW, 1.5, 1.5, 0.96)),
};
