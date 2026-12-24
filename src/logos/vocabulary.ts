/** What words of a description mean for the look of a logo, besides the symbols they call for (see `symbolTags`). */
import type { Mood, SwatchId } from './colours';

import type { SymbolId } from './symbols';
import type { FaceId, LayoutId, ShapeId } from './types';

const list = <T extends string>(words: string) => words.split(' ').filter(Boolean) as T[];

export const STYLE_IDS = ['modern', 'classic', 'elegant', 'playful', 'technical', 'handmade'] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export interface Style {
  shapes: ShapeId[];
  faces: FaceId[];
  moods: Mood[];
  words: string;
}

export const STYLES: Record<StyleId, Style> = {
  modern: {
    shapes: list('none squircle rounded circle corner leaf splitSquare splitCircle'), faces: list('linear fine rounded technical'),
    moods: list('cool vivid deep pale'),
    words: 'moderno, contemporaneo, minimale, minimal, minimalista, essenziale, pulito, semplice, attuale, fresco, giovane, innovativo, lineare, smart',
  },
  classic: {
    shapes: list('badge crest shield plaque seal arch circle'), faces: list('serif slab condensed'), moods: list('deep earth luxe'),
    words: 'classico, tradizionale, antico, storico, vintage, retrò, d epoca, istituzionale, autorevole, senza tempo, vecchio stile, solenne, anni cinquanta',
  },
  elegant: {
    shapes: list('none ring plaque badge square frame arch'), faces: list('fine serif'), moods: list('luxe deep pale'),
    words: 'elegante, raffinato, sobrio, lussuoso, di lusso, lusso, chic, esclusivo, sofisticato, discreto, signorile, prestigioso, di classe, pregiato, serio, rispettoso, solenne, autorevole, formale',
  },
  playful: {
    shapes: list('circle squircle seal leaf rounded splitCircle none'), faces: list('rounded heavy'), moods: list('vivid warm fresh pale'),
    words: 'giocoso, allegro, divertente, simpatico, spiritoso, buffo, infantile, vivace, gioioso, per bambini, colorato, coloratissimo, scherzoso, tenero, carino',
  },
  technical: {
    shapes: list('hexagon octagon square frame diamond corner splitSquare'), faces: list('technical condensed slanted'), moods: list('deep cool'),
    words: 'tecnico, tecnologico, futuristico, industriale, preciso, robusto, geometrico, digitale, hi-tech, high tech, rigoroso, dinamico, sportivo, aggressivo, solido, grintoso',
  },
  handmade: {
    shapes: list('seal badge pennant arch plaque leaf circle'), faces: list('slab serif rounded'), moods: list('earth fresh warm'),
    words: 'artigianale, artigiano, rustico, fatto a mano, genuino, casereccio, naturale, nostrano, contadino, a mano, di una volta, come una volta, autentico, familiare, organico',
  },
};

export interface ColourWord {
  /** In order of likeness. */
  want: SwatchId[];
  /** What is kept out when it is refused. */
  ban: SwatchId[];
}

const colour = (want: string, alsoBan = ''): ColourWord => ({ want: list(want), ban: [...list<SwatchId>(want), ...list<SwatchId>(alsoBan)] });

