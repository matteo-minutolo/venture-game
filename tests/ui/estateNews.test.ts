/** What the news says of what one leaves: every line, of a man and of a woman, with nothing left out and nothing said of the player that may not be true. */
import { describe, expect, it } from 'vitest';
import { estateNews, estateNewsText } from '../../src/i18n/estateNews';
import type { EstateNews, EstateNewsKind } from '../../src/i18n/estateNews';

const HIM = { firstName: 'Dario', lastName: 'Conti', sex: 'm' as const };
const HER = { firstName: 'Elena', lastName: 'Ferri', sex: 'f' as const };
const M = 100_000_00;
/** Each kind, in each of the ways it can be. */
const DATA: Record<EstateNewsKind, EstateNews['data'][]> = {
  willWritten: [{ how: 'first' }, { how: 'changed' }], willMended: [{}],
  giftMade: [{ cash: M }, { companies: 1, tax: M }, { cash: M, companies: 3, tax: 0 }], giftAnswers: [{ cash: M }, { owed: M, n: 5 }],
  headDied: [{ age: 87 }, { age: 87, last: 1 }], headRetired: [{ age: 66 }], inherited: [{ cash: M, companies: 2 }, { companies: 1 }, { companies: 12, debt: 5 * M }, {}, { none: 1 }], spouseInherited: [{ sum: 702 * M, from: 'Rinaldo Sanna', fromId: 9, fromSex: 'm', relation: 'parent', large: 1 }, { sum: M, from: 'Ada Sanna', fromId: 9, fromSex: 'f', companies: 2 }], slighted: [{}], reconciled: [{}],
  seatsPassed: [{ n: 1 }, { n: 3 }], seatsLeft: [{ n: 1 }, { n: 14 }, { n: 1, voting: 1 }, { n: 12, voting: 1 }], leaderless: [{}], affairsClosed: [{}, { sum: M }], promiseCut: [{}], contactsPassed: [{ n: 1 }, { n: 12 }],
  estateTax: [{ tax: M }, { tax: 5 * M, n: 5, part: M }], taxPart: [{ part: M, left: 2 * M }], taxOver: [{}], taxWaits: [{ left: 2 * M }], taxShort: [{ part: 2 * M, cash: M, date: '2043-04-01' }, { part: 2 * M, cash: M, date: '2043-04-01', none: 1 }], taxSale: [{ sum: M }], estateSold: [{ companies: 1 }, { companies: 4 }],
  pactMade: [{}], pactRenewed: [{ n: 5 }], pactLeft: ['chose', 'esteem', 'sold', 'parted', 'died'].map((why) => ({ why })), pactLed: [{}], pactOver: [{}],
  yearsAhead: [{ date: '2160-03-03' }], lineEnds: [{}, { minor: 1 }], descendantsCame: [{ n: 1, names: 'Ada Conti' }, { n: 3, names: 'Ada, Ugo e Lia Conti' }], dynastyEnded: [{}],
};
const all = Object.entries(DATA).flatMap(([kind, some]) => some.flatMap((data) => [HIM, HER].map((about) => ({ kind: kind as EstateNewsKind, about, companyName: 'Officine Alba', data }))));
/** The lines as they are written. */
const lines = Object.values(estateNews).flatMap((one) => (typeof one === 'string' ? [one] : Object.values(one)));

