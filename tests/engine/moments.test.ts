/** The days of a child of the player's that come without a card, and are remembered all the same (R206): each once, by who chose it, within the limit there is for all of them, and with words. */
import { describe, expect, it } from 'vitest';
import { addMonths, isoFromDay, ymd } from '../../src/engine/calendar';
import { bearChild } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { beginWedding, stepFamilyMonth } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { meet } from '../../src/engine/careers';
import { keepMoment, MOST_MOMENTS } from '../../src/engine/moments';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { broughtUpFrom, wishOf } from '../../src/engine/schooling';
import { hireExec, vacate } from '../../src/engine/team';
import { MILESTONES, WORLD } from '../../src/engine/types';
import type { Id, MilestoneKind, SchoolId, World } from '../../src/engine/types';
import type { DayMomentView } from '../../src/engine/viewTypes';
import { personView } from '../../src/engine/views';
import { momentViews } from '../../src/engine/views/life';
import { dayText } from '../../src/i18n/relations';
import { mkCompany, mkPerson, mkWorld, withPlayer } from './helpers';

const OK = { ok: true };

/** The player, who they are married to and a child who is as old as that today. Nothing comes by itself but what is let come. */
function home(years: number) {
  const w = withPlayer('medium', { world: mkWorld(751) });
  const me = w.playerId!;
  Object.assign(w.pack.params.lifeEvents, { perYear: 0 });
  const { relatives } = w.pack.params.dynasty;
  for (const what of ['marryY', 'childY'] as const) relatives[what] = relatives[what].map(([age]) => [age, 0]) as typeof relatives.marryY;
  relatives.partY = 0;
  transfer(w, WORLD, me, 50_000_000_00, 'seed');
  const spouse = bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - 12_000, familyId: null, traits: [] }).id;
  beginWedding(w, me, spouse, { ownWorth: 0, warmth: 90 });
  const id = bearChild(w, [me, spouse], addMonths(w.day - ymd(w.day).d + 1, -12 * years));
  const upbringing = { ...broughtUpFrom(w, w.persons[id]!.birthDay), named: true as const };
  delete upbringing.asks;
  setExtra(w.persons[id]!, 'upbringing', upbringing);
  if (years >= 18) setExtra(w.persons[id]!, 'upbringing', undefined);
  return { w, me, spouse, id };
}
function months(w: World, n: number): void {
  for (let i = 0; i < n; i++) {
    w.day = addMonths(w.day - ymd(w.day).d + 1, 1);
    stepFamilyMonth(w);
  }
}
const days = (w: World, id: Id): DayMomentView[] => momentViews(w, w.playerId!, id).filter((one): one is DayMomentView => 'day' in one);
const kinds = (w: World, id: Id): MilestoneKind[] => days(w, id).map(({ day }) => day);
const school = (w: World, personId: Id, which: SchoolId) => applyCommand(w, { c: 'chooseSchool', personId, school: which, costY: w.pack.params.upbringing.schools[which].costY });
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
};

describe('the days of a childhood', () => {
  it('are there even if nobody ever chooses: the first day of school, the studies, their end, a house of their own', () => {
    const { w, me, id } = home(0);
    months(w, 12 * 30);
    const all = days(w, id);
    expect(all[0]).toMatchObject({ day: 'school', detail: 'first state', mine: false });
    expect(kinds(w, id).filter((kind) => kind === 'school')).toHaveLength(1);
    expect(kinds(w, id)).toContain('studies');
    expect(kinds(w, id).at(-1)).toBe('ownHome');
    expect(all.at(-1)!.dateIso).toBe(isoFromDay(addMonths(w.persons[id]!.birthDay, 12 * 28)));
    expect(all.every(({ mine }) => !mine)).toBe(true);
    // To nobody else, and of nobody else.
    expect(personView(w, id, id)!.moments).toEqual([]);
    expect(Object.keys(w.player!.moments!)).toEqual([String(id)]);
    expect(personView(w, me, id)!.moments).toHaveLength(all.length);
    sound(w);
  }, 30_000);

  it('say which school was chosen; one changed before it begins is as if it had not been, and the same again is no news', () => {
    const { w, id } = home(5);
    months(w, 11);
    expect(w.persons[id]!.upbringing!.asks).toBeDefined();
    expect([school(w, id, 'abroad'), school(w, id, 'private')]).toEqual([OK, OK]);
    expect(days(w, id)).toMatchObject([{ detail: 'first private', mine: true }]);
    months(w, 5 * 12);
    expect(school(w, id, 'private')).toEqual(OK);
    expect(days(w, id)).toHaveLength(1);
    months(w, 3 * 12);
    expect(school(w, id, 'abroad')).toEqual(OK);
    expect(days(w, id).map(({ detail }) => detail)).toEqual(['first private', 'next abroad']);
    sound(w);
  });

  it('tell of the studies whether they were what the child wished', () => {
    for (const isWished of [true, false]) {
      const { w, id } = home(17);
      months(w, 11);
      const { field: wished } = wishOf(w, id);
      const field = isWished ? wished : wished === 'lead' ? 'product' : 'lead';
      expect(applyCommand(w, { c: 'chooseStudies', personId: id, level: 'degree', field, cost: w.pack.params.creation.schools.degree.cost })).toEqual(OK);
      expect(days(w, id)).toMatchObject([{ day: 'studies', detail: `degree ${field}`, mine: true, result: isWished ? 'good' : 'bad' }]);
      months(w, 12 * 8);
      expect(kinds(w, id)).toEqual(['studies', 'studiesOver']);
    }
  });

  it('are not filled by changing teacher again and again', () => {
    const { w, me, id } = home(14);
    const teachers = [0, 1].map(() => mkPerson(w, { traits: [], skill: 1 }).id);
    for (const teacher of teachers) {
      meet(w, teacher);
      w.bonds[teacher] = [{ to: me, since: w.day, notes: [['event', w.day, 90, null, 'nuovaAmicizia']] }];
    }
    w.pack.params.upbringing.mentor.stars = 1;
    for (let i = 0; i < 10; i++) expect(applyCommand(w, { c: 'chooseMentor', personId: id, mentorId: teachers[i % 2]! })).toEqual(OK);
    expect(days(w, id)).toMatchObject([{ day: 'teacher', mine: true, other: { id: teachers[1] } }]);
    months(w, 14);
    expect(applyCommand(w, { c: 'chooseMentor', personId: id, mentorId: teachers[0]! })).toEqual(OK);
    expect(days(w, id).map(({ other }) => other!.id)).toEqual([teachers[1], teachers[0]]);
  });
});

