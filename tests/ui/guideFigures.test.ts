/** The figures that the guide and the decisions say in words are those of the rules: a text cannot read them, so this does. */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { minCapital } from '../../src/engine/founding';
import { URGENT_RUNWAY_MONTHS } from '../../src/engine/mandate';
import { MOST_MONTHS_BELOW } from '../../src/engine/rounds';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import family from '../../src/datapacks/fittizio-it/family.json';
import familyEvents from '../../src/datapacks/fittizio-it/familyEvents.json';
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
    expect(decisions).toContain(`Un aumento vende al massimo il ${partMost * 100}% di un'azienda ancora piccola`);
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

test('the figures of bargaining, in the guide and in the decisions', () => {
  const said = readFileSync('docs/decisioni-strato-4c.md', 'utf8'), { rounds, room, named, shutMonths } = rawFittizioIt.params.bargain;
  for (const text of [guide, said]) expect(text).toMatch(new RegExp(`risparmia al massimo il ${room.hire * 100}%`));
  for (const text of [guide, said]) expect(text).toContain(`Puoi chiedere fino al ${named.hire * 100}%* in meno`);
  expect(guide).toContain(`Hai ${WORDS[rounds]} proposte*`);
  expect(said).toContain(`Puoi fare ${WORDS[rounds]} proposte`);
  // «Il mese dopo», here and on the page.
  expect(shutMonths.hire).toBe(1);
});

/** Those with an asterisk may move with the calibration: then this says which sentences are to be written again. */
describe('the figures of the family, in the guide and in the decisions', () => {
  const said = readFileSync('docs/decisioni-strato-4a.md', 'utf8');
  const { marriage, children, upbringing, health, dynasty } = family;
  const euros = (cents: number) => fmtMoney(cents).replaceAll('\u00a0', ' ');
  const three = (costs: number[]) => `${costs.slice(0, 2).map(euros).join(', ')} o ${euros(costs[2]!)}`;

  test('marrying, and parting', () => {
    expect(guide).toContain(`Servono almeno ${WORDS[marriage.warmth.leastMonths]} mesi*`);
    expect(said).toContain(`Ci si sposa dopo almeno ${WORDS[marriage.warmth.leastMonths]} mesi*`);
    expect(said).toContain(`${three(marriage.wedding)}*`);
    expect(said).toContain(`Al massimo ${WORDS[marriage.gesturesAMonth]} occasioni al mese*`);
    expect([marriage.settlement.part, marriage.settlement.most, marriage.spouseLiving, marriage.cold.months]).toEqual([0.25, 0.5, 0.2, 12]);
  });

  test('children, and adoption', () => {
    expect(said).toContain(`Un bambino costa ogni mese** ${three(children.livingM)}*`);
    expect(said).toContain(`Costa ${euros(children.adoption.cost)}*`);
    expect(said).toContain(`da pochi mesi a ${children.adoption.ages[1]} anni*`);
    expect(said).toContain(`Ogni anno ${WORDS[children.adoption.aYear]} bambini`);
    expect(said).toContain(`fino a ${WORDS[children.most]} figli*`);
    expect(said).toContain(`non prima di ${WORDS[children.waitMonths]} mesi`);
    expect(guide).toContain(`puoi scegliere il nome, per ${children.nameDays} giorni*`);
  });

  test('schools', () => {
    const [first, second, third] = upbringing.ages;
    for (const text of [guide, said]) expect(text).toContain(`dei ${first}, degli ${second} e dei ${third} anni*`);
    expect(guide).toContain(`Quella privata costa ${euros(upbringing.schools.private.costY)} l'anno*, quella all'estero ${euros(upbringing.schools.abroad.costY)}*`);
    expect(said).toContain(`| Privata | ${euros(upbringing.schools.private.costY)} |`);
    expect(said).toContain(`| All'estero | ${euros(upbringing.schools.abroad.costY)} |`);
    expect(said).toContain(`Hai ${upbringing.answerDays} giorni*`);
    expect(said).toContain(`Dai ${upbringing.mentor.fromAge} anni puoi cercargli un maestro`);
  });

  test('care, and what is told', () => {
    const [, specialists, best] = health.care;
    expect(said).toContain(`Le cure costano ${euros(specialists!.costM)} o ${euros(best!.costM)} al mese*`);
    expect([specialists!, best!].map(({ quicker }) => WORDS[Math.round(12 / (1 + quicker))])).toEqual(['nove', 'sette']);
    expect(said).toContain(`al massimo ${WORDS[dynasty.noticesAYear]} avvisi all'anno*`);
    expect(said).toContain(`al massimo ${WORDS[dynasty.cardsAYear]} all'anno*`);
    // A sign so long before: the shortest illness, and the shortest last stretch.
    const least = (serious: number[], last: number[]) => WORDS[serious[0]! + last[0]!];
    expect(said).toContain(`almeno ${least(health.conditions.serious.months, health.conditions.lastStretch.months)} mesi prima, ${least(health.old.serious, health.old.lastStretch)} dopo i ${health.oldFrom} anni`);
  });

  test('has as many events as the game', () => {
    expect(said).toContain(`Ci sono ${familyEvents.length} eventi nuovi sulla famiglia`);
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