/** Words, separated by commas, and the colours they name. */
export const COLOURS: Record<string, ColourWord> = {
  'rosso, scarlatto, carminio, vermiglio': colour('red', 'burgundy rust coral'),
  'blu, bluette, cobalto': colour('royal navy', 'sky'),
  'blu notte, blu scuro, blu navy': colour('navy'),
  'azzurro, celeste, blu chiaro, turchino, carta da zucchero': colour('sky', 'ice'),
  'verde': colour('green forest', 'lime olive sage mint teal'),
  'verde scuro, verde bosco, verde bottiglia, smeraldo': colour('forest'),
  'verde chiaro, verde lime, lime, pistacchio': colour('lime', 'mint'),
  'verde oliva, verde militare, kaki': colour('olive'),
  'verde salvia': colour('sage'),
  'menta, verde menta': colour('mint'),
  'verde acqua, acquamarina, tiffany': colour('aqua', 'mint'),
  'turchese, ottanio': colour('teal aqua'),
  'petrolio': colour('petrol', 'teal'),
  'giallo, limone': colour('yellow', 'gold ochre'),
  'oro, dorato': colour('gold', 'ochre'),
  'ocra, senape': colour('ochre', 'gold'),
  'arancione, arancio': colour('orange', 'peach rust'),
  'pesca, albicocca, salmone': colour('peach', 'coral'),
  'mattone, ruggine, terracotta, ramato, rame': colour('rust'),
  'corallo': colour('coral'),
  'bordeaux, bordo, vinaccia, granata, amaranto, porpora': colour('burgundy'),
  'rosa, rosato, rosa antico, cipria': colour('blush', 'coral magenta'),
  'fucsia, magenta': colour('magenta'),
  'viola, violetto': colour('violet plum', 'lilac'),
  'lilla, glicine, lavanda': colour('lilac'),
  'prugna, melanzana': colour('plum'),
  'marrone, castano, cioccolato, caffe scuro': colour('brown cocoa', 'tan'),
  'cuoio, nocciola, cammello': colour('tan', 'sand'),
  'beige, sabbia, crema, ecru': colour('sand ivory'),
  'avorio, panna': colour('ivory'),
  'bianco': colour('white', 'ivory'),
  'nero': colour('black'),
  'grigio, antracite, grafite': colour('graphite silver'),
  'argento, argentato': colour('silver'),
};

/** Words for a whole range of colours. */
export const MOODS: Record<string, Mood[]> = {
  'pastello, tenue, tenui, delicato, chiaro, luminoso, soffuso': ['pale'],
  'scuro, cupo, notturno, intenso, dark, gotico': ['deep'],
  'acceso, vivace, brillante, colorato, coloratissimo, sgargiante, fluo, forte, multicolore': ['vivid'],
  'caldo, solare, accogliente': ['warm'],
  'freddo, fresco': ['cool'],
  'colori della terra, toni della terra, naturale, autunnale, rustico': ['earth'],
  'ecologico, primaverile': ['fresh'],
  'prezioso, lussuoso': ['luxe'],
};

export const SHAPES_SAID: Record<string, ShapeId[]> = {
  'cerchio, rotondo, tondo, circolare, circolo': ['circle', 'splitCircle', 'badge', 'ring'],
  'quadrato, quadro': ['square', 'rounded', 'squircle', 'splitSquare'],
  'scudo': ['shield', 'crest'],
  'stemma, blasone, araldico, gonfalone': ['crest', 'shield', 'pennant'],
  'esagono, esagonale': ['hexagon'],
  'ottagono, ottagonale': ['octagon'],
  'rombo, romboidale, losanga': ['diamond'],
  'sigillo, bollino, timbro, francobollo, coccarda': ['seal', 'badge'],
  'targa, etichetta': ['plaque'],
  'distintivo, badge': ['badge'],
  'stendardo, vessillo, gagliardetto': ['pennant'],
  'cornice, riquadro, bordo': ['frame', 'ring'],
  'senza sfondo, senza bordo, senza forma': ['none'],
};

export type Showing = 'symbol' | 'initials' | 'name' | 'lettersOnly';

export const SHOWN: Record<string, Showing> = {
  'solo simbolo, soltanto simbolo, senza scritta, senza scritte, senza testo, senza nome, senza lettere, senza parole, niente scritte, niente testo, nessuna scritta, no scritte, senza iniziali': 'symbol',
  'iniziale, iniziali, monogramma, sigla, lettera iniziale': 'initials',
  'solo iniziali, solo iniziale, solo lettere, solo sigla, solo monogramma, soltanto iniziali': 'initials',
  'nome intero, nome completo, per esteso, scritta, nome in evidenza, con nome, logotipo, nome scritto': 'name',
  'solo scritta, solo nome, solo testo, senza simbolo, senza simboli, senza disegni, senza disegno, senza immagini, senza figure, niente simboli, niente disegni': 'lettersOnly',
};
/** Of the ones above, those that also refuse the symbol. */
export const LETTERS_ALONE = /^sol/;

export const LAYOUTS_OF: Record<Showing, LayoutId[]> = {
  symbol: ['symbol'], initials: ['letters', 'above', 'beside', 'backdrop'], name: ['above', 'band', 'letters'], lettersOnly: ['letters'],
};

