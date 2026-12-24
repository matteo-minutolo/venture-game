import { describe, expect, it } from 'vitest';
import { COMBINATIONS, STYLES } from '../../scripts/logos/v2/samples';
import { setText } from '../../src/logos/v2/faces';
import { isDrawing } from '../../src/logos/v2/library';
import { ELEMENTS_MAX, HOLE } from '../../src/logos/v2/model';
import { logoSvg, renderLogo, shaded } from '../../src/logos/v2/render';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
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
