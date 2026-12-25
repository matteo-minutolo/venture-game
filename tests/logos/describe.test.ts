import { describe, expect, it } from 'vitest';
import { hueOf } from '../../src/logos/colours';
import { SYMBOL_TAGS } from '../../src/logos/symbolTags';
import { understand } from '../../src/logos/understand';
import { subjectOf } from '../../src/logos/v2/library';
import { likeness } from '../../src/logos/v2/likeness';
import { HOLE, type LayeredLogo } from '../../src/logos/v2/model';
import { drawnWish, mainFigure, PER_PAGE, proposeLogos, styleWish, varyLogo, type Request } from '../../src/logos/v2/propose';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { DIRECT_WORDS, leadOf, SUBJECT_IDS } from '../../src/logos/v2/subjects';
import { HARD, HELD_OUT, NEW_GROUND, SAMPLES, type Sample } from './descriptions';

function request(text: string, name = 'Alvella', sector = 'alimentare'): Request {
  const { wishes, brands } = understand(text, name);
  return { name, sector, wishes, avoid: brands.flatMap((b) => b.symbols), pictureColours: [] };
}
const logosFor = (text: string, page = 0, name?: string, sector?: string) => proposeLogos(request(text, name, sector), page).logos;
const labels = (text: string, name = '') => understand(text, name).wishes.map((w) => (w.refused ? `non ${w.label}` : w.label));
const subjectsIn = (logo: LayeredLogo) => logo.elements.flatMap((e) => (e.kind === 'symbol' ? [subjectOf(e.id)] : []));
const seen = (logos: LayeredLogo[]) => logos.flatMap(subjectsIn);
const coloursIn = (logo: LayeredLogo) => logo.elements.flatMap((e) => e.colours).filter((c) => c !== HOLE);
const canBeSaved = (logo: LayeredLogo) => { const back = readSavedLogo(JSON.parse(JSON.stringify(saveLogo(logo)))); return back !== null && JSON.stringify(saveLogo(back)) === JSON.stringify(saveLogo(logo)); };

