/** The catalogue of this style, by subject, for the editor: Italian name, what each colour paints, colours to begin with. */
export interface Subject { name: string; parts: string[]; inks: string[] }

const about = (parts: string, inks: string): Subject => {
  const [name, ...rest] = parts.split('|') as [string, ...string[]];
  return { name, parts: rest, inks: inks.split(' ').map((ink) => `#${ink}`) };
};

export const NEGATIVO_1: Record<string, Subject> = {
  eagle: about('Aquila|Aquila|Neve sulle cime', '39d98a'),
  horse: about('Cavallo|Ferro|Testa del cavallo', '39d98a'),
  bull: about('Toro|Toro', '39d98a'),
  wolf: about('Lupo|Luna', '39d98a'),
  bear: about('Orso|Orso', '39d98a'),
  fox: about('Volpe|Volpe|Occhi e naso', '39d98a'),
  dog: about('Cane|Cane|Naso', '39d98a'),
  cat: about('Gatto|Gatto|Occhio del pesce', '39d98a'),
  whale: about('Balena|Balena', '39d98a'),
  owl: about('Gufo|Gufo|Occhi', '39d98a'),
  elephant: about('Elefante|Elefante', '39d98a'),
  deer: about('Cervo|Abete', '39d98a'),
  penguin: about('Pinguino|Grande|Piccolo', '39d98a'),
  cow: about('Mucca|Mucca|Latte', '39d98a'),
  leaf: about('Foglia|Foglia|Mezzeria', '39d98a'),
  apple: about('Mela|Mela|Foglia', '39d98a'),
  wine: about('Vino|Calice a sinistra|Calice a destra', '39d98a'),
  chefHat: about('Cappello da cuoco|Cappello', '39d98a'),
  hammer: about('Martello|Martello', '39d98a'),
  wrench: about('Chiave inglese|Dado|Foro', '39d98a'),
  robot: about('Robot|Testa|Occhi', '39d98a'),
  laptop: about('Computer|Computer|Tenda e vetrina', '39d98a'),
  cloud: about('Nuvola|Nuvola|Manico', '39d98a'),
  bolt: about('Fulmine|Lampadina|Attacco', '39d98a'),
  moon: about('Luna|Luna|Stella', '39d98a'),
  star: about('Stella|Stella', '39d98a'),
  flame: about('Fuoco|Fiamma|Ingresso', '39d98a'),
  planet: about('Pianeta|Pianeta|Razzo', '39d98a'),
  castle: about('Castello|Castello|Lama', '39d98a'),
  lighthouse: about('Faro|Notte|Barca', '39d98a'),
  sailboat: about('Barca a vela|Vela|Scafo', '39d98a'),
  airplane: about('Aereo|Valigia', '39d98a'),
  car: about('Automobile|Automobile|Strisce', '39d98a'),
  truck: about('Camion|Camion|Ruote', '39d98a'),
  bicycle: about('Bicicletta|Segnaposto', '39d98a'),
  heart: about('Cuore|Cuore', '39d98a'),
  balance: about('Bilancia|Pennino', '39d98a'),
  book: about('Libro|Pagine|Fiamma', '39d98a'),
  eye: about('Occhio|Occhio|Iride', '39d98a'),
};
