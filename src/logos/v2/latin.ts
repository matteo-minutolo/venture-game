/** Letters the faces do not draw, written with those they do: names of the real world come in many alphabets. */
const pairs = (from: string, to: string) => [...from].map((c, i): [string, string] => [c, to.split(' ')[i]!]);
const LATIN = new Map<string, string>([
  ...pairs('øæœłđðþßıħŧŋəƒ', 'o ae oe l d d th ss i h t n e f'),
  ...pairs('абвгдежзийклмнопрстуфхцчшщъыьэюяієїґ', 'a b v g d e zh z i i k l m n o p r s t u f kh ts ch sh shch  y  e yu ya i ie i g'),
  ...pairs('αβγδεζηθικλμνξοπρσςτυφχψω', 'a v g d e z i th i k l m n x o p r s s t y f ch ps o'),
]);

/** The same text in letters that can be drawn; signs with no letters of ours stay as they are, and are not drawn. */
export function latin(text: string): string {
  return text.normalize('NFC').split(/(\s+)/).map(latinWord).join('');
}

function latinWord(word: string): string {
  let out = '';
  const isLoud = word === word.toUpperCase();
  for (const c of word) {
    const small = c.toLowerCase();
    // Accents are kept where the letter has one of ours: "й" and "ά" are looked up without.
    const plain = small.normalize('NFD').replace(/\p{M}/gu, '');
    const to = LATIN.get(small) ?? LATIN.get(plain);
    out += to === undefined ? c : small === c ? to : to.length > 1 && !isLoud ? to[0]!.toUpperCase() + to.slice(1) : to.toUpperCase();
  }
  return out;
}

/** Whether anything of a name can be written. */
export const canBeWritten = (text: string): boolean => /[A-Za-z0-9&]/.test(latin(text).normalize('NFD'));
