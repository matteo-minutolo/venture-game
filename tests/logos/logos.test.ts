import { describe, expect, it } from 'vitest';
import names from '../../src/datapacks/fittizio-it/names.json';
import sectors from '../../src/datapacks/fittizio-it/sectors.json';
import { contrast, GAME_BACKGROUNDS, PAIRS, SWATCHES } from '../../src/logos/colours';
import { composeLogo, paletteOf } from '../../src/logos/compose';
import { generateLogo } from '../../src/logos/generate';
import { LETTERS, typeset } from '../../src/logos/lettering';
import { alikeAtAGlance, resemblance } from '../../src/logos/resemblance';
import { cleanText, MIN_CONTRAST, readLogo, settleLogo, TEXT_MAX } from '../../src/logos/rules';
import { SECTOR_STYLES } from '../../src/logos/sectorStyles';
import { SHAPES } from '../../src/logos/shapes';
import { SYMBOL_IDS, SYMBOLS } from '../../src/logos/symbols';
import { FACE_IDS, LAYOUT_IDS, SHAPE_IDS } from '../../src/logos/types';
import type { Logo } from '../../src/logos/types';

const SECTOR_IDS = sectors.map((s) => s.id);
const { companyPrefix, companySuffix } = names;
const nameOf = (i: number) => `${companyPrefix[(i * 7919) % companyPrefix.length]} ${companySuffix[(i * 104729) % companySuffix.length]}`;

/** Ten thousand companies, spread over sectors and a few worlds. */
const MANY = Array.from({ length: 10_000 }, (_, i) => {
  const sector = SECTOR_IDS[i % SECTOR_IDS.length]!;
  return { sector, name: nameOf(i), logo: generateLogo(i % 7, i, nameOf(i), sector) };
});

const GOOD: Logo = {
  shape: 'circle', symbol: 'gear', text: 'AB', face: 'linear', ground: '#16264a', ink: '#ffffff', layout: 'letters',
};

describe('generateLogo', () => {
  it('gives the same logo for the same company', () => {
    for (const [i, { logo, name, sector }] of MANY.slice(0, 500).entries()) {
      expect(generateLogo(i % 7, i, name, sector)).toEqual(logo);
    }
  });

  it('depends on the world, the company, its name and its sector', () => {
    const differing = (change: (i: number) => Logo) => (
      Array.from({ length: 200 }, (_, i) => i).filter((i) => (
        JSON.stringify(change(i)) !== JSON.stringify(generateLogo(1, i, 'Alvella Lab', 'moda'))
      )).length
    );
    expect(differing((i) => generateLogo(2, i, 'Alvella Lab', 'moda'))).toBeGreaterThan(195);
    expect(differing((i) => generateLogo(1, i + 1000, 'Alvella Lab', 'moda'))).toBeGreaterThan(195);
    expect(differing((i) => generateLogo(1, i, 'Arvello Hub', 'moda'))).toBeGreaterThan(195);
    expect(differing((i) => generateLogo(1, i, 'Alvella Lab', 'energia'))).toBeGreaterThan(195);
  });

  it('makes ten thousand logos that are all valid, readable and like no known mark', () => {
    const wrong = MANY.filter(({ logo }) => (
      readLogo(JSON.parse(JSON.stringify(logo))) === null || resemblance(logo) !== null
    ));
    expect(wrong).toEqual([]);
  });

  it('copes with any name and any sector', () => {
    for (const name of ['', '   ', '東京', 'È', '3 Più', '&', 'A'.repeat(300), '- -', '😀 Lab']) {
      for (let i = 0; i < 60; i++) expect(readLogo(generateLogo(i, i, name, 'non esiste'))).not.toBeNull();
    }
  });

  it('knows a style for every sector of the game, and uses every symbol, shape, face and layout', () => {
    expect(Object.keys(SECTOR_STYLES).sort()).toEqual([...SECTOR_IDS].sort());
    const used = <K extends keyof Logo>(key: K) => new Set(MANY.map(({ logo }) => logo[key]));
    expect(SHAPE_IDS.filter((id) => !used('shape').has(id))).toEqual([]);
    expect(FACE_IDS.filter((id) => !used('face').has(id))).toEqual([]);
    expect(LAYOUT_IDS.filter((id) => !used('layout').has(id))).toEqual([]);
    expect(SYMBOL_IDS.filter((id) => !used('symbol').has(id))).toEqual([]);
  });

  it('seldom gives a company the look of another of its sector', () => {
    // A world starts with 2000 companies, more of them where more are founded.
    const founded = sectors.reduce((sum, s) => sum + s.foundingRate, 0);
    const worst: Record<string, number> = {};
    let [all, alike, twins] = [0, 0, 0];
    for (const seed of [1, 2, 3]) {
      for (const [k, { id, foundingRate }] of sectors.entries()) {
        const logos = Array.from({ length: Math.round((2000 * foundingRate) / founded) }, (_, i) => (
          generateLogo(seed, k * 1000 + i, nameOf(seed * 5000 + k * 1000 + i), id)
        ));
        const drawn = logos.map((logo) => JSON.stringify(composeLogo(logo, true)));
        const similar = logos.filter((a) => logos.some((b) => b !== a && alikeAtAGlance(a, b))).length;
        all += logos.length;
        alike += similar;
        twins += drawn.length - new Set(drawn).size;
        worst[id] = Math.max(worst[id] ?? 0, similar / logos.length);
      }
    }
    if (process.env.SHOW_LOGO_VARIETY) console.log({ simili: alike / all, identiciDaPiccoli: twins / all, peggiori: worst });
    // Taken for another in a list, outline, figure and colour being the same.
    expect(alike / all).toBeLessThan(0.12);
    expect(Math.max(...Object.values(worst))).toBeLessThan(0.2);
    // Drawn exactly alike at the size of a list.
    expect(twins / all).toBeLessThan(0.02);
  });
});

