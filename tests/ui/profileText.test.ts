/** The profile of a company in Italian: sentences that read as written by a person. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItProfiles } from '../../src/datapacks/fittizio-it';
import { loadDataPack, loadProfileContent } from '../../src/engine/datapack';
import { profileView } from '../../src/engine/profile';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { ProfileView, StoryItem } from '../../src/engine/viewTypes';
import { createWorld } from '../../src/engine/worldgen';
import { profileSummary, storyParts } from '../../src/i18n/profile';

const LINE = {
  does: 'produce valvole per impianti idraulici', did: 'produceva valvole per impianti idraulici',
  clients: 'grossisti e installatori', from: 'dalla vendita a catalogo',
};

function profile(change: Partial<ProfileView> = {}): ProfileView {
  return {
    id: 20, status: 'live', name: 'Alfa', sectorId: 'industria', foundedYear: 2011, town: 'Brescia',
    founders: ['Maria Rossi'], line: LINE, starting: false, stage: 'growth', listed: false, listedYear: null, size: 'small',
    ageYears: 16, fate: null, endedYear: null, acquirer: null, variant: 0, story: [], ...change,
  };
}

/** Every way of saying it: the wording is chosen by the first bits of `variant`. */
const everyWay = (change: Partial<ProfileView> = {}) =>
  Array.from({ length: 128 }, (_, variant) => profileSummary(profile({ ...change, variant })));

