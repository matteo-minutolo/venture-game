/** The taste of each sector: which symbols, shapes, letters and colours its companies tend to choose. */
import type { Mood } from './colours';
import type { SymbolId } from './symbols';
import type { FaceId, LayoutId, ShapeId } from './types';

/** How often each is chosen, compared with the others. */
type Weights<T extends string> = Partial<Record<T, number>>;

export interface SectorStyle {
  symbols: Weights<SymbolId>;
  shapes: Weights<ShapeId>;
  faces: Weights<FaceId>;
  moods: Weights<Mood>;
  layouts: Weights<LayoutId>;
}

function each<T extends string>(ids: string, weight = 2): Weights<T> {
  return Object.fromEntries(ids.split(' ').map((id) => [id, weight])) as Weights<T>;
}

const symbols = (own: string, others: string): Weights<SymbolId> => ({ ...each<SymbolId>(others, 1), ...each<SymbolId>(own, 2) });

const MODERN: Weights<ShapeId> = {
  rounded: 3, squircle: 3, circle: 3, none: 4, corner: 3, leaf: 3, hexagon: 3, splitSquare: 2, splitCircle: 2, ring: 2, diamond: 2, octagon: 1, shield: 1,
  arch: 1, frame: 1,
};
const CLASSIC: Weights<ShapeId> = {
  badge: 3, circle: 2, seal: 3, crest: 2, shield: 2, plaque: 2, arch: 3, pennant: 2, square: 2, ring: 2, none: 3, leaf: 2, rounded: 1, octagon: 1,
  diamond: 1, corner: 1, frame: 1,
};
const SOLID: Weights<ShapeId> = {
  square: 4, hexagon: 3, octagon: 3, shield: 2, rounded: 3, splitSquare: 3, circle: 3, frame: 2, none: 3, crest: 1, diamond: 2, pennant: 1, corner: 2,
  badge: 1,
};
const GENTLE: Weights<ShapeId> = {
  circle: 4, leaf: 3, squircle: 3, rounded: 3, none: 4, seal: 1, corner: 2, arch: 1, splitCircle: 2, ring: 2, hexagon: 1, shield: 1,
};

const MARK: Weights<LayoutId> = { symbol: 8, letters: 5, above: 3, beside: 2, band: 1, backdrop: 2 };
const SIGN: Weights<LayoutId> = { symbol: 6, letters: 3, above: 5, beside: 1, band: 3, backdrop: 1 };
const NAME: Weights<LayoutId> = { symbol: 4, letters: 8, above: 3, beside: 1, band: 1, backdrop: 2 };

