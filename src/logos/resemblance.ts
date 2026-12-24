/**
 * Known marks that chance could come near to: ordinary symbols, letters and colours that together say somebody else's name.
 * The generator draws again when it meets one. It is a net with wide holes, not legal advice.
 */
import { hueOf } from './colours';
import type { Hue } from './colours';
import { initialsOf } from './compose';
import { showsLetters, showsSymbol } from './rules';
import { SHAPES } from './shapes';
import type { SymbolId } from './symbols';
import type { Logo, ShapeId } from './types';

interface Rule {
  /** What it would recall. */
  recalls: string;
  symbols?: SymbolId[];
  texts?: string[];
  shapes?: ShapeId[];
  /** At least one of the two colours is one of these. */
  one?: Hue[];
  /** Both colours are among these. */
  both?: Hue[];
}

const ROUND: ShapeId[] = ['circle', 'badge', 'splitCircle', 'ring', 'seal'];
const POINTED: ShapeId[] = ['diamond', 'shield', 'crest', 'hexagon', 'pennant'];

const RULES: Rule[] = [
  { recalls: 'video e film in rete', symbols: ['playBars', 'film'], one: ['red'] },
  { recalls: 'una casa automobilistica con il fulmine', symbols: ['bolt', 'zigzag'], shapes: ROUND },
  { recalls: 'servizi di messaggistica', symbols: ['speech'], one: ['green', 'blue'] },
  { recalls: 'un servizio di messaggistica', symbols: ['paperPlane'], one: ['blue'] },
  { recalls: 'società di telecomunicazioni e organismi internazionali', symbols: ['globe'], one: ['blue'] },
  { recalls: 'un programma per navigare', symbols: ['compass'], one: ['blue', 'red'] },
  { recalls: 'orologi svizzeri', symbols: ['crown'], one: ['yellow', 'orange', 'green'] },
  { recalls: 'servizi musicali', symbols: ['notes', 'soundwave'], one: ['red', 'pink', 'green'] },
  { recalls: 'un servizio di incontri', symbols: ['flame'], one: ['red', 'pink'] },
  { recalls: 'mappe in rete', symbols: ['pin'], one: ['red', 'green'] },
  { recalls: 'assicurazioni con l’ombrello', symbols: ['umbrella'], one: ['red'] },
  { recalls: 'strumenti di analisi in rete', symbols: ['barsRising'], one: ['orange', 'yellow'] },
  { recalls: 'compagnie dell’energia e catene di supermercati', symbols: ['rosette'], one: ['yellow', 'green', 'orange'] },
  { recalls: 'gli emblemi protetti della croce, e le farmacie', symbols: ['petals'], one: ['red', 'green'] },
  { recalls: 'una casa automobilistica bavarese', symbols: ['quarters', 'pinwheel'], shapes: ROUND },
  { recalls: 'un sistema operativo', symbols: ['quarters'], shapes: ['none', 'square'] },
  { recalls: 'gli archi della ristorazione veloce', symbols: ['arches'], one: ['yellow', 'orange', 'red'] },
  { recalls: 'case cinematografiche con la montagna', symbols: ['mountains'], shapes: ROUND, one: ['blue'] },
  { recalls: 'caffetterie', symbols: ['cup'], shapes: ROUND, one: ['green'] },
  { recalls: 'compagnie petrolifere con la fiamma', symbols: ['flame'], one: ['yellow'] },
  { recalls: 'costruttori di trattori e di gru', symbols: ['gear'], both: ['yellow', 'black'] },
  { recalls: 'una casa di moda con il nastro', symbols: ['bow'], one: ['pink'] },
  { recalls: 'attrezzature per l’aperto', symbols: ['tent'], one: ['red'] },
  { recalls: 'un sistema operativo libero', symbols: ['arcs'], one: ['orange', 'red'] },
  { recalls: 'una borsa di monete digitali', symbols: ['beams'], one: ['yellow', 'orange'] },
  { recalls: 'un supereroe', texts: ['S'], shapes: POINTED },
  { recalls: 'la ristorazione veloce', texts: ['M'], one: ['yellow', 'red'] },
  { recalls: 'reti sociali', texts: ['F', 'IN', 'LI', 'T', 'X'], one: ['blue', 'black'] },
  { recalls: 'bacheche di immagini in rete', texts: ['P'], one: ['red', 'blue'] },
  { recalls: 'alberghi e automobili con la H', texts: ['H'], one: ['blue', 'red'] },
  { recalls: 'case automobilistiche', texts: ['V', 'W', 'VW', 'VO'], one: ['blue', 'red'] },
  { recalls: 'spettacoli in rete', texts: ['N'], one: ['red'] },
  { recalls: 'telefonia', texts: ['T', 'O'], one: ['pink', 'red', 'orange'] },
  { recalls: 'programmi per la grafica e autonoleggi', texts: ['A'], one: ['red'] },
  { recalls: 'portali e incubatori', texts: ['Y'], one: ['orange', 'purple'] },
  { recalls: 'motori di ricerca', texts: ['G', 'B'], one: ['blue'] },
  { recalls: 'i segni di marchio registrato e di diritto d’autore', texts: ['R', 'C'], shapes: ['ring'] },
  { recalls: 'cereali', texts: ['K'], one: ['red'] },
  {
    recalls: 'una sigla che è già il nome di qualcuno',
    texts: [
      'HP', 'GE', 'GM', 'LG', 'BP', 'LV', 'CC', 'GG', 'FF', 'DG', 'YSL', 'CK', 'MK', 'AA', 'EA', 'NB', 'HM', 'H&M', 'CD', 'VC', 'RL',
      'IBM', 'BMW', 'AEG', 'KIA', 'ENI', 'TIM', 'AXA', 'ING', 'UPS', 'DHL', 'SAP', 'BBC', 'CNN', 'HBO', 'MTV', 'NBC', 'CBS', 'ABC', 'FOX',
      'RAI', '3M', 'JP', 'AI', 'PS', 'KTM', 'SEAT', 'SONY', 'IKEA', 'FIAT', 'AUDI', 'FORD', 'VISA', 'NIKE', 'PUMA', 'ENEL', 'COOP', 'BASF',
      'DELL', 'ACER', 'ASUS', 'NOKIA', 'INTEL', 'CISCO', 'SHELL', 'ESSO', 'ZARA', 'GUCCI', 'PRADA', 'FENDI', 'DIOR', 'LEGO', 'ROLEX',
      'SS', 'KKK', 'BR', 'PD', 'FI', 'FDI', 'M5S', 'WC', 'KO', 'SM',
    ],
  },
];