describe('understand', () => {
  it('finds things in plurals, with accents and with small mistakes', () => {
    expect(labels('leoni, api, foglie e spighe')).toEqual(['leoni', 'api', 'foglie', 'spighe']);
    expect(labels('un caffé')).toEqual(['caffé']);
    expect(labels('una farfala e una tartarguga')).toEqual(['farfalla', 'tartaruga']);
  });

  it('takes the signs of a trade as a model, and not as a thing to draw', () => {
    const manners = (text: string) => understand(text, '').wishes.flatMap((w) => (w.refused ? w.manners.map((m) => `non ${m}`) : w.manners));
    expect(manners('da auto sportiva')).toContain('scudo');
    expect(manners('elegante come una casa di moda')).toContain('intreccio');
    expect(manners('da supermercato')).toContain('insegna');
    expect(manners('stile banca')).toContain('sobrio');
    expect(manners('come quello di un supermercato')).toContain('insegna');
    expect(labels('elegante come una casa di moda')).toEqual(['elegante', 'come: casa di moda']);
    expect(understand('elegante come una casa di moda', '').unused).toEqual([]);
    expect(manners('non da supermercato')).toContain('non insegna');
    expect(manners('non da supermercato')).not.toContain('insegna');
    // A trade without "da" or "come" is what the company does; and these are no trades.
    for (const text of ['un supermercato', 'scarpe da corsa', 'canna da pesca', 'come un leone', 'viene da lontano, auto sportiva']) expect(manners(text), text).toEqual([]);
  });

  it('knows a colour from a thing of the same name', () => {
    expect(understand('un cuore rosa', '').wishes.at(-1)!.colours).not.toEqual([]);
    expect(understand('una rosa', '').wishes[0]!.symbols).toHaveProperty('rose');
    expect(understand('verde oliva', '').wishes[0]!.symbols).toEqual({});
  });

  it('reads the plural of a fruit or a flower as the thing, and as a colour only where one is meant', () => {
    const read = (text: string) => understand(text, '').wishes.map((w) => (w.colours.length > 0 ? 'colour' : w.figures[0] ?? Object.keys(w.symbols)[0]));
    for (const text of ['limoni', 'due limoni', '2 limoni', 'i limoni', 'un limone', 'il limone', 'succo di limone']) expect(read(text).at(-1), text).toBe('lemon');
    for (const text of ['rose', 'due rose', 'le rose', 'una rosa', 'la rosa', 'delle rose']) expect(read(text), text).toEqual(['rose']);
    for (const text of ['salmoni', 'tre salmoni']) expect(read(text), text).toEqual(['fish']);
    expect(read('smeraldi')).toEqual(['gem']);
    expect(read('viole')).toEqual(['petals']);
    expect(read('le pesche')).toEqual(['apple']);
    expect(read('una pesca')).toContain('apple');
    expect(read('la pesca')).toEqual(['fish']);
    for (const text of ['limone', 'color limone', 'colore rosa', 'giallo limone', 'un rosa antico', 'il viola', 'viola', 'rosa pastello', 'tinta mattone', 'color pesca', 'verde smeraldo']) {
      expect(read(text)[0], text).toBe('colour');
    }
    expect(read('un cuore rosa')).toEqual(['heart', 'colour']);
    expect(understand('color limone', '').wishes.map((w) => w.label)).toEqual(['limone (colore)']);
    expect(understand('un cuore color nocciola', '').nearest).toEqual([]);
    expect(understand('due viole', '').nearest.map((n) => n.word)).toEqual(['viole']);
    expect(seen(logosFor('due limoni')).filter((id) => id === 'lemon').length).toBeGreaterThanOrEqual(4);
  });

  it('never passes over the sun, the world or the door without a word', () => {
    const figures = (text: string) => understand(text, '').wishes.flatMap((w) => w.figures.concat(Object.keys(w.symbols).filter((id) => ['arches'].includes(id))));
    for (const text of ['il sole', 'sole giallo', 'montagne e sole', 'il sole e la luna', 'un sole', 'riscaldati dal sole']) expect(figures(text), text).toContain('sun');
    expect(figures('il mondo')).toEqual(['globe']);
    expect(figures('la porta')).toContain('arches');
    expect(figures('l’ancora')).toEqual(['anchor']);
    for (const text of ['le sole donne', 'spediamo in tutto il mondo', 'il mondo delle api', 'ancora da decidere', 'porta fortuna', 'siamo in due sole']) expect(figures(text).filter((id) => ['sun', 'globe', 'arches', 'anchor'].includes(id)), text).toEqual([]);
  });

  it('knows eyes from glasses', () => {
    for (const text of ['occhio', 'occhi', 'due occhi', 'un occhio']) expect(understand(text, '').wishes.flatMap((w) => w.figures), text).toEqual(['eye']);
  });

  it('goes from an idea to what can show it', () => {
    expect(understand('consegne veloci', '').wishes.flatMap((w) => Object.keys(w.symbols))).toEqual(expect.arrayContaining(['truck', 'bolt', 'swallow']));
    expect(understand('un albergo con vista mare', '').wishes.map((w) => w.label)).toContain('vista mare');
  });

  it('understands what is not wanted, and only that', () => {
    expect(labels('un leone, non rosso, elegante')).toEqual(['leone', 'non rosso', 'elegante']);
    expect(labels('niente animali, vorrei una stella')).toEqual(['non animali', 'stella']);
    expect(labels('senza rosso e verde ma con una casa')).toEqual(['non rosso', 'non verde', 'casa']);
    expect(labels('non mi piace il blu')).toEqual(['non blu']);
    expect(labels('non solo pizza')).toEqual(['pizza']);
    expect(understand('senza scritte', '').wishes[0]!.showing).toBe('symbol');
  });

  it('says what it has no drawing for, offers the nearest, and lists what it did not use', () => {
    const { nearest, unused } = understand('una giraffa che ulula, zigrinato', '');
    expect(nearest).toEqual([{ word: 'giraffa', symbols: ['deer'] }]);
    expect(unused).toEqual(['ulula', 'zigrinato']);
  });

  it('sees an image in a name, but no colour in a surname', () => {
    expect(understand('', 'Faro Bianco').wishes.map((w) => w.label)).toEqual(['faro', 'bianco']);
    expect(labels('', 'Studio Rossi')).toEqual([]);
  });

  it('does not take a named brand as something to draw', () => {
    const { brands, wishes } = understand('un baffo come la Nike', '');
    expect(brands.map((b) => b.word)).toEqual(['nike']);
    expect(wishes.flatMap((w) => Object.keys(w.symbols))).toEqual([]);
    expect(seen(logosFor('una mela come quella della Apple'))).not.toContain('apple');
  });

  it('copes with anything typed', () => {
    for (const text of ['', '   ', '!!!', '東京', 'a'.repeat(5000), 'non', 'senza', 'non non non', ',,,', '<script>alert(1)</script>', 'e o né']) {
      expect(logosFor(text)).toHaveLength(PER_PAGE);
      expect(logosFor(text, 0, text)).toHaveLength(PER_PAGE);
    }
  });

  it('leads every known thing to a drawing, and every drawing has words', () => {
    const known = Object.keys(SYMBOL_TAGS);
    expect(known.filter((id) => leadOf(id).to.length === 0)).toEqual([]);
    const told = new Set(known.flatMap((id) => leadOf(id).to));
    expect(SUBJECT_IDS.filter((id) => !told.has(id) && !DIRECT_WORDS.some(([, to]) => to.includes(id)))).toEqual([]);
    expect(understand('un lupo e un’aquila', '').wishes.map((w) => w.figures)).toEqual([['wolf'], ['eagle']]);
  });

  it('knows two things in one picture from two choices', () => {
    expect(understand('un leone con la corona', '').wishes.map((w) => w.joined)).toEqual([false, true]);
    expect(understand('un leone o una corona', '').wishes.map((w) => w.joined)).toEqual([false, false]);
    expect(understand('una mascotte, stile art déco', '').wishes.flatMap((w) => w.drawn)).toEqual(expect.arrayContaining(['mascotte', 'deco']));
  });
});

