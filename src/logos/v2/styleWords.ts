/** Words that ask for one way of drawing, and what the broader words for a taste mean for the thirteen styles. */
import type { StyleId as TasteWord } from '../vocabulary';
import type { StyleId } from './catalogue';

const WORDS: Partial<Record<StyleId, string>> = {
  mascotte: 'mascotte, mascot, personaggio, cartone animato, fumetto, cartoon, pupazzo, con gli occhi', deco: 'art deco, deco, liberty, anni venti, anni trenta', linea: 'linea unica, una linea, un tratto, tratto unico, line art, al tratto, filo unico',
  araldico: 'araldico, araldica, stemma, blasone, stemma nobiliare, scudo araldico, gonfalone', incisione: 'incisione, inciso, xilografia, stampa antica, tratteggio, acquaforte, bulino', vintage: 'vintage, retro, insegna, vecchia insegna, etichetta d epoca, anni cinquanta',
  sfumato: 'sfumato, sfumatura, gradiente, sfumature', negativo: 'spazio negativo, spazio vuoto, negativo', monogramma: 'monogramma, iniziali intrecciate, lettere intrecciate', intaglio: 'linoleum, timbro, intagliato, intaglio, ritagliato',
  isometrico: 'isometrico, tridimensionale, in tre dimensioni, in 3d, volumetrico', geometrico: 'geometrico, geometria', scritta: 'lettera che diventa, scritta figurata, gioco di parole',
};
export const STYLES_SAID: [word: string, style: StyleId][] = Object.entries(WORDS).flatMap(([style, list]) => list.split(', ').map((word): [string, StyleId] => [word, style as StyleId]));

export const TASTE_STYLES: Record<TasteWord, Partial<Record<StyleId, number>>> = {
  modern: { geometrico: 5, negativo: 5, sfumato: 5, linea: 4, isometrico: 3, scritta: 3 },
  classic: { araldico: 5, incisione: 5, vintage: 5, deco: 4, monogramma: 3, linea: 1 },
  elegant: { linea: 5, deco: 5, monogramma: 3, incisione: 4, araldico: 3, negativo: 2, sfumato: 2 },
  playful: { mascotte: 6, geometrico: 4, scritta: 4, intaglio: 3, isometrico: 3, vintage: 1.5, sfumato: 1.5 },
  technical: { isometrico: 5, geometrico: 5, negativo: 5, sfumato: 3, scritta: 2, linea: 2 },
  handmade: { intaglio: 6, incisione: 5, vintage: 5, linea: 2, araldico: 1 },
};
