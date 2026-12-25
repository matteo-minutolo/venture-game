/** The taste of each sector: styles, subjects and colours its companies tend to choose. */
import { LOGO_GENERATOR } from './born';
import type { StyleId } from './catalogue';
import { COLOURS, MANNERS, type Manner } from './manners';

export interface Taste {
  styles: Partial<Record<StyleId, number>>;
  /** The first ones, before the bar, a little more often than the rest. */
  subjects: Record<string, number>;
  colours: string[];
  /** Those a company takes to be unlike the rest of its trade. */
  others: string[];
  /** The usual ways of its trade, which most of its companies follow. */
  manners: [Manner, number][];
}

const each = (list: string, weight: number) => Object.fromEntries(list.split(' ').filter(Boolean).map((id) => [id, weight]));
/** Signs that say nothing of a trade, and so suit any. */
const NEUTRAL = each('mark star sun moon mountain waves leaf tree gem cube chain orbit horizon comet laurel arches petals shamrock', 0.3);
/** Beasts are strong signs, but a company has to have a reason for one: only now and then does it not. */
const BEASTS = each('lion eagle wolf bear horse deer elephant owl fox bird swallow butterfly whale dolphin fish cat dog bull rabbit penguin octopus turtle', 0.035);

function taste(styles: string, subjects: string, colours: string, manners = ''): Taste {
  const [own = '', others = ''] = subjects.split('|');
  const named = colours.split(' ');
  return {
    styles: Object.fromEntries(styles.split(' ').map((s) => { const [id, weight] = s.split(':'); return [id, Number(weight)]; })),
    subjects: { ...BEASTS, ...NEUTRAL, ...each(others, 1), ...each(own, 1.35) },
    colours: named.map((c) => COLOURS[c]!),
    others: Object.keys(COLOURS).filter((c) => !named.includes(c)).map((c) => COLOURS[c]!),
    manners: manners.split(' ').filter(Boolean).map((m) => { const [id = '', weight] = m.split(':'); return [MANNERS[id]!, Number(weight)]; }),
  };
}