/** Things there is no drawing of, and the nearest there are. */
const NEAREST_BY_SYMBOL: [string, SymbolId[]][] = [
  ['lupo, sciacallo, iena, husky', ['fox', 'dog']], ['tigre, leopardo, pantera, puma, giaguaro, ghepardo, lince', ['cat', 'lion']],
  ['panda, koala, orso polare, castoro, marmotta, tasso, procione', ['bear']], ['drago, dragone', ['snake', 'flame']], ['fenice', ['flame', 'swallow']],
  ['dinosauro, coccodrillo, alligatore, lucertola, geco, iguana, camaleonte', ['turtle', 'snake']], ['giraffa, antilope, gazzella, camoscio, stambecco', ['deer']],
  ['zebra, asino, asinello, mulo, cammello, dromedario, unicorno, pegaso, centauro', ['horse']], ['capra, capretta, ariete, lama', ['sheep', 'deer']],
  ['scoiattolo, criceto, ghiro', ['acorn', 'rabbit']], ['riccio, porcospino, topo, topolino, talpa, castorino', ['rabbit', 'bear']],
  ['pipistrello', ['moon', 'swallow']], ['aquila, falco, gabbiano, poiana, condor, avvoltoio, angelo', ['swallow', 'bird']],
  ['pavone, pappagallo, colomba, piccione, struzzo, corvo, picchio, fenicottero, airone, colibri, merlo, usignolo, cicogna, tucano', ['bird', 'swallow']],
  ['cigno', ['duck']], ['tacchino, fagiano, quaglia', ['rooster']], ['squalo, orca, foca, tricheco, sirena', ['dolphin', 'whale']],
  ['cavalluccio marino, stella marina, medusa, corallo marino, riccio di mare', ['shell', 'octopus']], ['calamaro, seppia, totano', ['octopus']],
  ['aragosta, gambero, astice, scampo, gamberetto, scorpione', ['crab']], ['vongola, cozza, ostrica', ['shell']],
  ['formica, scarabeo, grillo, cicala, cavalletta, ragno, mosca, zanzara', ['ladybird', 'bee']], ['libellula, falena, fata', ['butterfly']],
  ['ippopotamo, rinoceronte, bisonte, cinghiale', ['elephant', 'bull']], ['girasole', ['rosette', 'sun']],
  ['orchidea, papavero, garofano, peonia, iris, ciclamino, narciso, mimosa, giglio, gelsomino, ortensia', ['tulip', 'rose', 'rosette']],
  ['bambu, edera, felce, basilico, rosmarino, aloe, luppolo, canapa', ['leaf', 'sprout']], ['pera, melograno, cachi, prugna secca', ['apple']],
  ['banana, mango, avocado, kiwi, cocco, noce di cocco', ['pineapple', 'lemon']], ['anguria, melone', ['citrus']], ['lampone, mirtillo, mora', ['strawberry', 'grapes']],
  ['zucca, patata, cipolla, aglio, cavolo, insalata, zucchina, asparago, carciofo, broccolo, peperone', ['carrot', 'tomato']],
  ['noce, nocciola, castagna, mandorla, pistacchi', ['acorn']], ['cannolo, panettone, pandoro, bigne, torrone, biscotto, ciambella, caramella, cioccolatino', ['cupcake']],
  ['violino, mandolino, basso, ukulele, arpa, violoncello, contrabbasso', ['guitar', 'notes']], ['tromba, sassofono, tamburo, batteria musicale, flauto, fisarmonica, clarinetto', ['notes', 'piano']],
  ['elicottero, drone, aliante, paracadute', ['airplane']], ['mongolfiera, dirigibile', ['balloon']], ['ambulanza', ['pulse', 'bus']], ['motoscafo, canoa, kayak, gondola, zattera, sottomarino', ['sailboat', 'ship']],
  ['escavatore, ruspa, betoniera, muletto, mietitrebbia', ['tractor', 'crane']], ['trapano, pinza, tenaglia, pialla, cazzuola, ascia, piccone', ['screwdriver', 'hammer', 'wrench']],
  ['racchetta, tennis, golf, padel, rugby, pallavolo, boxe, karate, scherma', ['trophy', 'medal']], ['sci, snowboard, slitta, pattino', ['snowflake', 'mountains']],
  ['cervello', ['bulb', 'network']], ['occhio, occhi', ['glasses', 'aperture']], ['polmone, osso, scheletro, stomaco, rene, fegato', ['stethoscope', 'pulse']], ['orecchio', ['headphones', 'soundwave']],
  ['bocca, labbra, labbro, rossetto', ['smile', 'brush']], ['croce', ['plaster', 'stethoscope']],
  ['stivale, sandalo, pantofola, ciabatta', ['heel', 'sneaker']], ['collana, orecchino, bracciale, collier', ['jewel', 'gem']], ['pantalone, jeans, calzino, cappotto, giacca, felpa, costume da bagno', ['tshirt', 'hanger']],
  ['tavolo, sedia, sgabello, scrivania, armadio, tenda di casa', ['armchair', 'lamp']], ['porta, portone, cancello', ['arches', 'keyhole']], ['lavatrice', ['bubbles', 'tshirt']], ['frigorifero', ['snowflake']],
  ['teschio, scheletro umano, fantasma, diavolo, pagliaccio, clown', ['mask']], ['pugno, dito', ['openHand', 'hands']], ['chiodo', ['hammer', 'nut']], ['matterello, mestolo, frusta da cucina', ['chefHat', 'pot']],
  ['spada, elmo, guerriero, gladiatore, samurai, soldato', ['shieldCheck', 'laurel']], ['pirata, tesoro dei pirati', ['ship', 'anchor']], ['mago, strega, folletto, elfo', ['star', 'moon']],
  ['piramide, faraone', ['mountains', 'tangram']], ['nido', ['bird', 'egg']], ['arcobaleno', ['arches', 'cloud']], ['tornado, uragano', ['spiral', 'rain']], ['deserto', ['cactus', 'hills']],
  ['cascata', ['river', 'drop']], ['isola', ['palm', 'bigWave']], ['bambola, trenino, orsacchiotti', ['puzzle', 'balloon']], ['re, regina', ['crown']], ['altalena, scivolo', ['balloon', 'pinwheel']],
  ['televisione, televisore, proiettore', ['film', 'laptop']], ['vaso, anfora, ceramiche', ['tulip', 'pot']], ['infinito', ['halves', 'chain']],
  ['stampante', ['halftone', 'palette']], ['telecamera, videocamera', ['camera', 'film']], ['cestino dei rifiuti, bidone, rifiuto', ['exchange', 'leaf']],
];

