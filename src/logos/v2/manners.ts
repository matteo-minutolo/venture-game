/**
 * Manners: the ways signs of a trade usually look, each a recipe of style, layout, ground, lettering, colours and kind of
 * subject. They describe habits that many share, never the mark of one; what is drawn is always ours. See `born.ts` before
 * changing any of them once a version has been published.
 */
import { plain } from '../italian';
import type { StyleId } from './catalogue';
import type { Hand, Layout } from './layouts';

export const COLOURS: Record<string, string> = {
  blue: '#2f6fed', sky: '#4aaef2', navy: '#24468f', teal: '#1aa39a', aqua: '#45cdc0', green: '#35a85a', lime: '#a3cf3f', forest: '#2c7a4e', olive: '#94993a', yellow: '#f5c33b', gold: '#dba53a',
  orange: '#f28433', rust: '#c9562c', red: '#e2433f', wine: '#a8324f', coral: '#fb7566', pink: '#ee7fa8', magenta: '#d23f8d', violet: '#7c57d6', plum: '#93509a', brown: '#a56a3c', sand: '#dcc08c', silver: '#c3ced6', white: '#f2f2ee',
};

export interface Manner {
  id: string;
  styles: readonly (readonly [StyleId, number])[];
  layouts: readonly (readonly [Layout, number])[];
  /** What it draws, or null where letters are enough. */
  subjects: readonly string[] | null;
  /** Those alone: elsewhere the subjects of the sector come in between, or lists would repeat themselves. */
  strict?: boolean;
  /** Grounds, for the layouts that have one; without them, those of the style. */
  shapes: readonly string[];
  /** Without them, those of the style. */
  faces: readonly string[];
  colours: readonly string[];
  hand?: Hand;
  /** The colour of the name, where it stands alone. */
  ink?: 'main' | 'light' | 'metal';
}

const list = (text = '') => text.split(' ').filter((w) => w !== '');
const weighed = <T extends string>(text: string) => list(text).map((w): [T, number] => { const [id = '', weight = '1'] = w.split(':'); return [id as T, Number(weight)]; });
interface Recipe { styles: string; layouts: string; colours: string; subjects?: string; shapes?: string; faces?: string; hand?: Hand; ink?: Manner['ink']; strict?: boolean }

