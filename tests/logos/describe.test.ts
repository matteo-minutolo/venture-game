import { describe, expect, it } from 'vitest';
import { contrast, hueOf, SWATCHES } from '../../src/logos/colours';
import { PER_PAGE, proposeLogos, styleWish, understand, varyLogo } from '../../src/logos/describe';
import type { Request } from '../../src/logos/describe';
import { alikeAtAGlance, resemblance } from '../../src/logos/resemblance';
import { readLogo } from '../../src/logos/rules';
import { SYMBOL_IDS } from '../../src/logos/symbols';
import { SYMBOL_TAGS } from '../../src/logos/symbolTags';
import type { Logo } from '../../src/logos/types';
import { HARD, HELD_OUT, SAMPLES } from './descriptions';
import type { Sample } from './descriptions';

function request(text: string, name = 'Alvella', sector = 'alimentare'): Request {
  const { wishes, brands } = understand(text, name);
  return { name, sector, wishes, avoid: brands.flatMap((b) => b.symbols), pictureColours: [] };
}
const logosFor = (text: string, page = 0, name?: string, sector?: string) => proposeLogos(request(text, name, sector), page).logos;
const labels = (text: string, name = '') => understand(text, name).wishes.map((w) => (w.refused ? `non ${w.label}` : w.label));
/** The symbols that are really seen, not only behind the letters. */
const seen = (logos: Logo[]) => logos.filter((l) => l.layout !== 'letters' && l.layout !== 'backdrop').map((l) => l.symbol);

describe('understand', () => {
  it('finds things in plurals, with accents and with small mistakes', () => {
    expect(labels('leoni, api, foglie e spighe')).toEqual(['leoni', 'api', 'foglie', 'spighe']);
    expect(labels('un caffé')).toEqual(['caffé']);
    expect(labels('una farfala e una tartarguga')).toEqual(['farfalla', 'tartaruga']);
  });

  it('knows a colour from a thing of the same name', () => {
    expect(understand('un cuore rosa', '').wishes.at(-1)!.colours).not.toEqual([]);
    expect(understand('una rosa', '').wishes[0]!.symbols).toHaveProperty('rose');
    expect(understand('verde oliva', '').wishes[0]!.symbols).toEqual({});
  });

  it('goes from an idea to what can show it', () => {
    expect(understand('consegne veloci', '').wishes.flatMap((w) => Object.keys(w.symbols))).toEqual(expect.arrayContaining(['truck', 'bolt', 'swallow', 'wheel']));
    expect(understand('un albergo con vista mare', '').wishes.map((w) => w.label)).toContain('vista mare');
  });

  it('understands what is not wanted, and only that', () => {
    expect(labels('un leone, non rosso, elegante')).toEqual(['leone', 'non rosso', 'elegante']);
    expect(labels('niente animali, vorrei una stella')).toEqual(['non animali', 'stella']);
    expect(labels('senza rosso e verde ma con una casa')).toEqual(['non rosso', 'non verde', 'casa']);
    expect(labels('non mi piace il blu')).toEqual(['non blu']);
    expect(labels('non solo pizza')).toEqual(['pizza']);
    expect(understand('senza scritte', '').wishes[0]!.showing).toBe('symbol');
  });

  it('says what it has no drawing for, offers the nearest, and lists what it did not use', () => {
    const { nearest, unused } = understand('un lupo che ulula, zigrinato', '');
    expect(nearest).toEqual([{ word: 'lupo', symbols: ['fox', 'dog'] }]);
    expect(unused).toEqual(['ulula', 'zigrinato']);
  });

  it('sees an image in a name, but no colour in a surname', () => {
    expect(understand('', 'Faro Bianco').wishes.map((w) => w.label)).toEqual(['faro', 'bianco']);
    expect(labels('', 'Studio Rossi')).toEqual([]);
  });

  it('does not take a named brand as something to draw', () => {
    const { brands, wishes } = understand('un baffo come la Nike', '');
    expect(brands.map((b) => b.word)).toEqual(['nike']);
    expect(wishes.flatMap((w) => Object.keys(w.symbols))).not.toContain('sneaker');
    expect(seen(logosFor('una mela come quella della Apple'))).not.toContain('apple');
  });

  it('copes with anything typed', () => {
    for (const text of ['', '   ', '!!!', '東京', 'a'.repeat(5000), 'non', 'senza', 'non non non', ',,,', '<script>alert(1)</script>', 'e o né']) {
      expect(logosFor(text)).toHaveLength(PER_PAGE);
      expect(logosFor(text, 0, text)).toHaveLength(PER_PAGE);
    }
  });

  it('has Italian words for every symbol', () => {
    expect(SYMBOL_IDS.length).toBeGreaterThanOrEqual(220);
    expect(SYMBOL_IDS.filter((id) => SYMBOL_TAGS[id].split(';')[0]!.trim() === '')).toEqual([]);
  });
});