const TASTES_1: Record<string, Taste> = {
  software: taste('geometrico:5 negativo:5 sfumato:4 linea:3 isometrico:4 scritta:3 monogramma:1.2 mascotte:2 deco:0.5',
    'laptop brackets prompt network cube chip pixels toggles cloud robot globe orbit phone mark chain bulb'
    + '|rocket planet bolt magnet puzzle speech soundwave paperPlane antenna gauge padlock keyhole shieldCheck gamepad headphones battery plug eye book envelope barsRising trend gear compass route pin camera dice comet stairs bridge octopus aperture bubbles', 'blue sky teal aqua violet magenta coral orange green lime silver yellow',
    'icona:3 minuscolo:3 parola:2'),
  fintech: taste('geometrico:4 negativo:5 linea:3 sfumato:3 deco:4 araldico:4 monogramma:4 isometrico:2.5 scritta:1.5 incisione:2.5',
    'coins vault barsRising columns balance percent trend key chain padlock shieldCheck castle towers'
    + '|keyhole stairs network gem bridge compass handshake owl acorn pig hourglass phone bull bear lion eagle laurel umbrella rainUmbrella lighthouse anchor crown people tree pine mountain book pencil gradCap trophy medal clock mark cube bee dividers', 'navy blue teal forest green gold silver violet sky wine white rust',
    'segno:3 sobrio:3 istituto:1.4'),
  biotech: taste('sfumato:5 geometrico:4 negativo:4 linea:4 isometrico:3 scritta:2 incisione:1.5 monogramma:1.2 deco:1.5',
    'helix molecule flask cell tube sprout microscope leaf drop capsule syringe'
    + '|orbit petals butterfly bubbles mushroom tree shell citrus network heart eye sunflower lotus shamrock waves flame bee honey pine cactus snail turtle apple strawberry mark cube pulse stethoscope hands turbine gauge', 'teal aqua green lime sky blue violet magenta coral forest silver',
    'molecola:2.6 farmaco:2.6 provetta:1.8'),
  salute: taste('geometrico:4 sfumato:4 linea:4 negativo:4 scritta:3 mascotte:2.5 monogramma:1.2 intaglio:1.5 deco:1.5 isometrico:1.5',
    'pulse heart stethoscope capsule tooth plaster syringe hands glasses eye microscope'
    + '|drop leaf sprout helix sun tube paw dumbbell stroller smile snake lotus person people openHand footprint apple bubbles petals butterfly shamrock sneaker bed molecule cell moon umbrella rainUmbrella lemon', 'sky teal aqua green coral pink blue violet orange lime',
    'cura:3 farmaco:2.5'),
  energia: taste('geometrico:4 sfumato:5 negativo:4 isometrico:4 scritta:3 vintage:2 linea:2 deco:1.5 mascotte:2 intaglio:1',
    'bolt sun turbine flame waves drop solarPanel pylon plug battery bulb leaf'
    + '|sprout gauge volcano cloud rain hills river windmill tree snowflake factory planet globe magnet lamp horizon bigWave toggles mountain robotArm wrench chain orbit pine house comet towers rocket', 'yellow orange green lime teal sky blue red coral forest',
    'raggiante:3 centrale:2'),
  alimentare: taste('vintage:6 intaglio:5 incisione:5 mascotte:4 geometrico:3 scritta:3 linea:2 araldico:2 isometrico:2 deco:1.5 negativo:2',
    'wheat grapes olive loaf cheese citrus cherries wine cup pot iceCream honey carrot pizza lemon tomato'
    + '|cutlery basket cow bee beehive pig sheep rooster duck crab apple strawberry pineapple chilli coffeeBean croissant burger cupcake beer egg noodles chefHat mushroom windmill hills shell fish octopus storefront bull acorn sunflower candle tractor', 'rust red wine gold olive forest green orange brown sand coral teal navy',
    'etichetta:3 confezione:2 allegria:1.5 dispensa:1.5'),
  moda: taste('monogramma:5 linea:5 deco:5 negativo:3 incisione:3 araldico:2 geometrico:3 sfumato:2 scritta:1.5 vintage:1.5 intaglio:1.5 isometrico:1',
    'needle hanger gem button crown scissors dress bow heel handbag spool hat jewel'
    + '|tshirt sneaker perfume glasses comb rose butterfly swallow horse cherries petals tulip lotus shell mask rainUmbrella brush palette star moon laurel deer umbrella suitcase', 'gold sand white silver wine pink coral plum forest navy teal rust',
    'intreccio:2.5 sartoria:2.5 atletico:1.5'),
  automotive: taste('vintage:4 geometrico:4 negativo:4 mascotte:4 isometrico:4 linea:2 scritta:2.5 araldico:1.5 deco:1.5 monogramma:1.2 intaglio:1',
    'wheel piston steeringWheel car road gauge flag gear wrench bolt scooter truck tools'
    + '|nut route compass saw horse bull bicycle bus tractor rocket star shieldCheck screwdriver hammer flame battery plug pin bridge robotArm anvil trophy key magnet', 'red orange yellow navy blue silver rust forest teal coral white',
    'scudo:1.8 emblema:2.5 corsa:2.5'),
  industria: taste('geometrico:4 isometrico:5 vintage:4 negativo:4 mascotte:2 scritta:2.5 incisione:2.5 deco:2 araldico:1 intaglio:2 monogramma:1.2 linea:2',
    'gear nut wrench factory anvil robotArm dividers saw hammer screwdriver tools piston'
    + '|cube bridge crane chip chain bolt containers tractor robot pine magnet tap acorn truck pylon gauge bricks columns towers toggles flame anchor pencil stairs train battery', 'orange yellow navy blue rust red teal silver forest green brown',
    'blocco:2.5 officina:3'),
  media: taste('geometrico:4 negativo:5 mascotte:4 scritta:4 sfumato:3.5 linea:3 intaglio:2 isometrico:3 deco:2 vintage:2',
    'playBars film microphone soundwave notes megaphone book aperture speech antenna clapper camera'
    + '|headphones guitar piano gamepad mask football basketball trophy medal palette pencil eye bulb star dice envelope phone laptop paperPlane brush globe bubbles balloon comet', 'magenta violet coral red yellow sky blue orange aqua pink lime white',
    'testata:2.5 canale:3.2 gioco:0.7'),
  immobiliare: taste('isometrico:5 deco:5 negativo:4 geometrico:4 linea:3 monogramma:3 intaglio:2 araldico:2 incisione:2 sfumato:2 vintage:1.5 scritta:1.5',
    'house towers bricks arches crane keyhole bridge stairs roof key columns'
    + '|dividers cube castle belltower tree armchair lamp paintRoller hammer snail padlock candle bed lighthouse factory pine palm hills bell hat acorn tent road pencil horizon', 'navy teal forest gold rust sand sky wine green silver blue orange',
    'profilo:2.8 residenza:2.8'),
  distribuzione: taste('geometrico:5 mascotte:5 scritta:4 vintage:2.5 isometrico:3 negativo:4 sfumato:2.5 intaglio:2 linea:2 deco:1',
    'basket cart tag parcel storefront barcode exchange gift handbag containers'
    + '|percent coins truck cup bow tulip balloon bubbles broom clock ladybird brush stroller pencil armchair cactus basketball apple carrot laptop phone cutlery lamp tshirt toggles sneaker umbrella candle strawberry cherries bulb pot', 'red orange yellow green lime teal sky blue magenta coral violet',
    'insegna:3 cartello:2.5 reparto:2'),
  logistica: taste('geometrico:4 isometrico:5 negativo:5 vintage:2.5 mascotte:3 scritta:3 linea:3 sfumato:3 araldico:1 deco:2 intaglio:1.5 monogramma:1.2',
    'truck ship containers paperPlane route anchor train globe compass parcel airplane'
    + '|exchange road bridge pin waves cube rocket bus swallow scooter bicycle clock envelope sailboat gauge wheel barcode crane chain lighthouse star comet flag steeringWheel turtle', 'orange navy blue teal yellow red sky green rust violet silver',
    'rotta:3 corriere:3.2'),
  turismo: taste('vintage:4 linea:4 sfumato:5 deco:4 negativo:3 geometrico:4 intaglio:4 incisione:3 scritta:2.5 isometrico:3 araldico:1 monogramma:1.2',
    'mountain palm suitcase cutlery bed umbrella bell tent sailboat pin compass sun'
    + '|waves cup arches anchor key globe wine train lighthouse volcano hills belltower castle bigWave moon star snowflake pine shell swallow dolphin crab turtle whale river bicycle bus airplane chefHat lemon openHand balloon camera glasses olive lotus', 'sky teal aqua coral orange yellow navy blue forest rust gold pink',
    'cartolina:3 villeggiatura:1.8 albergo:1.3'),
};

