/** The characters by subject: name, what each colour paints, colours they start with. */
import type { Drawing } from '../../pen';
import { BEER, CHEF_HAT, ICE_CREAM } from './counter';
import { BULL, COW, ELEPHANT } from './herd';
import { BEE, EAGLE, OWL, PENGUIN, ROOSTER } from './birds';
import { BEAR, CAT, DOG, FOX, WOLF } from './hunters';
import { BOLT, CAR, FLAME, ROBOT, TRUCK, WRENCH } from './machines';
import { put } from './kit';
import { APPLE, CHEESE, CHILLI, LEMON, LOAF, PIZZA, SUNFLOWER } from './pantry';
import { OCTOPUS, WHALE } from './sea';

interface Entry { name: string; parts: string[]; inks: string[]; drawing: Drawing }
const entry = (name: string, parts: string, inks: string, drawing: Drawing): Entry => ({ name, parts: parts.split(', '), inks: inks.split(' ').map((c) => `#${c}`), drawing });

export const CATALOGUE: Record<string, Entry> = {
  'bull.mascotte': entry('Toro', 'Mantello, Ciuffo e muso, Corna e anello, Contorno', 'b5382a e8a07a ffe9c2 240d10', put(BULL, 1.37, 1.37, 0.97)),
  'wolf.mascotte': entry('Lupo', 'Pelo, Maschera, Muso e denti, Contorno', '8fa3b8 3f5671 f4f8fb 141c2b', put(WOLF, 0.85, 4.29, 0.98)),
  'bear.mascotte': entry('Orso', 'Pelo, Muso, Denti e occhi, Contorno', '9a5b2e e6b981 fff6e6 24120a', put(BEAR, -3.03, -1.31, 1.06)),
  'fox.mascotte': entry('Volpe', 'Pelo, Zampe, Petto e guance, Contorno', 'f0752a 7a2f1c fff3e2 2a110b', put(FOX, 2.67, 4.86, 0.93)),
  'dog.mascotte': entry('Cane', 'Pelo, Orecchie e collare, Muso, Contorno', 'e9b25f b4552d fff5e3 2a150c', put(DOG, 4.27, 0.33, 0.91)),
  'cat.mascotte': entry('Gatto', 'Pelo, Strisce, Muso e petto, Contorno', '8d93a6 e07a9b ffffff 1d1b2e', put(CAT, -2.43, 1.27, 0.96)),
  'elephant.mascotte': entry('Elefante', 'Pelle, Orecchie, Zanne, Contorno', '7fa6cf f2a3b0 ffffff 14233d', put(ELEPHANT, 3.48, 1.57, 0.93)),
  'cow.mascotte': entry('Mucca', 'Mantello, Muso e campana, Corna, Macchie e contorno', 'ffffff f3a7a0 f4dfae 2a1a1f', put(COW, -1.14, -1.42, 1.02)),
  'eagle.mascotte': entry('Aquila', 'Piume, Becco e zampe, Testa, Contorno', '6b4226 f7a81b ffffff 1f1210', put(EAGLE, 4.7, 6.52, 0.91)),
  'rooster.mascotte': entry('Gallo', 'Piume, Cresta e bargigli, Collare becco e ali, Contorno', 'd8752a dd2f2c fff0cf 25100c', put(ROOSTER, 4.02, 0.4, 1.01)),
  'owl.mascotte': entry('Gufo', 'Piume, Becco e ciuffi, Petto e occhi, Contorno', '7a4fb0 f9b233 fff4e2 1f1233', put(OWL, 1.76, 4.17, 0.96)),
  'penguin.mascotte': entry('Pinguino', 'Dorso, Sciarpa becco e zampe, Pancia, Contorno', '3b5b8c ff8b2b ffffff 101b30', put(PENGUIN, -3.86, -0.61, 0.99)),
  'bee.mascotte': entry('Ape', 'Corpo, Antenne e guance, Ali e guanti, Strisce e contorno', 'ffc928 ff7a59 eaf7ff 2b1a10', put(BEE, -3.65, -0.31, 0.99)),
  'whale.mascotte': entry('Balena', 'Pelle, Spruzzo, Pancia, Contorno', '3f8fe0 9be3ff f3fbff 0e2340', WHALE),
  'octopus.mascotte': entry('Polpo', 'Pelle, Ventose e guance, Occhi, Contorno', 'e2508f ffb3c4 ffffff 34102e', put(OCTOPUS, 3.49, 3.02, 0.93)),
  'sunflower.mascotte': entry('Girasole', 'Petali e disco, Foglie, Occhi, Contorno', 'ffb422 4fae4e ffffff 2c1a0c', put(SUNFLOWER, 4.52, 6.94, 0.91)),
  'apple.mascotte': entry('Mela', 'Buccia, Foglia e scarpe, Guanti, Contorno', 'e23b3b 5fbf4a fff6ea 2c0f14', put(APPLE, 1.79, 4.31, 0.92)),
  'lemon.mascotte': entry('Limone', 'Buccia, Foglia e scarpe, Guanti, Contorno', 'ffd937 4faf5a ffffff 26230f', put(LEMON, -4.7, -2.94, 0.92)),
  'chilli.mascotte': entry('Peperoncino', 'Buccia, Picciolo e scarpe, Guanti, Contorno', 'e4312b 3fa652 fff6ea 2a0d12', put(CHILLI, 0.23, 3, 0.92)),
  'loaf.mascotte': entry('Pane', 'Crosta, Scarpe e guance, Mollica e guanti, Contorno', 'c9782f e4573d ffeccb 2f170b', put(LOAF, 6.27, -0.2, 0.97)),
  'pizza.mascotte': entry('Pizza', 'Formaggio e crosta, Salame e scarpe, Occhi e guanti, Contorno', 'ffb23a d8362a fffaf0 2f130b', put(PIZZA, 0.17, 1.22, 0.95)),
  'cheese.mascotte': entry('Formaggio', 'Pasta, Scarpe e lingua, Occhi e guanti, Contorno', 'ffcf3f e8542f fffaf0 2c1a0b', put(CHEESE, 7.82, 2.23, 0.85)),
  'iceCream.mascotte': entry('Gelato', 'Pallina e ciliegia, Cono, Panna e guanti, Contorno', 'ff8fb3 e59a45 fff8ee 34151f', put(ICE_CREAM, 8.8, 14.08, 0.84)),
  'beer.mascotte': entry('Birra', 'Birra, Scarpe e lingua, Schiuma e guanti, Contorno', 'f6a821 d9482b fffaf0 2b150a', put(BEER, 9.56, 4.28, 0.93)),
  'chefHat.mascotte': entry('Cappello da cuoco', 'Stoffa, Baffi e cucchiaio, Occhi e guanti, Contorno', 'ffffff c77a3a ffffff 2a1a1c', put(CHEF_HAT, 1.79, 4.24, 0.92)),
  'wrench.mascotte': entry('Chiave inglese', 'Metallo, Maniche e scarpe, Occhi e guanti, Contorno', '9fb4c6 e4502c ffffff 17202e', put(WRENCH, 4.31, 4.76, 0.91)),
  'robot.mascotte': entry('Robot', 'Corazza, Giunti e antenna, Luci, Schermo e contorno', '58c4c9 ff8b3d f2ffff 10272f', put(ROBOT, 2.84, 7.08, 0.93)),
  'bolt.mascotte': entry('Fulmine', 'Lampo, Scarpe e lingua, Occhi e guanti, Contorno', 'ffd52e e4502c ffffff 2a1c0a', put(BOLT, 4.78, 4.06, 0.95)),
  'flame.mascotte': entry('Fuoco', 'Cuore della fiamma, Fiamma, Occhi, Contorno', 'ffb52e e9431f fffaf0 34100a', put(FLAME, -0.36, 4.41, 1)),
  'car.mascotte': entry('Automobile', 'Carrozzeria, Specchi e stemma, Vetro e fari, Contorno', 'e8402f ffb52e eef8ff 1b1626', put(CAR, -0.91, -2.9, 1.02)),
  'truck.mascotte': entry('Camion', 'Cabina, Cassone, Vetro e fari, Contorno', 'ffb52e 2f7fd0 f2f9ff 13202f', put(TRUCK, 2.13, 0.44, 0.94)),
};