describe('the days of who has grown up', () => {
  it('the first job is told once, from the day it began, and whether it was with the player', () => {
    for (const isMine of [true, false]) {
      const { w, me, id } = home(24);
      const c = mkCompany(w, { name: 'Alfa' });
      if (isMine) c.ceoId = me;
      hireExec(w, c, 'finance', id, false);
      const since = isoFromDay(w.day);
      months(w, 3);
      expect(days(w, id)).toMatchObject([{ day: 'firstJob', detail: 'finance', mine: isMine, companyName: 'Alfa', dateIso: since }]);
      vacate(w, c, 'finance', 'resigned');
      hireExec(w, mkCompany(w, { name: 'Beta' }), 'finance', id, false);
      months(w, 3);
      expect(kinds(w, id)).toEqual(['firstJob']);
    }
  });

  it('a wedding, and the first child alone; who has married is not said to have left as well', () => {
    const { w, id } = home(26);
    const { relatives } = w.pack.params.dynasty;
    relatives.marryY = [[18, 1], [90, 1]] as typeof relatives.marryY;
    relatives.sameSex = 0;
    months(w, 13);
    relatives.childY = [[18, 1], [90, 1]] as typeof relatives.childY;
    months(w, 12 * 9);
    expect(kinds(w, id)).toEqual(['wedding', 'firstChild']);
    const [wedding, child] = days(w, id);
    expect(wedding!.other!.id).toBe(w.persons[id]!.wed!.to);
    expect(child!.other!.id).toBe(w.persons[id]!.kin!.children[0]);
    expect(w.persons[id]!.kin!.children.length).toBeGreaterThan(1);
    sound(w);
  });

  it('share one limit with the cards, and leave their place to one that changed something', () => {
    const { w, id } = home(0);
    for (let i = 0; i < MOST_MOMENTS; i++) keepMoment(w, id, [w.day, 'disegnoSulMuro', 0, 1, 1, 12, null]);
    months(w, 12 * 30);
    const all = w.player!.moments![id]!;
    expect(all).toHaveLength(MOST_MOMENTS);
    // Only the day they left counts for more than those cards; and looking for it each month does not bring back what has gone.
    expect(kinds(w, id)).toEqual(['ownHome']);
    sound(w);
  }, 30_000);
});

it('a save with a day that is not whole is refused', () => {
  const { w, id } = home(0);
  months(w, 12 * 7);
  for (const [at, wrong] of [[1, 'gita'], [2, 'first castle'], [2, 'last state'], [2, ''], [6, 'x']] as const) {
    const raw = JSON.parse(serialize(w));
    (raw.world ?? raw).player.moments[id][0][at] = wrong;
    expect(() => deserialize(JSON.stringify(raw)), `${at} ${wrong}`).toThrow('moments');
  }
});

it('each has words, for a son and for a daughter, also when who else it was is forgotten', () => {
  const details: Record<MilestoneKind, string[]> = {
    school: ['first state', 'first private', 'next abroad'], studies: ['degree lead', 'top finance', 'diploma product'], teacher: ['finance'], studiesOver: ['degree operations'],
    firstJob: ['ceo', 'finance'], ownHome: [''], wedding: [''], firstChild: [''],
  };
  const other = { id: 5, firstName: 'Ida', lastName: 'Neri', sex: 'f' } as const;
  const said = new Set<string>();
  for (const day of MILESTONES) {
    for (const detail of details[day]) {
      for (const sex of ['m', 'f'] as const) for (const mine of [true, false]) for (const result of ['good', 'bad'] as const) for (const known of [true, false]) {
        const { title, said: words } = dayText({ year: 2040, dateIso: '2040-03-01', day, detail, result, mine, other: known ? other : null, companyName: known ? 'Alfa' : null }, { sex });
        for (const text of [title, words]) {
          expect(text).not.toMatch(/[{}|]|undefined|null/);
          expect(text).toMatch(/^\p{Lu}/u);
        }
        said.add(`${title}: ${words}`);
      }
    }
  }
  expect(said).toContain('È diventata mamma: È nata Ida');
  expect(said).toContain('Il primo lavoro: Con te, in Alfa');
  expect(said).toContain('La scelta degli studi: Quello che voleva lei: gestione d’impresa');
});