const PLAIN_TASTE: Taste = taste('geometrico:4 negativo:4 linea:3 sfumato:3 deco:2 isometrico:3 monogramma:2 vintage:2 intaglio:1', 'mark cube star chain orbit leaf|tree mountain sun waves petals horizon bridge towers gem bulb globe compass comet stairs laurel shamrock', 'blue teal green orange coral violet gold sky');

/** The tastes of each version of the generator; those of a published one are never touched again. See `born.ts`. */
const TASTES_OF: Record<number, Record<string, Taste>> = { 1: TASTES_1 };

/** The sectors the game has. */
export const TASTES = TASTES_OF[LOGO_GENERATOR]!;

export function tasteOf(sector: string, version = LOGO_GENERATOR): Taste {
  const tastes = TASTES_OF[version];
  // Somebody else's logos in silence would be worse than a mistake that is seen.
  if (tastes === undefined) throw new RangeError(`no tastes for the logo generator ${version}`);
  return Object.hasOwn(tastes, sector) ? tastes[sector]! : PLAIN_TASTE;
}

/** Subjects named in a taste that no style draws; empty, or a test says so. */
export const missingSubjects = (isSubject: (id: string) => boolean): string[] => [PLAIN_TASTE, ...Object.values(TASTES)].flatMap((t) => Object.keys(t.subjects)).filter((id) => !isSubject(id));
