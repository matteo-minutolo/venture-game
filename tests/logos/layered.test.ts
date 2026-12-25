import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMBINATIONS, STYLES } from '../../src/logos/v2/examples';
import { coloursOf } from '../../src/logos/v2/library';
import { missingDrawings, offersOf, STYLES_ON } from '../../src/logos/v2/catalogue';
import { examplesOf, inksFor, repaint, replaceLetter } from '../../src/logos/v2/compose';
import { DRAWINGS } from '../../src/logos/v2/drawings';
import { figuredWord, initialsOf, wordsOf } from '../../src/logos/v2/layouts';
import { glance, likeness } from '../../src/logos/v2/likeness';
import { companyLogo, generateLogo } from '../../src/logos/v2/generate';
import { latin } from '../../src/logos/v2/latin';
import { BORN_LATER, isBornBy, LOGO_GENERATOR } from '../../src/logos/v2/born';
import { missingSubjects, TASTES } from '../../src/logos/v2/sectors';
import { drawingsTables } from '../../scripts/logos/v2/table';
import { laceOf, underpasses } from '../../src/logos/v2/lace';
import { remarksOn } from '../../src/logos/v2/under';
import { FACE_IDS, setText } from '../../src/logos/v2/faces';
import { isDrawing } from '../../src/logos/v2/library';
import { ELEMENTS_MAX, HOLE, type LayeredLogo } from '../../src/logos/v2/model';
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

  it('knows of every drawing what the drawings themselves say', () => {
    // If this fails: npx tsx scripts/logos/v2/makeIndex.ts
    const { drawings, names } = drawingsTables();
    expect(readFileSync('src/logos/v2/drawings.ts', 'utf8')).toBe(drawings);
    expect(readFileSync('src/logos/v2/names.ts', 'utf8')).toBe(names);
    expect(Object.keys(DRAWINGS).sort()).toEqual(Object.keys(SYMBOLS).sort());
  });

  it('keeps hexadecimal colours and leaves holes alone when shading', () => {
    expect(shaded('#808080', -0.5)).toMatch(/^#[0-9a-f]{6}$/);
    expect(shaded(HOLE, 0.5)).toBe(HOLE);
  });

  it('writes capitals and small letters, and skips signs it does not know', () => {
    expect(setText('Ab☃', 'tondo').glyphs.map((g) => g.letter)).toEqual(['A', 'b']);
    expect(setText('ab', 'romano').glyphs.map((g) => g.letter)).toEqual(['A', 'B']);
    for (const face of FACE_IDS) {
      const [plain, accented] = [setText('CITTA', face), setText('CITTÀ', face)];
      expect(accented.width).toBe(plain.width);
      expect(accented.glyphs.at(-1)!.d.length, face).toBeGreaterThan(plain.glyphs.at(-1)!.d.length);
      expect(accented.glyphs.slice(0, -1)).toEqual(plain.glyphs.slice(0, -1));
    }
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
  });

  it('makes a figure of a letter only where the name has it', () => {
    const texts = (logo: LayeredLogo | null) => logo?.elements.map((e) => (e.kind === 'text' ? e.text : e.id));
    expect(figuredWord('Zebre', 'gear.scritta', 'massiccio', '#ffffff', ['#ff0000', '#ffffff'])).toBeNull();
    expect(texts(figuredWord('Zorba', 'gear.scritta', 'massiccio', '#ffffff', ['#ff0000', '#ffffff']))).toEqual(['Z', 'gear.scritta', 'RBA']);
    expect(texts(figuredWord('Zoom', 'bicycle.scritta', 'massiccio', '#ffffff', ['#ff0000']))).toEqual(['Z', 'bicycle.scritta', 'M']);
    const word: LayeredLogo = { style: 'scritta', width: 200, elements: [{ kind: 'text', text: 'Società', face: 'tondo', x: 100, y: 50, size: 30, colours: ['#ffffff'] }] };
    expect(texts(replaceLetter(word, 'gear.scritta', 8, null)!.logo)).toEqual(['S', 'gear.scritta', 'cietà']);
    expect(replaceLetter(word, 'hammer.scritta', 2, null)).toBeNull();
  });

  it('shortens a name where it can be parted, and never ends it with a joint', () => {
    expect(wordsOf('Il Forno di Nonna Pina')).toEqual(['Il Forno', 'di Nonna Pina']);
    expect(wordsOf('Società Agricola Ponte Alto di Bertinoro')).toEqual(['Società', 'Agricola Ponte']);
    expect(wordsOf('Banca del Corso')).toEqual(['Banca', 'del Corso']);
    expect(initialsOf('Àncora d’Oro')).toBe('AD');
    expect(initialsOf('Il Forno di Nonna Pina')).toBe('FN');
  });

  it('gives every company a logo that can be saved, always the same, that is seen and recalls no known mark', () => {
    const like = { twins: 0, all: 0 };
    const [STARTS, ENDS] = [['Alvella', 'Bramivia', 'Corvondra', 'Dravosa', 'Elvaris', 'Feltelia', 'Ginepra', 'Lunvenia', 'Merlelia', 'Ponteluna', 'Rosmenta'], ['Officine', 'Sistemi', 'Design', 'Holding', 'Uno', 'Prime', 'Trade']];
    for (const sector of [...Object.keys(TASTES), 'nessuno']) {
      const seen = new Map<string, number>();
      for (let i = 0; i < 60; i++) {
        // Names of their own: with the same initials for all, letters would only look alike because the names do.
        const name = `${STARTS[i % STARTS.length]!}${i} ${ENDS[i % ENDS.length]!}`;
        const logo = generateLogo(3, i, name, sector);
        const text = JSON.stringify(saveLogo(logo));
        expect(text.length).toBeLessThan(600);
        expect(JSON.stringify(saveLogo(readSavedLogo(JSON.parse(text))!))).toBe(text);
        expect(generateLogo(3, i, name, sector)).toEqual(logo);
        expect(likeness(logo)).toBeNull();
        expect(remarksOn(logo).filter((r) => r.kind === 'faint').map((r) => (r.kind === 'faint' ? [logo.style, logo.elements[r.index]] : '')), text).toEqual([]);
        seen.set(glance(logo), (seen.get(glance(logo)) ?? 0) + 1);
        like.all++;
      }
      for (const n of seen.values()) if (n > 1) like.twins += n;
    }
    expect(like.twins / like.all).toBeLessThan(0.05);
  }, 60_000);

  it('never changes the logos of games already under way', () => {
    // One line for every version of the generator that has been published: see `born.ts` before touching any of them.
    const PRINTS: Record<number, string> = { 1: '5f52f50d4ca846ae' };
    for (let version = 1; version <= LOGO_GENERATOR; version++) {
      const all = [...Object.keys(TASTES), 'nessuno'].flatMap((sector) => Array.from({ length: 40 }, (_, i) => saveLogo(generateLogo(11, i, `Alvella${i} Officine`, sector, version))));
      expect(createHash('sha256').update(JSON.stringify(all)).digest('hex').slice(0, 16), `version ${version}`).toBe(PRINTS[version]);
    }
  }, 60_000);

  it('never changes the small form of them, which lists show', () => {
    // The whole logo may be the same and what is seen of it at the size of a line another: see `small.ts` and `render.ts`.
    // If this fails, the logos in the lists of games under way have changed.
    const print = createHash('sha256');
    for (const sector of [...Object.keys(TASTES), 'nessuno']) for (let i = 0; i < 40; i++) {
      const logo = generateLogo(11, i, `Alvella${i} Officine`, sector, 1);
      const { logo: simple, box } = smallForm(logo);
      print.update(JSON.stringify([simple.elements, box, renderLogo(logo, { size: 20 })]));
    }
    expect(print.digest('hex').slice(0, 16)).toBe('e49392d224852555');
  }, 60_000);

  it('keeps drawings that came later out of older games', () => {
    // Choices are kept for each sector: under another name, a sector nobody knows is worked out again.
    const shown = (sector: string) => new Set(Array.from({ length: 300 }, (_, i) => generateLogo(11, i, `Alvella${i} Officine`, sector)).flatMap((l) => l.elements.map((e) => (e.kind === 'symbol' ? e.id : ''))));
    const id = [...shown('ignoto')].filter((x) => shown('ignoto due').has(x)).find((x) => x !== '')!;
    BORN_LATER[id] = LOGO_GENERATOR + 1;
    try {
      expect(isBornBy(id, LOGO_GENERATOR)).toBe(false);
      expect(isBornBy(id, LOGO_GENERATOR + 1)).toBe(true);
      expect(shown('ignoto tre').has(id)).toBe(false);
    } finally {
      delete BORN_LATER[id];
    }
  }, 60_000);

  it('keeps every drawing a game under way may show', () => {
    // If this fails, a drawing of a published version was taken away, or changed in what logos are made with.
    // New drawings go in `BORN_LATER`, and are not in this list.
    const old = Object.entries(DRAWINGS).filter(([id]) => isBornBy(id, 1)).sort(([a], [b]) => (a < b ? -1 : 1));
    expect(old.length).toBeGreaterThan(1000);
    expect(createHash('sha256').update(JSON.stringify(old)).digest('hex').slice(0, 16)).toBe('f00ffc55022040fc');
  });

  it('does not make logos for a version it does not know', () => {
    for (const version of [0, LOGO_GENERATOR + 1, 1.5, NaN]) expect(() => generateLogo(1, 1, 'Alvella', 'media', version), String(version)).toThrow(RangeError);
  });

  it('gives a company the same logo every time, and works it out once', () => {
    const logo = companyLogo(3, 9, 'Alvella Officine', 'moda', 1);
    expect(logo).toEqual(generateLogo(3, 9, 'Alvella Officine', 'moda', 1));
    expect(companyLogo(3, 9, 'Alvella Officine', 'moda', 1)).toBe(logo);
    expect(companyLogo(4, 9, 'Alvella Officine', 'moda', 1)).not.toBe(logo);
  });

  it('makes hundreds of new logos in the time of a glance', () => {
    const from = performance.now();
    for (let i = 0; i < 300; i++) generateLogo(77, i, `${String.fromCharCode(65 + (i % 26))}lvella ${String.fromCharCode(65 + (i % 23))}fficine`, i % 2 === 0 ? 'moda' : 'fintech');
    // About 0.2 s; it was several before pairs of letters were measured quickly. The room is for busy machines.
    expect(performance.now() - from).toBeLessThan(2000);
  });

  it('writes names of other alphabets with the letters it has, and draws a figure alone where it has none', () => {
    expect(latin('Ørvel Æther Łódź Straße Đuro Þór ØRVEL ÞÓR')).toBe('Orvel Aether Lódź Strasse Duro Thór ORVEL THÓR');
    expect(latin('Заря Юпитер ΔΕΑ Ωμέγα')).toBe('Zarya Yupiter DEA Omega');
    expect(wordsOf('Ørvel Łódź')[0]!.toUpperCase()).toContain('ORVEL');
    expect(setText('Ø', 'grottesco').width).toBe(setText('O', 'grottesco').width);
    for (const sector of Object.keys(TASTES)) for (let i = 0; i < 20; i++) {
      const logo = generateLogo(5, i, '東風山川', sector);
      expect(logo.elements.filter((e) => e.kind === 'text'), sector).toEqual([]);
      expect(logo.elements.some((e) => e.kind === 'symbol'), sector).toBe(true);
    }
  });

  it('saves as many colours as eight elements can have', () => {
    const colour = (i: number) => `#${(0x203040 + i * 0x010307).toString(16)}`;
    const elements = Array.from({ length: 8 }, (_, i): LayeredLogo['elements'][number] => ({
      kind: 'symbol', id: 'lion.geometrico', x: 50, y: 50, size: 40, colours: [0, 1, 2, 3].map((k) => colour(i * 5 + k)), outline: { width: 2, colour: colour(i * 5 + 4) },
    }));
    const logo: LayeredLogo = { style: 'geometrico', width: 100, elements };
    expect(readSavedLogo(JSON.parse(JSON.stringify(saveLogo(logo))))).toEqual(logo);
  });

  it('gives companies signs of their own trade, and beasts for no reason only now and then', () => {
    expect(missingSubjects((id) => Object.keys(DRAWINGS).some((d) => d.startsWith(`${id}.`)))).toEqual([]);
    const weights = Object.keys(TASTES).flatMap((sector) => Array.from({ length: 60 }, (_, i) => generateLogo(5, i, `Alvella${i} Officine`, sector))
      .flatMap((l) => l.elements.flatMap((e) => (e.kind === 'symbol' ? [TASTES[sector]!.subjects[e.id.split('.')[0]!]!] : [])).slice(0, 1)));
    expect(weights.filter((w) => w >= 1).length / weights.length).toBeGreaterThan(0.8);
    expect(weights.filter((w) => w < 0.1).length / weights.length).toBeLessThan(0.04);
  }, 60_000);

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
