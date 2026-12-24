import { SFUMATO_2 } from './info2';

/** The catalogue of this style, by subject, for the editor: Italian name, what each colour paints, colours to begin with. */
export interface Subject { name: string; parts: string[]; inks: string[] }

const about = (parts: string, inks: string): Subject => {
  const [name, ...rest] = parts.split('|') as [string, ...string[]];
  return { name, parts: rest, inks: inks.split(' ').map((ink) => `#${ink}`) };
};

export const SFUMATO_1: Record<string, Subject> = {
  fox: about('Volpe|Muso e coda|Dorso|Ombra e naso|Bianco', 'ffb14a ee5a24 6b1f3a fff3e2'),
  fish: about('Pesce|Corpo|Pinne|Ombra|Occhio e branchia', 'ffc35a ff5f6d 7a2a8c ffffff'),
  whale: about('Balena|Dorso|Coda|Ombra|Ventre', '58d5f7 1f6fe0 2a2a8f ffffff'),
  butterfly: about('Farfalla|Punte delle ali|Ali|Ombra|Corpo', 'ffc46b f0468a 6a2bc0 fff0f6'),
  penguin: about('Pinguino|Becco e zampe|Mantello e ali|Ombra|Ventre', 'ffb347 2f5fa8 141f47 ffffff'),
  octopus: about('Polpo|Testa|Tentacoli|Ombra|Occhi', 'ff9f7a ef476f 5b1f7a ffffff'),
  leaf: about('Foglia|Metà chiara|Metà scura|Ombra|Nervatura', 'b6ec5c 2fae66 0b5a5e f4ffd9'),
  sunflower: about('Girasole|Petali davanti|Petali dietro|Centro|Semi', 'ffdc4a f58a1f 6b2f16 fff2c4'),
  cloud: about('Nuvola|Base|Sole|Bordo del sole|Cima', '8fd0ff ffb545 ff6f61 ffffff'),
  bolt: about('Fulmine|Punta alta|Punta bassa|Ombra|Riflesso', 'ffe14a ff8a1f d7263d fffbe0'),
  sun: about('Sole|Raggi in luce|Raggi in ombra|Ombra|Disco', 'ffc93c ff7a2f c9285a fff4c9'),
  moon: about('Luna|Ombra della luna|Cielo|Cielo in basso|Luna', '9fb4ff 3d4fc4 1c1a5e fff6dc'),
  flame: about('Fuoco|Fiamma|Fiamma in ombra|Ombra|Cuore', 'ffb52e f4511e 8e1550 fff3b8'),
  planet: about('Pianeta|Pianeta in luce|Pianeta in ombra|Ombra|Anello', 'ff9e7a c43fa0 3b1f86 ffe9c7'),
  towers: about('Grattacielo|Vetro|Vetro in ombra|Ombra|Riflessi', '62d6e8 2b7bbd 1b2f66 f2fdff'),
  bridge: about('Ponte|Cielo in alto|Cielo in basso|Ponte|Sole', '5b3fa8 ff8f6b 341a4d ffe9b0'),
  sailboat: about('Barca a vela|Vela grande e onda|Scafo|Ombra|Fiocco', '5fd3e6 e8504a 5c1f4d ffffff'),
  heart: about('Cuore|Metà in luce|Metà in ombra|Ombra|Riflesso', 'ff8fa0 e9315f 6f1b72 ffffff'),
  gem: about('Diamante|Facce chiare|Facce piene|Ombra|Riflessi', '7de8f2 3a86e8 4a2bb0 ffffff'),
  eye: about('Occhio|Iride chiara|Iride e palpebra|Pupilla|Bianco', '7be0c3 1f8f9c 153a5b ffffff'),
  ...SFUMATO_2,
};
