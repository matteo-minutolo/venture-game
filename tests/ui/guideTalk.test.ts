/** The figures that the guide says of what is said of people are those of the rules: a text cannot read them, so this does. Those with an asterisk may move with the calibration: then this says which sentences go with them. */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import events from '../../src/datapacks/fittizio-it/publicEvents.json';
import rules from '../../src/datapacks/fittizio-it/publicLife.json';
import { PUBLIC_FACTS } from '../../src/engine/types';
import { it } from '../../src/i18n/it';
import { lifeCard } from '../../src/i18n/lifeEvents';
import { said } from '../../src/i18n/publicLife';
import { publicPage } from '../../src/i18n/publicPage';

const all = readFileSync('docs/come-provare.md', 'utf8'), from = all.indexOf('si parla di te\n'), guide = all.slice(from, all.indexOf('\n## ', from));
const NUMBERS: Record<number, string> = { 1: 'una volta', 6: 'sei' };
/** Where an answer takes another part than it does as a rule: that of a card is read beside it. */
const OTHERWISE: Record<string, Record<string, number[]>> = { iContiInPubblico: { sorry: [0.5, 1.5] }, quantoGuadagni: { explains: [0.5, 1.5] }, fattiDiCasa: { sorry: [0.8, 1.5], explains: [0.3, 2] } };
const { talk, restMonths, news, faces, cards } = rules;

describe('what the guide says of what is said', () => {
  test('how often, for how long, and what silence takes', () => {
    expect(from).toBeGreaterThan(0);
    expect(guide).toContain(`Al massimo ${NUMBERS[talk.aYear]} l'anno*`);
    expect(guide).toContain(`per ${NUMBERS[restMonths]} mesi* si può ancora parlare di te`);
    expect([talk.beyond, guide.includes('circa una volta su quattro*')]).toEqual([0.25, true]);
    expect([talk.takes.followers, guide.includes('al massimo un quarto* di quelli che hai')]).toEqual([0.25, true]);
    expect(faces.scandalMonths).toBe(talk.months);
    expect(guide).toContain(`Per ${NUMBERS[talk.months]} mesi* perdono un po' di clienti`);
    expect(guide).toContain(`al massimo ${NUMBERS[news.aYear]} cose l'anno*`);
    // Two a year of all the cards at most, offers and criticisms too: of these, played, one every year and a half.
    expect([cards.aYear, guide.includes('Ogni anno o due può arrivare')]).toEqual([2, true]);
    // Seven kinds of thing, each named.
    expect(PUBLIC_FACTS).toHaveLength(7);
    for (const one of ['mandata via', 'fallimento', 'soci che ci hanno rimesso', 'compenso alto', 'lite di famiglia', 'matrimonio finito', 'parente messo troppo in alto']) expect(guide).toContain(one);
  });

  test('what each answer takes, on every card, and when it does best', () => {
    const times = (of: { k: string; times?: number }[]) => of.reduce((sum, e) => sum + (e.k === 'harm' ? e.times ?? 0 : 0), 0);
    for (const card of events.filter(({ facts }) => facts !== undefined)) {
      const said = Object.fromEntries(card.options.map((o) => { const { answer, always, good, bad } = o as unknown as { answer: string } & Record<'always' | 'good' | 'bad', { k: string }[]>; return [answer, answer === 'silent' ? [times(always)] : [times(good), times(bad)]]; }));
      expect(said).toEqual({ silent: [1], sorry: [0.5, 1], explains: [0.3, 1.2], denies: [0, 2], ...OTHERWISE[card.id] });
    }
    for (const one of ['**Non rispondere**: ti costa tutto', '**Dire che ti dispiace**: di solito la metà* se va bene', '**Spiegare**: di solito un terzo* se va bene', '**Negare**: niente se va bene, il doppio* se va male']) expect(guide).toContain(one);
    // Which does best of what is true, for anybody.
    const best = Object.fromEntries(events.filter(({ facts }) => facts !== undefined).map(({ id, options }) => [id, options.map((o) => { const { answer, always, good, bad } = o as unknown as { answer: keyof typeof talk.answers } & Record<'always' | 'good' | 'bad', { k: string }[]>, [chance] = talk.answers[answer] as [number]; return { answer, cost: times(always) + chance * times(good) + (1 - chance) * times(bad) }; }).sort((a, b) => a.cost - b.cost)[0]!.answer]));
    expect(best).toEqual({ laPortaDellUfficio: 'sorry', iContiInPubblico: 'explains', quantoGuadagni: 'sorry', fattiDiCasa: 'silent' });
    for (const one of ['la scelta migliore per le cose di casa', 'soprattutto per una persona mandata via, un parente messo troppo in alto o un compenso alto', 'la scelta migliore per un fallimento']) expect(guide).toContain(one);
    const { answers: { sorry, denies } } = talk;
    expect(sorry[0]).toBeGreaterThan(sorry[1]!);
    expect([denies[0]! < 0.5, denies[1]! > 0.5]).toEqual([true, true]);
  });

  test('the names of the pages and of what is pressed are those of the game', () => {
    const { profile, company } = publicPage, plain = guide.replaceAll('\'', '’');
    for (const name of [publicPage.title, profile.names.bold, profile.begin, said.now.title, company.search, said.company.end, it.decisions.seatNotice.toCompany]) expect(plain).toContain(name);
    expect(plain).toContain(lifeCard.themes.public);
  });
});
