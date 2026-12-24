/** Every string about logos, in Italian. Kept apart from `it.ts`; words in {braces} are filled in with `fill`. */
import type { SwatchId } from '../logos/colours';
import type { SymbolGroupId, SymbolId } from '../logos/symbols';
import type { FaceId, LayoutId, ShapeId } from '../logos/types';
import type { StyleId } from '../logos/vocabulary';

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
  travel: 'Viaggi', animals: 'Animali', plants: 'Piante e cibo', landscape: 'Natura e paesaggi', home: 'Casa e oggetti', play: 'Tempo libero e mezzi',
  people: 'Persone e cura', abstract: 'Astratti',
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
  lion: 'Leone', cat: 'Gatto', dog: 'Cane', fox: 'Volpe', bear: 'Orso', rabbit: 'Coniglio', monkey: 'Scimmia', deer: 'Cervo',
  horse: 'Cavallo', cow: 'Mucca', bull: 'Toro', pig: 'Maiale', sheep: 'Pecora', elephant: 'Elefante', paw: 'Zampa',
  bird: 'Uccellino', swallow: 'Rondine', owl: 'Gufo', rooster: 'Gallo', duck: 'Papera', penguin: 'Pinguino', bee: 'Ape',
  butterfly: 'Farfalla', ladybird: 'Coccinella', snail: 'Lumaca', turtle: 'Tartaruga', frog: 'Rana', snake: 'Serpente',
  whale: 'Balena', dolphin: 'Delfino', octopus: 'Polpo', crab: 'Granchio', shell: 'Conchiglia',
  tree: 'Albero', pine: 'Abete', tulip: 'Tulipano', rose: 'Rosa', lotus: 'Fior di loto', shamrock: 'Quadrifoglio',
  mushroom: 'Fungo', cactus: 'Cactus', acorn: 'Ghianda', laurel: 'Corona d’alloro', apple: 'Mela', lemon: 'Limone',
  strawberry: 'Fragola', pineapple: 'Ananas', chilli: 'Peperoncino', tomato: 'Pomodoro', coffeeBean: 'Chicco di caffè',
  croissant: 'Cornetto', pizza: 'Pizza', burger: 'Hamburger', cupcake: 'Dolcetto', beer: 'Birra', egg: 'Uovo',
  noodles: 'Ciotola di pasta',
  hills: 'Colline', volcano: 'Vulcano', lighthouse: 'Faro', castle: 'Castello', belltower: 'Campanile',
  windmill: 'Mulino a vento', cloud: 'Nuvola', rain: 'Pioggia', snowflake: 'Fiocco di neve', moon: 'Luna', star: 'Stella',
  comet: 'Cometa', bigWave: 'Cavallone', planet: 'Pianeta', river: 'Fiume', footprint: 'Impronte', beehive: 'Alveare',
  bulb: 'Lampadina', clock: 'Orologio', hourglass: 'Clessidra', armchair: 'Poltrona', lamp: 'Lampada', tap: 'Rubinetto',
  paintRoller: 'Rullo', brush: 'Pennello', hammer: 'Martello', screwdriver: 'Cacciavite', padlock: 'Lucchetto',
  shieldCheck: 'Scudo con spunta', candle: 'Candela', broom: 'Scopa', bubbles: 'Bolle', perfume: 'Profumo', comb: 'Pettine',
  glasses: 'Occhiali', jewel: 'Anello', hat: 'Cappello', tshirt: 'Maglietta', sneaker: 'Scarpa da ginnastica',
  rainUmbrella: 'Ombrello',
  gamepad: 'Joystick', headphones: 'Cuffie', guitar: 'Chitarra', piano: 'Pianoforte', football: 'Pallone da calcio',
  basketball: 'Pallone da basket', dumbbell: 'Manubrio', trophy: 'Coppa', medal: 'Medaglia', bicycle: 'Bicicletta',
  scooter: 'Scooter', bus: 'Autobus', rocket: 'Razzo', airplane: 'Aereo', balloon: 'Palloncino', gift: 'Regalo',
  puzzle: 'Puzzle', dice: 'Dado da gioco', palette: 'Tavolozza', pencil: 'Matita', camera: 'Macchina fotografica',
  mask: 'Maschera', magnet: 'Magnete', plug: 'Spina elettrica', battery: 'Batteria', phone: 'Telefono', laptop: 'Computer',
  envelope: 'Busta', tractor: 'Trattore',
  person: 'Persona', people: 'Gruppo', handshake: 'Stretta di mano', hands: 'Mani e cuore', openHand: 'Mano',
  gradCap: 'Laurea', chefHat: 'Cappello da cuoco', syringe: 'Siringa', plaster: 'Cerotto', microscope: 'Microscopio',
  stroller: 'Carrozzina', smile: 'Sorriso',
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

const style: Record<StyleId, string> = {
  modern: 'moderno', classic: 'classico', elegant: 'elegante', playful: 'giocoso', technical: 'tecnico', handmade: 'artigianale',
};

const describe = {
  tab: 'Descrivi il tuo logo',
  drawTab: 'Disegna',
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
  submit: 'Proponi 8 loghi',
  more: 'Altre proposte',
  like: 'Più simili a questa',
  likeOf: 'Più simili alla proposta {n}',
  likeTitle: 'Variazioni sul logo scelto',
  backToAll: 'Torna alle proposte',
  empty: 'Descrivi il logo e premi «Proponi 8 loghi». Bastano anche il nome e il settore.',
  results: 'Proposte',
  /** Read out for each: number, symbol or letters, shape, colours. */
  option: 'Proposta {n}: {figure}, {shape}, {ground} e {ink}. Apri per modificarla.',
  letters: 'scritta {text}',
  shown: '{count} proposte, pagina {page}',
  understood: 'Ho capito:',
  remove: 'Togli: {wish}',
  refused: 'non {wish}',
  nothing: 'Nel testo non ho trovato una figura da disegnare: ho usato i simboli del settore.',
  nearest: 'Non ho un disegno per: {word}. Al suo posto: {symbols}.',
  unused: 'Parole che non ho saputo usare: {words}.',
  brands: 'Non imito i marchi di altri: {words}.',
  avoided: 'Ho scartato proposte che ricordavano {marks}.',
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
  ownColour: 'Colore preso da un’immagine: {colour}',
  shape, layout, face, group, symbol, colour, style, describe,
};
