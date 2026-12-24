/** The catalogue of this style, by subject, for the editor: Italian name, what each colour paints, colours to begin with. */
export interface Subject { name: string; parts: string[]; inks: string[] }

const about = (parts: string, inks: string): Subject => {
  const [name, ...rest] = parts.split('|') as [string, ...string[]];
  return { name, parts: rest, inks: inks.split(' ').map((ink) => `#${ink}`) };
};

export const LINEA_1: Record<string, Subject> = {
  horse: about('Cavallo|Muso|Criniera', '8fd3ff'),
  wolf: about('Lupo|Gola|Muso|Pelo', '8fd3ff'),
  fox: about('Volpe|Corpo|Coda', '8fd3ff'),
  dog: about('Cane|Muso|Orecchio|Collo', '8fd3ff'),
  cat: about('Gatto|Corpo|Coda', '8fd3ff'),
  fish: about('Pesce|Branchia|Testa e ventre|Coda|Dorso', '8fd3ff'),
  whale: about('Balena|Bocca|Testa|Spruzzo|Corpo e coda', '8fd3ff'),
  butterfly: about('Farfalla|Corpo e antenne|Ali grandi|Ali piccole', '8fd3ff'),
  elephant: about('Elefante|Proboscide|Orecchio|Corpo', '8fd3ff'),
  deer: about('Cervo|Muso|Corna|Orecchio|Collo', '8fd3ff'),
  leaf: about('Foglia|Nervatura|Bordo', '8fd3ff'),
  rose: about('Rosa|Petali|Gambo|Foglia', '8fd3ff'),
  olive: about('Olivo|Ramo|Foglie|Oliva', '8fd3ff'),
  loaf: about('Pane|Base|Crosta', '8fd3ff'),
  iceCream: about('Gelato|Cono|Gelato', '8fd3ff'),
  wine: about('Vino|Vino|Bicchiere', '8fd3ff'),
  chefHat: about('Cappello da cuoco|Fascia|Cupola', '8fd3ff'),
  laptop: about('Computer|Tastiera|Schermo', '8fd3ff'),
  cloud: about('Nuvola|Ricciolo|Nuvola', '8fd3ff'),
  moon: about('Luna|Luna|Stella', '8fd3ff'),
  planet: about('Pianeta|Pianeta|Anello', '8fd3ff'),
  towers: about('Grattacielo|Palazzo a sinistra|Grattacielo|Palazzo a destra', '8fd3ff'),
  bridge: about('Ponte|Strada|Torri e cavi', '8fd3ff'),
  sailboat: about('Barca a vela|Vele|Scafo', '8fd3ff'),
  car: about('Automobile|Carrozzeria|Ruote', '8fd3ff'),
  bicycle: about('Bicicletta|Ruote|Telaio|Manubrio', '8fd3ff'),
  heart: about('Cuore|Lato sinistro|Lato destro', '8fd3ff'),
  gem: about('Diamante|Bordo|Punta|Sfaccettature', '8fd3ff'),
  balance: about('Bilancia|Colonna|Piatto destro|Piatto sinistro', '8fd3ff'),
  book: about('Libro|Pagina destra|Pagina sinistra', '8fd3ff'),
  eye: about('Occhio|Iride|Palpebre', '8fd3ff'),
};