describe('colours', () => {
  it('keeps symbols and letters readable on every ground, in both tones', () => {
    for (const { logo } of MANY) {
      const { grounds, ink } = paletteOf(logo);
      for (const ground of grounds) expect(contrast(ink, ground), JSON.stringify(logo)).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });

  it('offers only pairs well over the least contrast', () => {
    for (const { ground, ink } of PAIRS) {
      expect(contrast(SWATCHES[ground], SWATCHES[ink]), `${ground} ${ink}`).toBeGreaterThanOrEqual(3.5);
    }
  });

  it('measures contrast as the accessibility guidelines do', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });
});

describe('catalogue', () => {
  it('has more than sixty different symbols, drawn inside their square', () => {
    expect(SYMBOL_IDS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(Object.values(SYMBOLS).map((s) => JSON.stringify(s))).size).toBe(SYMBOL_IDS.length);
    for (const id of SYMBOL_IDS) {
      for (const { d } of SYMBOLS[id]) {
        expect(d, id).toMatch(/^M[-\d. MLHVCSQAZ]+$/);
        expect(d, id).not.toContain('NaN');
      }
    }
  });

  it('draws every letter in every face, each different from the others', () => {
    for (const face of FACE_IDS) {
      const drawn = [...LETTERS].filter((c) => c !== ' ').map((c) => typeset(c, face).d);
      expect(drawn.every((d) => d.startsWith('M') && !d.includes('NaN'))).toBe(true);
      // O and zero may only differ in width.
      expect(new Set(drawn).size).toBe(drawn.length);
    }
  });

  it('makes a text wider with every letter', () => {
    for (const face of FACE_IDS) {
      expect(typeset('ALVELLA', face).width).toBeGreaterThan(typeset('ALVELL', face).width);
    }
  });
});

describe('readLogo', () => {
  it('accepts a good logo and keeps only what belongs to it', () => {
    expect(readLogo({ ...GOOD, extra: 1 })).toEqual(GOOD);
  });

  it.each<[string, unknown]>([
    ['nothing', null], ['a word', 'logo'], ['a list', []], ['an empty object', {}],
    ['an unknown shape', { ...GOOD, shape: 'stella' }],
    ['a shape named as something every object has', { ...GOOD, shape: 'constructor' }],
    ['a symbol named as something every object has', { ...GOOD, symbol: 'toString' }],
    ['an unknown symbol', { ...GOOD, symbol: 'x' }],
    ['an unknown face', { ...GOOD, face: 3 }],
    ['an unknown layout', { ...GOOD, layout: null }],
    ['a colour by name', { ...GOOD, ground: 'red' }],
    ['a colour with code in it', { ...GOOD, ink: '#ffffff"/><script>' }],
    ['a short colour', { ...GOOD, ink: '#fff' }],
    ['unreadable colours', { ...GOOD, ink: '#1b2c55' }],
    ['colours unreadable on the game, where the shape is open', { ...GOOD, shape: 'none', ink: '#ffffff', ground: '#16264a' }],
    ['letters that are missing', { ...GOOD, text: '' }],
    ['letters there is no drawing for', { ...GOOD, text: 'a<b' }],
    ['a text too long', { ...GOOD, text: 'A'.repeat(TEXT_MAX + 1) }],
    ['a text that is not a text', { ...GOOD, text: ['A'] }],
    ['a text of spaces', { ...GOOD, text: '  ' }],
    ['a band on a shape that ends in a point', { ...GOOD, shape: 'diamond', layout: 'band' }],
  ])('refuses %s', (_, data) => {
    expect(readLogo(data)).toBeNull();
  });

  it('lets a logo of a symbol alone have no letters', () => {
    expect(readLogo({ ...GOOD, layout: 'symbol', text: '' })).not.toBeNull();
  });
});

