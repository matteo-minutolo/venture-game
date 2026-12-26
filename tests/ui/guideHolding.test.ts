/** The figures that the guide, the decisions and the pages say of holdings are those of the rules: a text cannot read them, so this does. Those with an asterisk may move with the calibration: then this says which sentences are to be written again. */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import events from '../../src/datapacks/fittizio-it/holdingEvents.json';
import holding from '../../src/datapacks/fittizio-it/holding.json';
import params from '../../src/datapacks/fittizio-it/params.json';
import { FAIR_WITHIN } from '../../src/engine/fairPrice';
import { URGENT_RUNWAY_MONTHS } from '../../src/engine/mandate';
import { fmtMoney, fmtPct } from '../../src/i18n/format';
import { holdingTold } from '../../src/i18n/group';
import { groupPage } from '../../src/i18n/groupPage';
import { it } from '../../src/i18n/it';

const WORDS = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci'];
const guide = readFileSync('docs/come-provare.md', 'utf8'), said = readFileSync('docs/decisioni-strato-4b.md', 'utf8');
const euros = (cents: number) => fmtMoney(cents).replaceAll('\u00a0', ' '), whole = (x: number) => `${Math.round(x * 100)}%`;
const { tax, discount, listing, buyout } = holding;

describe('the figures of holdings', () => {
  test('what it saves, and when', () => {
    expect([tax.sale, tax.leastDays]).toEqual([tax.dividend, 365]);
    for (const text of [guide, said]) {
      expect(text).toContain(`l'${fmtPct(tax.sale)}* sul guadagno`);
      expect(text).toContain(`${whole(params.taxRate)}*`);
      expect(text).toContain(`il ${whole(tax.leastPart)}*`);
      expect(text).toContain('da almeno un anno*');
    }
    expect(said).toContain(`I dividendi che le arrivano pagano l'${fmtPct(tax.dividend)}*`);
  });

  test('what it costs', () => {
    for (const text of [guide, said]) for (const amount of [euros(holding.foundingCost), `${euros(holding.costY)} l'anno`, euros(holding.perCompanyY)]) expect(text).toContain(`${amount}*`);
    expect(said).toContain(`${holding.attention}* punti di attenzione`);
    expect(said).toContain(`${WORDS[holding.reserveMonths]}* mesi di spese`);
    for (const text of [guide, said]) expect(text).toContain(`${WORDS[holding.maxLevels]}* piani`);
  });

  test('for how much less it goes', () => {
    expect(said).toContain(`il ${whole(discount.base)}* in meno`);
    expect(said).toContain(`non paga dividendi da ${WORDS[discount.years]} anni*`);
    expect(said).toContain(`Mai più del ${whole(discount.most)}* in meno`);
  });

  test('who must agree, and at what price', () => {
    expect(holding.boardPart).toBe(0.2);
    expect(said).toContain('Oltre un quinto*');
    for (const text of [said, it.errors.unfairPrice]) expect(text).toContain(`al più il ${whole(FAIR_WITHIN)} sopra o sotto`);
    expect(said).toContain(`entro ${buyout.answerDays} giorni*`);
    expect(said).toContain(`Per ${WORDS[Math.round(buyout.everyDays / 30)]} mesi* non se ne può fare un altro`);
    for (const text of [it.errors.namedLately, holdingTold.buyout.noMoney, holdingTold.buyout.tooLow, groupPage.change.buyout.text]) expect(text).toContain(`${WORDS[Math.round(buyout.everyDays / 30)]} mesi`);
    expect(said).toContain(`(al più il ${whole(FAIR_WITHIN)} sotto)`);
  });

  test('when an own company may go in, and when money is little', () => {
    // The very name of the stage, as everywhere else.
    for (const text of [guide, said, it.errors.stillAnIdea, groupPage.first.noneYet, groupPage.change.refusals.stillAnIdea]) expect(text).toContain(it.stage.early);
    for (const text of [guide, said, groupPage.red.little]) expect(text).toContain(`meno di ${WORDS[URGENT_RUNWAY_MONTHS]} mesi`);
    expect(groupPage.desk.dividend.lastsSix).toContain(`${WORDS[holding.reserveMonths]} mesi`);
  });

  test('going public, also where it is refused', () => {
    expect(listing.float).toBe(0.25);
    for (const text of [guide, said]) expect(text).toMatch(/un quarto\*/i);
    expect(said).toContain(`almeno ${listing.years} anni*, ${listing.companies} aziende* che lavorano e ${listing.least / 100 / 1e6} milioni* dentro`);
    expect(it.errors.tooYoung).toContain(`almeno ${listing.years} anni`);
    expect(it.errors.tooFewCompanies).toContain(`almeno ${listing.companies} che lavorano`);
    expect(it.errors.tooSmall).toContain(`almeno ${listing.least / 100 / 1e6} milioni`);
    expect(said).toContain(`al massimo ${WORDS[listing.inLine]}* sono in borsa`);
    expect(said).toContain(`a ${WORDS[listing.yearsApart]} anni* l'una dall'altra`);
  });

  test('has as many events as the game, and names the buttons as they are', () => {
    expect(said).toContain(`Ci sono ${events.length} eventi nuovi`);
    const { first, change, desk, knot } = groupPage;
    for (const name of [first.why, first.whyNot, first.go, knot.move, desk.titles.dividend, groupPage.via.label, change.deeds.sub.name, change.deeds.join.name, change.deeds.dissolve.name, change.deeds.merge.name, change.deeds.branch.name, change.deeds.join.go, change.deeds.sub.go]) expect(guide).toContain(name);
  });
});