const RECIPES: Record<string, Recipe> = {
  // Cars
  scudo: { strict: true, styles: 'araldico:3 negativo:2 geometrico:2', layouts: 'badge:4 badgeName:1.6', shapes: 'scudo scudoFrancese scudoOvale', subjects: 'horse bull lion eagle wolf deer bear swallow star wheel crown elephant fox owl bee tree', colours: 'red yellow gold navy silver forest wine orange violet sky', faces: 'romano grottesco' },
  emblema: { styles: 'negativo:3 geometrico:2 linea:1', layouts: 'badge:3 badgeName:3', shapes: 'anelli cerchioAperto disco morbido', subjects: 'wheel piston star mark gauge comet orbit bolt horse car mountain flag gear eagle rocket', colours: 'silver navy blue red white sky orange', faces: 'grottesco stretto', hand: { spacing: 20 } },
  corsa: { styles: 'mascotte', layouts: 'wordmark:3 plate:1.5', shapes: 'barra', faces: 'corsa', colours: 'red silver yellow orange blue white', hand: {} },
  // Fashion and luxury
  intreccio: { styles: 'monogramma', layouts: 'monogram', subjects: '', faces: 'nastro romano didone', colours: 'gold white silver sand pink wine' },
  sartoria: { styles: 'monogramma', layouts: 'wordmark', faces: 'didone romano filo', colours: 'white sand gold silver pink', ink: 'light', hand: { spacing: 26 } },
  atletico: { styles: 'negativo:4 geometrico:1', layouts: 'side:2 stack:3 mark:1', subjects: 'horse deer comet star mark waves mountain leaf bolt crown butterfly sneaker tshirt', faces: 'massiccio corsa', colours: 'white red coral teal navy yellow silver' },
  // Shops
  insegna: { styles: 'scritta', layouts: 'wordmark', faces: 'massiccio tondo corsa egizio', colours: 'red orange yellow green blue lime teal magenta' },
  cartello: { styles: 'scritta', layouts: 'plate', shapes: 'barra pillola morbido quadrato disco', faces: 'massiccio tondo grottesco corsa', colours: 'red yellow blue green orange teal magenta' },
  reparto: { styles: 'negativo:2 geometrico:3', layouts: 'side:3 stack:2 badgeName:2', subjects: 'cart tag parcel storefront gift handbag percent house leaf apple cup star sun broom ladybird mark', faces: 'massiccio tondo', colours: 'red orange yellow green lime blue teal' },
  // Software
  icona: { styles: 'sfumato', layouts: 'badge:5 mark:1.5 stack:1.5', shapes: 'piastrella piastrella ciottolo velo', subjects: 'brackets network chip pixels cloud globe orbit phone mark chain bulb planet bolt speech antenna gamepad battery eye camera comet bridge', colours: 'blue sky teal aqua violet magenta coral orange green lime yellow' },
  minuscolo: { styles: 'geometrico:3 negativo:3', layouts: 'side:4 stack:2', subjects: 'mark cube pixels cloud brackets chip bolt bulb stairs gem comet bubbles toggles rocket puzzle leaf aperture', faces: 'tondo medio', hand: { lower: true }, colours: 'blue sky teal violet coral orange green white magenta' },
  parola: { styles: 'geometrico:2 sfumato:1', layouts: 'wordmark', faces: 'tondo medio', hand: { lower: true }, colours: 'blue sky teal aqua violet magenta coral orange green' },
  // Money
  sobrio: { styles: 'negativo', layouts: 'wordmark:3 plate:1', shapes: 'quadrato barra', faces: 'grottesco romano didone medio', colours: 'navy blue teal forest silver white wine gold', hand: { spacing: 6 } },
  segno: { styles: 'negativo:4 geometrico:2 linea:2', layouts: 'side:5 stack:2', subjects: 'mark cube columns bridge stairs trend barsRising towers balance gem orbit leaf tree star shieldCheck compass waves network', faces: 'grottesco medio romano', colours: 'navy blue teal forest silver sky wine gold rust', hand: { title: true } },
  istituto: { strict: true, styles: 'incisione:3 araldico:3 deco:1', layouts: 'stack:4 crest:1.5 badge:2 label:1', subjects: 'lion columns eagle castle laurel owl bridge towers vault key ship lighthouse balance anchor tree bee crown horse', faces: 'romano didone', colours: 'gold navy forest wine silver white' },
  // Laboratories and care
  molecola: { styles: 'sfumato:4 geometrico:3', layouts: 'side:3 stack:3 mark:1.5', subjects: 'helix molecule flask cell sprout leaf drop orbit petals bubbles capsule tube network mark waves flame lotus eye heart', faces: 'medio tondo filo', hand: { title: true }, colours: 'teal aqua green sky blue violet magenta coral lime' },
  provetta: { styles: 'linea:3 negativo:3', layouts: 'stack:3 badge:2 side:1', subjects: 'flask molecule helix microscope tube drop leaf syringe capsule cell pulse orbit butterfly', faces: 'filo medio', colours: 'teal aqua green sky violet white' },
  farmaco: { styles: 'geometrico', layouts: 'wordmark:3 plate:3', shapes: 'pillola pillola morbido', faces: 'tondo medio', hand: { lower: true }, colours: 'blue sky teal green aqua coral orange violet' },
  cura: { styles: 'geometrico:3 negativo:2 sfumato:3', layouts: 'badge:3 stack:3 badgeName:2 side:1', shapes: 'disco velo ciottolo', subjects: 'heart pulse hands openHand person people leaf sun drop tooth stethoscope smile lotus petals eye paw apple butterfly sprout footprint shamrock', faces: 'tondo medio', colours: 'sky teal aqua green coral pink blue orange lime' },
  // Energy and industry
  raggiante: { styles: 'geometrico:3 sfumato:4 negativo:2', layouts: 'stack:3 badge:3 mark:1.5 side:2', shapes: 'disco velo ciottolo', subjects: 'sun flame leaf bolt drop turbine waves sprout solarPanel horizon petals globe mountain hills orbit bulb windmill comet cloud', faces: 'tondo grottesco medio', colours: 'yellow orange green lime teal sky blue red coral' },
  centrale: { styles: 'scritta', layouts: 'wordmark:2 plate:3', shapes: 'barra morbido quadrato', faces: 'massiccio corsa grottesco', colours: 'yellow orange red blue green teal' },
  blocco: { styles: 'isometrico', layouts: 'wordmark:3 plate:2', shapes: 'barra quadrato', faces: 'grottesco tecnico massiccio stretto', colours: 'blue red orange navy yellow teal silver green' },
  officina: { styles: 'negativo:3 geometrico:3', layouts: 'badge:2 side:3 stack:2 badgeName:2', shapes: 'esagono disco quadrato', subjects: 'gear wrench factory anvil robotArm dividers saw hammer piston mark cube bridge crane bolt magnet tap gauge columns towers star chip screwdriver', faces: 'grottesco massiccio', colours: 'orange yellow navy blue rust red teal silver green' },
  // Food
  etichetta: { styles: 'vintage:4 incisione:3', layouts: 'seal:3 label:4 banner:2 lozenge:2 stack:1', subjects: 'wheat grapes olive loaf cheese citrus cherries wine cup pot honey carrot pizza lemon tomato cow bee pig sheep rooster fish strawberry chilli coffeeBean beer mushroom windmill hills acorn crab egg', faces: 'egizio romano stretto', colours: 'rust red wine gold olive forest green brown navy' },
  confezione: { styles: 'mascotte', layouts: 'plate:4 wordmark:2', shapes: 'pillola pillola barra disco smerlo', faces: 'massiccio tondo corsa', colours: 'red yellow orange green blue brown magenta' },
  allegria: { strict: true, styles: 'mascotte', layouts: 'stack:4 badge:3 mark:1', subjects: 'cow bee pig sheep rooster duck crab octopus bear fox dog cat rabbit cup iceCream pizza burger tomato carrot lemon cheese robot rocket owl penguin', faces: 'massiccio corsa tondo', colours: 'red yellow orange green blue sky magenta coral' },
  dispensa: { styles: 'intaglio', layouts: 'stack:4 badge:3 badgeName:2', subjects: 'wheat grapes olive loaf cheese citrus cherries honey carrot lemon tomato cow pig sheep rooster fish apple chilli mushroom beer sunflower', faces: 'intaglio massiccio', colours: 'rust green forest gold wine olive orange' },
  // Media
  testata: { styles: 'negativo', layouts: 'plate:4 wordmark:2', shapes: 'quadrato barra morbido disco', faces: 'massiccio grottesco stretto', colours: 'red white blue magenta yellow violet orange aqua' },
  canale: { styles: 'geometrico:3 negativo:4 sfumato:2', layouts: 'badge:3 mark:3 side:2 stack:1', shapes: 'disco morbido velo piastrella', subjects: 'playBars film microphone soundwave notes megaphone book aperture speech antenna clapper camera eye star palette pencil headphones mask comet bubbles gamepad mark', faces: 'massiccio grottesco tondo', colours: 'magenta violet coral red yellow sky blue orange aqua lime' },
  gioco: { strict: true, styles: 'scritta', layouts: 'word', subjects: 'playBars film notes aperture speech camera star dice flag clock cup orbit gear mountain pencil headphones', colours: 'magenta violet coral red yellow sky orange' },
  // Buildings and transport
  profilo: { styles: 'linea:3 deco:4 negativo:3', layouts: 'stack:4 badge:2 side:2', subjects: 'house towers crane keyhole bridge stairs roof columns castle tree mountain pine hills cube belltower', faces: 'deco filo grottesco', colours: 'gold navy sand teal silver white forest rust' },
  residenza: { styles: 'monogramma:2 deco:2', layouts: 'wordmark:2 monogram:2', faces: 'romano deco filo didone', colours: 'gold sand white silver teal navy', ink: 'light', hand: { spacing: 22 } },
  corriere: { styles: 'mascotte', layouts: 'plate:3 wordmark:3', shapes: 'barra', faces: 'corsa massiccio', colours: 'red yellow orange blue green navy violet' },
  rotta: { styles: 'negativo:4 geometrico:4 linea:1.5 sfumato:1', layouts: 'side:4 stack:2 badge:2 mark:1', shapes: 'disco esagono morbido', subjects: 'paperPlane route comet globe compass airplane anchor truck containers exchange star flag waves wheel parcel bridge sailboat mark', faces: 'corsa grottesco massiccio', colours: 'navy blue sky red orange yellow teal silver green' },
  // Travel
  cartolina: { styles: 'geometrico:3 sfumato:4 vintage:2', layouts: 'badge:4 stack:3 badgeName:2 mark:1', shapes: 'disco velo ciottolo portale smerlo', subjects: 'sun palm mountain waves horizon bigWave sailboat hills volcano pine lighthouse moon river airplane shell dolphin balloon tent turtle', faces: 'tondo medio', colours: 'sky teal aqua coral orange yellow blue pink' },
  villeggiatura: { styles: 'linea', layouts: 'stack:4 badge:2 side:1', subjects: 'sailboat mountain moon olive', faces: 'filo medio deco', colours: 'sand aqua sky coral gold white teal pink' },
  albergo: { strict: true, styles: 'araldico:3 incisione:2 monogramma:4', layouts: 'crest:4 stack:2 monogram:4', subjects: 'lion key crown horse swallow tree castle anchor deer', faces: 'romano didone', colours: 'gold wine navy forest silver sand' },
};