export const SECTOR_STYLES: Record<string, SectorStyle> = {
  software: {
    symbols: symbols('brackets prompt network pixels cube orbit chip toggles', 'fold tangram arcs clover zigzag halves beams pillars quarters pinwheel spiral halftone splitCoin bolt soundwave speech paperPlane route gauge aperture chain keyhole waves cell antenna trend compass globe key stairs cloud bulb rocket laptop phone envelope padlock puzzle planet gamepad octopus fox comet magnet'),
    shapes: MODERN, faces: { linear: 4, technical: 4, rounded: 3, fine: 1, heavy: 2, condensed: 1 },
    moods: { cool: 4, deep: 4, vivid: 4, pale: 2, fresh: 1 }, layouts: MARK,
  },
  fintech: {
    symbols: symbols('coins barsRising vault columns balance percent splitCoin trend key chain', 'fold tangram arcs halves beams pillars halftone quarters keyhole stairs network gem bridge compass shieldCheck padlock handshake owl acorn pig hourglass phone bull laurel people'),
    shapes: { ...SOLID, shield: 4, circle: 4, leaf: 1 }, faces: { linear: 4, serif: 3, fine: 2, technical: 2, condensed: 2, heavy: 1 },
    moods: { deep: 5, cool: 4, luxe: 2, fresh: 2, pale: 1, vivid: 1 }, layouts: MARK,
  },
  biotech: {
    symbols: symbols('helix molecule flask cell tube sprout', 'petals orbit halftone rosette drop leaf spiral network capsule clover arcs waves flame citrus microscope syringe mushroom butterfly bubbles tree shell'),
    shapes: { ...GENTLE, hexagon: 4 }, faces: { fine: 3, linear: 4, rounded: 3, technical: 2 },
    moods: { cool: 4, fresh: 5, pale: 3, vivid: 2, deep: 1 }, layouts: MARK,
  },
  salute: {
    symbols: symbols('pulse heart petals stethoscope capsule tooth', 'drop leaf cell rosette sprout helix sun horizon clover arcs molecule tube halves waves hands syringe plaster microscope paw dumbbell stroller smile snake lotus person shamrock glasses footprint'),
    shapes: GENTLE, faces: { rounded: 4, linear: 4, fine: 2, serif: 1 },
    moods: { cool: 5, fresh: 3, pale: 3, warm: 2, vivid: 1 }, layouts: MARK,
  },
  energia: {
    symbols: symbols('bolt sun turbine leaf flame waves drop solarPanel pylon', 'horizon sprout pinwheel rosette gauge spiral mountains zigzag arcs fold beams plug battery bulb cloud rain hills river windmill tree snowflake volcano'),
    shapes: { ...GENTLE, hexagon: 3, shield: 2, square: 2, diamond: 2 }, faces: { heavy: 3, linear: 4, slanted: 2, technical: 2, rounded: 2 },
    moods: { fresh: 5, cool: 3, warm: 3, deep: 3, vivid: 1 }, layouts: MARK,
  },
  alimentare: {
    symbols: symbols('wheat grapes olive loaf cheese fish citrus cherries bottle cup pot iceCream honey carrot', 'cutlery leaf sun basket sprout crown horizon drop storefront bell rosette cow bee beehive pig sheep rooster duck crab apple lemon strawberry pineapple chilli tomato coffeeBean croissant pizza burger cupcake beer egg noodles chefHat mushroom windmill hills shell'),
    shapes: CLASSIC, faces: { serif: 4, slab: 4, rounded: 3, condensed: 2, heavy: 1 },
    moods: { earth: 5, warm: 4, fresh: 4, luxe: 1, pale: 1 }, layouts: SIGN,
  },
  moda: {
    symbols: symbols('needle hanger gem button crown scissors dress bow heel handbag spool', 'rosette keyhole splitCoin petals waves tangram halves beams horizon quarters cherries butterfly swallow horse rose hat tshirt sneaker perfume jewel glasses comb lion rainUmbrella mask deer'),
    shapes: { none: 5, square: 3, plaque: 3, circle: 2, badge: 3, frame: 3, ring: 3, arch: 2, seal: 1, diamond: 2, corner: 1 },
    faces: { serif: 6, fine: 5, slab: 1, condensed: 2, linear: 1 }, moods: { luxe: 7, pale: 3, deep: 2, earth: 1, vivid: 1 }, layouts: NAME,
  },
  automotive: {
    symbols: symbols('wheel piston steeringWheel car road gauge flag', 'gear bolt wrench nut route pinwheel fold zigzag beams compass saw arcs horse bull scooter bicycle bus tractor rocket star shieldCheck'),
    shapes: { ...SOLID, shield: 4, crest: 3, badge: 3, circle: 3, ring: 2 }, faces: { slanted: 6, heavy: 3, technical: 3, condensed: 2 },
    moods: { deep: 5, warm: 4, cool: 3, vivid: 2, pale: 1 }, layouts: SIGN,
  },
  industria: {
    symbols: symbols('gear nut wrench factory anvil robotArm dividers saw', 'piston cube bridge crane chip chain bolt fold tangram pillars beams containers arcs hammer screwdriver tractor bear bull pine elephant magnet tap acorn'),
    shapes: SOLID, faces: { condensed: 4, technical: 4, heavy: 3, slab: 2, linear: 2 },
    moods: { deep: 5, cool: 3, earth: 3, warm: 3 }, layouts: SIGN,
  },
  media: {
    symbols: symbols('playBars film microphone soundwave notes megaphone book aperture speech antenna clapper', 'pinwheel quarters halftone spiral bolt halves arcs zigzag headphones guitar piano gamepad camera mask football basketball trophy medal palette pencil rooster owl monkey star dice'),
    shapes: { ...MODERN, square: 3, seal: 1, pennant: 1, ring: 2 }, faces: { heavy: 5, condensed: 4, linear: 2, slanted: 2, serif: 2, rounded: 1 },
    moods: { vivid: 6, deep: 3, warm: 3, luxe: 1, pale: 2 }, layouts: NAME,
  },
  immobiliare: {
    symbols: symbols('house towers bricks arches crane keyhole bridge stairs roof', 'columns key dividers cube quarters horizon pillars tangram fold beams castle belltower tree armchair lamp paintRoller hammer swallow snail padlock candle'),
    shapes: { ...SOLID, arch: 4, plaque: 1, corner: 3 }, faces: { serif: 3, linear: 3, condensed: 3, fine: 2, slab: 2 },
    moods: { earth: 4, deep: 4, luxe: 3, cool: 2, fresh: 1, pale: 1 }, layouts: SIGN,
  },
  distribuzione: {
    symbols: symbols('basket cart tag parcel storefront barcode exchange', 'handbag containers percent coins truck pinwheel sun rosette fold clover beams cup bow gift tulip balloon bubbles broom clock ladybird rabbit penguin cat dog brush frog duck stroller pencil armchair cactus basketball'),
    shapes: { ...MODERN, seal: 2, pennant: 2, arch: 1, square: 2, badge: 1 }, faces: { heavy: 5, rounded: 4, slanted: 2, linear: 2, condensed: 2, slab: 1 },
    moods: { warm: 5, vivid: 3, fresh: 3, cool: 3, deep: 1 }, layouts: SIGN,
  },
  logistica: {
    symbols: symbols('truck ship containers paperPlane route anchor train globe compass', 'exchange parcel road bridge pin waves fold zigzag cube arcs airplane rocket elephant bus swallow turtle scooter bicycle clock whale octopus horse envelope'),
    shapes: { ...SOLID, circle: 4, pennant: 2 }, faces: { slanted: 6, heavy: 3, condensed: 3, technical: 2, linear: 1 },
    moods: { deep: 4, cool: 4, warm: 4, vivid: 1, fresh: 1 }, layouts: SIGN,
  },
  turismo: {
    symbols: symbols('mountains palm suitcase cutlery bed umbrella bell tent sailboat pin', 'compass sun waves cup horizon arches sprout anchor key globe leaf bottle train lighthouse volcano hills belltower castle bigWave moon star snowflake pine shell swallow bird dolphin crab turtle whale river bicycle bus airplane chefHat lemon gradCap openHand'),
    shapes: { ...CLASSIC, squircle: 2 }, faces: { serif: 4, rounded: 3, fine: 3, slab: 2, linear: 2 },
    moods: { warm: 4, cool: 3, earth: 3, fresh: 3, pale: 2, luxe: 2 }, layouts: SIGN,
  },
};

/** For a sector that is not known here, as one of a later data pack. */
export const PLAIN_STYLE: SectorStyle = {
  symbols: symbols('quarters pinwheel rosette horizon spiral halftone', 'splitCoin cube orbit waves leaf stairs'),
  shapes: MODERN, faces: { linear: 3, heavy: 1, serif: 1, condensed: 1, rounded: 1 },
  moods: { cool: 2, deep: 2, fresh: 1, warm: 1, vivid: 1, pale: 1 }, layouts: MARK,
};
