import { describe, expect, it } from 'vitest';
import { COMBINATIONS, STYLES } from '../../src/logos/v2/examples';
import { coloursOf } from '../../src/logos/v2/library';
import { missingDrawings, offersOf, STYLES_ON } from '../../src/logos/v2/catalogue';
import { examplesOf, figuredWord, fromProposal, inksFor, initialsOf, repaint, startingLogo } from '../../src/logos/v2/compose';
import { laceOf, underpasses } from '../../src/logos/v2/lace';
import { remarksOn } from '../../src/logos/v2/under';
import { generateLogo } from '../../src/logos/generate';
import { setText } from '../../src/logos/v2/faces';
import { isDrawing } from '../../src/logos/v2/library';
import { ELEMENTS_MAX, HOLE } from '../../src/logos/v2/model';
import { logoSvg, renderLogo } from '../../src/logos/v2/render';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { shaded } from '../../src/logos/v2/shade';
import { smallForm } from '../../src/logos/v2/small';
import { SYMBOLS } from '../../src/logos/v2/styles';

const ALL = [
  ...STYLES.flatMap((s) => s.samples.map((x) => [`${s.id}/${x.name}`, x.logo] as const)),
  ...COMBINATIONS.flatMap((g) => g.logos.map((x) => [`${g.title}/${x.note}`, x.logo] as const)),
];

