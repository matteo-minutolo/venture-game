import { describe, expect, it } from 'vitest';
import { generateLogo, inManner, isSeen, mannerOf } from '../../src/logos/v2/generate';
import { SHAPES } from '../../src/logos/v2/frames';
import { isDrawing } from '../../src/logos/v2/library';
import { glance } from '../../src/logos/v2/likeness';
import { MANNERS, MANNERS_SAID } from '../../src/logos/v2/manners';
import { readSavedLogo, saveLogo } from '../../src/logos/v2/save';
import { TASTES } from '../../src/logos/v2/sectors';
import { smallForm } from '../../src/logos/v2/small';
import { hash01 } from '../../src/engine/rng';

const SECTORS = Object.keys(TASTES);
const nameOf = (i: number) => `${['Alvella', 'Bramivia', 'Corvondra', 'Dravosa', 'Elvaris', 'Feltelia', 'Ginepra'][i % 7]!}${i} Officine`;

describe('the manners of the sectors', () => {
  it('are two to four for each sector, and each of them is used', () => {
    const used = new Set<string>();
    for (const sector of SECTORS) {
      const { manners } = TASTES[sector]!;
      expect(manners.length, sector).toBeGreaterThanOrEqual(2);
      expect(manners.length, sector).toBeLessThanOrEqual(4);
      for (const [m] of manners) used.add(m.id);
    }
    expect([...used].sort()).toEqual(Object.keys(MANNERS).sort());
    for (const [words, ids] of MANNERS_SAID) for (const id of ids) expect(MANNERS[id], `${words}: ${id}`).toBeDefined();
  });

  it('ask only for what has been drawn', () => {
    for (const m of Object.values(MANNERS)) {
      for (const id of m.subjects ?? []) expect(m.styles.some(([style]) => isDrawing('symbol', `${id}.${style}`)), `${m.id}: ${id}`).toBe(true);
      for (const id of m.shapes) if (id !== null) expect(SHAPES[id], `${m.id}: ${id}`).toBeDefined();
    }
  });

  it('are followed by most companies, not by all', () => {
    for (const sector of SECTORS) {
      const following = Array.from({ length: 400 }, (_, i) => mannerOf(5, i, nameOf(i), sector)).filter((m) => m !== undefined).length / 400;
      expect(following, sector).toBeGreaterThan(0.6);
      expect(following, sector).toBeLessThan(0.8);
    }
  });

  it('give logos that can be saved, also for long, short and foreign names', () => {
    for (const m of Object.values(MANNERS)) {
      let made = 0;
      for (const name of ['Alvella', 'Io', 'Società Agricola Ponte Alto di Bertinoro', 'Precipitevolissimevolmente', 'Øystra & Søn', '1234']) {
        for (let i = 0; i < 12; i++) {
          const logo = inManner(m, { name, sector: 'nessuno', text: 'name', version: 1, isFree: true }, (k) => hash01(9, i, k));
          if (logo === null || !isSeen(logo)) continue;
          made++;
          const saved = JSON.stringify(saveLogo(logo));
          expect(JSON.stringify(saveLogo(readSavedLogo(JSON.parse(saved))!)), `${m.id} ${name}`).toBe(saved);
        }
      }
      expect(made, m.id).toBeGreaterThan(20);
    }
  });

  it('write names on plates that turn square with one capital in a list', () => {
    let plates = 0;
    for (let i = 0; i < 300; i++) {
      const logo = generateLogo(2, i, nameOf(i), 'distribuzione');
      const [ground, text] = logo.elements;
      if (logo.elements.length !== 2 || ground?.kind !== 'shape' || ground.id !== 'barra' || text?.kind !== 'text') continue;
      plates++;
      const small = smallForm(logo).logo;
      expect(small.elements[0]).toMatchObject({ kind: 'shape', id: 'quadrato' });
      expect(small.elements.at(-1)).toMatchObject({ kind: 'text', text: nameOf(i)[0] });
    }
    expect(plates).toBeGreaterThan(5);
  });

  it('leave lists as varied as before', () => {
    let twins = 0;
    for (const sector of SECTORS) {
      const seen = new Map<string, number>();
      for (let i = 0; i < 143; i++) { const g = glance(generateLogo(4, i, nameOf(i), sector)); seen.set(g, (seen.get(g) ?? 0) + 1); }
      for (const n of seen.values()) if (n > 1) twins += n;
    }
    expect(twins / (143 * SECTORS.length)).toBeLessThan(0.1);
  }, 30_000);
});