/** Trades and ideas that go with several symbols, where that is easier to say from their side. Strongest first. */
const IDEAS_BY_SYMBOL: [string, SymbolId[]][] = [
  ['tatuaggio, tatuatore, tattoo, piercing', ['brush', 'rose', 'needle', 'mask']], ['funebre, funerario, onoranze funebri, pompe funebri, cimitero, lutto', ['candle', 'pine', 'laurel', 'lotus']],
  ['commercialista, ragioniere, tributario, contabile, revisore, busta paga, paghe', ['barsRising', 'percent', 'balance', 'columns']],
  ['vetro, vetraio, vetreria, cristalleria, soffiatore', ['bottle', 'perfume', 'lamp', 'roof']], ['ceramista, terracotta, porcellana, stoviglia', ['pot', 'cup', 'bricks']],
  ['inchiesta, giornalismo, quotidiano, redazione, blog, blogger, reporter, magazine', ['book', 'megaphone', 'pencil', 'speech']], ['stampa digitale, copisteria, volantino, stampare', ['halftone', 'palette', 'pencil']],
  ['web agency, seo, social media, influencer, pubblicitario, branding, brand', ['megaphone', 'bulb', 'speech', 'trend']], ['tuning, elettrauto, carrozziere, rally, drift, autosalone, garage, autorimessa', ['car', 'gauge', 'wrench', 'wheel']],
  ['spurgo, fognatura, disinfestazione, sanificazione', ['drop', 'shieldCheck', 'broom']], ['spazzacamino, canna fumaria', ['flame', 'broom', 'house']], ['unghia, unghie, manicure, nail, ciglia, onicotecnica, centro estetico', ['brush', 'openHand', 'rosette', 'perfume']],
  ['dogana, doganale, spedizioniere', ['containers', 'ship', 'globe']], ['brodo, tortellino, lasagna, gnocco, raviolo, tortello, risotto, polenta, trattoria tipica', ['pot', 'cutlery', 'noodles', 'chefHat']],
  ['kebab, piadina, piadineria, arrosticino, tigella, friggitoria, rosticceria, fritto, tramezzino', ['burger', 'cutlery', 'flame']], ['kombucha, bibita analcolica, analcolico, limonata, succhi', ['bottle', 'lemon', 'citrus']],
  ['citronella, bergamotto, zenzero', ['lemon', 'leaf']], ['spezieria, erba aromatica, curry, zafferano', ['chilli', 'leaf', 'pot']], ['teleriscaldamento, termico, radiatore, termosifone', ['flame', 'house', 'factory']],
  ['idrogeno, biogas, biomassa, geotermia', ['leaf', 'flame', 'bolt', 'molecule']], ['nucleare, reattore, fusione', ['orbit', 'bolt', 'arcs']], ['petrolio, benzina, distributore, carburante', ['drop', 'flame', 'car']],
  ['antiquariato, antiquario, collezionismo, numismatica, asta, seconda mano', ['hourglass', 'armchair', 'coins', 'clock']], ['fumetteria, manga, modellismo, cosplay, gioco di ruolo', ['speech', 'dice', 'mask', 'gamepad']],
  ['coltelleria, coltellino, arrotino, armeria', ['scissors', 'cutlery', 'shieldCheck']], ['tabaccheria, sigaretta elettronica, svapo', ['leaf', 'storefront', 'cloud']], ['parco giochi, giostra, luna park, ludoteca, parco divertimenti', ['balloon', 'pinwheel', 'puzzle', 'smile']],
  ['logopedista, logopedia, psicologia, psicoterapia, terapeuta', ['speech', 'heart', 'puzzle', 'person']], ['disabile, disabilità, inclusione, terzo settore, ong, beneficenza, profugo', ['hands', 'people', 'heart']],
  ['ostetricia, ginecologia, ginecologo, maternità, gravidanza', ['stroller', 'heart', 'hands']], ['oncologia, tumore, cancro, chemioterapia, terapia genica', ['cell', 'helix', 'heart', 'microscope']], ['protesi, impianto dentale, ortopedico, ortopedia', ['footprint', 'tooth', 'plaster', 'gear']],
  ['sangue, plasma, emoteca, dialisi', ['drop', 'heart', 'tube']], ['cannabis, erba medica', ['leaf', 'flask']], ['serra, idroponica, idroponico, vertical farm, semente, concime, fertilizzante', ['sprout', 'leaf', 'drop']],
  ['satellite artificiale, gps, geolocalizzazione, tracciamento', ['pin', 'orbit', 'antenna']], ['notizia, meteo, previsione', ['cloud', 'sun', 'antenna']], ['big data, algoritmo, machine learning, neurale', ['network', 'halftone', 'chip']],
  ['realtà virtuale, metaverso, ologramma', ['cube', 'gamepad', 'pixels']], ['saldatore, saldatura, tornitore, tornio, fresatura, stampo, lamiera, metalmeccanico', ['gear', 'nut', 'anvil', 'robotArm']], ['imballatore, cartiera, cartone ondulato', ['parcel', 'factory']],
  ['ascensore, montacarichi, elevatore', ['towers', 'stairs']], ['marmo, marmista, pietra, cava', ['columns', 'bricks', 'mountains']], ['ponteggio, demolizione, movimento terra', ['crane', 'tractor', 'hammer']], ['giardino d inverno, piscine, sauna', ['waves', 'lotus', 'bubbles']],
  ['corriere espresso, ultimo miglio, espresso', ['truck', 'parcel', 'bolt', 'swallow']], ['gita, crociera fluviale, escursionismo, guida alpina', ['mountains', 'compass', 'river']], ['pellegrinaggio, cammino', ['footprint', 'shell', 'route']],
  ['discoteca, nightclub, cocktail bar, movida, dj set', ['moon', 'notes', 'bottle', 'headphones']], ['agritech, irrigazione di precisione', ['sprout', 'drop', 'tractor']], ['seta, velluto, lino, passamaneria', ['spool', 'needle', 'bow']],
  ['costume, bikini, intimo, lingerie, calza', ['hanger', 'butterfly', 'bow', 'dress']], ['pelliccia, cappotto, piumino', ['hanger', 'tshirt', 'fox']], ['fiducia, trasparenza, onestà, etico, lealtà', ['handshake', 'hands', 'shieldCheck']],
  ['potere, dominio, supremazia', ['lion', 'crown', 'castle']], ['libertà, indipendenza', ['swallow', 'bird', 'sailboat']], ['pace', ['bird', 'olive', 'lotus']], ['felicità, gioia', ['smile', 'sun', 'balloon']], ['velocità, rapidità, scattante', ['bolt', 'swallow', 'rocket', 'wheel']],
  ['eternità, infinito, eterno', ['spiral', 'pine', 'halves']], ['famiglie', ['people', 'house']], ['pedalò, bagnino', ['sailboat', 'umbrella']],
];

