/** The article before the surname of a family, as anybody would say it. */
import { expect, it, test } from 'vitest';
import rawNames from '../../src/datapacks/fittizio-it/names.json';
import { houseNewsText } from '../../src/i18n/houseNews';
import { housesPage } from '../../src/i18n/housesPage';
import { fillFamily, wantsGli } from '../../src/i18n/surnames';
import { HOUSE_TOLD } from './samples/houses';

it.each([
  ['Benedetti', 'i'], ['Salvadori', 'i'], ['Serpieri', 'i'], ['Carminati', 'i'], ['Pinto', 'i'], ['Gallo', 'i'],
  ['Orlandi', 'gli'], ['Ubaldi', 'gli'], ['Stefanelli', 'gli'], ['Zaccagnini', 'gli'], ['Gnudi', 'gli'], ['Psaro', 'gli'], ['Xibilia', 'gli'], ['Ymeri', 'gli'], ['Scotti', 'gli'], ['Sbrana', 'gli'], ['Èboli', 'gli'],
])('%s: %s', (name, article) => expect(wantsGli(name) ? 'gli' : 'i').toBe(article));

test('goes with whatever stands before it, small or large, and only before a name', () => {
  const say = (name: string) => fillFamily('I {name}, i {name}, dei {name}, ai {name}, dai {name}, nei {name}; fra i {name}. Dei {n} soci.', { name, n: '3' });
  expect(say('Orlandi')).toBe('Gli Orlandi, gli Orlandi, degli Orlandi, agli Orlandi, dagli Orlandi, negli Orlandi; fra gli Orlandi. Dei 3 soci.');
  expect(say('Benedetti')).toBe('I Benedetti, i Benedetti, dei Benedetti, ai Benedetti, dai Benedetti, nei Benedetti; fra i Benedetti. Dei 3 soci.');
  expect(fillFamily('I {a} e i {b}', { a: 'Ubaldi', b: 'Rocchi' })).toBe('Gli Ubaldi e i Rocchi');
});

test('is right in all that is told of them, whatever the two are called', () => {
  const surnames = rawNames.last;
  for (const [i, house] of surnames.entries()) {
    const other = surnames[(i + 1) % surnames.length]!, said = [housesPage.of, housesPage.ofMine, housesPage.treeOf, housesPage.ally.title, housesPage.peace.title, housesPage.card].map((line) => fillFamily(line, { name: house }));
    for (const { kind, about, data } of HOUSE_TOLD.filter((_, k) => k % 7 === i % 7)) said.push(houseNewsText({ kind, about, data: { ...data, house, with: other } }) ?? '');
    for (const name of [house, other]) for (const line of said) expect(line).not.toMatch(new RegExp(`(^|[ ’])(${wantsGli(name) ? 'i|dei|ai' : 'gli|degli|agli'}) ${name}(?!\\p{L})`, 'iu'));
  }
});
