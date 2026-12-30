/** Of a person with a real name no page says what they are like, nor gives it as the reason of anything (R310): how much they are inclined towards the player is told, and what the player has done. In a view alone: the game decides as of anybody. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { note, opinionOf, seenOpinion } from '../../src/engine/bonds';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { addMonths } from '../../src/engine/calendar';
import { balance, transfer } from '../../src/engine/ledger';
import { matterOf } from '../../src/engine/sought';
import { whysOf } from '../../src/engine/bargain';
import { discover, traitsOf } from '../../src/engine/traits';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, TraitId, World } from '../../src/engine/types';
import { bargainView, newsView, peopleView, personView, soughtView } from '../../src/engine/views';
import { leanViews, markViews } from '../../src/engine/views/news';
import { mkCompany, mkPerson, setSkill, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
type Scene = { w: World; me: Id; c: Company };
function scene(): Scene {
  const w = withPlayer('large', { world: smallWorld(41, 0.05) }), me = w.playerId!;
  setExtra(w.persons[me]!, 'traits', ['leale', 'diplomatico', 'conviviale']);
  const c = mkCompany(w, { stage: 'seed', ceoId: me, revenueM: M, costsM: 0.8 * M, employees: 50, foundedDay: w.day - 3000 });
  issueShares(w, c.id, me, 10_000);
  transfer(w, WORLD, c.id, 60 * M, 'seed');
  for (let i = 0; i < 24; i++) c.history.push({ day: addMonths(w.day, i - 24), revenue: M, profit: 0.2 * M, cash: 60 * M, valuation: 0 });
  return { w, me, c };
}
/** Somebody met long ago, of whom the player knows all. */
function known(w: World, traits: TraitId[]): Id {
  const { id } = mkPerson(w, { traits });
  w.player!.met[id] = w.day - 900;
  discover(w, id, traits.length);
  return id;
}
const named = (w: World, personIds: Id[], familyIds: Id[] = []) => {
  w.identities = { packId: 'x', title: 'x', companies: {}, personIds, familyIds, drawnNames: {}, taken: { companies: [], people: [] } };
};
const ALIKE: TraitId[] = ['leale', 'diplomatico'];
/** Said, before they had a real name and after. */
const both = <T,>(w: World, id: Id, ask: () => T): [T, T] => { const before = ask(); named(w, [id]); const after = ask(); w.identities = undefined; return [before, after]; };

