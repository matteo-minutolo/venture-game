/** The subjects the styles draw, and how the words the program knows lead to them. */
import { DRAWINGS } from './drawings';

/** Every subject drawn in some style. */
export const SUBJECT_IDS: readonly string[] = [...new Set(Object.keys(DRAWINGS).map((id) => id.split('.')[0]!))];
const known = new Set(SUBJECT_IDS);
export const isSubject = (id: string) => known.has(id);

/**
 * Words are filed under the things of a larger list, older than the drawings. `=` is the same thing; without it, the
 * nearest there is, which the player is told about.
 */
const LEADS = `
brackets laptop mark|prompt laptop robot|network mark planet|pixels mark laptop|cube mark gem|orbit planet|chip robot laptop|toggles bolt gear
coins gem crown|barsRising towers mountain|vault key castle|columns balance castle|balance =balance|percent balance gem|splitCoin mark gem|trend rocket mountain|key =key|chain =mark
helix mark drop|molecule mark drop|flask drop leaf|cell mark drop|tube drop|sprout =leaf|pulse =heart|heart =heart|petals sunflower rose|stethoscope heart|capsule heart leaf|tooth heart star
bolt =bolt|sun =sun|turbine bolt sun|leaf =leaf|flame =flame|waves =waves|drop =drop|solarPanel sun bolt|pylon bolt
wheat =wheat|grapes =grapes|olive =olive|loaf =loaf|cheese =cheese|fish =fish|citrus lemon|cherries apple grapes|bottle =wine|pot chefHat flame|iceCream =iceCream|honey bee|carrot leaf chilli|cup =cup
needle rose butterfly|hanger butterfly crown|gem =gem|button star rose|crown =crown|scissors butterfly rose|dress butterfly rose|bow butterfly rose|heel butterfly gem|handbag gem butterfly|spool butterfly rose
wheel car gear|piston gear wrench|steeringWheel car|car =car|road car bridge|gauge car bolt|flag car star
gear =gear|nut wrench gear|wrench =wrench|factory =factory|anvil hammer tools|robotArm =robot|dividers tools house|saw gear tools
playBars star eye|film eye star|microphone bird star|soundwave waves bird|notes bird star|megaphone rooster star|book =book|aperture eye|speech robot bird|antenna robot planet|clapper star eye
house =house|towers =towers|bricks house castle|arches bridge castle|crane towers hammer|keyhole key house|bridge =bridge|stairs towers mark|roof =house
basket apple loaf|cart apple truck|tag star gem|parcel truck robot|storefront house laptop|barcode mark laptop|exchange truck mark
truck =truck|ship sailboat anchor|containers truck towers|paperPlane airplane|route bicycle truck|anchor =anchor|train truck bridge|globe planet|compass star sailboat
mountains =mountain|palm tree sun|suitcase airplane|cutlery chefHat pizza|bed moon house|umbrella sun waves|bell star rooster|tent flame mountain|sailboat =sailboat|pin bicycle house
lion =lion|cat =cat|dog =dog|fox =fox|bear =bear|rabbit cat fox|monkey bear dog|deer =deer|horse =horse|cow =cow|bull =bull|pig cow bear|sheep cow|elephant =elephant|paw dog cat
bird =bird|swallow =bird|owl =owl|rooster =rooster|duck bird penguin|penguin =penguin|bee =bee|butterfly =butterfly|ladybird bee butterfly|snail leaf|turtle whale fish|frog leaf fish|snake octopus fish
whale =whale|dolphin whale fish|octopus =octopus|crab octopus fish|shell waves fish
tree =tree|pine =tree|tulip rose sunflower|rose =rose|lotus rose sunflower|shamrock leaf|mushroom tree leaf|cactus tree sun|acorn tree leaf|laurel olive crown|apple =apple|lemon =lemon
strawberry apple grapes|pineapple lemon sun|chilli =chilli|tomato apple chilli|coffeeBean cup|croissant loaf|pizza =pizza|burger loaf pizza|cupcake iceCream loaf|beer =beer|egg rooster chefHat|noodles chefHat wheat
hills mountain sun|volcano mountain flame|lighthouse =lighthouse|castle =castle|belltower castle lighthouse|windmill wheat factory|cloud =cloud|rain =cloud|snowflake star mountain|moon =moon|star =star
comet star rocket|bigWave =waves|planet =planet|river waves bridge|footprint mountain|beehive bee|bulb bolt|clock moon sun|hourglass moon book|armchair house|lamp bolt moon|tap drop
paintRoller house hammer|brush butterfly rose|hammer =hammer|screwdriver tools|padlock key castle|shieldCheck castle lion|candle flame|broom leaf drop|bubbles drop waves|perfume rose drop|comb butterfly
glasses eye|jewel =gem|hat chefHat crown|tshirt butterfly star|sneaker horse bolt|rainUmbrella cloud
gamepad robot rocket|headphones robot waves|guitar bird star|piano star|football star|basketball star|dumbbell bear bull|trophy crown star|medal star crown|bicycle =bicycle|scooter bicycle car|bus truck
rocket =rocket|airplane =airplane|balloon cloud planet|gift star heart|puzzle mark|dice mark star|palette butterfly sun|pencil book|camera eye|mask fox lion|magnet mark bolt|plug bolt|battery bolt|phone laptop
laptop =laptop|envelope bird laptop|tractor truck wheat|person heart star|people heart bee|handshake heart balance|hands heart|openHand heart|gradCap owl book|chefHat =chefHat|syringe drop heart|plaster heart
microscope eye|stroller heart|smile sun heart|fold =mark|tangram =mark|arcs =mark|clover leaf mark|zigzag mountain mark|halves =mark|beams =mark|pillars towers mark|quarters =mark|pinwheel =mark
rosette sunflower rose|horizon =sun|spiral =mark|halftone =mark`;

