/** How the children of the player grow up: school, who teaches them, what they study; and what can be told of them, and when. */
import { describe, expect, it } from 'vitest';
import { abilityOf, bornPotential } from '../../src/engine/abilities';
import { addMonths, yearsBetween, ymd } from '../../src/engine/calendar';
import { bearChild, stepChildrenMonth } from '../../src/engine/children';
import { setExtra } from '../../src/engine/columns';
import { beginWedding, familyAsks, livingCosts } from '../../src/engine/household';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf } from '../../src/engine/kin';
import { abilityStars, abilityView, potentialStars } from '../../src/engine/knowledge';
import { balance, transfer } from '../../src/engine/ledger';
import { note, opinionOf, seenOpinion } from '../../src/engine/bonds';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { broughtUpFrom, mentorOffers, schoolOffers, schoolingCostM, stepSchoolingMonth, studiesOffers, wishOf } from '../../src/engine/schooling';
import { advanceDay } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Command, ErrorCode, FamilyNews, Id, SchoolId, World } from '../../src/engine/types';
import { familyView, newsView, peopleView, personView } from '../../src/engine/views';
import { familyNewsText } from '../../src/i18n/family';
import { mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const YEAR = 365.2425;
const STARS = 4;
const no = (error: ErrorCode) => ({ ok: false, error });
const OK = { ok: true };
const said = (w: World, kind: FamilyNews) => familyNewsText(newsView(w, w.playerId!, 0, 1, true, [kind]).rows[0]!);

/** The player with somebody and a child of theirs, born so many years ago to the day, on the first of a month. */
function withChild(years: number, opts: { world?: World; months?: number } = {}): { w: World; me: Id; spouse: Id; id: Id } {
  const w = withPlayer('medium', { world: opts.world ?? mkWorld(750) });
  const me = w.playerId!;
  transfer(w, WORLD, me, 50_000_000_00, 'seed');
  const spouse = bringKin(w, { firstName: 'Bruno', lastName: 'Costa', sex: 'm', birthDay: w.day - 16_000, familyId: null, traits: ['leale', 'creativo'] }).id;
  beginWedding(w, me, spouse, { ownWorth: 0, warmth: 90 });
  const id = bearChild(w, [me, spouse], addMonths(w.day - ymd(w.day).d + 1, -12 * years - (opts.months ?? 0)));
  // At that school all along: nothing waits for a choice.
  const upbringing = { ...broughtUpFrom(w, w.persons[id]!.birthDay), named: true as const };
  delete upbringing.asks;
  setExtra(w.persons[id]!, 'upbringing', upbringing);
  return { w, me, spouse, id };
}
/** Months of the family alone: the world stands still. */
function months(w: World, n: number, each: () => void = () => undefined): void {
  for (let i = 0; i < n; i++) {
    w.day = addMonths(w.day - ymd(w.day).d + 1, 1);
    stepChildrenMonth(w);
    stepSchoolingMonth(w);
    each();
  }
}
const asked = (w: World, id: Id) => familyAsks(w).filter(({ personId }) => personId === id).map(({ kind }) => kind);
const school = (w: World, personId: Id, which: SchoolId, costY = w.pack.params.upbringing.schools[which].costY) => applyCommand(w, { c: 'chooseSchool', personId, school: which, costY });

describe('school', () => {
  it('is asked about before they are six, eleven and fourteen, and what to study before they are eighteen', () => {
    const { w, id } = withChild(0);
    const at: [string, number, number][] = [];
    const born = w.persons[id]!.birthDay;
    let before = 0;
    months(w, 12 * 18 + 3, () => {
      const [ask] = familyAsks(w);
      if (ask !== undefined && ask.since !== before) {
        before = ask.since;
        at.push([ask.kind, yearsBetween(born, addMonths(ask.since, 1)), ask.until! - ask.since]);
        expect(yearsBetween(born, ask.since)).toBe(yearsBetween(born, addMonths(ask.since, 1)) - 1);
      }
      expect(checkInvariants(w)).toEqual([]);
    });
    expect(at).toEqual([['school', 6, 30], ['school', 11, 30], ['school', 14, 30], ['studies', 18, 30]]);
  });

  it('may be any of three, dearest last; the state one if nobody chooses', () => {
    const { w, me, id } = withChild(5, { months: 10 });
    expect([schoolOffers(w, id), schoolingCostM(w)]).toEqual([[], 0]);
    expect(school(w, id, 'private')).toEqual(no('underAge'));
    months(w, 1);
    expect(asked(w, id)).toEqual(['school']);
    expect(schoolOffers(w, id)).toEqual([{ school: 'state', costY: 0 }, { school: 'private', costY: 12_000_00 }, { school: 'abroad', costY: 45_000_00 }]);
    expect(school(w, id, 'private', 1)).toEqual(no('termsChanged'));
    expect(school(w, me, 'private')).toEqual(no('notYours'));
    expect(school(w, id, 'private')).toEqual(OK);
    expect(asked(w, id)).toEqual([]);
    // It begins with their birthday, and costs from then on.
    expect(schoolingCostM(w)).toBe(0);
    months(w, 1);
    expect([schoolingCostM(w), livingCosts(w).schools]).toEqual([1_000_00, 1_000_00]);
    expect(familyView(w, me)!.children[0]!.upbringing).toMatchObject({ school: 'private', sinceIso: expect.any(String) as string });
    const other = withChild(5, { months: 11 });
    months(other.w, 2);
    expect(other.w.persons[other.id]!.upbringing).toMatchObject({ school: 'state' });
  });

  it('may be left for a cheaper one at any time, and for a dearer one only when it is asked', () => {
    const { w, id } = withChild(6, { months: 5 });
    expect([schoolOffers(w, id), school(w, id, 'private'), school(w, id, 'state')]).toEqual([[], no('notAllowed'), no('alreadySo')]);
    w.persons[id]!.upbringing!.school = 'abroad';
    expect(schoolOffers(w, id).map((offer) => offer.school)).toEqual(['state', 'private']);
    expect(school(w, id, 'private')).toEqual(OK);
    expect(w.persons[id]!.upbringing).toMatchObject({ school: 'private', since: w.day });
    expect(school(w, id, 'abroad')).toEqual(no('notAllowed'));
  });

  it('a year counts for the school they were in as it ended', () => {
    const { w, id } = withChild(5, { months: 11 });
    const choose: Record<number, SchoolId> = { 6: 'private', 11: 'abroad', 14: 'state' };
    stepSchoolingMonth(w);
    for (let month = 0; month < 12 * 12 + 1; month++) {
      if (asked(w, id)[0] === 'school') expect(school(w, id, choose[yearsBetween(w.persons[id]!.birthDay, addMonths(w.day, 1))]!)).toEqual(OK);
      if (asked(w, id)[0] === 'studies') break;
      months(w, 1);
    }
    expect(w.persons[id]!.upbringing!.years).toEqual([4, 5, 3]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is asked about at once for who comes home at an age for it', () => {
    const w = withPlayer('medium', { world: mkWorld(751) });
    w.pack.params.children.adoption = { aYear: 3, ages: [7, 8], cost: 0 };
    expect(applyCommand(w, { c: 'adopt', year: ymd(w.day).y, index: 0, cost: 0 })).toEqual(OK);
    const id = kinOf(w, w.playerId!).children[0]!;
    expect(asked(w, id)).toEqual(['school']);
    expect(w.persons[id]!.upbringing!.years[0]).toBeGreaterThanOrEqual(1);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('teaches nothing where abilities do not grow, and there it is not asked about', () => {
    const { w, id } = withChild(5, { months: 10 });
    w.pack.params.abilities.grows = false;
    months(w, 12 * 13, () => {
      expect([asked(w, id), schoolOffers(w, id), mentorOffers(w, id)]).toEqual([[], [], []]);
      // These people were not made for such a game.
      expect(checkInvariants(w).filter((problem) => !problem.includes('no ability'))).toEqual([]);
    });
    expect(w.persons[id]!.upbringing).toBeUndefined();
  });
});

describe('what they study', () => {
  const study = (w: World, personId: Id, level: 'diploma' | 'degree' | 'top', field = wishOf(w, personId).field, cost = level === 'top' ? 150_000_00 : 0) =>
    applyCommand(w, { c: 'chooseStudies', personId, level, field, cost });

  it('as for anybody: as far, for as long and at the cost of who chooses a character', () => {
    const { w, me, id } = withChild(17, { months: 11 });
    expect([study(w, id, 'degree'), studiesOffers(w, id)]).toEqual([no('underAge'), []]);
    stepSchoolingMonth(w);
    expect(asked(w, id)).toEqual(['studies']);
    const offers = studiesOffers(w, id);
    expect(offers).toHaveLength(15);
    expect(offers.filter(({ field }) => field === 'lead').map(({ level, years, cost }) => [level, years, cost])).toEqual([['diploma', 0, 0], ['degree', 5, 0], ['top', 7, 150_000_00]]);
    expect(offers.filter(({ isWished }) => isWished).map(({ field }) => field)).toEqual(Array(3).fill(wishOf(w, id).field));
    expect(study(w, id, 'top', 'finance', 0)).toEqual(no('termsChanged'));
    const before = balance(w, me);
    expect(study(w, id, 'top')).toEqual(OK);
    expect(before - balance(w, me)).toBe(150_000_00);
    expect(w.persons[id]!.upbringing!.studies).toEqual({ level: 'top', field: wishOf(w, id).field, until: addMonths(w.persons[id]!.birthDay, 12 * 25) });
    expect([asked(w, id), schoolOffers(w, id), schoolingCostM(w), study(w, id, 'degree')]).toEqual([[], [], 0, no('notAllowed')]);
    months(w, 12 * 7);
    expect(w.persons[id]!.upbringing).toBeDefined();
    months(w, 1);
    expect(w.persons[id]!.upbringing).toBeUndefined();
    expect(w.persons[id]!.schooling).toEqual({ level: 'top', field: wishOf(w, id).field });
    expect(w.persons[id]!.abilities).toHaveLength(10);
    expect(said(w, 'studiesOver')).toBe(`${w.persons[id]!.firstName} Bruni ha finito gli studi.`);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('what they would choose, paid by nobody, if the player does not say', () => {
    for (let seed = 760; seed < 770; seed++) {
      const { w, me, id } = withChild(17, { months: 11, world: mkWorld(seed) });
      stepSchoolingMonth(w);
      const before = balance(w, me);
      months(w, 2);
      const { upbringing, schooling } = w.persons[id]!;
      const chosen = upbringing?.studies ?? schooling!;
      expect(['diploma', 'degree']).toContain(chosen.level);
      expect(chosen.field).toBe(wishOf(w, id).field);
      expect([balance(w, me), opinionOf(w, id, me)]).toEqual([before, opinionOf(w, id, me)]);
      expect(w.bonds[id]).toBeUndefined();
      expect(checkInvariants(w)).toEqual([]);
    }
  });

  it('against what they wish they do it, and think the worse of the player; with it, the better', () => {
    const opinion = (isWished: boolean) => {
      const { w, me, id } = withChild(17, { months: 11 });
      stepSchoolingMonth(w);
      const { field } = wishOf(w, id);
      expect(study(w, id, 'degree', isWished ? field : ABILITIES.find((one) => one !== field)!)).toEqual(OK);
      return seenOpinion(w, id)!.reasons.filter(({ kind }) => kind !== 'character').map(({ kind, value }) => [kind, Math.sign(value)]) && [w.bonds[id]![0]!.notes.map(([kind]) => kind), w.bonds[id]![0]!.to === me];
    };
    expect(opinion(true)).toEqual([['wishHelped'], true]);
    expect(opinion(false)).toEqual([['wishDenied'], true]);
  });

  it('is not paid without the money', () => {
    const { w, me, id } = withChild(17, { months: 11 });
    stepSchoolingMonth(w);
    transfer(w, me, WORLD, balance(w, me) - 1_00, 'living');
    expect(study(w, id, 'top')).toEqual(no('insufficientCash'));
    expect(study(w, id, 'degree')).toEqual(OK);
  });
});

describe('what it does', () => {
  /** What they can do and how far they may go on the day their studies end, brought up all along in one kind of school. */
  const broughtUp = (which: SchoolId, mentored = false) => {
    const { w, id } = withChild(17, { months: 11 });
    w.persons[id]!.upbringing!.years = [0, 0, 0].map((_, i) => (['state', 'private', 'abroad'][i] === which ? 11 : 0));
    w.persons[id]!.upbringing!.school = which;
    if (mentored) w.persons[id]!.upbringing!.mentorId = teacher(w).id;
    stepSchoolingMonth(w);
    applyCommand(w, { c: 'chooseStudies', personId: id, level: 'degree', field: 'finance', cost: 0 });
    months(w, 61);
    expect(w.persons[id]!.upbringing).toBeUndefined();
    return ABILITIES.map((ability) => abilityOf(w, id, ability));
  };
  const teacher = (w: World) => mkPerson(w, { traits: [], abilities: [0.5, 0.95, 0.5, 0.5, 0.5, 0.5, 0.95, 0.5, 0.5, 0.5] });

  it('the dearest school raises what is reached, never what can be', () => {
    const [state, priv, abroad] = (['state', 'private', 'abroad'] as const).map((which) => broughtUp(which));
    ABILITIES.forEach((ability, k) => {
      expect([priv![k]!.max, abroad![k]!.max], ability).toEqual([state![k]!.max, state![k]!.max]);
      const missing = state![k]!.max - state![k]!.now;
      expect(priv![k]!.now - state![k]!.now, ability).toBeCloseTo(0.12 * missing, 3);
      expect(abroad![k]!.now - state![k]!.now, ability).toBeCloseTo(0.2 * missing, 3);
    });
  });

  it('who teaches them adds a little to what they are best at, never to how far it may go', () => {
    const [alone, taught] = [broughtUp('state'), broughtUp('state', true)];
    ABILITIES.forEach((ability, k) => {
      expect(taught[k]!.max, ability).toBe(alone[k]!.max);
      expect(taught[k]!.now - alone[k]!.now, ability).toBeCloseTo(ability === 'finance' ? 0.04 : 0, 4);
    });
  });
});

describe('who teaches them', () => {
  const scene = (years: number) => {
    const s = withChild(years);
    const good = mkPerson(s.w, { traits: [], abilities: [0.5, 0.95, 0.5, 0.5, 0.5, 0.5, 0.95, 0.5, 0.5, 0.5] }).id;
    for (const kind of ['savedCompany', 'keptWord'] as const) note(s.w, good, s.me, kind);
    return { ...s, good, choose: (mentorId: Id | null) => applyCommand(s.w, { c: 'chooseMentor', personId: s.id, mentorId }) };
  };

  it('is somebody the player knows, who thinks well of them and is good at something, from fourteen on', () => {
    const { w, me, good, choose, id } = scene(14);
    expect(abilityView(w, me, good, 'finance').at).toBeGreaterThanOrEqual(3.5);
    expect(mentorOffers(w, id)).toEqual([{ mentorId: good, ability: 'finance' }]);
    const stranger = mkPerson(w, { abilities: Array(10).fill(0.95) as number[] }).id;
    expect(choose(stranger)).toEqual(no('notAllowed'));
    expect(choose(null)).toEqual(no('alreadySo'));
    expect(choose(good)).toEqual(OK);
    expect(choose(good)).toEqual(no('alreadySo'));
    expect(familyView(w, me)!.children[0]!.upbringing!.mentor).toMatchObject({ id: good });
    expect(checkInvariants(w)).toEqual([]);
    expect(choose(null)).toEqual(OK);
    expect(w.persons[id]!.upbringing!.mentorId).toBeNull();
  });

  it('not before, and not for the last year alone', () => {
    expect([scene(13).choose(null), mentorOffers(scene(13).w, scene(13).id)]).toEqual([no('underAge'), []]);
    const late = scene(17);
    expect([mentorOffers(late.w, late.id), late.choose(late.good)]).toEqual([[], no('tooLate')]);
  });

  it('never more than a few to choose from', () => {
    const { w, me, id } = scene(15);
    for (let i = 0; i < 30; i++) {
      const one = mkPerson(w, { traits: [], abilities: Array(10).fill(0.95) as number[] }).id;
      for (const kind of ['savedCompany', 'keptWord'] as const) note(w, one, me, kind);
    }
    expect(mentorOffers(w, id)).toHaveLength(12);
  });

  it('who dies while the child is of age and studies is their teacher no more', () => {
    const { w, id, choose, good } = scene(16);
    choose(good);
    w.persons[id]!.birthDay = w.day - Math.ceil(19 * YEAR);
    w.persons[id]!.upbringing!.studies = { level: 'degree', field: 'lead', until: w.day + 900 };
    w.persons[good]!.deathDay = w.day - 1;
    w.persons[good]!.birthDay = w.day - 30_000;
    // What a death closes, without the rest of a burial.
    return import('../../src/engine/household').then(({ closeFamilyOf }) => {
      closeFamilyOf(w, good);
      expect(w.persons[id]!.upbringing!.mentorId).toBeNull();
    });
  });
});

describe('a teacher the player has chosen', () => {
  it('leaves them better at what they are best at than without, on the day the studies end', () => {
    const end = (isTaught: boolean) => {
      const { w, me, id } = withChild(14);
      const teacher = mkPerson(w, { traits: [], abilities: [0.5, 0.95, 0.5, 0.5, 0.5, 0.5, 0.95, 0.5, 0.5, 0.5] }).id;
      for (const kind of ['savedCompany', 'keptWord'] as const) note(w, teacher, me, kind);
      const [offer] = mentorOffers(w, id);
      expect(offer).toEqual({ mentorId: teacher, ability: 'finance' });
      if (isTaught) expect(applyCommand(w, { c: 'chooseMentor', personId: id, mentorId: teacher })).toEqual(OK);
      let choices = 0;
      months(w, 12 * 10, () => {
        if (asked(w, id)[0] !== 'studies') return;
        choices += 1;
        expect(applyCommand(w, { c: 'chooseStudies', personId: id, level: 'degree', field: 'lead', cost: 0 })).toEqual(OK);
      });
      expect([choices, w.persons[id]!.upbringing]).toEqual([1, undefined]);
      return ABILITIES.map((ability) => abilityOf(w, id, ability));
    };
    const [taught, alone] = [end(true), end(false)];
    ABILITIES.forEach((ability, k) => {
      expect(taught[k]!.max, ability).toBe(alone[k]!.max);
      expect(taught[k]!.now - alone[k]!.now, ability).toBeCloseTo(ability === 'finance' ? 0.04 : 0, 4);
    });
  });
});

describe('what can be told of them', () => {
  /** Two worlds alike but for what one child was born with. */
  const pair = (years: number) => ([0.1, 0.85] as const).map((gift) => {
    const s = withChild(years, { world: smallWorld(752, 0.02) });
    setExtra(s.w.persons[s.id]!, 'gifts', Array(5).fill(gift) as number[]);
    return s;
  });

  it('no hidden talent in what a parent sees at ten, nor in what they are refused', () => {
    for (const years of [0, 5, 10, 13]) {
      const [slow, bright] = pair(years).map(({ w, me, id, spouse }) => {
        const tries: Command[] = [
          { c: 'chooseMentor', personId: id, mentorId: spouse }, { c: 'chooseSchool', personId: id, school: 'private', costY: 12_000_00 },
          { c: 'chooseStudies', personId: id, level: 'top', field: 'lead', cost: 150_000_00 }, { c: 'approach', personId: id, how: 'mentor', ability: 'lead', via: null, cost: 0 },
          { c: 'approach', personId: id, how: 'time', ability: null, via: null, cost: 0 }, { c: 'putToWork', personId: id, post: { companyId: w.companyIds[0]!, kind: 'ceo', area: null }, payM: 0 },
        ];
        const answers = tries.map((cmd) => applyCommand(w, cmd));
        const seen = [familyView(w, me), personView(w, me, id), personView(w, me, me), peopleView(w, me, 'family', 'name', 0, 200)];
        for (let i = 0; i < 40; i++) advanceDay(w);
        return JSON.stringify([answers, seen, familyView(w, me), personView(w, me, id), w.rng]);
      });
      expect(slow, `at ${years}`).toBe(bright);
    }
    const { w, me, id } = withChild(10);
    expect(personView(w, me, id)).toMatchObject({ abilities: [], schooling: null });
  }, 30_000);

  it('from fourteen, a range of two stars; from eighteen, as of who one has long worked with', () => {
    const widths = (years: number) => {
      const { w, me, id } = withChild(years);
      if (years >= 18) setExtra(w.persons[id]!, 'upbringing', undefined);
      expect(personView(w, me, id)!.abilities).toHaveLength(5);
      return ABILITIES.map((ability) => {
        const { low, high } = abilityStars(w, me, id, ability);
        const truth = 1 + STARS * abilityOf(w, id, ability).now;
        expect(low - 1e-9).toBeLessThanOrEqual(truth);
        expect(high + 1e-9).toBeGreaterThanOrEqual(truth);
        const far = potentialStars(w, me, id, ability);
        expect(far.high - far.low).toBeGreaterThanOrEqual(1);
        return high - low;
      });
    };
    for (const width of widths(15)) expect(width).toBeLessThanOrEqual(2);
    for (const width of widths(20)) expect(width).toBeLessThanOrEqual(1.5);
    // Nobody else sees more of them than of anybody.
    const { w, id } = withChild(15);
    expect(personView(w, mkPerson(w).id, id)!.abilities).toEqual([]);
  });

  it('what is said while they study promises no more than school has given', () => {
    const { w, id } = withChild(16);
    const { mean: usual } = { mean: bornPotential(w, id) };
    setExtra(w.persons[id]!, 'upbringing', { ...w.persons[id]!.upbringing!, studies: { level: 'top', field: 'lead', until: w.day + 3_000 } });
    expect(bornPotential(w, id)).toEqual(usual);
  });
});