describe('layered logos', () => {
  it.each(ALL)('%s is saved small, read back and drawn the same', (_, logo) => {
    const text = JSON.stringify(saveLogo(logo));
    expect(new TextEncoder().encode(text).length).toBeLessThan(600);
    const back = readSavedLogo(JSON.parse(text));
    expect(back).not.toBeNull();
    expect(back!.elements.length).toBeLessThanOrEqual(ELEMENTS_MAX);
    expect(saveLogo(back!)).toEqual(JSON.parse(text));
    const svg = logoSvg(back!, 200);
    expect(svg).toBe(logoSvg(readSavedLogo(JSON.parse(text))!, 200));
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
    for (const e of logo.elements) if (e.kind !== 'text') expect(isDrawing(e.kind, e.id), e.id).toBe(true);
  });

  it.each(ALL)('%s has a simple form with at most a ground and one thing', (_, logo) => {
    const { logo: small, box } = smallForm(logo);
    expect(small.elements.length).toBeLessThanOrEqual(2);
    expect(box.every(Number.isFinite)).toBe(true);
    expect(logoSvg(logo, 32)).not.toMatch(/NaN|undefined/);
  });

  it('refuses what is not a logo', () => {
    const good = saveLogo(ALL[0]![1]);
    const spoil = (change: (s: unknown[]) => void) => { const s = structuredClone(good) as unknown[]; change(s); return readSavedLogo(s); };
    const row = (s: unknown[]) => (s[4] as unknown[][])[0]!;
    expect(readSavedLogo(good)).not.toBeNull();
    expect(readSavedLogo(null)).toBeNull();
    expect(spoil((s) => { s[0] = 1; })).toBeNull();
    expect(spoil((s) => { s[3] = '"><script>'; })).toBeNull();
    expect(spoil((s) => { s[4] = Array(9).fill(row(s)); })).toBeNull();
    expect(spoil((s) => { row(s)[1] = 'toString'; })).toBeNull();
    expect(spoil((s) => { row(s)[2] = 1e9; })).toBeNull();
    expect(spoil((s) => { row(s)[5] = 'z'; })).toBeNull();
    expect(spoil((s) => { row(s)[5] = '01230'; })).toBeNull();
    expect(spoil((s) => { row(s)[5] = '-'; })).toBeNull();
  });

  it('recolours one part and leaves the rest as it was', () => {
    const logo = STYLES[0]!.samples[0]!.logo;
    const [lion, ...rest] = logo.elements;
    const changed = { ...logo, elements: [{ ...lion!, colours: ['#123456', ...lion!.colours.slice(1)] }, ...rest] };
    const before = renderLogo(logo).body.replaceAll(lion!.colours[0]!, '#123456');
    expect(renderLogo(changed).body).toBe(before);
  });

  it('draws the 12 subjects in at least 4 styles each', () => {
    const groups: string[][] = [
      ['lion'], ['bird'], ['anchor', 'waves', 'wave'], ['tree'], ['mountain'], ['gear'], ['wheat'], ['key', 'house'], ['rocket'], ['drop'], ['cup'], ['mark'],
    ];
    const count = groups.map((g) => [g[0], new Set(Object.keys(SYMBOLS).filter((id) => g.includes(id.split('.')[0]!)).map((id) => id.split('.')[1])).size]);
    expect(count.filter(([, n]) => (n as number) < 4)).toEqual([]);
  });

  it('keeps hexadecimal colours and leaves holes alone when shading', () => {
    expect(shaded('#808080', -0.5)).toMatch(/^#[0-9a-f]{6}$/);
    expect(shaded(HOLE, 0.5)).toBe(HOLE);
  });

  it('writes capitals and small letters, and skips signs it does not know', () => {
    expect(setText('Ab☃', 'tondo').glyphs.map((g) => g.letter)).toEqual(['A', 'b']);
    expect(setText('ab', 'romano').glyphs.map((g) => g.letter)).toEqual(['A', 'B']);
  });
});

describe('what the editor puts together', () => {
  const NAMES = ['Alvella Officine', 'Io', 'Società Agricola Ponte Alto di Bertinoro', 'È 24', '東京', ''];

  it('has a drawing, a shape and a typeface behind every name of the kits, with its colours', () => {
    expect(missingDrawings()).toEqual([]);
    for (const style of STYLES_ON) {
      for (const kind of ['symbol', 'shape', 'ornament'] as const) {
        const { own, others } = offersOf(kind, style);
        if (kind !== 'symbol' || style !== 'monogramma') expect(own.length, `${style} ${kind}`).toBeGreaterThan(0);
        for (const o of [...own, ...others]) {
          const inks = inksFor(style, o.kind, o.id);
          expect(inks, o.id).toHaveLength(coloursOf(o));
          expect(inks.every((c) => /^#[0-9a-f]{6}$/.test(c)), o.id).toBe(true);
        }
      }
    }
  });

  it.each(NAMES)('writes «%s» in every example, and it can be saved', (name) => {
    for (const style of STYLES_ON) {
      for (const { key, logo } of examplesOf(style, name, 'Industria')) {
        const back = readSavedLogo(JSON.parse(JSON.stringify(saveLogo(logo))));
        expect(back, key).not.toBeNull();
        for (const e of back!.elements) if (e.kind === 'text') expect(['Alvella', 'Leovanto', 'BRANDAGLIO'].filter((w) => w !== 'Alvella' && e.text.includes(w))).toEqual([]);
      }
    }
    const start = startingLogo(name, 'nessuno', 'X', () => 0.99);
    expect(readSavedLogo(saveLogo(start))).not.toBeNull();
  });

  it('makes a figure of a letter only where the name has it', () => {
    expect(figuredWord('Zebre', 'gear.scritta', 'massiccio', ['#ffffff', '#ff0000'])).toBeNull();
    expect(figuredWord('Zorba', 'gear.scritta', 'massiccio', ['#ffffff', '#ff0000'])!.elements.map((e) => (e.kind === 'text' ? e.text : e.id))).toEqual(['Z', 'gear.scritta', 'RBA']);
    expect(initialsOf('Àncora d’Oro')).toBe('AD');
  });

  it('turns the proposals of the description into elements that can be saved', () => {
    for (let i = 0; i < 200; i++) {
      const logo = fromProposal(generateLogo(5, i, 'Arvello Hub', 'media'));
      expect(readSavedLogo(JSON.parse(JSON.stringify(saveLogo(logo))))).not.toBeNull();
    }
  });

  it('keeps light over dark when the whole palette changes', () => {
    const logo = repaint(STYLES[0]!.samples[0]!.logo, ['#111111', '#eeeeee']);
    expect(new Set(logo.elements.flatMap((e) => e.colours))).toEqual(new Set(['#111111', '#eeeeee']));
    expect(logo.elements[0]!.colours[3]).toBe('#111111');
  });

  it('crosses initials in at least two places, and never leaves two stems one on the other', () => {
    for (const text of ['MD', 'AV', 'CO', 'SO', 'RG', 'LT', 'EF', 'NR']) {
      const { spacing, drop } = laceOf(text, 'nastro');
      expect(spacing).toBeLessThan(0);
      for (const { box } of underpasses(text, 'nastro', spacing, drop).flat()) expect(Math.max(box[2] - box[0], box[3] - box[1]), text).toBeLessThan(60);
    }
  });

  it('remarks on what is lost on its ground or too small, and on nothing in the examples', () => {
    const on = (colour: string, size: number): Parameters<typeof remarksOn>[0] => ({ style: 'deco', width: 100, elements: [
      { kind: 'shape', id: 'disco', x: 50, y: 50, size: 96, colours: ['#ffffff'] }, { kind: 'text', text: 'ALVELLA', face: 'grottesco', x: 50, y: 50, size, colours: [colour] },
    ] });
    expect(remarksOn(on('#f0f0f0', 12))[0]).toEqual({ kind: 'faint', index: 1 });
    expect(remarksOn(on('#101010', 5))).toEqual([{ kind: 'tiny', index: 1 }]);
    expect(remarksOn(on('#101010', 12))).toEqual([]);
    const faint = ALL.filter(([, logo]) => remarksOn(logo).some((r) => r.kind === 'faint')).map(([name]) => name);
    expect(faint).toEqual([]);
  });
});