describe('settleLogo', () => {
  it('leaves a good logo as it is', () => {
    for (const { logo } of MANY.slice(0, 300)) expect(settleLogo(logo)).toEqual(logo);
  });

  it('makes any choice of parts readable', () => {
    const colours = Object.values(SWATCHES);
    for (const shape of SHAPE_IDS) {
      for (const layout of LAYOUT_IDS) {
        for (const [i, ground] of colours.entries()) {
          const settled = settleLogo({ ...GOOD, shape, layout, ground, ink: colours[(i * 5 + 1) % colours.length]! });
          expect(readLogo(settled), JSON.stringify(settled)).not.toBeNull();
          expect(settled.shape).toBe(shape);
        }
      }
    }
  });
});

describe('cleanText', () => {
  it('turns what is typed into what can be drawn', () => {
    expect(cleanText('Caffè Però')).toBe('CAFFE PERO');
    expect(cleanText("l'oro")).toBe('L’ORO');
    expect(cleanText('  a  b')).toBe('A B');
    expect(cleanText('東京!?')).toBe('');
    expect(cleanText('abcdefghijklmnopq')).toHaveLength(TEXT_MAX);
  });
});

describe('composeLogo', () => {
  it('draws something for every combination, small and large', () => {
    for (const shape of SHAPE_IDS) {
      for (const layout of LAYOUT_IDS) {
        for (const compact of [true, false]) {
          const parts = composeLogo(settleLogo({ ...GOOD, shape, layout }), compact);
          expect(parts.length).toBeGreaterThan(0);
          expect(JSON.stringify(parts)).not.toMatch(/NaN|null|Infinity/);
        }
      }
    }
  });

  it('shows one thing only at small sizes', () => {
    const above = settleLogo({ ...GOOD, layout: 'above', text: 'ALVELLA' });
    expect(composeLogo(above, true).length).toBeLessThan(composeLogo(above, false).length);
    expect(composeLogo(above, true)).toEqual(composeLogo({ ...above, layout: 'symbol' }, true));
  });

  it('lights the edge of a shape as dark as the game', () => {
    const dark = { ...GOOD, ground: '#162830' };
    expect(composeLogo(dark, false).length).toBe(composeLogo({ ...dark, ground: '#a8431f' }, false).length + 1);
  });

  it('keeps open shapes readable on every background of the game', () => {
    for (const { logo } of MANY.filter((m) => SHAPES[m.logo.shape].open)) {
      for (const background of GAME_BACKGROUNDS) {
        expect(contrast(logo.ink, background)).toBeGreaterThanOrEqual(MIN_CONTRAST);
        expect(contrast(logo.ground, background)).toBeGreaterThanOrEqual(MIN_CONTRAST);
      }
    }
  });
});

describe('resemblance', () => {
  it.each<[string, Partial<Logo>]>([
    ['a yellow M on red', { text: 'M', ground: '#cf2f35', ink: '#f6cf47' }],
    ['a gold crown on green', { layout: 'symbol', symbol: 'crown', ground: '#164a36', ink: '#d9a93b' }],
    ['a red arrow of bars', { layout: 'symbol', symbol: 'playBars', shape: 'rounded', ground: '#cf2f35', ink: '#ffffff' }],
    ['an S on a pointed shield', { text: 'S', shape: 'diamond', ground: '#cf2f35', ink: '#f6cf47' }],
    ['the initials of a known company', { text: 'IBM' }],
    ['a red cross', { layout: 'symbol', symbol: 'petals', ground: '#ffffff', ink: '#cf2f35' }],
  ])('notices %s', (_, part) => {
    expect(resemblance({ ...GOOD, ...part })).not.toBeNull();
  });

  it('looks at letters only where they are shown', () => {
    expect(resemblance({ ...GOOD, text: 'IBM', layout: 'symbol' })).toBeNull();
  });
});
