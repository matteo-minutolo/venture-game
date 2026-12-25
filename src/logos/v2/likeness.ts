/**
 * Known marks that chance could come near enough to be taken for them: a simple figure in the one colour it is known by, or
 * the very letters. What only recalls the signs of a trade is wanted, not avoided: see `manners.ts`.
 * It is a net with wide holes, not legal advice.
 */
import { hueOf, type Hue } from '../colours';
import { subjectOf } from './library';
import { HOLE, type DrawingElement, type LayeredLogo } from './model';
import { METALS, shadeOf } from './tint';

interface Rule {
  recalls: string;
  subjects?: string[];
  texts?: string[];
  /** Only in one of these styles. */
  styles?: string[];
  /** Only on one of these grounds. */
  shapes?: string[];
  /** One of these is the colour it is remembered by. */
  one?: Hue[];
}

const ROUND = ['disco', 'anelli', 'moneta', 'rondella', 'velo', 'cerchioAperto', 'tondoTagliato', 'smerlo'];
const FLAT = ['geometrico', 'negativo', 'linea', 'sfumato', 'scritta', 'intaglio'];

const RULES: Rule[] = [
  { recalls: 'reti sociali con l’uccellino', subjects: ['bird'], one: ['blue'], styles: ['geometrico', 'negativo', 'scritta', 'sfumato', 'linea'] },
  { recalls: 'un marchio di informatica con la mela', subjects: ['apple'], one: ['grey', 'white', 'black'], styles: FLAT },
  { recalls: 'un corso di lingue con il gufo', subjects: ['owl'], one: ['green'] },
  { recalls: 'un programma per navigare con la volpe', subjects: ['fox'], one: ['orange', 'purple'], shapes: ROUND },
  { recalls: 'case automobilistiche con il cavallo', subjects: ['horse'], one: ['yellow', 'red'], shapes: ['scudo', 'scudoFrancese', 'scudoOvale', 'morbido', 'quadrato', 'distintivo'] },
  { recalls: 'case automobilistiche e bevande con il toro', subjects: ['bull'], one: ['yellow', 'red'], styles: ['araldico', 'negativo', 'linea'], shapes: ['scudo', 'scudoFrancese', 'scudoOvale'] },
  { recalls: 'un programma per prendere appunti con l’elefante', subjects: ['elephant'], one: ['green'], styles: FLAT },
  { recalls: 'un programma per server con la balena', subjects: ['whale'], one: ['blue'], styles: FLAT },
  { recalls: 'un sistema operativo libero con il pinguino', subjects: ['penguin'], one: ['yellow', 'black', 'grey'], styles: ['mascotte'] },
  { recalls: 'un robot di un sistema per telefoni', subjects: ['robot'], one: ['green'] },
  { recalls: 'un circuito di pagamento con gli anelli', subjects: ['mark'], one: ['red', 'orange'], styles: ['geometrico'] },
  { recalls: 'video e film in rete', subjects: ['playBars', 'film'], one: ['red'] },
  { recalls: 'una casa automobilistica con il fulmine', subjects: ['bolt'], shapes: ROUND },
  { recalls: 'servizi di messaggistica con il fumetto', subjects: ['speech'], one: ['green', 'blue'] },
  { recalls: 'un servizio di messaggistica con l’aereo di carta', subjects: ['paperPlane'], one: ['blue'] },
  { recalls: 'gli emblemi protetti della croce, e le farmacie', subjects: ['petals'], one: ['red', 'green'], styles: ['geometrico', 'negativo'] },
  { recalls: 'un servizio di incontri con la fiamma', subjects: ['flame'], one: ['pink', 'red'], styles: ['negativo', 'sfumato', 'linea'] },
  { recalls: 'servizi musicali', subjects: ['notes', 'soundwave'], one: ['red', 'pink', 'green'], styles: FLAT },
  { recalls: 'assicurazioni con l’ombrello', subjects: ['umbrella', 'rainUmbrella'], one: ['red'] },
  { recalls: 'gli archi della ristorazione veloce', subjects: ['arches'], one: ['yellow', 'orange', 'red'] },
  { recalls: 'reti sociali con l’uccellino', subjects: ['swallow'], one: ['blue'], styles: FLAT },
  { recalls: 'una rivista e un marchio di moda con il coniglio', subjects: ['rabbit'], one: ['black', 'white', 'grey', 'pink'], styles: FLAT },
  { recalls: 'una compagnia petrolifera con la conchiglia', subjects: ['shell'], one: ['yellow', 'red', 'orange'] },
  { recalls: 'servizi di posta in rete', subjects: ['envelope'], one: ['red', 'blue'], styles: FLAT },
  { recalls: 'un’applicazione di chiamate', subjects: ['phone'], one: ['green'] },
  { recalls: 'il calcolatore con le finestre', subjects: ['mark'], one: ['blue'], shapes: ['quadrato', 'morbido'] },
  { recalls: 'la ristorazione veloce', texts: ['M'], one: ['yellow', 'red'] },
  {
    recalls: 'una sigla che è già il nome di qualcuno',
    texts: ('HP GE GM LG BP LV CC GG FF DG YSL CK MK AA EA NB HM CD VC RL VW IBM BMW AEG KIA ENI TIM AXA ING UPS DHL SAP BBC CNN HBO MTV NBC CBS ABC FOX RAI 3M JP AI PS KTM '
      + 'SS SA NS BR PD FI FDI M5S WC KO SM GF IG FB IN TV').split(' '),
  },
];