describe('the news of what one leaves', () => {
  it('has words for every kind, in every way it can be', () => {
    expect(Object.keys(DATA).sort()).toEqual(Object.keys(estateNews).sort());
    for (const news of all) {
      const text = estateNewsText(news);
      expect(text, JSON.stringify(news)).not.toBeNull();
      expect(text).not.toMatch(/[{}|]|undefined|NaN/);
      expect(text!.length, text!).toBeLessThanOrEqual(150);
      expect(text).toMatch(/^\p{Lu}.*\.$/u);
    }
    // Nothing is written that is never said.
    const said = new Set(all.map((news) => estateNewsText(news)!));
    said.add(estateNewsText({ kind: 'pactLed', about: null, companyName: 'Officine Alba', data: {} })!);
    for (const line of lines) {
      const plain = line.split(/\{[^{}]*\}/).filter((part) => part.length > 3);
      expect([...said].some((text) => plain.every((part) => text.includes(part))), line).toBe(true);
    }
  });

  it('says it as it is', () => {
    const say = (kind: EstateNewsKind, data: EstateNews['data'], about: EstateNews['about'] = HER) => estateNewsText({ kind, about, companyName: 'Officine Alba', data });
    expect(say('headDied', { age: 87 })).toBe('Elena Ferri è morta, a 87 anni. Continui tu.');
    expect(say('headDied', { age: 87 }, HIM)).toBe('Dario Conti è morto, a 87 anni. Continui tu.');
    expect(say('inherited', { cash: M, companies: 2 })).toMatch(/^Elena Ferri ti ha lasciato .*100\.000.* e le quote di 2 aziende\.$/);
    expect(say('headDied', { age: 87, last: 1 })).toBe('Elena Ferri è morta, a 87 anni.');
    expect(say('inherited', { companies: 1, debt: M })).toMatch(/^Elena Ferri ti ha lasciato le quote di un’azienda\. Restano da pagare i suoi debiti, .*100\.000.*: di più non devi\.$/);
    expect(say('estateSold', { companies: 2 })).toBe('Elena Ferri non ha lasciato nessuno che possa ereditare: le quote di 2 aziende vanno in vendita, e le comprano altri.');
    expect(say('inherited', {})).toBe('Elena Ferri aveva più debiti che beni. Non ricevi niente, e non devi niente.');
    expect(say('giftMade', { companies: 1 })).toBe('Hai donato a Elena Ferri le quote di un’azienda.');
    expect(say('spouseInherited', { sum: 7_023 * M, from: 'Rinaldo Sanna', fromSex: 'm', relation: 'parent' })!.replaceAll('\u00a0', ' ')).toBe('Tua moglie Elena Ferri ha ereditato € 702,3 mln da suo padre, Rinaldo Sanna. È tutto suo.');
    expect(say('spouseInherited', { sum: M, from: 'Ada Sanna', fromSex: 'f', companies: 1 }, HIM)!.replaceAll('\u00a0', ' ')).toBe('Tuo marito Dario Conti ha ereditato € 100.000 da Ada Sanna, contando le quote di un’azienda. È tutto suo.');
    expect(say('pactLed', {}, null)).toBe('Ora guidi tu il patto su Officine Alba.');
  });

  it('says nothing where what it names is not known any more', () => {
    expect(estateNewsText({ kind: 'headDied', about: null, companyName: null, data: { age: 80 } })).toBeNull();
    expect(estateNewsText({ kind: 'pactOver', about: null, companyName: null, data: {} })).toBeNull();
    expect(estateNewsText({ kind: 'giftMade', about: HIM, companyName: null, data: {} })).toBeNull();
    expect(estateNewsText({ kind: 'pactLeft', about: HIM, companyName: 'Alba', data: { why: 'toString' } })).toBeNull();
  });

  it('is sober: no cause of a death, nor when anybody will die; and does not say whether the player is a man or a woman', () => {
    for (const line of lines) {
      expect(line).not.toMatch(/malatti|ospedale|purtroppo|scompars|spent[oa]|spira|dolore|lutto|morirai|morirà|ti rest(a|ano) .*(vita|vivere)/i);
      expect(line.replace(/\{[^{}]*\}/g, '')).not.toMatch(/\b(sei (stat|rimast|diventat)[oa]|marito|moglie|padre|madre|figli[oa])\b/i);
      expect(line).not.toMatch(/'|"|\s\s|\p{L}\{n\}/u);
    }
  });
});
