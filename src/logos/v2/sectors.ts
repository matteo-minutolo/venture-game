/** The taste of each sector: styles, subjects and colours its companies tend to choose. */
import type { StyleId } from './catalogue';

export interface Taste {
  styles: Partial<Record<StyleId, number>>;
  /** The first ones, before the bar, twice as often as the rest. */
  subjects: Record<string, number>;
  colours: string[];
  /** Those a company takes to be unlike the rest of its trade. */
  others: string[];
}

const COLOURS: Record<string, string> = {
  blue: '#2f6fed', sky: '#4aaef2', navy: '#24468f', teal: '#1aa39a', aqua: '#45cdc0', green: '#35a85a', lime: '#a3cf3f', forest: '#2c7a4e', olive: '#94993a', yellow: '#f5c33b', gold: '#dba53a',
  orange: '#f28433', rust: '#c9562c', red: '#e2433f', wine: '#a8324f', coral: '#fb7566', pink: '#ee7fa8', magenta: '#d23f8d', violet: '#7c57d6', plum: '#93509a', brown: '#a56a3c', sand: '#dcc08c', silver: '#c3ced6', white: '#f2f2ee',
};

/** Figures a company of any trade may choose for what they stand for. */
const COMMON: Record<string, number> = Object.fromEntries('lion eagle wolf bear horse deer elephant owl fox bird butterfly whale tree leaf rose mountain sun moon star waves lighthouse castle anchor sailboat bridge gem mark key crown planet flame bee fish cat dog'.split(' ').map((id) => [id, 0.5]));

function taste(styles: string, subjects: string, colours: string): Taste {
  const [own = '', others = ''] = subjects.split('|');
  const named = colours.split(' ');
  return {
    styles: Object.fromEntries(styles.split(' ').map((s) => { const [id, weight] = s.split(':'); return [id, Number(weight)]; })),
    subjects: { ...COMMON, ...Object.fromEntries(others.split(' ').filter(Boolean).map((id) => [id, 1.4])), ...Object.fromEntries(own.split(' ').filter(Boolean).map((id) => [id, 2])) },
    colours: named.map((c) => COLOURS[c]!),
    others: Object.keys(COLOURS).filter((c) => !named.includes(c)).map((c) => COLOURS[c]!),
  };
}