export const MANNERS: Readonly<Record<string, Manner>> = Object.fromEntries(Object.entries(RECIPES).map(([id, r]): [string, Manner] => [id, {
  id, styles: weighed<StyleId>(r.styles), layouts: weighed<Layout>(r.layouts), subjects: r.subjects === undefined || r.subjects === '' ? null : list(r.subjects), shapes: list(r.shapes), faces: list(r.faces),
  colours: list(r.colours).map((c) => COLOURS[c]!), ...(r.hand === undefined ? {} : { hand: r.hand }), ...(r.ink === undefined ? {} : { ink: r.ink }), ...(r.strict === true ? { strict: true } : {}),
}]));

/** What follows "da", "come", "stile", "tipo" to name a manner; the first of its manners the most. */
const SAID: [words: string, manners: string][] = [
  ['auto sportiva, auto sportive, macchina sportiva, macchine sportive, auto da corsa, auto di lusso, fuoriserie, supercar, scuderia', 'scudo emblema corsa'],
  ['casa automobilistica, case automobilistiche, auto, automobile, automobili, macchina, moto', 'emblema scudo corsa'],
  ['casa di moda, case di moda, alta moda, moda, maison, stilista, marchio di lusso, marchi di lusso, lusso, gioielleria, profumo, profumeria, boutique, sartoria', 'intreccio sartoria'],
  ['abbigliamento sportivo, marca sportiva, marchio sportivo, scarpe da ginnastica', 'atletico'],
  ['supermercato, supermercati, ipermercato, discount, grande magazzino, grandi magazzini, catena di negozi, grande distribuzione', 'insegna cartello reparto'],
  ['app, applicazione, applicazioni, telefonino, social, social network', 'icona parola'],
  ['software, startup, start-up, azienda tecnologica, sito internet', 'minuscolo icona parola'],
  ['banca, banche, finanza, finanziaria, assicurazione, assicurazioni, consulenza, societa di consulenza, studio legale, fondo di investimento', 'segno sobrio istituto'],
  ['banca antica, vecchia banca, banca privata, notaio, universita', 'istituto'],
  ['farmacia, farmaco, medicina, medicinale, casa farmaceutica', 'farmaco cura'], ['ospedale, clinica, studio medico, dentista', 'cura farmaco'],
  ['laboratorio, biotecnologie, cosmetico, cosmetici', 'molecola provetta'],
  ['compagnia elettrica, energia, energia pulita, energie rinnovabili', 'raggiante centrale'], ['distributore di benzina, compagnia petrolifera, petrolio', 'centrale raggiante'],
  ['officina, fabbrica, ferramenta, meccanico', 'officina blocco'], ['industria, industria pesante, acciaieria, multinazionale, impresa edile, cantiere', 'blocco officina'],
  ['vecchia etichetta, bottiglia di vino, vino, cantina, birra, birrificio, birra artigianale, conserve, drogheria, vecchia drogheria, osteria, trattoria, pasta', 'etichetta dispensa'],
  ['merendina, merendine, patatine, bibita, bibite, caramelle, dolciumi, fast food', 'confezione allegria'], ['fattoria, contadino, prodotto biologico, mercato contadino', 'dispensa etichetta'],
  ['squadra, squadra sportiva, squadra di calcio, squadra di basket, squadra di pallacanestro, cereali, giocattolo, giocattoli', 'allegria'],
  ['giornale, rivista, casa editrice, telegiornale', 'testata'], ['canale televisivo, televisione, radio, casa discografica, casa di produzione', 'canale testata gioco'],
  ['agenzia immobiliare, immobiliare, studio di architettura, architetto', 'profilo residenza'], ['residenza di lusso, villa di lusso', 'residenza profilo'],
  ['corriere, corrieri, spedizioniere, autotrasporti, camion', 'corriere rotta'], ['compagnia aerea, compagnie aeree, compagnia di navigazione, trasporti, ferrovia', 'rotta corriere'],
  ['agenzia di viaggi, viaggi, cartolina, villaggio vacanze', 'cartolina villeggiatura'], ['stabilimento balneare, centro benessere, spa', 'villeggiatura cartolina'], ['albergo, albergo di lusso, hotel, hotel di lusso, grand hotel, castello', 'albergo residenza'],
];
export const MANNERS_SAID: ReadonlyMap<string, readonly string[]> = new Map(SAID.flatMap(([words, manners]) => words.split(', ').map((w): [string, string[]] => [plain(w), list(manners)])));