describe('proposeLogos', () => {
  it('gives the same proposals for the same description and page, and others for another page', () => {
    const [a, b, c] = [logosFor('un leone verde'), logosFor('un leone verde'), logosFor('un leone verde', 1)];
    expect(a).toEqual(b);
    expect(c.filter((logo) => a.some((l) => JSON.stringify(l) === JSON.stringify(logo)))).toEqual([]);
  });

  it('draws two things together where both were asked for', () => {
    const logos = logosFor('un leone con la corona', 0, 'Alvella', 'fintech');
    const crowned = logos.filter((l) => subjectsIn(l).includes('lion') && l.elements.some((e) => (e.kind === 'symbol' && subjectOf(e.id) === 'crown') || (e.kind === 'ornament' && e.id === 'corona')));
    expect(crowned.length).toBeGreaterThanOrEqual(5);
    expect(new Set(crowned.map((l) => l.style)).size).toBeGreaterThanOrEqual(4);
  });

  it('keeps to the colours, the letters and the shapes asked for', () => {
    expect(logosFor('una balena rossa').every((l) => coloursIn(l).some((c) => ['red', 'pink', 'orange'].includes(hueOf(c))))).toBe(true);
    expect(logosFor('un sole, senza scritte').every((l) => l.elements.every((e) => e.kind !== 'text'))).toBe(true);
    expect(logosFor('solo iniziali', 0, 'Anna Verdi').every((l) => subjectsIn(l).length === 0 && l.elements.some((e) => e.kind === 'text' && e.text === 'AV'))).toBe(true);
    const inShield = logosFor('un leone in uno scudo').filter((l) => l.elements.some((e) => e.kind === 'shape' && /^(scudo|distintivo)/.test(e.id)));
    expect(inShield.length).toBeGreaterThanOrEqual(6);
  });

  it('never shows what was refused', () => {
    for (const page of [0, 1, 2]) {
      const logos = logosFor('fattoria con mucche e galline, non rosso, niente foglie, niente mucche', page);
      expect(logos.flatMap(coloursIn).map(hueOf)).not.toContain('red');
      for (const id of ['cow', 'leaf']) expect(seen(logos)).not.toContain(id);
      // A drop that hides a leaf counts as one.
      expect(logos.flatMap((l) => l.elements.map((e) => (e.kind === 'text' ? '' : e.id)))).not.toContain('drop.negativo');
    }
  });

  it('follows the taste and the way of drawing that were chosen', () => {
    const base = request('una farfalla');
    const elegant = proposeLogos({ ...base, wishes: [...base.wishes, styleWish('elegant', 'elegante')] }, 0).logos;
    expect(elegant.filter((l) => ['linea', 'deco', 'incisione', 'monogramma', 'negativo', 'sfumato', 'araldico'].includes(l.style)).length).toBeGreaterThanOrEqual(5);
    const deco = proposeLogos({ ...base, wishes: [...base.wishes, drawnWish('deco', 'art déco')] }, 0).logos;
    expect(deco.filter((l) => l.style === 'deco').length).toBeGreaterThanOrEqual(3);
  });

  it('uses the colours of a picture', () => {
    const { logos } = proposeLogos({ ...request('una casa'), pictureColours: ['#1fa35a'] }, 0);
    expect(logos).toHaveLength(PER_PAGE);
    expect(logos.every((l) => coloursIn(l).some((c) => hueOf(c) === 'green'))).toBe(true);
  });

  it('answers real descriptions with eight valid, different logos, in different styles, that recall no known mark', () => {
    let styles = 0;
    let pages = 0;
    for (const { text, name, sector } of [...SAMPLES, ...HELD_OUT, ...HARD]) {
      for (const page of [0, 1]) {
        const logos = logosFor(text, page, name, sector);
        expect(logos, name).toHaveLength(PER_PAGE);
        for (const logo of logos) {
          expect(canBeSaved(logo), name).toBe(true);
          expect(likeness(logo)).toBeNull();
        }
        expect(new Set(logos.map((l) => JSON.stringify(l))).size).toBe(PER_PAGE);
        styles += new Set(logos.map((l) => l.style)).size;
        pages++;
      }
    }
    // Most things are drawn in four styles or so, and it is the thing asked for that has to be there.
    expect(styles / pages).toBeGreaterThan(5);
  }, 60_000);

  it('shows the main idea, or the nearest there is, of at least 90 descriptions out of 100', () => {
    const answers = ({ text, name, sector, fits }: Sample) => {
      const logos = logosFor(text, 0, name, sector);
      const wanted = fits.flatMap((id) => leadOf(id).to);
      return fits.length === 0 ? seen(logos).length === 0 : seen(logos).some((id) => wanted.includes(id));
    };
    for (const samples of [SAMPLES, HELD_OUT, HARD, NEW_GROUND]) expect(samples.filter(answers).length / samples.length).toBeGreaterThanOrEqual(0.9);
  });
});

