/** Every string about logos, in Italian. Kept apart from `it.ts`; words in {braces} are filled in with `fill`. */
import type { SwatchId } from '../logos/colours';
import type { SymbolGroupId, SymbolId } from '../logos/symbols';
import type { FaceId, LayoutId, ShapeId } from '../logos/types';

const shape: Record<ShapeId, string> = {
  circle: 'Cerchio', badge: 'Distintivo', splitCircle: 'Cerchio a due toni', square: 'Quadrato', rounded: 'Quadrato stondato',
  squircle: 'Quadrato morbido', splitSquare: 'Quadrato a due toni', corner: 'Quadrato con un angolo tondo', leaf: 'Foglia',
  shield: 'Scudo', crest: 'Stemma', hexagon: 'Esagono', octagon: 'Ottagono', diamond: 'Rombo', arch: 'Arco', seal: 'Sigillo',
  plaque: 'Targa', pennant: 'Stendardo', ring: 'Anello', frame: 'Cornice', none: 'Nessuno sfondo',
};

const layout: Record<LayoutId, string> = {
  symbol: 'Solo simbolo', letters: 'Solo scritta', above: 'Simbolo sopra', beside: 'Affiancati', band: 'Fascia', backdrop: 'Simbolo dietro',
};

const face: Record<FaceId, string> = {
  linear: 'Lineare', heavy: 'Pesante', rounded: 'Tondo', condensed: 'Stretto', slanted: 'Inclinato', technical: 'Tecnico',
  fine: 'Sottile', serif: 'Classico', slab: 'Robusto',
};

const group: Record<SymbolGroupId, string> = {
  technology: 'Tecnologia', finance: 'Finanza', life: 'Scienza e salute', energy: 'Energia e natura', table: 'Tavola', style: 'Moda',
  motor: 'Motori', workshop: 'Officina', media: 'Media', building: 'Casa e costruzioni', trade: 'Commercio', transport: 'Trasporti',
  travel: 'Viaggi', abstract: 'Astratti',
};

const symbol: Record<SymbolId, string> = {
  brackets: 'Parentesi di codice', prompt: 'Riga di comando', network: 'Rete', pixels: 'Pixel', cube: 'Cubo', orbit: 'Orbita',
  chip: 'Microchip', toggles: 'Interruttori',
  coins: 'Monete', barsRising: 'Barre in crescita', vault: 'Cassaforte', columns: 'Tempio', balance: 'Bilancia', percent: 'Percentuale',
  splitCoin: 'Moneta divisa', trend: 'Andamento', key: 'Chiave', chain: 'Catena',
  helix: 'Elica del DNA', molecule: 'Molecola', flask: 'Beuta', cell: 'Cellula', tube: 'Provetta', sprout: 'Germoglio', pulse: 'Battito',
  heart: 'Cuore', petals: 'Quattro petali', stethoscope: 'Stetoscopio', capsule: 'Capsula', tooth: 'Dente',
  bolt: 'Fulmine', sun: 'Sole', turbine: 'Pala eolica', leaf: 'Foglia', flame: 'Fiamma', waves: 'Onde', drop: 'Goccia',
  solarPanel: 'Pannello solare', pylon: 'Traliccio',
  wheat: 'Spiga', grapes: 'Uva', olive: 'Olive', loaf: 'Pane', cheese: 'Formaggio', fish: 'Pesce', citrus: 'Agrume', cherries: 'Ciliegie',
  bottle: 'Bottiglia e calice', pot: 'Pentola', iceCream: 'Gelato', honey: 'Favo', carrot: 'Carota', cup: 'Tazzina',
  needle: 'Ago e filo', hanger: 'Gruccia', gem: 'Gemma', button: 'Bottone', crown: 'Corona', scissors: 'Forbici', dress: 'Abito',
  bow: 'Papillon', heel: 'Scarpa', handbag: 'Borsetta', spool: 'Rocchetto',
  wheel: 'Ruota', piston: 'Pistone', steeringWheel: 'Volante', car: 'Automobile', road: 'Strada', gauge: 'Contagiri',
  flag: 'Bandiera a scacchi',
  gear: 'Ingranaggio', nut: 'Dado', wrench: 'Chiave inglese', factory: 'Fabbrica', anvil: 'Incudine', robotArm: 'Braccio robotico',
  dividers: 'Compasso', saw: 'Lama circolare',
  playBars: 'Barre di riproduzione', film: 'Pellicola', microphone: 'Microfono', soundwave: 'Onda sonora', notes: 'Note musicali',
  megaphone: 'Megafono', book: 'Libro', aperture: 'Diaframma', speech: 'Fumetti', antenna: 'Antenna', clapper: 'Ciak',
  house: 'Casa', towers: 'Grattacieli', bricks: 'Mattoni', arches: 'Portale', crane: 'Gru', keyhole: 'Serratura', bridge: 'Ponte',
  stairs: 'Scala', roof: 'Tetto e finestra',
  basket: 'Cestino', cart: 'Carrello', tag: 'Cartellino', parcel: 'Pacco', storefront: 'Negozio', barcode: 'Codice a barre',
  exchange: 'Scambio',
  truck: 'Camion', ship: 'Nave', containers: 'Container', paperPlane: 'Aereo di carta', route: 'Percorso', anchor: 'Ancora',
  train: 'Treno', globe: 'Globo', compass: 'Bussola',
  mountains: 'Montagne', palm: 'Palma', suitcase: 'Valigia', cutlery: 'Posate', bed: 'Letto', umbrella: 'Ombrellone',
  bell: 'Campanello', tent: 'Tenda', sailboat: 'Barca a vela', pin: 'Segnaposto',
  fold: 'Piega', tangram: 'Tangram', arcs: 'Archi', clover: 'Quattro cerchi', zigzag: 'Zigzag', halves: 'Due metà', beams: 'Losanga',
  pillars: 'Pilastri', quarters: 'Quarti di cerchio', pinwheel: 'Girandola', rosette: 'Fiore', horizon: 'Orizzonte', spiral: 'Spirale',
  halftone: 'Punti',
};

