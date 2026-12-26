/** The figures that the guide and the decisions say in words are those of the rules: a text cannot read them, so this does. */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { minCapital } from '../../src/engine/founding';
import { URGENT_RUNWAY_MONTHS } from '../../src/engine/mandate';
import { MOST_MONTHS_BELOW } from '../../src/engine/rounds';
import founder from '../../src/datapacks/fittizio-it/founder.json';
import params from '../../src/datapacks/fittizio-it/params.json';
import { career } from '../../src/i18n/career';
import { founding } from '../../src/i18n/founding';
import { fmtMoney } from '../../src/i18n/format';
import { it } from '../../src/i18n/it';
import { withPlayer } from '../engine/helpers';

const WORDS = ['zero', 'un', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici'];
const guide = readFileSync('docs/come-provare.md', 'utf8');
const decisions = readFileSync('docs/decisioni-strato-2c.md', 'utf8');
const { askBelowMonths, partMost } = founder.idea.rounds;

describe('the figures of who founds, in the guide', () => {
  test('when investors listen, and how much of it a round sells', () => {
    expect(guide).toContain(`restano soldi per meno di ${WORDS[askBelowMonths]} mesi`);
    expect(decisions).toContain(`ha soldi per ${WORDS[askBelowMonths]} mesi o più, gli investitori non ti ascoltano`);
    const [least, most] = [Math.min(...partMost), Math.max(...partMost)];
    expect(decisions).toContain(`Un aumento vende al massimo il ${least * 100}% di un'azienda ancora piccola, o il ${most * 100}% se l'idea convince`);
    expect(decisions).toContain(`Il massimo è il ${least * 100}%, o il ${most * 100}% per le idee`);
    expect([most, decisions.includes('Un aumento vende al massimo un quarto')]).toEqual([0.25, true]);
  });

  test('what it takes to begin', () => {
    const w = withPlayer('large');
    const least = w.pack.sectors.map(({ id }) => minCapital(w, id));
    const amount = (cents: number) => `${fmtMoney(cents).replace(/[^\d.]/g, '')} €`;
    expect(decisions).toContain(`Servono almeno ${amount(minCapital(w, 'software'))} per il software, fino a ${amount(Math.max(...least))} in altri settori.`);
  });

  test('what it takes to hire', () => {
    expect(guide).toContain(`soldi per ${WORDS[params.team.hireMinRunwayMonths]} mesi`);
  });
});

test('how long a company may stay below zero', () => {
  const months = `dopo ${WORDS[MOST_MONTHS_BELOW]} mesi sotto zero fallisce comunque`;
  for (const text of [founding.red.grace, guide, decisions]) expect(text).toContain(months);
});

test('the months of money below which time stops, wherever they are said', () => {
  const months = `meno di ${WORDS[URGENT_RUNWAY_MONTHS]} mesi`;
  for (const text of [it.news.text.shortOfCash.plain, it.news.shortOfCashAlone, guide, decisions]) expect(text).toContain(months);
  expect(JSON.stringify(career)).toContain(months);
});