/** Names of others: their mark is not imitated. The symbols are the ones that would recall it, and are left out. */
const BRANDS_BY_SYMBOL: [string, SymbolId[]][] = [
  ['apple, iphone', ['apple']], ['ferrari, porsche, cavallino rampante', ['horse']], ['lamborghini, red bull, redbull', ['bull']], ['peugeot, generali, mgm', ['lion']],
  ['twitter', ['bird', 'swallow']], ['nike, adidas, reebok, fila, kappa, diadora, new balance, converse, asics', ['sneaker']], ['lacoste', ['snake']], ['puma, jaguar', ['cat']],
  ['shell', ['shell']], ['starbucks, lavazza, illy, nespresso', ['cup']], ['mcdonald, mcdonalds, mcdonald s, burger king, kfc', ['burger', 'arches']],
  ['rolex', ['crown']], ['playboy', ['rabbit']], ['wwf', ['bear']], ['firefox', ['fox']], ['youtube, netflix, sky', ['playBars', 'film']], ['instagram', ['camera']],
  ['whatsapp, messenger', ['speech', 'phone']], ['telegram', ['paperPlane']], ['spotify', ['soundwave', 'notes']], ['tiktok', ['notes']], ['google, facebook, amazon, microsoft, meta, ibm, intel, samsung, huawei, xiaomi, tesla, sony', []],
  ['mercedes, bmw, audi, volkswagen, fiat, opel, renault, citroen, toyota, ford, maserati, bugatti, ducati, piaggio, honda, yamaha', []], ['michelin, pirelli', ['wheel']],
  ['gucci, prada, versace, armani, valentino, dior, chanel, hermes, louis vuitton, fendi, bulgari, tiffany e co, zara, ikea, benetton, dolce e gabbana, moncler', []],
  ['barilla, ferrero, nutella, mulino bianco, buitoni, coca cola, cocacola, pepsi, nestle, danone, parmalat, galbani, algida', []], ['lego', ['puzzle']], ['nintendo, playstation, xbox', ['gamepad']],
  ['eni, enel, edison, esso, agip, tamoil', []], ['conad, coop, esselunga, carrefour, lidl, eurospin', []], ['mastercard, visa, paypal, unicredit, intesa sanpaolo, mediolanum', []],
  ['duolingo', ['owl']], ['airbnb, booking, trivago', []], ['dhl, fedex, ups, bartolini, poste italiane', []], ['disney, pixar, warner', ['castle']], ['bacardi', ['moon']], ['android', ['robotArm']],
  ['olimpiadi', ['medal']], ['croce rossa', ['plaster', 'petals']],
];

function byWord<T>(lists: Iterable<readonly [string, T]>): [string, T][] {
  return [...lists].flatMap(([words, value]) => words.split(', ').map((word): [string, T] => [word, value]));
}

export const NEAREST = byWord(NEAREST_BY_SYMBOL);
export const BRANDS = byWord(BRANDS_BY_SYMBOL);
export const IDEAS = byWord(IDEAS_BY_SYMBOL);
export const COLOUR_WORDS = byWord(Object.entries(COLOURS));
export const MOOD_WORDS = byWord(Object.entries(MOODS));
export const SHAPE_WORDS = byWord(Object.entries(SHAPES_SAID));
export const SHOWN_WORDS = byWord(Object.entries(SHOWN));
export const STYLE_WORDS = byWord(STYLE_IDS.map((id) => [STYLES[id].words, id] as const));

/** Refused, these keep out everything of their kind, not only what they name. */
export const KINDS = new Set(['animale', 'animali', 'insetto', 'insetti', 'fiore', 'fiori', 'frutta', 'astratto', 'astratti', 'geometrico', 'persona', 'persone', 'cibo']);
