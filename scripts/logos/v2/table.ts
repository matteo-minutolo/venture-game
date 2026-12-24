/** Puts together what every style says of its drawings, in the one form the program reads. */
import { flatten } from '../../../src/logos/v2/pen';
import { SYMBOLS } from '../../../src/logos/v2/styles';
import { CATALOGUE as ARALDICO_1 } from '../../../src/logos/v2/styles/araldico/index';
import { DECO_NAMES } from '../../../src/logos/v2/styles/deco/names';
import { FIRST, NATURAL } from '../../../src/logos/v2/styles/first';
import { GEOMETRICO_1 } from '../../../src/logos/v2/styles/geometrico';
import { CATALOGUE as INCISIONE_1 } from '../../../src/logos/v2/styles/incisione/index';
import { INTAGLIO_NAMES } from '../../../src/logos/v2/styles/intaglio/names';
import { ISOMETRICO_1 } from '../../../src/logos/v2/styles/isometrico/subjects';
import { LINEA_1 } from '../../../src/logos/v2/styles/linea/info';
import { CATALOGUE as MASCOTTE_1 } from '../../../src/logos/v2/styles/mascotte/index';
import { NEGATIVO_1 } from '../../../src/logos/v2/styles/negativo/info';
import { SCRITTA_1 } from '../../../src/logos/v2/styles/scritta';
import { SFUMATO_1 } from '../../../src/logos/v2/styles/sfumato/info';
import { VINTAGE_NAMES } from '../../../src/logos/v2/styles/vintage/names';

interface Said { name: string; parts: readonly string[]; inks?: readonly string[]; letters?: readonly string[]; wide?: number }

const bySubject = (style: string, list: Record<string, Said>): Record<string, Said> => Object.fromEntries(Object.entries(list).map(([id, s]) => [`${id}.${style}`, s]));

function first(line: string): Said {
  const [names, inks, letters, wide] = line.split(';');
  const [name, ...parts] = names!.split('|');
  return { name: name!, parts, inks: inks!.split(' ').map((c) => `#${c}`), ...(letters === undefined ? {} : { letters: letters.split(','), wide: Number(wide) }) };
}

const SAID: Record<string, Said> = {
  ...Object.fromEntries(Object.entries(FIRST).map(([id, line]) => [id, first(line)])),
  ...bySubject('geometrico', GEOMETRICO_1), ...bySubject('isometrico', ISOMETRICO_1), ...bySubject('scritta', SCRITTA_1), ...bySubject('linea', LINEA_1), ...bySubject('negativo', NEGATIVO_1),
  ...bySubject('sfumato', SFUMATO_1), ...DECO_NAMES, ...VINTAGE_NAMES, ...INTAGLIO_NAMES, ...ARALDICO_1, ...INCISIONE_1, ...MASCOTTE_1,
};

/** Colours to begin with, for the styles that work with a few inks whatever the subject. */
const HOUSE: Record<string, (natural: string) => string[]> = {
  intaglio: (n) => ['#f6ead2', n], deco: (n) => ['#e6c884', n], vintage: (n) => ['#f3dfb6', '#c98f4e', n, '#2f6f62'],
};

function natural(subject: string): string {
  const colour = NATURAL[subject];
  if (colour === undefined) throw new Error(`no natural colour for ${subject}: see styles/first.ts`);
  return colour;
}

function boundsOf(id: string): number[] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const part of SYMBOLS[id]!) {
    if (part.cut === true) continue;
    const by = (part.line ?? 0) / 2;
    for (const [x, y] of flatten(part.inside ?? part.d, 6).flat()) [x0, y0, x1, y1] = [Math.min(x0, x - by), Math.min(y0, y - by), Math.max(x1, x + by), Math.max(y1, y + by)];
  }
  return [x0, y0, x1 - x0, y1 - y0].map(Math.round);
}

interface Row { id: string; names: string; inks: string; box: number[]; letters?: string; wide?: number | undefined }

function rows(): Row[] {
  return Object.keys(SYMBOLS).sort().map((id) => {
    const said = SAID[id];
    if (said === undefined) throw new Error(`no names for ${id}`);
    const [subject, style] = id.split('.') as [string, string];
    const inks = said.inks ?? HOUSE[style]!(natural(subject));
    const count = 1 + Math.max(...SYMBOLS[id]!.map((p) => Math.max(p.cut === true ? 0 : p.c, p.fade?.to ?? 0)));
    const parts = Array.from({ length: count }, (_, i) => said.parts[i] ?? '');
    return {
      id, box: boundsOf(id), names: [said.name, ...parts].join('|').replaceAll("'", '’'),
      inks: Array.from({ length: count }, (_, i) => (inks[i] ?? inks.at(-1)!).slice(1).toLowerCase()).join(' '),
      ...(said.letters === undefined ? {} : { letters: said.letters.join(' '), wide: said.wide }),
    };
  });
}

const BY_HAND = 'Written by `scripts/logos/v2/makeIndex.ts`, not to be changed by hand:';

/** The two files: what is needed to put a logo together, and the words of the editor, which only the editor loads. */
export function drawingsTables(): { drawings: string; names: string } {
  const all = rows();
  return {
    drawings: `/** ${BY_HAND} the measures and colours of each drawing, known without loading it. */

/** First colours; left, top, width and height; the letters it can stand for, and its width in a word. */
export type Line = [inks: string, box: [number, number, number, number], letters?: string, wide?: number];

export const DRAWINGS: Record<string, Line> = {
${all.map((r) => `  '${r.id}': ['${r.inks}', [${r.box.join(', ')}]${r.letters === undefined ? '' : `, '${r.letters}', ${r.wide}`}],`).join('\n')}
};
`,
    names: `/** ${BY_HAND} the name of each drawing and what each of its colours paints; empty for a colour that shows nowhere. */
export const NAMES: Record<string, string> = {
${all.map((r) => `  '${r.id}': '${r.names}',`).join('\n')}
};
`,
  };
}
