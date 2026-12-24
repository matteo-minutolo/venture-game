/** Every string about logos, in Italian. Kept apart from `it.ts`; words in {braces} are filled in with `fill`. */
import type { SwatchId } from '../logos/colours';
import type { StyleId } from '../logos/vocabulary';

const colour: Record<SwatchId, string> = {
  white: 'Bianco', ivory: 'Avorio', sand: 'Sabbia', silver: 'Argento', black: 'Nero', graphite: 'Grafite', navy: 'Blu notte',
  royal: 'Blu', sky: 'Celeste', ice: 'Ghiaccio', petrol: 'Petrolio', teal: 'Ottanio', aqua: 'Acqua', mint: 'Menta', forest: 'Verde bosco',
  green: 'Verde', lime: 'Lime', olive: 'Verde oliva', sage: 'Salvia', gold: 'Oro', yellow: 'Giallo', ochre: 'Ocra', orange: 'Arancione',
  peach: 'Pesca', rust: 'Ruggine', red: 'Rosso', coral: 'Corallo', burgundy: 'Bordeaux', blush: 'Rosa', magenta: 'Magenta',
  plum: 'Prugna', violet: 'Viola', lilac: 'Lilla', brown: 'Marrone', cocoa: 'Cacao', tan: 'Cuoio',
};

const style: Record<StyleId, string> = {
  modern: 'moderno', classic: 'classico', elegant: 'elegante', playful: 'giocoso', technical: 'tecnico', handmade: 'artigianale',
};

const describe = {
  tab: 'Descrivi il tuo logo',
  tabs: 'Come creare il logo',
  company: 'Nome dell’azienda',
  sector: 'Settore',
  text: 'Che cosa fa l’azienda e che logo immagini',
  example: 'Es.: consegne veloci in città, una rondine blu, elegante, non rosso',
  style: 'Stile',
  colours: 'Colori',
  picture: 'Prendi i colori da un’immagine',
  pictureHelp: 'PNG o JPEG, fino a {mb} MB. Resta sul tuo computer.',
  pictureColours: 'Colori trovati: {colours}',
  pictureRemove: 'Togli l’immagine',
  pictureErrors: {
    kind: 'Il file non è un’immagine PNG o JPEG.',
    size: 'L’immagine è troppo grande: scegline una fino a {mb} MB e 40 megapixel.',
    unreadable: 'Non riesco a leggere questa immagine.',
    empty: 'Non trovo colori in questa immagine.',
  },
  drawn: 'Disegno',
  anyDrawn: 'Disegno: stili diversi',
  submit: 'Proponi 8 loghi',
  more: 'Altre proposte',
  like: 'Più simili a questa',
  likeOf: 'Più simili alla proposta {n}',
  likeTitle: 'Variazioni sul logo scelto',
  backToAll: 'Torna alle proposte',
  empty: 'Descrivi il logo e premi «Proponi 8 loghi». Bastano anche il nome e il settore.',
  results: 'Proposte',
  /** Read out for each: number, figures or letters, way of drawing, colour. */
  option: 'Proposta {n}: {figure}, {style}, {colour}. Apri per modificarla.',
  letters: 'scritta {text}',
  hues: {
    white: 'bianco', grey: 'grigio', black: 'nero', brown: 'marrone', red: 'rosso', orange: 'arancione', yellow: 'giallo', green: 'verde', blue: 'blu', purple: 'viola', pink: 'rosa',
  },
  shown: '{count} proposte, pagina {page}',
  understood: 'Ho capito:',
  remove: 'Togli: {wish}',
  refused: 'non {wish}',
  nothing: 'Nel testo non ho trovato una figura da disegnare: ho usato quelle adatte al settore.',
  nearest: 'Non ho un disegno per: {word}. Al suo posto: {symbols}.',
  unused: 'Parole che non ho saputo usare: {words}.',
  brands: 'Non imito i marchi di altri: {words}.',
  avoided: 'Ho scartato proposte che ricordavano {marks}.',
};

export const logosIt = {
  title: 'Crea il logo',
  /** For who cannot see it. */
  logoOf: 'Logo di {company}',
  save: 'Usa questo logo',
  cancel: 'Esci senza salvare',
  colour, style, describe,
};
