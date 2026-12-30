/** The figures that the guide, the decisions and the page say of the great families are those of the rules: a text cannot read them, so this does. Those with an asterisk may move with the calibration: then this says which sentences go with them. */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import events from '../../src/datapacks/fittizio-it/houseEvents.json';
import houses from '../../src/datapacks/fittizio-it/houses.json';
import { fmtMoney } from '../../src/i18n/format';
import { familyPage } from '../../src/i18n/familyPage';
import { housesPage } from '../../src/i18n/housesPage';

const guide = readFileSync('docs/come-provare.md', 'utf8'), said = readFileSync('docs/decisioni-strato-4d.md', 'utf8');
const NUMBERS: Record<number, string> = { 1: 'primo', 2: 'due', 4: 'quattro', 6: 'sei', 10: 'dieci', 15: 'quindici', 20: 'venti' };
const { rise, fall, ties, prestige, news, perScale } = houses, part = `${Math.round(100 * rise.votes)}%`;

describe('the figures of the great families', () => {
  test('how many there are, and what makes one', () => {
    expect(said).toContain(`Nel mondo ci sono ${NUMBERS[perScale]}* famiglie`);
    expect(guide).toContain(`ci sono ${NUMBERS[perScale]} famiglie`);
    expect(said).toContain(`almeno il ${part}* dei voti`);
    expect(guide).toContain(`almeno il ${part}* dei voti`);
    for (const text of [guide, said]) expect(text).toContain(`fra le ${rise.richest}* persone più ricche`);
    expect(guide).toContain(`${rise.stars} stelle*`);
    expect(said).toContain(`almeno ${rise.stars} stelle*`);
    for (const text of [guide, said]) expect(text).toContain(`almeno lo ${String(100 * rise.weight).replace('.', ',')}%*`);
    // Any that has grown holds one up: the page and both texts say so.
    expect(fall.weight).toBe(0);
    expect(housesPage.fadingMine).toContain('Va bene anche un’azienda che pesa poco');
    for (const text of [guide, said]) expect(text).toContain('anche se pesa poco');
    expect(said).toContain(`per ${NUMBERS[fall.years]} anni* non conta più in nessuna azienda matura o in borsa`);
  });

  test('that to lead makes more than three times as much of a name as to have the largest part', () => {
    expect(1 / prestige.heldPart).toBeGreaterThan(3);
    for (const text of [housesPage.nameWorth, housesPage.nameWorthOne]) expect(text).toContain('più del triplo, se le guida uno di voi');
    expect(said).toContain('sale più del triplo*');
  });

  test('how ties begin, how long they last, and what peace costs', () => {
    expect(said).toContain(`da ${NUMBERS[ties.partnersYears]} anni* da soci`);
    expect(guide).toContain(`dopo ${NUMBERS[ties.partnersYears]} anni* da soci`);
    expect(said).toContain(`Durano almeno ${NUMBERS[ties.allianceYears]} anni*`);
    expect(said).toContain(`Durano ${NUMBERS[ties.feudYears]} anni*`);
    expect(said).toContain(`${NUMBERS[ties.mostOurs]}* alleanze e ${NUMBERS[ties.mostOurs]}* liti insieme.** Le altre ${NUMBERS[ties.most]}*`);
    expect(said).toContain(`l'${100 * ties.peacePart}%* di quello che possiede l'altra famiglia, e almeno ${fmtMoney(ties.peaceLeast).replaceAll('\u00a0', ' ')}*`);
    expect(ties.restMonths).toBe(12);
    for (const text of [guide, said]) {
      expect(text).toContain('er il primo anno* non');
      expect(text).toContain(`almeno il ${100 * ties.partnersPart}%* di`);
    }
  });

  test('who has their companies after them', () => {
    expect([houses.ways.marriedOut, familyPage.ofHouse.leaves]).toEqual([0, 'Le famiglie lasciano le aziende a chi porta avanti il loro nome: a chi si sposa in un’altra famiglia va la sua parte dei soldi.']);
    expect(said).toContain('A chi si sposa in un\'altra famiglia va la sua parte dei soldi');
    expect(guide).toContain('va solo la sua parte dei soldi');
  });

  test('how much one hears of them', () => {
    expect(said).toContain(`al massimo ${NUMBERS[news.aYear]}* notizie l'anno`);
    expect(said).toContain(`Ci sono ${events.length} eventi nuovi`);
    expect(news.keptYears).toBe(40);
    for (const text of [guide, said]) expect(text).toContain('quarant\'anni*');
    // How far one company takes a name, held or led (`nameLimit`): 1 to 5 stars, by halves.
    const starsOf = (credit: number) => Math.round(2 * (1 + (4 * credit) / (credit + prestige.half))) / 2;
    expect([starsOf(prestige.heldPart), starsOf(1)]).toEqual([2, 3.5]);
    expect(said).toContain('porta a 2 stelle*. Una guidata da voi a 3 e mezzo*');
  });
});
