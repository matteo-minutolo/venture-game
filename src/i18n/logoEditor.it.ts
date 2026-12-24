/** The words of the logo editor with layers, in Italian. Names of the old pictograms come from `logos.it.ts`. */
import type { StyleId } from '../logos/v2/catalogue';
import { PLAIN_STYLE } from '../logos/v2/plain';
import { logosIt } from './logos.it';

const style: Record<StyleId, string> = {
  geometrico: 'Geometrico a moduli', linea: 'Linea unica', araldico: 'Stemma araldico', incisione: 'Incisione', vintage: 'Insegna d’epoca', mascotte: 'Mascotte',
  sfumato: 'Sfumato', negativo: 'Spazio vuoto', scritta: 'Scritta figurata', monogramma: 'Monogramma', intaglio: 'Intagliato a mano', isometrico: 'Isometrico',
  deco: 'Art Déco', semplice: 'Pittogrammi semplici',
};

const subject: Record<string, string> = {
  lion: 'Leone', bird: 'Uccello', anchor: 'Ancora', wave: 'Onda', waves: 'Onde', tree: 'Albero', mountain: 'Montagna', gear: 'Ingranaggio', wheat: 'Grano e pane', key: 'Chiave',
  house: 'Casa', rocket: 'Razzo', drop: 'Goccia', cup: 'Tazza', mark: 'Segno astratto', crown: 'Corona', tools: 'Attrezzi',
};
/** Other words by which a subject may be looked for. */
const alsoCalled: Record<string, string> = {
  lion: 'animale felino', bird: 'aquila rondine colibrì volo animale', anchor: 'mare porto nave', wave: 'mare acqua', waves: 'mare acqua', tree: 'pianta quercia bosco', mountain: 'monte cima natura',
  gear: 'ruota meccanica officina', wheat: 'spiga pane forno mulino', key: 'casa sicurezza', house: 'edificio palazzo torre', rocket: 'missile spazio', drop: 'acqua', cup: 'caffè tazzina bar',
  mark: 'simbolo astratto logo', crown: 're regina', tools: 'martello chiave inglese officina',
};

const shape: Record<string, string> = {
  disco: 'Disco', quadrato: 'Quadrato', morbido: 'Quadrato morbido', esagono: 'Esagono', quadrifoglio: 'Quadrifoglio', quarto: 'Foglia', portale: 'Portale',
  cerchioAperto: 'Cerchio aperto', riquadroAperto: 'Riquadro aperto', anelli: 'Due anelli', scudo: 'Scudo', scudoFrancese: 'Scudo francese', scudoCapo: 'Scudo con fascia',
  scudoPartito: 'Scudo diviso', scudoOvale: 'Ovale', finestra: 'Finestra ad arco', etichetta: 'Etichetta', moneta: 'Moneta', rondella: 'Tappo dentellato', corona: 'Ruota dentata',
  losanga: 'Losanga', scoppio: 'Scoppio', distintivo: 'Distintivo', fumetto: 'Nuvola', velo: 'Disco sfumato', ciottolo: 'Ciottolo sfumato', piastrella: 'Quadrato sfumato',
  triangolo: 'Triangolo', goccia: 'Goccia', barra: 'Barra', pillola: 'Pillola', rombo: 'Rombo a due fili', ottagono: 'Ottagono a due fili', tondoTagliato: 'Tondo tagliato a mano',
  quadroTagliato: 'Quadro tagliato a mano', stendardo: 'Stendardo', base: 'Base', cubo: 'Cubo', scatola: 'Scatola aperta', arcoDeco: 'Arco', scalini: 'Cornice a gradini',
};
const ornament: Record<string, string> = {
  filetto: 'Filetto', cartiglio: 'Cartiglio', fascia: 'Fascia', corona: 'Corona', alloro: 'Alloro', stelle: 'Tre stelle', onde: 'Onde', smerlo: 'Bordo smerlato', puntini: 'Puntini',
  svolazzo: 'Svolazzo', baffo: 'Baffo', pennellata: 'Taglio largo', raggi: 'Raggi', filettoDeco: 'Filetto con rombo', mattonella: 'Mattonella', sfumatura: 'Filetto sfumato',
};
const face: Record<string, string> = {
  massiccio: 'Massiccio', grottesco: 'Lineare', stretto: 'Stretto', corsa: 'Da corsa', romano: 'Romano', didone: 'Elegante', egizio: 'Da insegna', tecnico: 'Tecnico', intaglio: 'Tagliato a mano',
  tondo: 'Tondo', medio: 'Tondo leggero', filo: 'Sottile', nastro: 'A nastro', deco: 'Déco',
};

export const logoEditorIt = {
  style, subject, shape, ornament, face,
  drawTab: 'Componi',
  add: {
    title: 'Aggiungi', style: 'Stile', kinds: 'Che cosa aggiungere', symbol: 'Simboli', shape: 'Forme', ornament: 'Ornamenti', text: 'Testo', examples: 'Esempi',
    search: 'Cerca un soggetto', own: '{style}', others: 'In altri stili', plain: 'Pittogrammi semplici, dal vecchio catalogo',
    missing: '«{word}» non è ancora disegnato in questo stile.', nothing: '«{word}» non è disegnato in nessuno stile.',
    exampleHelp: 'Un esempio prende il posto del logo. Per tornare indietro: Annulla.', plainExamples: 'I pittogrammi semplici non hanno esempi: scegli un altro stile.', noExamples: 'Nessun esempio con le lettere di questo nome.',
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
    textHelp: 'Accenti non disegnati.',
  },
  colours: {
    title: 'Colori', part: 'Colore {n}', partOf: 'Colore {n} di {name}: {colour}', outline: 'Contorno', outlineOf: 'Contorno di {name}: {colour}', none: 'nessuno', hole: 'Vuoto', holeHelp: 'Buca ciò che sta sotto',
    palette: 'Tavolozza', free: 'Altro colore', width: 'Spessore', whole: 'Tutto il logo', wholeOne: 'Tavolozza {n} per tutto il logo', noOutline: 'Senza contorno', of: 'Colori: {name}',
  },
  preview: { title: 'Anteprima' },
  remark: {
    faint: '{name} si confonde con ciò che ha sotto.', tiny: '{name} non si legge in piccolo.', unwritten: 'Il testo è vuoto o usa segni non disegnati.', smallFaint: 'Negli elenchi il logo si vede poco: prova un colore più chiaro.',
    fine: 'Leggibile sul fondo del gioco.', dropped: 'Il logo ha preso il posto del precedente. Annulla per riaverlo.',
  },
};

const plainName = (id: string) => (logosIt.symbol as Record<string, string>)[id];

export function drawingName(kind: string, id: string): string {
  const [what = id, of = ''] = id.split('.');
  if (of === PLAIN_STYLE) return (kind === 'symbol' ? plainName(what) : (logosIt.shape as Record<string, string>)[what]) ?? what;
  return (kind === 'symbol' ? subject[what] : kind === 'shape' ? shape[id] : ornament[id]) ?? id;
}

const bare = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Whether a symbol answers to a word typed by the player. */
export function answers(id: string, typed: string): boolean {
  const word = bare(typed);
  const what = id.split('.')[0]!;
  const names = id.endsWith(`.${PLAIN_STYLE}`) ? plainName(what) ?? '' : `${subject[what] ?? ''} ${alsoCalled[what] ?? ''}`;
  return bare(names).split(/\s+/).some((w) => w.startsWith(word)) || bare(names).startsWith(word);
}