export const TASTES: Record<string, Taste> = {
  software: taste('geometrico:5 negativo:5 sfumato:4 linea:3 isometrico:4 scritta:3 monogramma:1 mascotte:2 deco:0.5',
    'laptop robot cloud planet rocket mark bolt|star owl octopus fox eye book bee gem bird elephant penguin whale moon bridge heart leaf gear wolf butterfly mountain waves flame', 'blue sky teal aqua violet magenta coral orange green lime silver yellow'),
  fintech: taste('geometrico:4 negativo:5 linea:3 sfumato:3 deco:4 araldico:4 monogramma:4 isometrico:2 scritta:1.5 incisione:2',
    'key towers balance gem castle eagle mark|lion owl elephant bull bear bridge star mountain tree lighthouse anchor eye crown horse wolf rocket planet bee deer book sailboat', 'navy blue teal forest green gold silver violet sky wine white rust'),
  biotech: taste('sfumato:5 geometrico:4 negativo:4 linea:4 isometrico:1.5 scritta:2 incisione:1 monogramma:1 deco:1',
    'leaf drop heart eye mark butterfly|flame sunflower tree octopus whale fish bee moon sun planet waves apple owl olive rose robot star gem cloud', 'teal aqua green lime sky blue violet magenta coral forest silver'),
  salute: taste('geometrico:4 sfumato:4 linea:4 negativo:4 scritta:3 mascotte:2 monogramma:1 intaglio:1',
    'heart leaf eye drop sun apple|butterfly bird moon tree star sunflower dog cat penguin owl whale rose waves elephant bear flame lemon olive mark', 'sky teal aqua green coral pink blue violet orange lime'),
  energia: taste('geometrico:4 sfumato:5 negativo:4 isometrico:3 scritta:3 vintage:2 linea:1.5 deco:1 mascotte:2',
    'bolt sun flame drop waves leaf|planet mountain eagle wolf star lighthouse factory sunflower tree cloud bull whale robot gear wrench rocket towers owl fish', 'yellow orange green lime teal sky blue red coral forest'),
  alimentare: taste('vintage:6 intaglio:5 incisione:5 mascotte:4 geometrico:3 scritta:3 linea:2 araldico:2 isometrico:1 deco:1.5 negativo:2',
    'wheat grapes olive loaf cheese lemon beer pizza cow wine chilli apple|fish iceCream cup chefHat bee rooster octopus sunflower deer bear bull tree sun mountain castle sailboat flame drop anchor waves', 'rust red wine gold olive forest green orange brown sand coral teal navy'),
  moda: taste('monogramma:7 linea:5 deco:5 negativo:2 incisione:3 araldico:2 geometrico:1.5 sfumato:1 scritta:1',
    'butterfly rose horse deer gem bird|cat lion moon star eagle crown owl fox bee leaf eye olive wolf sun sailboat waves mark key', 'gold sand white silver wine pink coral plum forest navy teal rust'),
  automotive: taste('vintage:4 geometrico:4 negativo:4 mascotte:4 isometrico:3 linea:2 scritta:2 araldico:2 deco:1.5 monogramma:1',
    'car wrench gear bolt truck horse bull|bicycle wolf eagle tools hammer star flame fox rocket robot lion bear mountain bridge elephant airplane', 'red orange yellow navy blue silver rust forest teal coral white'),
  industria: taste('geometrico:4 isometrico:5 vintage:4 negativo:4 mascotte:2 scritta:2.5 incisione:2 deco:2 araldico:1 intaglio:1 monogramma:1',
    'factory gear hammer wrench robot tools|bolt bridge elephant bear bull towers eagle flame horse truck mountain wolf star tree mark gem anchor car castle', 'orange yellow navy blue rust red teal silver forest green brown'),
  media: taste('geometrico:4 negativo:5 mascotte:4 scritta:4 sfumato:3 linea:2 intaglio:2 isometrico:1 deco:2 vintage:1',
    'eye star book owl rooster bird moon|robot planet fox octopus cat penguin flame lighthouse bee sun elephant lion butterfly rocket cloud wolf eagle whale heart mark', 'magenta violet coral red yellow sky blue orange aqua pink lime white'),
  immobiliare: taste('isometrico:5 deco:5 negativo:4 geometrico:3 linea:2 monogramma:3 intaglio:2 araldico:2 incisione:2 sfumato:2 vintage:1',
    'house towers castle bridge key tree|mountain lighthouse factory sun star lion eagle bee moon leaf hammer horse sailboat owl olive', 'navy teal forest gold rust sand sky wine green silver blue orange'),
  distribuzione: taste('geometrico:5 mascotte:5 scritta:4 vintage:2 isometrico:2 negativo:3 sfumato:1.5 intaglio:2 linea:1',
    'apple truck bee heart penguin star|sun loaf cat dog fox elephant lemon cloud leaf owl house laptop butterfly rooster iceCream cup robot sunflower chilli fish bear mark', 'red orange yellow green lime teal sky blue magenta coral violet'),
  logistica: taste('geometrico:4 isometrico:4 negativo:5 vintage:2 mascotte:3 scritta:2 linea:2 sfumato:2 araldico:1 deco:1',
    'truck airplane sailboat anchor rocket bicycle|bird bridge elephant horse eagle wolf whale fox planet waves lighthouse star bee penguin robot mountain bolt deer', 'orange navy blue teal yellow red sky green rust violet silver'),
  turismo: taste('vintage:4 linea:4 sfumato:5 deco:4 negativo:3 geometrico:3 intaglio:3 incisione:3 scritta:2 isometrico:2 araldico:1 monogramma:1',
    'mountain sun sailboat waves airplane lighthouse anchor|moon tree fish whale castle bird olive bicycle star octopus sunflower cloud lemon bear deer bridge butterfly planet leaf wine', 'sky teal aqua coral orange yellow navy blue forest rust gold pink'),
};

export const PLAIN_TASTE: Taste = taste('geometrico:4 negativo:4 linea:3 sfumato:3 deco:2 isometrico:2 monogramma:2 vintage:2 intaglio:1', 'mark star bird tree mountain leaf|sun waves owl fox bridge towers gem heart bee', 'blue teal green orange coral violet gold sky');

export const tasteOf = (sector: string): Taste => (Object.hasOwn(TASTES, sector) ? TASTES[sector]! : PLAIN_TASTE);