export interface Lead { exact: boolean; to: string[] }

const leads = new Map<string, Lead>(LEADS.trim().split(/[|\n]/).filter((x) => x.trim() !== '').map((entry) => {
  const [from, ...to] = entry.trim().split(' ');
  return [from!, { exact: to[0]!.startsWith('='), to: to.map((id) => id.replace('=', '')).filter(isSubject) }];
}));
export const leadOf = (id: string): Lead => leads.get(id) ?? { exact: false, to: [] };
/** From things of the older list to subjects, the best first. */
export const subjectsFor = (ids: readonly string[]): string[] => [...new Set(ids.flatMap((id) => leadOf(id).to))];
export const LEAD_IDS: readonly string[] = [...leads.keys()];

/** Words for what the older list had no picture of. */
const NEW_WORDS: Record<string, string> = {
  wolf: 'lupo, lupetto, branco, husky', eagle: 'aquila, falco, poiana, condor, rapace', sunflower: 'girasole, fiore', eye: 'occhio, sguardo, pupilla, iride', robot: 'robot, androide, automa, robottino',
  wine: 'vino, calice, enoteca, bottiglia di vino, sommelier, spumante, prosecco', towers: 'grattacielo, torre, palazzo, condominio', tools: 'attrezzo, attrezzi, utensile, utensili, cassetta degli attrezzi',
  mark: 'segno astratto, simbolo astratto, intreccio, nodo', planet: 'saturno, pianeta', gear: 'rotella, ruota dentata', bolt: 'saetta, lampo', mountain: 'vetta, cima, alpi, dolomiti, appennino',
  castle: 'rocca, fortezza, torrione', book: 'libro, volume', heart: 'cuoricino', waves: 'onda, marea', wheat: 'spiga, grano, covone', rose: 'fiore', bird: 'uccello, uccellino, colibrì', owl: 'civetta, gufo', dog: 'cane, cagnolino', loaf: 'pagnotta, filone, baguette',
};
export const DIRECT_WORDS: [word: string, subject: string][] = Object.entries(NEW_WORDS).filter(([id]) => isSubject(id)).flatMap(([id, list]) => list.split(', ').map((word): [string, string] => [word, id]));

/** Things with no drawing, where the way through the older list would lead astray. */
export const NEAR_WORDS: [word: string, subjects: string[]][] = ([
  ['drago, dragone, fenice, drago cinese', 'flame eagle'], ['escavatore, ruspa, betoniera', 'truck hammer factory'], ['teschio, scheletro', 'moon lion'], ['vaso, anfora', 'wine flame'], ['microfono', 'bird star'],
] as const).flatMap(([words, to]) => words.split(', ').map((word): [string, string[]] => [word, to.split(' ').filter(isSubject)]));

/** Refused by kind, these are all kept out. */
export const KIND_MEMBERS: Record<string, string[]> = Object.fromEntries((
  'animale:lion eagle wolf bear horse deer elephant owl fox bird butterfly whale bee fish cat dog cow bull rooster penguin octopus|insetto:bee butterfly|fiore:rose sunflower|pianta:tree leaf rose sunflower olive wheat'
  + '|cibo:apple lemon grapes chilli pizza cheese loaf iceCream beer wine cup|frutta:apple lemon grapes'
).split('|').flatMap((line) => { const [kind = '', list = ''] = line.split(':'); const all = list.split(' '); return [kind, kind === 'frutta' ? kind : `${kind.slice(0, -1)}${kind.endsWith('a') ? 'e' : 'i'}`].map((word) => [word, all]); }));

/** What a figure is put on, or beside, when it comes second: "un leone con la corona". */
export const COMPANIONS: Record<string, 'above' | 'below' | 'sky' | 'beside'> = {
  crown: 'above', waves: 'below', sun: 'sky', moon: 'sky', star: 'sky', cloud: 'sky',
};
/** Ornaments that say the same as a subject, in the styles that do not draw it. */
export const AS_ORNAMENT: Record<string, string> = { crown: 'corona', waves: 'onde', star: 'stelle' };