describe('the summary of a company', () => {
  it('says where and when it was born, by whom, what it does, for whom, how it earns and where it stands', () => {
    expect(profileSummary(profile())).toEqual([
      'Alfa nasce a Brescia nel 2011, per iniziativa di Maria Rossi.',
      'Produce valvole per impianti idraulici.',
      'I clienti sono soprattutto grossisti e installatori; il grosso dei ricavi arriva dalla vendita a catalogo.',
      'Oggi è una piccola azienda in piena espansione, e non è in borsa.',
    ]);
    expect(profileSummary(profile({ variant: 1 + 4 + 8 + 32, founders: [], listed: true, listedYear: 2020, size: 'group', stage: 'mature' }))).toEqual([
      'Fondata nel 2011 a Brescia, Alfa produce valvole per impianti idraulici.',
      'Lavora soprattutto per grossisti e installatori e guadagna dalla vendita a catalogo.',
      'A 16 anni dalla nascita è un grande gruppo che ha raggiunto la maturità; è in borsa dal 2020.',
    ]);
    expect(profileSummary(profile({ variant: 2 + 16 + 64, founders: ['Maria Rossi', 'Ugo Riva', 'Ada Neri'] }))).toEqual([
      'La storia di Alfa comincia a Brescia nel 2011, quando Maria Rossi, Ugo Riva e Ada Neri avviano l’attività.',
      'Produce valvole per impianti idraulici.',
      'Si rivolge a grossisti e installatori, e i ricavi vengono in gran parte dalla vendita a catalogo.',
      'Non è in borsa: oggi è una piccola azienda in piena espansione.',
    ]);
  });

  it('is always two to four whole sentences, with nothing left to fill in', () => {
    const cases = [
      {}, { founders: [] }, { founders: ['Ada Neri', 'Ugo Riva'] }, { stage: 'idea' as const, starting: true, ageYears: 0, size: 'tiny' as const },
      { listed: true, listedYear: 2019 }, { listed: true }, { ageYears: 1 }, { line: null },
      { status: 'ended' as const, stage: null, size: null, founders: [], fate: 'bankrupt' as const, endedYear: 2030, ageYears: 19 },
    ];
    for (const change of cases) {
      for (const sentences of everyWay(change)) {
        expect(sentences.length, sentences.join(' ')).toBeGreaterThanOrEqual(change.line === null ? 2 : 2);
        expect(sentences.length).toBeLessThanOrEqual(4);
        for (const s of sentences) {
          expect(s).toMatch(/^[A-ZÈÀ].*\.$/u);
          expect(s).not.toMatch(/[{}]|\s\s|\s[,.;:]|undefined|null/);
        }
      }
    }
  });

  it('says nothing of the town of a real company when it is not known', () => {
    const cases = [{}, { founders: [] }, { status: 'ended' as const, stage: null, size: null, founders: [], fate: 'bankrupt' as const, endedYear: 2030 }];
    for (const change of cases) {
      for (const sentences of everyWay({ town: '', line: null, ...change })) {
        expect(sentences.join(' ')).not.toMatch(/ {2}| [.,;]|[{}]|ha sede| a nel| ad? nel/);
        expect(sentences[0]).toContain('2011');
      }
    }
    const p = profile({ town: '' });
    const born: StoryItem = { dateIso: '2011-01-01', kind: 'founded', label: null, ordinal: null, name: null, companyId: null };
    expect(storyParts(born, p).before).toBe('Nasce, fondata da Maria Rossi.');
  });

  it('puts «ad» before a town or customers that begin with an a', () => {
    const all = everyWay({ town: 'Ancona', line: { ...LINE, clients: 'aziende con molti dipendenti' } }).flat().join(' ');
    expect(all).toContain('ad Ancona');
    expect(all).not.toMatch(/\ba Ancona/);
    expect(all).toContain('Si rivolge ad aziende con molti dipendenti');
    expect(everyWay({ town: 'Empoli' }).flat().join(' ')).toContain('a Empoli');
  });

  it('joins the listing to what comes before without two vowels clashing', () => {
    expect(profileSummary(profile({ listed: true, listedYear: 2020 })).at(-1))
      .toBe('Oggi è una piccola azienda in piena espansione ed è in borsa dal 2020.');
    expect(profileSummary(profile({ listed: true })).at(-1)).toBe('Oggi è una piccola azienda in piena espansione ed è in borsa.');
    expect(everyWay({ listed: true }).flat().join(' ')).not.toMatch(/ e è /);
    // No participle to agree with «gruppo» or with «azienda».
    expect(everyWay({ listed: true, listedYear: 2020, size: 'group' }).flat().join(' ')).not.toMatch(/quotat[ao]/);
  });

  it('is told as an intention by a company that is still setting out, whatever its stage', () => {
    // One that sells nothing yet, or a handful of people in a business that takes plants and fleets.
    for (const sentences of everyWay({ stage: 'seed', starting: true, size: 'tiny', ageYears: 1 })) {
      const said = sentences.join(' ');
      expect(said).toContain('un’azienda che produce valvole');
      expect(said).not.toMatch(/il grosso dei ricavi|gran parte del fatturato|e guadagna |i ricavi vengono/);
      expect(said).toContain('in fase di avvio');
    }
  });

  it('puts «ed» between founders when the last name begins with an e', () => {
    expect(profileSummary(profile({ founders: ['Davide Lattanzi', 'Edvige Alberti'] }))[0])
      .toBe('Alfa nasce a Brescia nel 2011, per iniziativa di Davide Lattanzi ed Edvige Alberti.');
    expect(profileSummary(profile({ founders: ['Ada Neri', 'Ugo Riva', 'Elio Sala'] }))[0])
      .toBe('Alfa nasce a Brescia nel 2011, per iniziativa di Ada Neri, Ugo Riva ed Elio Sala.');
    expect(profileSummary(profile({ founders: ['Elio Sala', 'Ugo Riva'] }))[0]).toContain('di Elio Sala e Ugo Riva.');
  });

  it('agrees with one founder or several', () => {
    const one = everyWay().flat().join(' ');
    const two = everyWay({ founders: ['Ada Neri', 'Ugo Riva'] }).flat().join(' ');
    expect(one).toContain('quando Maria Rossi avvia l’attività');
    expect(one).toContain('l’ha fondata Maria Rossi');
    expect(two).toContain('quando Ada Neri e Ugo Riva avviano l’attività');
    expect(two).toContain('l’hanno fondata Ada Neri e Ugo Riva');
  });

  it('does not speak of revenue for what is still an idea: it says what it means to be', () => {
    const all = everyWay({ stage: 'idea', starting: true, ageYears: 0, size: 'tiny' });
    for (const sentences of all) {
      const text = sentences.join(' ');
      expect(text).toContain('un’azienda che produce valvole');
      expect(text).toMatch(/conta di guadagnare dalla vendita|i ricavi dovrebbero arrivare dalla vendita/);
      expect(text).not.toMatch(/il grosso dei ricavi|gran parte del fatturato|e guadagna /);
      expect(text).toContain('ancora allo stadio di idea');
    }
    expect(all.flat().join(' ')).toContain('Nata da meno di un anno');
  });

  it('tells of a company that is no more in the past, and how it ended', () => {
    const ended = { status: 'ended' as const, stage: null, size: null, founders: [], endedYear: 2030, ageYears: 19 };
    expect(profileSummary(profile({ ...ended, fate: 'bankrupt' }))).toEqual([
      'Alfa era nata a Brescia nel 2011 e produceva valvole per impianti idraulici.',
      'È fallita nel 2030, dopo 19 anni di attività.',
    ]);
    const acquirer = { id: 9, name: 'Delta', isCompany: true };
    expect(profileSummary(profile({ ...ended, fate: 'acquired', acquirer, variant: 3 }))).toEqual([
      'Fondata a Brescia nel 2011, Alfa produceva valvole per impianti idraulici.',
      'È stata acquisita da Delta nel 2030: da allora non esiste più come azienda a sé.',
    ]);
    // One that lasted too little had hardly begun: it is told by what it meant to be.
    expect(profileSummary(profile({ ...ended, fate: 'liquidated', ageYears: 1 }))).toEqual([
      'Alfa era nata a Brescia nel 2011 per diventare un’azienda che produce valvole per impianti idraulici.',
      'Nel 2030 i soci l’hanno messa in liquidazione, dopo un anno di attività.',
    ]);
    expect(profileSummary(profile({ ...ended, fate: 'acquired', ageYears: 0, variant: 1 }))).toEqual([
      'Fondata a Brescia nel 2011, Alfa voleva essere un’azienda che produce valvole per impianti idraulici.',
      'Nel 2030, dopo meno di un anno di attività, è stata acquisita.',
    ]);
  });

  it('is worded in many ways among the companies of one sector of a world', () => {
    const pack = loadDataPack(rawFittizioIt);
    const content = loadProfileContent(rawFittizioItProfiles, pack);
    const w = createWorld(pack, { seed: 21, scale: 0.25 });
    advanceDays(w, 30);
    const profiles = w.companyIds.map((id) => profileView(w, WORLD, id, content));
    /** The sentences with what is the company's own taken out: what is left is how they are built. */
    const skeleton = (p: ProfileView) => {
      let text = profileSummary(p).join(' ').toLowerCase();
      const own = [p.name, p.town, p.line!.does, p.line!.clients, p.line!.from, ...p.founders, String(p.foundedYear)];
      for (const word of own) text = text.replaceAll(word.toLowerCase(), '_');
      return text;
    };
    for (const sectorId of ['software', 'turismo', 'alimentare']) {
      const ofSector = profiles.filter((p) => p.sectorId === sectorId);
      expect(ofSector.length).toBeGreaterThan(20);
      const ways = new Set(ofSector.map(skeleton));
      // Hardly ever two alike: most are built their own way.
      expect(ways.size / ofSector.length, sectorId).toBeGreaterThan(0.6);
      const texts = new Set(ofSector.map((p) => profileSummary(p).join(' ')));
      expect(texts.size).toBe(ofSector.length);
    }
    for (const p of profiles) {
      for (const s of profileSummary(p)) expect(s).toMatch(/^[A-ZÈÀ].*\.$/u);
    }
  }, 30_000);
});