const colour: Record<SwatchId, string> = {
  white: 'Bianco', ivory: 'Avorio', sand: 'Sabbia', silver: 'Argento', black: 'Nero', graphite: 'Grafite', navy: 'Blu notte',
  royal: 'Blu', sky: 'Celeste', ice: 'Ghiaccio', petrol: 'Petrolio', teal: 'Ottanio', aqua: 'Acqua', mint: 'Menta', forest: 'Verde bosco',
  green: 'Verde', lime: 'Lime', olive: 'Verde oliva', sage: 'Salvia', gold: 'Oro', yellow: 'Giallo', ochre: 'Ocra', orange: 'Arancione',
  peach: 'Pesca', rust: 'Ruggine', red: 'Rosso', coral: 'Corallo', burgundy: 'Bordeaux', blush: 'Rosa', magenta: 'Magenta',
  plum: 'Prugna', violet: 'Viola', lilac: 'Lilla', brown: 'Marrone', cocoa: 'Cacao', tan: 'Cuoio',
};

export const logosIt = {
  title: 'Crea il logo',
  /** For who cannot see it. */
  logoOf: 'Logo di {company}',
  inList: 'In un elenco',
  propose: 'Proponi un altro',
  back: 'Torna al precedente',
  save: 'Usa questo logo',
  cancel: 'Annulla',
  shapeTitle: 'Forma di fondo',
  layoutTitle: 'Disposizione',
  textTitle: 'Iniziali o testo',
  textHelp: 'Fino a {max} caratteri, senza accenti.',
  textHidden: 'Con «Solo simbolo» la scritta non si vede.',
  textMissing: 'Scrivi almeno una lettera o un numero.',
  faceTitle: 'Carattere',
  symbolTitle: 'Simbolo',
  symbolHidden: 'Con «Solo scritta» il simbolo non si vede.',
  groupLabel: 'Categoria dei simboli',
  allGroups: 'Tutti i simboli',
  groundTitle: 'Colore di fondo',
  inkTitle: 'Colore di simbolo e scritta',
  colourHelp: 'I colori sbarrati non si leggerebbero.',
  unreadable: '{colour}: non si leggerebbe',
  inkChanged: 'Colore di simbolo e scritta cambiato in {colour}, per restare leggibile.',
  groundChanged: 'Colore di fondo cambiato in {colour}, per restare leggibile.',
  layoutChanged: 'Questa forma non ha posto per quella disposizione: ora è «{layout}».',
  shape, layout, face, group, symbol, colour,
};