/** The colours a logo is remembered by. */
export function huesOf(logo: LayeredLogo): Hue[] {
  const strong = logo.elements.filter((e) => e.kind !== 'text' && e.kind !== 'ornament').flatMap((e) => e.colours.slice(0, 2)).filter((c) => c !== HOLE);
  const bright = strong.filter((c) => { const { s, l } = shadeOf(c); return s > 0.25 && l > 0.2 && l < 0.88; });
  // Metal is on so many that it tells none apart, unless there is nothing else.
  const told = bright.filter((c) => !METALS.includes(c));
  return [...new Set((told.length > 0 ? told.slice(0, 2) : bright.length > 0 ? bright.slice(0, 2) : strong.slice(0, 1)).map(hueOf))];
}

/** What a logo recalls that is not its own, or null. */
export function likeness(logo: LayeredLogo): string | null {
  const subjects = logo.elements.flatMap((e) => (e.kind === 'symbol' ? [subjectOf(e.id)] : []));
  const shapes = logo.elements.flatMap((e) => (e.kind === 'shape' ? [e.id] : []));
  const texts = subjects.length > 0 ? [] : logo.elements.flatMap((e) => (e.kind === 'text' ? [e.text.toUpperCase()] : []));
  const hues = huesOf(logo);
  const found = RULES.find((r) => (r.subjects === undefined || (subjects[0] !== undefined && r.subjects.includes(subjects[0])))
    && (r.texts === undefined || texts.some((t) => r.texts!.includes(t)))
    && (r.styles === undefined || r.styles.includes(logo.style))
    && (r.shapes === undefined || shapes.some((s) => r.shapes!.includes(s)))
    && (r.one === undefined || hues.some((h) => r.one!.includes(h))));
  return found?.recalls ?? null;
}

const OUTLINE: Record<string, string> = {
  disco: 'round', moneta: 'round', rondella: 'round', velo: 'round', ciottolo: 'round', tondoTagliato: 'round', smerlo: 'round', corona: 'round', fumetto: 'round', scoppio: 'round',
  quadrato: 'square', morbido: 'square', piastrella: 'square', quadroTagliato: 'square', etichetta: 'square', scalini: 'square',
  scudo: 'shield', scudoFrancese: 'shield', scudoOvale: 'shield', distintivo: 'shield', portale: 'arch', finestra: 'arch', arcoDeco: 'arch',
};

/** What is left of a logo at a glance in a list: figure or letters, the outline of its ground, its colour. */
export function glance(logo: LayeredLogo): string {
  const figures = logo.elements.filter((e): e is DrawingElement => e.kind === 'symbol');
  const main = figures.reduce<string | null>((a, e) => a ?? e.id, null);
  const ground = logo.elements.find((e) => e.kind === 'shape');
  const text = logo.elements.find((e) => e.kind === 'text');
  return [main ?? (text?.kind === 'text' ? text.text : ''), ground?.kind === 'shape' ? OUTLINE[ground.id] ?? ground.id : '', huesOf(logo)[0] ?? ''].join('/');
}
