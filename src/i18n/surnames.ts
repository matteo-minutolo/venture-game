/**
 * The article before the surname of a family: «i Benedetti» and «gli Orlandi», «dei Rocchi» and «degli Zaccagnini». The templates say «i {name}», and here it becomes what the name asks for: before a vowel, an s
 * followed by a consonant, z, x, y, gn, ps and pn.
 */
import { fill } from './it';

const GLI = /^(?:[aeiouàèéìòù]|s[^aeiouàèéìòù]|[zxy]|gn|ps|pn)/i;
export const wantsGli = (name: string): boolean => GLI.test(name.trim());

const BEFORE: Record<string, string> = { i: 'gli', dei: 'degli', ai: 'agli', dai: 'dagli', nei: 'negli', sui: 'sugli' };
const ARTICLE = /(^|[^\p{L}])(i|dei|ai|dai|nei|sui) \{(\w+)\}/giu;

/** As `fill`, for a line in which an article stands before the name of a family. */
export const fillFamily = (line: string, words: Record<string, string>): string =>
  fill(line.replace(ARTICLE, (whole, before: string, article: string, key: string) => {
    if (words[key] === undefined || !wantsGli(words[key])) return whole;
    const other = BEFORE[article.toLowerCase()]!;
    return `${before}${article[0] === article[0]!.toLowerCase() ? other : other[0]!.toUpperCase() + other.slice(1)} {${key}}`;
  }), words);