/** What a logo recalls that is not its own, or null. */
export function resemblance(logo: Logo): string | null {
  const [ground, ink] = [hueOf(logo.ground), hueOf(logo.ink)];
  const is = (hues: Hue[]) => (hue: Hue) => hues.includes(hue);
  // Where there is little room only the initials of a name are drawn.
  const shortened = ['letters', 'beside', 'backdrop'].includes(logo.layout) ? initialsOf(logo.text) : logo.text;
  const found = RULES.find(({ symbols, texts, shapes, one, both }) => (
    (symbols === undefined || (showsSymbol(logo.layout) && symbols.some((s) => s === logo.symbol)))
    && (texts === undefined || (showsLetters(logo.layout) && [logo.text, shortened].some((t) => texts.includes(t))))
    && (shapes === undefined || shapes.includes(logo.shape))
    && (one === undefined || [ground, ink].some(is(one)))
    && (both === undefined || [ground, ink].every(is(both)))
  ));
  return found?.recalls ?? null;
}

const SILHOUETTE: Partial<Record<ShapeId, string>> = {
  badge: 'circle', splitCircle: 'circle', seal: 'circle',
  rounded: 'square', squircle: 'square', splitSquare: 'square', plaque: 'square',
  crest: 'shield', octagon: 'hexagon',
};

/** True for two logos that could be taken for one another in a list: same outline, same figure or letters, same colour. */
export function alikeAtAGlance(a: Logo, b: Logo): boolean {
  const outline = ({ shape }: Logo) => SILHOUETTE[shape] ?? shape;
  const figure = ({ layout, symbol, text }: Logo) => (
    ['symbol', 'above', 'band'].includes(layout) ? symbol : initialsOf(text)
  );
  const colour = (logo: Logo) => hueOf(SHAPES[logo.shape].open === true ? logo.ink : logo.ground);
  return outline(a) === outline(b) && figure(a) === figure(b) && colour(a) === colour(b);
}
