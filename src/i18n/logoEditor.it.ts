/** The words of the logo editor with layers, in Italian. Names of drawings and of their parts come with the drawings. */
import type { StyleId } from '../logos/v2/catalogue';
import { DRAWINGS } from '../logos/v2/drawings';
import type { Element } from '../logos/v2/model';
import { DIRECT_WORDS } from '../logos/v2/subjects';
import { nameIn, partsOf } from '../logos/v2/library';

const style: Record<StyleId, string> = {
  geometrico: 'Geometrico a moduli', linea: 'Linea unica', araldico: 'Stemma araldico', incisione: 'Incisione', vintage: 'Insegna d’epoca', mascotte: 'Mascotte',
  sfumato: 'Sfumato', negativo: 'Spazio vuoto', scritta: 'Scritta figurata', monogramma: 'Monogramma', intaglio: 'Intagliato a mano', isometrico: 'Isometrico',
  deco: 'Art Déco',
};

/** The plain name of each subject, whatever a style calls its own drawing of it. */
const subject: Record<string, string> = Object.fromEntries((
  'airplane:Aereo anchor:Ancora apple:Mela balance:Bilancia bear:Orso bee:Ape beer:Birra bicycle:Bicicletta bird:Uccello bolt:Fulmine book:Libro bridge:Ponte bull:Toro butterfly:Farfalla car:Automobile castle:Castello '
  + 'cat:Gatto cheese:Formaggio chefHat:Cappello_da_cuoco chilli:Peperoncino cloud:Nuvola cow:Mucca crown:Corona cup:Tazza deer:Cervo dog:Cane drop:Goccia eagle:Aquila elephant:Elefante eye:Occhio factory:Fabbrica '
  + 'fish:Pesce flame:Fuoco fox:Volpe gear:Ingranaggio gem:Diamante grapes:Uva hammer:Martello heart:Cuore horse:Cavallo house:Casa iceCream:Gelato key:Chiave laptop:Computer leaf:Foglia lemon:Limone lighthouse:Faro '
  + 'lion:Leone loaf:Pane mark:Segno_astratto moon:Luna mountain:Montagna octopus:Polpo olive:Olivo owl:Gufo penguin:Pinguino pizza:Pizza planet:Pianeta robot:Robot rocket:Razzo rooster:Gallo rose:Rosa '
  + 'sailboat:Barca_a_vela star:Stella sun:Sole sunflower:Girasole tools:Attrezzi towers:Grattacieli tree:Albero truck:Camion waves:Onde whale:Balena wheat:Grano wine:Vino wolf:Lupo wrench:Chiave_inglese'
).split(' ').map((pair) => { const [id, name] = pair.split(':'); return [id!, name!.replaceAll('_', ' ')]; }));