describe('varyLogo', () => {
  it('keeps the figure and its style, and changes the rest', () => {
    const from = request('una balena, non gialla');
    const base = proposeLogos(from, 0).logos[0]!;
    for (const page of [0, 1]) {
      const { logos } = varyLogo(base, from, page);
      expect(logos).toHaveLength(PER_PAGE);
      expect(logos.every((l) => canBeSaved(l) && likeness(l) === null && subjectOf(mainFigure(l) ?? '') === subjectOf(mainFigure(base) ?? ''))).toBe(true);
      expect(logos.filter((l) => l.style === base.style).length).toBeGreaterThanOrEqual(5);
      expect(new Set([base, ...logos].map((l) => JSON.stringify(l))).size).toBe(PER_PAGE + 1);
      expect(logos.flatMap(coloursIn).map(hueOf)).not.toContain('yellow');
      expect(varyLogo(base, from, page).logos).toEqual(logos);
    }
  });
});

describe('the signs of a trade in words', () => {
  const kinds = (logos: LayeredLogo[]) => logos.map((l) => l.style);
  it('gives most of a page to the manner that was named', () => {
    for (let page = 0; page < 3; page++) {
      const shop = logosFor('da supermercato', page, 'Alvella', 'automotive');
      expect(shop).toHaveLength(PER_PAGE);
      expect(shop.filter((l) => l.elements.some((e) => e.kind === 'text' && e.text.length > 3) && subjectsIn(l).length === 0).length, `page ${page}`).toBeGreaterThanOrEqual(3);
      expect(kinds(logosFor('elegante come una casa di moda', page, 'Alvella', 'industria')).filter((s) => s === 'monogramma').length, `page ${page}`).toBeGreaterThanOrEqual(3);
      const cars = logosFor('da auto sportiva', page, 'Alvella', 'moda');
      expect(cars.filter((l) => l.elements.some((e) => e.kind === 'shape' && e.id.startsWith('scudo'))).length, `page ${page}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps the thing and the colour that were asked for with it', () => {
    const logos = logosFor('da supermercato, con un limone', 0, 'Alvella', 'moda');
    expect(logos.filter((l) => subjectsIn(l).includes('lemon')).length).toBeGreaterThanOrEqual(5);
    for (const logo of logosFor('da supermercato, rosso', 0, 'Alvella', 'moda').slice(0, 6)) expect(coloursIn(logo).map(hueOf)).toContain('red');
  });

  it('can save every one of them', () => {
    for (const text of ['da auto sportiva', 'come una casa di moda', 'da supermercato', 'stile banca']) expect(logosFor(text).every(canBeSaved), text).toBe(true);
  });
});