describe('proposeLogos', () => {
  it('gives the same proposals for the same description and page, and others for another page', () => {
    const [a, b, c] = [logosFor('un leone blu'), logosFor('un leone blu'), logosFor('un leone blu', 1)];
    expect(a).toEqual(b);
    expect(c.filter((logo) => a.some((l) => JSON.stringify(l) === JSON.stringify(logo)))).toEqual([]);
  });

  it('keeps to the colours, the letters and the shapes asked for', () => {
    const { red } = SWATCHES;
    expect(logosFor('un sole rosso').every((l) => [l.ground, l.ink].includes(red))).toBe(true);
    expect(logosFor('un sole, senza scritte').every((l) => l.layout === 'symbol')).toBe(true);
    expect(logosFor('solo iniziali', 0, 'Anna Verdi').every((l) => l.layout === 'letters' && l.text.length <= 2)).toBe(true);
    const inHexagon = logosFor('un’ape in un esagono').filter((l) => l.shape === 'hexagon');
    expect(inHexagon.length).toBeGreaterThanOrEqual(6);
  });

  it('never shows what was refused', () => {
    for (const page of [0, 1, 2]) {
      const logos = logosFor('fattoria con mucche e galline, non rosso, niente cuori, niente mucche', page);
      expect(logos.flatMap((l) => [hueOf(l.ground), hueOf(l.ink)])).not.toContain('red');
      expect(seen(logos)).not.toContain('cow');
      expect(seen(logos)).not.toContain('heart');
    }
  });

  it('follows the style that was chosen', () => {
    const base = request('una casa');
    const elegant = proposeLogos({ ...base, wishes: [...base.wishes, styleWish('elegant', 'elegante')] }, 0).logos;
    expect(elegant.filter((l) => ['fine', 'serif'].includes(l.face)).length).toBe(PER_PAGE);
  });

  it('uses the colours of a picture', () => {
    const pair = { ground: '#123c69', ink: '#edc7b7' };
    const logos = proposeLogos({ ...request('una casa'), pictureColours: [pair, { ground: pair.ink, ink: pair.ground }] }, 0).logos;
    expect(logos).toHaveLength(PER_PAGE);
    expect(logos.every((l) => [pair.ground, pair.ink].includes(l.ground))).toBe(true);
    // With a colour asked for in words too, both are there.
    const both = proposeLogos({ ...request('una casa verde'), pictureColours: [pair] }, 0).logos;
    expect(both.some((l) => l.ground === pair.ground)).toBe(true);
    expect(both.some((l) => l.ground !== pair.ground)).toBe(true);
  });

  it('answers real descriptions with valid, different logos that recall no known mark', () => {
    for (const { text, name, sector } of [...SAMPLES, ...HELD_OUT, ...HARD]) {
      for (const page of [0, 1]) {
        const logos = logosFor(text, page, name, sector);
        expect(logos, name).toHaveLength(PER_PAGE);
        for (const [i, logo] of logos.entries()) {
          expect(readLogo(logo)).toEqual(logo);
          expect(resemblance(logo)).toBeNull();
          expect(contrast(logo.ink, logo.ground)).toBeGreaterThan(1);
          expect(logos.slice(0, i).some((l) => alikeAtAGlance(l, logo)), `${name} ${i}`).toBe(false);
        }
        expect(new Set(logos.map((l) => l.shape)).size, name).toBeGreaterThanOrEqual(name === 'Leone d’Oro' ? 2 : 4);
      }
    }
  });

  it('shows the main idea of at least 85 descriptions out of 100', () => {
    const answers = ({ text, name, sector, fits }: Sample) => {
      const shown = seen(logosFor(text, 0, name, sector));
      return fits.length === 0 ? shown.length === 0 : shown.some((id) => (fits as string[]).includes(id));
    };
    for (const samples of [SAMPLES, HELD_OUT, HARD]) {
      expect(samples.filter(answers).length / samples.length).toBeGreaterThanOrEqual(0.85);
    }
  });
});

describe('varyLogo', () => {
  it('keeps the symbol and changes the rest a little', () => {
    const from = request('un leone blu, non giallo');
    const base = proposeLogos(from, 0).logos[0]!;
    for (const page of [0, 1]) {
      const { logos } = varyLogo(base, from, page);
      expect(logos).toHaveLength(PER_PAGE);
      expect(logos.every((l) => l.symbol === base.symbol && readLogo(l) !== null && resemblance(l) === null)).toBe(true);
      expect(new Set([base, ...logos].map((l) => JSON.stringify(l))).size).toBe(PER_PAGE + 1);
      expect(logos.flatMap((l) => [hueOf(l.ground), hueOf(l.ink)])).not.toContain('yellow');
      expect(varyLogo(base, from, page).logos).toEqual(logos);
    }
  });
});