const shape: Record<string, string> = {
  disco: 'Disco', smerlo: 'Disco smerlato', quadrato: 'Quadrato', morbido: 'Quadrato morbido', esagono: 'Esagono', quadrifoglio: 'Quadrifoglio', quarto: 'Foglia', portale: 'Portale',
  cerchioAperto: 'Cerchio aperto', riquadroAperto: 'Riquadro aperto', anelli: 'Due anelli', scudo: 'Scudo', scudoFrancese: 'Scudo francese', scudoCapo: 'Scudo con fascia',
  scudoPartito: 'Scudo diviso', scudoOvale: 'Ovale', finestra: 'Finestra ad arco', etichetta: 'Etichetta', moneta: 'Moneta', rondella: 'Tappo dentellato', corona: 'Ruota dentata',
  losanga: 'Losanga', scoppio: 'Scoppio', distintivo: 'Distintivo', fumetto: 'Nuvola', velo: 'Disco sfumato', ciottolo: 'Ciottolo sfumato', piastrella: 'Quadrato sfumato',
  triangolo: 'Triangolo', goccia: 'Goccia', barra: 'Barra', pillola: 'Pillola', rombo: 'Rombo a due fili', ottagono: 'Ottagono a due fili', tondoTagliato: 'Tondo tagliato a mano',
  quadroTagliato: 'Quadro tagliato a mano', stendardo: 'Stendardo', base: 'Base', cubo: 'Cubo', scatola: 'Scatola aperta', arcoDeco: 'Arco', scalini: 'Cornice a gradini',
};
const ornament: Record<string, string> = {
  filetto: 'Filetto', cartiglio: 'Cartiglio', fascia: 'Fascia', corona: 'Corona', alloro: 'Alloro', stelle: 'Tre stelle', onde: 'Onde', puntini: 'Puntini',
  svolazzo: 'Svolazzo', baffo: 'Baffo', pennellata: 'Taglio largo', raggi: 'Raggi', filettoDeco: 'Filetto con rombo', mattonella: 'Mattonella', sfumatura: 'Filetto sfumato',
};
const face: Record<string, string> = {
  massiccio: 'Massiccio', grottesco: 'Lineare', stretto: 'Stretto', corsa: 'Da corsa', romano: 'Romano', didone: 'Elegante', egizio: 'Da insegna', tecnico: 'Tecnico', intaglio: 'Tagliato a mano',
  tondo: 'Tondo', medio: 'Tondo leggero', filo: 'Sottile', nastro: 'A nastro', deco: 'Déco',
};

export const logoEditorIt = {
  style, shape, ornament, face,
  drawTab: 'Componi',
  add: {
    title: 'Aggiungi', style: 'Stile', kinds: 'Che cosa aggiungere', symbol: 'Simboli', shape: 'Forme', ornament: 'Ornamenti', text: 'Testo', examples: 'Esempi',
    search: 'Cerca un soggetto', own: '{style}', others: 'In altri stili', showOthers: 'Mostra anche gli altri stili', letterHelp: 'Queste figure prendono il posto di una lettera di «{name}».', letterNone: 'Nessuna figura sta al posto di una lettera di «{name}».',
    loading: 'Carico i disegni…',
    missing: '«{word}» non è ancora disegnato in questo stile.', nothing: '«{word}» non è disegnato in nessuno stile.',
    exampleHelp: 'Un esempio prende il posto del logo. Per tornare indietro: Annulla.', noExamples: 'Nessun esempio con le lettere di questo nome.',
    full: 'Ci sono già {max} elementi: togline uno per aggiungerne altri.', addOne: 'Aggiungi: {name}', example: 'Parti da questo: {name}', textHelp: 'Scegli il carattere: la scritta si cambia sotto il disegno.',
    from: '{name}, {style}',
  },
  canvas: {
    label: 'Disegno del logo. Selezionato: {name}. Frecce per spostare, più e meno per la misura, virgola e punto per ruotare, Pagina su e giù per l’ordine, Canc per eliminare.',
    none: 'nessun elemento', undo: 'Annulla', redo: 'Ripeti', width: 'Formato', square: 'Quadrato', medium: 'Un po’ largo', wide: 'Largo', custom: 'Su misura',
    help: 'Alt mentre trascini: senza aggancio.', empty: 'Aggiungi un simbolo, una forma o un testo.',
  },
  layers: {
    title: 'Elementi', count: '{n} di {max}', empty: 'Il logo è vuoto.', select: 'Seleziona {name}', show: 'Mostra {name}', hide: 'Nascondi {name}', up: 'Porta avanti {name}', down: 'Porta indietro {name}',
    remove: 'Elimina {name}', duplicate: 'Duplica', mirror: 'Specchia', centre: 'Centra', textName: 'Testo «{text}»',
  },
  fields: {
    title: 'Elemento selezionato', none: 'Seleziona un elemento sul disegno o nell’elenco.', x: 'Orizz.', y: 'Vert.', size: 'Misura', turn: 'Rotazione', stretch: 'Altezza %',
    text: 'Testo', face: 'Carattere', spacing: 'Spazio', line: 'Linea', straight: 'Dritta', up: 'Arco in su', down: 'Arco in giù', radius: 'Raggio', laced: 'Intreccia',
    textHelp: 'Lettere, numeri, accenti, & - . ’',
  },
  colours: {
    title: 'Colori', letters: 'Lettere', letter: 'Lettera {n}', partOf: '{part}, {name}: {colour}', outline: 'Bordo esterno', outlineOf: 'Bordo esterno, {name}: {colour}', none: 'nessuno', hole: 'Vuoto', holeHelp: 'Buca ciò che sta sotto',
    palette: 'Tavolozza', free: 'Altro colore', width: 'Spessore', whole: 'Tutto il logo', wholeOne: 'Tavolozza {n} per tutto il logo', noOutline: 'Senza bordo', of: 'Colori: {name}',
  },
  preview: { title: 'Anteprima' },
  remark: {
    faint: '{name} si confonde con ciò che ha sotto.', tiny: '{name} non si legge in piccolo.', unwritten: 'Il testo è vuoto o usa segni non disegnati.', smallFaint: 'Negli elenchi il logo si vede poco: prova un colore più chiaro.',
    fine: 'Leggibile sul fondo del gioco.', dropped: 'Il logo ha preso il posto del precedente. Annulla per riaverlo.',
  },
};