describe('the story of a company, line by line', () => {
  const item = (change: Partial<StoryItem>): StoryItem =>
    ({ dateIso: '2031-03-12', kind: 'ipo', label: null, ordinal: null, name: null, companyId: null, ...change });
  const text = (change: Partial<StoryItem>, p = profile()) => {
    const { before, name, after } = storyParts(item(change), p);
    return `${before}${name ?? ''}${after}`;
  };

  it('says each thing in a short sentence, with names where it knows them', () => {
    expect(text({ kind: 'founded' })).toBe('Nasce a Brescia, fondata da Maria Rossi.');
    expect(text({ kind: 'founded' }, profile({ founders: [], town: 'Arezzo' }))).toBe('Nasce ad Arezzo.');
    expect(text({ kind: 'round', label: 'A', ordinal: 3 })).toBe('Chiude il suo 3° aumento di capitale.');
    // Those after the fifth have a number of their own too, not «successivo al 5°» again and again.
    expect(text({ kind: 'round', label: 'D+', ordinal: 8 })).toBe('Chiude il suo 8° aumento di capitale.');
    expect(text({ kind: 'round' })).toBe('Chiude un aumento di capitale.');
    expect(text({ kind: 'roundFailed', label: 'seed', ordinal: 2 })).toBe('Non trova abbastanza investitori per il suo 2° aumento di capitale.');
    expect(text({ kind: 'roundFailed' })).toBe('Non trova abbastanza investitori per un aumento di capitale.');
    expect(text({ kind: 'ceo', name: 'Ugo Riva' })).toBe('Ugo Riva diventa amministratore delegato.');
    expect(text({ kind: 'ceo' })).toBe('Cambia amministratore delegato.');
    expect(text({ kind: 'ipo' })).toBe('Si quota in borsa.');
    expect(text({ kind: 'takenOver', name: 'Beta Capital' })).toBe('Beta Capital ne compra tutte le azioni.');
    expect(text({ kind: 'takenOver' })).toBe('Un fondo ne compra tutte le azioni.');
    expect(text({ kind: 'bought', name: 'Gamma', companyId: 8 })).toBe('Acquisisce Gamma.');
    expect(text({ kind: 'bought' })).toBe('Acquisisce un’altra azienda.');
    expect(text({ kind: 'doubled' })).toBe('Raddoppia il fatturato in un anno.');
    expect(text({ kind: 'bankrupt' })).toBe('Fallisce.');
    expect(text({ kind: 'liquidated' })).toBe('I soci la mettono in liquidazione.');
    const mine = { founded: true, closedAlone: true };
    expect(storyParts(item({ kind: 'liquidated' }), profile(), mine).before).toBe('La chiudi.');
    expect(storyParts(item({ kind: 'founded' }), profile({ founders: [] }), mine).before).toBe('Nasce a Brescia, fondata da te.');
    expect(profileSummary(profile({ status: 'ended', founders: [], fate: 'liquidated', endedYear: 2030 }), mine).join(' ')).not.toMatch(/soci/);
    expect(text({ kind: 'acquired', name: 'Delta', companyId: 9 })).toBe('Viene acquisita da Delta.');
    expect(text({ kind: 'acquired' })).toBe('Viene acquisita.');
  });

  it('keeps the name of another company apart, for a link to its page', () => {
    expect(storyParts(item({ kind: 'bought', name: 'Gamma', companyId: 8 }), profile()))
      .toEqual({ before: 'Acquisisce ', name: 'Gamma', after: '.' });
    expect(storyParts(item({ kind: 'ipo' }), profile())).toEqual({ before: 'Si quota in borsa.', name: null, after: '' });
  });
});
