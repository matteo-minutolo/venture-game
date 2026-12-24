/** The engravings by subject: name, paper and ink, colours they start with. */
import type { Drawing } from '../../pen';
import { BULL, COW, DEER, EAGLE, ELEPHANT, HORSE } from './beasts';
import { put } from './kit';
import { MORE } from './more';
import { BALANCE, BICYCLE, BOOK, BRIDGE, CASTLE, HAMMER } from './made';
import { BEE, OCTOPUS, ROOSTER } from './small';
import { BEER, CHEESE, GRAPES, LOAF, OLIVE, ROSE, WINE } from './table';

interface Entry { name: string; parts: string[]; inks: string[]; drawing: () => Drawing }
const entry = (name: string, drawing: () => Drawing): Entry => ({ name, parts: ['Carta', 'Inchiostro'], inks: ['#f1e2c0', '#2a1d14'], drawing });

export const CATALOGUE: Record<string, Entry> = {
  'eagle.incisione': entry('Aquila', () => put(EAGLE(), -0.92, -6.36, 1.01)),
  'horse.incisione': entry('Cavallo', () => put(HORSE(), 4.07, 2.33, 0.96)),
  'bull.incisione': entry('Toro', () => put(BULL(), 0, -2.49, 1)),
  'elephant.incisione': entry('Elefante', () => put(ELEPHANT(), 1.54, -3.85, 0.99)),
  'deer.incisione': entry('Cervo', () => put(DEER(), 6.15, 7.62, 0.88)),
  'cow.incisione': entry('Mucca', () => put(COW(), -0.38, -4.1, 0.99)),
  'rooster.incisione': entry('Gallo', () => put(ROOSTER(), 9.84, 4.73, 0.93)),
  'bee.incisione': entry('Ape', () => put(BEE(), 1.43, 2.56, 0.97)),
  'octopus.incisione': entry('Polpo', () => put(OCTOPUS(), 2.43, 2.61, 0.95)),
  'rose.incisione': entry('Rosa', () => put(ROSE(), -0.66, -1.93, 1)),
  'grapes.incisione': entry('Uva', () => put(GRAPES(), 0.17, 7.09, 0.9)),
  'olive.incisione': entry('Olivo', () => put(OLIVE(), 5.72, 11.5, 0.94)),
  'loaf.incisione': entry('Pane', () => put(LOAF(), -1.36, -6.03, 0.97)),
  'cheese.incisione': entry('Formaggio', () => put(CHEESE(), -4.61, -9.3, 1.04)),
  'wine.incisione': entry('Vino', () => put(WINE(), -7.42, -0.51, 1.03)),
  'beer.incisione': entry('Birra', () => put(BEER(), -2.48, -3.49, 1.04)),
  'hammer.incisione': entry('Martello', () => put(HAMMER(), -15, -0.58, 1.1)),
  'castle.incisione': entry('Castello', () => put(CASTLE(), -0.47, -0.53, 1.01)),
  'bridge.incisione': entry('Ponte', () => put(BRIDGE(), 1.62, -8.2, 0.96)),
  'bicycle.incisione': entry('Bicicletta', () => put(BICYCLE(), 3.51, -0.66, 0.96)),
  'balance.incisione': entry('Bilancia', () => put(BALANCE(), 1.41, 3.32, 0.97)),
  'book.incisione': entry('Libro', () => put(BOOK(), 0.53, -9.28, 0.99)),
  ...Object.fromEntries(MORE.map(([subject, name, draw, x, y, scale]) => [`${subject}.incisione`, entry(name, () => put(draw(), x, y, scale))])),
};