describe('what they are like', () => {
  it('is on no page: neither their card, nor the lists, nor the search', () => {
    const { w, me, c } = scene(), id = known(w, ALIKE), ask = { among: 'known', name: '', sort: 'opinion', onlyComing: false, offset: 0, limit: 100 } as const;
    w.talent.push(id);
    const [card, plain] = both(w, id, () => personView(w, me, id)!);
    expect([card.traits, plain.traits, plain.moreTraits]).toEqual([ALIKE, [], false]);
    const [found, bare] = both(w, id, () => soughtView(w, me, { ...ask, post: { kind: 'cLevel', companyId: c.id, area: 'finance' } }).rows.find(({ person }) => person.id === id)!);
    expect([found.traits, bare.traits]).toEqual([ALIKE, undefined]);
    // The famous are known by everybody for one of theirs: not these.
    w.persons[id]!.repIndustry = 1;
    named(w, [id]);
    expect(personView(w, WORLD, id)!.traits).toEqual([]);
  });

  it('is asked for in one place alone, which knows of them', () => {
    const asking = ['teamViews.ts', ...readdirSync('src/engine/views').map((name) => `views/${name}`)].filter((name) => /\btraitsSeen\(/.test(readFileSync(`src/engine/${name}`, 'utf8')));
    expect(asking).toEqual(['teamViews.ts']);
  });
});

describe('what they think of the player', () => {
  it('is told, with what the player has done, and not with what the two are like', () => {
    const { w, me } = scene(), id = known(w, ALIKE);
    const kinds = () => { const { value, reasons } = personView(w, me, id)!.opinion!; return { value, reasons: reasons.map(({ kind }) => kind) }; };
    let [one, real] = both(w, id, kinds);
    expect(one).toEqual({ value: expect.any(Number), reasons: ['character'] });
    expect(one.value).toBeGreaterThan(5);
    expect(real).toEqual({ value: one.value, reasons: [] });
    note(w, id, me, 'timeTogether');
    [one, real] = both(w, id, kinds);
    expect([...one.reasons].sort()).toEqual(['character', 'timeTogether']);
    expect(real).toEqual({ value: one.value, reasons: ['timeTogether'] });
  });

  it('and so in the list of who the player knows, whose reason is the weightiest that may be told', () => {
    const { w, me } = scene(), id = known(w, ALIKE), row = () => { const { opinion, reason } = peopleView(w, me, 'all', 'opinion', 0, 100).rows.find(({ person }) => person.id === id)!; return { opinion, reason: reason?.kind ?? null }; };
    const [one, real] = both(w, id, row);
    expect([one.reason, real]).toEqual(['character', { opinion: one.opinion, reason: null }]);
    note(w, id, me, 'votedWith');
    expect(both(w, id, row)[1].reason).toBe('votedWith');
  });

  it('the game goes by the whole of it, as of anybody', () => {
    const { w, me } = scene(), id = known(w, ALIKE);
    const [one, real] = both(w, id, () => [opinionOf(w, id, me), seenOpinion(w, id), traitsOf(w, id)]);
    expect(real).toEqual(one);
  });
});

describe('why they do what they do', () => {
  it('in a vote and in the news: for what the player has done, or for what they think, and no more', () => {
    const { w, me } = scene(), id = known(w, ALIKE), lean = { who: id, way: 'helped', why: 'opinion' } as const, reason = () => leanViews(w, [lean])[0]!.reason;
    expect(both(w, id, reason)).toEqual(['character', undefined]);
    expect(both(w, id, () => markViews(w, [{ ...lean, what: 'team' }])[0])).toMatchObject([{ reason: 'character' }, { way: 'helped', why: 'opinion' }]);
    note(w, id, me, 'timeTogether');
    // As light as it is, it is there; and only what pulls that way.
    w.bonds[id]!.find(({ to }) => to === me)!.notes[0]![2] = 3;
    expect(both(w, id, reason)).toEqual(['character', 'timeTogether']);
    note(w, id, me, 'votedAgainst');
    expect(both(w, id, reason)[1]).toBe('timeTogether');
  });

  it('at the table: whatever makes them give up something, but for what they think and what they are like', () => {
    const { w, me, c } = scene(), id = known(w, ['avido', 'negoziatore']), post = { kind: 'cLevel', companyId: c.id, area: 'finance' } as const;
    setSkill(w.persons[id]!, 0.4);
    w.persons[me]!.repIndustry = 0.9;
    note(w, id, me, 'event', undefined, { weight: 25, cardId: 'nuovaAmicizia' });
    Object.assign(w.bonds[id]!.find(({ to }) => to === me)!, { tie: 'friend', tieSince: w.day });
    const matter = matterOf(w, post, id)!;
    expect(whysOf(w, matter).hinders).toContain('character');
    const [one, real] = both(w, id, () => bargainView(w, me, post, id)!);
    expect([one.why.hinders, real.why.hinders].map((why) => why.includes('character'))).toEqual([true, false]);
    const may = (why: string) => why !== 'character' && why !== 'opinion';
    expect(one.why.helps).toContain('opinion');
    expect(real).toEqual({ ...one, why: { helps: one.why.helps.filter(may), hinders: one.why.hinders.filter(may) } });
  });

  it('of whom a friendship would be rare: that it would, and not for what', () => {
    const { w, me, c } = scene(), id = known(w, []);
    // Few take to somebody like that.
    setExtra(w.persons[me]!, 'traits', ['avido', 'instancabile']);
    const near = () => personView(w, me, id)!.gestures.find(({ how }) => how === 'time')!.friendship;
    expect(both(w, id, near)).toEqual(['unlike', 'rare']);
    // Too good for the company: only a friend would come.
    setSkill(w.persons[id]!, 0.95);
    w.persons[id]!.repIndustry = 0.9;
    w.persons[me]!.repIndustry = 0;
    transfer(w, c.id, WORLD, balance(w, c.id) - 100_00, 'costs');
    const no = () => soughtView(w, me, { post: { kind: 'cLevel', companyId: c.id, area: 'finance' }, among: 'known', name: '', sort: 'ability', onlyComing: false, offset: 0, limit: 100 }).rows.find(({ person }) => person.id === id)!.answer;
    const [one, real] = both(w, id, no);
    expect(one).toMatchObject({ comes: false, unless: { isRare: true } });
    expect(real).toMatchObject({ comes: false });
    expect(JSON.stringify(real)).not.toContain('isRare');
  });
});

it('of a relative made up for the family of one, who only has the surname, it is told as of anybody: their card says that they are invented', () => {
  const { w, me } = scene(), id = known(w, ALIKE);
  named(w, [], [w.persons[id]!.familyId]);
  expect(personView(w, me, id)).toMatchObject({ realName: 'surname', traits: ALIKE, opinion: { reasons: [{ kind: 'character' }] } });
});

it('nothing in the log about them says it', () => {
  const { w, me } = scene(), id = known(w, ALIKE);
  named(w, [id]);
  expect(JSON.stringify(newsView(w, me, 0, 200, false).rows.filter(({ personId }) => personId === id))).not.toMatch(/character|leale|diplomatico/);
});
