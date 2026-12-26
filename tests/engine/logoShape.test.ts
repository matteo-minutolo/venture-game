import { describe, expect, it } from 'vitest';
import { LOGO_ELEMENTS_MOST, LOGO_LENGTH_MOST, isLogoShape } from '../../src/engine/logoShape';

const element = (...more: unknown[]) => ['s', 'cerchio', 10, -4.5, 60, '01', 0, 0, ...more];
const logo = (...elements: unknown[]) => [2, 'linea', 100, 'ff0000,', elements];
/** A logo whose JSON is that long. */
const ofLength = (n: number) => logo([`${'a'.repeat(n - JSON.stringify(logo([''])).length)}`]);

describe('a logo is a short list and nothing else', () => {
  it.each<[string, unknown]>([
    ['no elements', logo()],
    ['an element with an outline', logo(element([1.5, '0']))],
    ['as many elements as there may be', logo(...Array.from({ length: LOGO_ELEMENTS_MOST }, () => element()))],
    ['as many characters as there may be', ofLength(LOGO_LENGTH_MOST)],
    ['what a later version of the drawing may write', [3, 'linea', 100, '', []]],
  ])('takes %s', (_, x) => {
    expect(isLogoShape(x)).toBe(true);
  });

  const cycle: unknown[] = logo(element());
  (cycle[4] as unknown[][])[0]!.push(cycle);
  const row = logo(element()) as unknown[];
  it.each<[string, unknown]>([
    ['nothing', undefined], ['null', null], ['a text', JSON.stringify(row)], ['named values', { ...row }],
    ['an entry too few', row.slice(0, 4)], ['an entry too many', [...row, 0]],
    ['a version in words', ['2', ...row.slice(1)]], ['a style that is a number', [2, 1, ...row.slice(2)]],
    ['a width that is no number', [2, 'linea', NaN, '', []]], ['colours in a list', [2, 'linea', 100, ['ff0000'], []]],
    ['elements that are no list', [2, 'linea', 100, '', 'abc']], ['an element that is no list', logo('cerchio')],
    ['a missing element', [2, 'linea', 100, '', new Array(1)]],
    ['a missing part of an element', logo(new Array(3))],
    ['one element too many', logo(...Array.from({ length: LOGO_ELEMENTS_MOST + 1 }, () => []))],
    ['one character too many', ofLength(LOGO_LENGTH_MOST + 1)],
    ['a function', logo(element(() => 1))], ['NaN', logo(element(NaN))], ['no end', logo(element(Infinity))],
    ['a truth value', logo(element(true))], ['null in an element', logo(element(null))],
    ['named values in an element', logo(element({ x: 1 }))],
    ['two outlines', logo(element([1, '0'], [1, '0']))], ['a list in an outline', logo(element([1, ['0']]))],
    ['itself', cycle],
  ])('refuses %s', (_, x) => {
    expect(isLogoShape(x)).toBe(false);
  });
});