/** What the colours of grounds and ornaments paint, where there is more than one. */
const FRAME_PARTS: Record<string, string> = {
  scudo: 'Campo|Bordo', scudoFrancese: 'Campo|Bordo', scudoCapo: 'Campo|Bordo|Fascia in alto', scudoPartito: 'Metà sinistra|Bordo|Metà destra', scudoOvale: 'Campo|Bordo', finestra: 'Carta|Bordo', etichetta: 'Carta|Filetti',
  moneta: 'Fondo|Filetti', rondella: 'Bordo|Anello del nome|Centro', corona: 'Denti|Anello del nome|Centro', losanga: 'Campo|Bordo', scoppio: 'Dentro|Contorno', distintivo: 'Dentro|Contorno', fumetto: 'Dentro|Contorno',
  velo: 'Da|A', ciottolo: 'Da|A', piastrella: 'Da|A', arcoDeco: 'Metallo|Dentro', scalini: 'Metallo|Dentro', cartiglio: 'Nastro|Filetti', fascia: 'Nastro|Filetti', sfumatura: 'Da|A',
};

/** What each colour of an element paints, in order; empty for a colour that shows nowhere. */
export function partNames(e: Element): string[] {
  if (e.kind === 'text') return e.colours.map((_, i) => (e.colours.length === 1 ? logoEditorIt.colours.letters : logoEditorIt.colours.letter.replace('{n}', String(i + 1))));
  const names = e.kind === 'symbol' ? partsOf(e.id) : e.id === 'corona' && e.kind === 'ornament' ? ['Metallo', 'Gemme', 'Fodera'] : (FRAME_PARTS[e.id] ?? 'Colore').split('|');
  return e.colours.map((_, i) => names[i] ?? '');
}

export function drawingName(kind: string, id: string): string {
  return (kind === 'symbol' ? nameIn(id) : kind === 'shape' ? shape[id] : ornament[id]) ?? id;
}
export const subjectName = (id: string): string => subject[id] ?? id;

const bare = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** The words a drawing can be looked for by: its names in every style, and those the descriptions know. */
const looked = new Map<string, string>();
function namesOf(what: string): string {
  let names = looked.get(what);
  if (names === undefined) {
    const own = Object.keys(DRAWINGS).filter((id) => id.startsWith(`${what}.`)).map(nameIn);
    names = bare([subjectName(what), ...own, ...DIRECT_WORDS.filter(([, to]) => to === what).map(([word]) => word)].join(' '));
    looked.set(what, names);
  }
  return names;
}
/** Whether a symbol answers to a word typed by the player. */
export function answers(id: string, typed: string): boolean {
  const word = bare(typed);
  const names = namesOf(id.split('.')[0]!);
  return names.split(/\s+/).some((w) => w.startsWith(word)) || names.includes(word);
}
