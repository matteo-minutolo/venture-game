import { describe, expect, it } from 'vitest';
import { foundCompany } from '../../src/engine/lifecycle';
import { transfer } from '../../src/engine/ledger';
import {
  addRole, attentionOf, canTake, clearCompanyRoles, focusOf, holdsPost, removeRole, rolesOf,
} from '../../src/engine/roles';
import { WORLD } from '../../src/engine/types';
import type { Company, ExecArea, Id, RoleKind, World } from '../../src/engine/types';
import { mkCompany, mkPerson, mkWorld, withPlayer } from './helpers';

const post = (
  w: World, personId: Id, c: Company, kind: RoleKind, area: ExecArea | null = null,
): void => addRole(w, { personId, companyId: c.id, kind, area, sinceDay: w.day });

/** A person who leads a company of theirs with no executives. */
function soloCeo(w: World) {
  const ceo = mkPerson(w);
  return { ceo, c: mkCompany(w, { ceoId: ceo.id }) };
}

describe('the posts of a person', () => {
  it('keeps a person\'s posts sorted and forgets people without posts', () => {
    const w = mkWorld(1);
    const p = mkPerson(w).id;
    const [far, near] = [mkCompany(w, { id: 30 }), mkCompany(w, { id: 20 })];
    post(w, p, far, 'director');
    post(w, p, near, 'director');
    expect(rolesOf(w, p).map((r) => r.companyId)).toEqual([20, 30]);

    post(w, p, near, 'cLevel', 'product');
    post(w, p, near, 'cLevel', 'finance');
    post(w, p, near, 'chair');
    expect(rolesOf(w, p).map((r) => [r.companyId, r.kind, r.area])).toEqual([
      [20, 'director', null], [20, 'chair', null], [20, 'cLevel', 'finance'], [20, 'cLevel', 'product'],
      [30, 'director', null],
    ]);
    removeRole(w, p, 20, 'cLevel', 'product');
    removeRole(w, p, 20, 'cLevel', 'finance');
    removeRole(w, p, 20, 'chair');

    removeRole(w, p, 30, 'director');
    removeRole(w, p, 20, 'director');
    expect(Object.hasOwn(w.roles, p)).toBe(false);
    expect(rolesOf(w, p)).toEqual([]);
  });

  it('refuses the same post twice, a post nobody stores and one that is not held', () => {
    const w = mkWorld(1);
    const p = mkPerson(w).id;
    const c = mkCompany(w);
    post(w, p, c, 'cLevel', 'finance');
    expect(() => post(w, p, c, 'cLevel', 'finance')).toThrowError(/already/);
    expect(() => post(w, p, c, 'cLevel', 'product')).not.toThrow();
    expect(() => post(w, p, c, 'shareholder')).toThrowError(/shareholder/);
    expect(() => post(w, p, c, 'cLevel')).toThrowError(/area/);
    expect(() => post(w, p, c, 'director', 'finance')).toThrowError(/area/);
    expect(() => removeRole(w, p, c.id, 'ceo')).toThrowError(/no ceo/);
  });

  it('drops every post of a company, and those alone', () => {
    const w = mkWorld(1);
    const { ceo, c } = soloCeo(w);
    const [cfo, director, chair] = [mkPerson(w), mkPerson(w), mkPerson(w)];
    const other = mkCompany(w);
    c.execs.finance = { personId: cfo.id, sinceDay: w.day, salaryM: 0 };
    post(w, cfo.id, c, 'cLevel', 'finance');
    c.board = {
      size: 3,
      seats: [
        { personId: ceo.id, kind: 'stake', holderId: ceo.id, sinceDay: w.day },
        { personId: director.id, kind: 'independent', holderId: null, sinceDay: w.day },
        { personId: chair.id, kind: 'independent', holderId: null, sinceDay: w.day },
      ],
      chairId: chair.id,
      chairSinceDay: w.day,
      investorRights: [],
    };
    post(w, ceo.id, c, 'director');
    post(w, director.id, c, 'director');
    post(w, chair.id, c, 'chair');
    post(w, director.id, other, 'director');

    clearCompanyRoles(w, c);

    expect(w.roles).toEqual({
      [director.id]: [{ personId: director.id, companyId: other.id, kind: 'director', area: null, sinceDay: w.day }],
    });
  });
});

describe('attention', () => {
  it('costs what the table says', () => {
    const w = mkWorld(2);
    const [director, chair, exec] = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    const board = mkCompany(w);
    post(w, director, board, 'director');
    post(w, chair, board, 'chair');
    post(w, exec, board, 'cLevel', 'operations');
    expect(attentionOf(w, mkPerson(w).id)).toBe(0);
    expect(attentionOf(w, director)).toBe(5);
    expect(attentionOf(w, chair)).toBe(10);
    expect(attentionOf(w, exec)).toBe(50);

    const { ceo, c } = soloCeo(w);
    expect(attentionOf(w, ceo.id)).toBe(100);
    expect(focusOf(w, ceo.id)).toBe(1);
    c.execs.finance = { personId: director, sinceDay: w.day, salaryM: 0 };
    c.execs.product = { personId: chair, sinceDay: w.day, salaryM: 0 };
    expect(attentionOf(w, ceo.id)).toBe(80);
  });

  it('does not charge a CEO for sitting on the board they lead', () => {
    const w = mkWorld(3);
    const { ceo, c } = soloCeo(w);
    post(w, ceo.id, c, 'director');
    expect(attentionOf(w, ceo.id)).toBe(100);
    post(w, ceo.id, mkCompany(w), 'director');
    expect(attentionOf(w, ceo.id)).toBe(105);
    expect(focusOf(w, ceo.id)).toBe(100 / 105);
  });

  it('always charges the Chair, the board of the company they lead included', () => {
    const w = mkWorld(3);
    const { ceo, c } = soloCeo(w);
    post(w, ceo.id, c, 'chair');
    expect(attentionOf(w, ceo.id)).toBe(110);
  });

  it('says whether a post fits', () => {
    const w = withPlayer('medium', { world: mkWorld(4) });
    const { ceo, c } = soloCeo(w);
    const other = mkCompany(w);
    expect(canTake(w, ceo.id, 'director', other.id)).toBe(false);
    // The board of the company they lead costs them nothing.
    expect(canTake(w, ceo.id, 'director', c.id)).toBe(true);
    const free = mkPerson(w).id;
    expect(canTake(w, free, 'ceo', other.id)).toBe(true);
    post(w, free, c, 'director');
    expect(canTake(w, free, 'ceo', other.id)).toBe(false);
    expect(canTake(w, free, 'cLevel', other.id)).toBe(true);

    // Whoever comes to lead a company where they sit no longer pays for that seat.
    const [seated, busy] = [mkPerson(w).id, mkPerson(w).id];
    post(w, seated, other, 'director');
    expect(attentionOf(w, seated)).toBe(5);
    expect(canTake(w, seated, 'ceo', other.id)).toBe(true);
    post(w, busy, other, 'director');
    post(w, busy, c, 'director');
    expect(canTake(w, busy, 'ceo', other.id)).toBe(false);

    const player = w.playerId!;
    mkCompany(w, { ceoId: player });
    mkCompany(w, { ceoId: player });
    expect(attentionOf(w, player)).toBe(200);
    expect(focusOf(w, player)).toBe(0.5);
    expect(canTake(w, player, 'ceo', other.id)).toBe(true);
  });
});

describe('who has a post in a company', () => {
  it('is whoever leads it, is one of its executives, chairs its board or sits there themself, and nobody else', () => {
    const w = mkWorld(1);
    const { ceo, c } = soloCeo(w);
    const other = mkCompany(w);
    const [exec, chair, director, stranger] = [mkPerson(w), mkPerson(w), mkPerson(w), mkPerson(w)];
    post(w, exec.id, c, 'cLevel', 'finance');
    post(w, chair.id, c, 'chair');
    post(w, director.id, c, 'director');
    post(w, stranger.id, other, 'director');
    expect([ceo, exec, chair, director, stranger].map(({ id }) => holdsPost(w, id, c.id))).toEqual([true, true, true, true, false]);
    // Shares are not a post.
    c.shares[stranger.id] = 100;
    expect(holdsPost(w, stranger.id, c.id)).toBe(false);
    removeRole(w, director.id, c.id, 'director');
    expect(holdsPost(w, director.id, c.id)).toBe(false);
  });
});

describe('a company just founded', () => {
  it('a new company has a course, no executives and no board', () => {
    const w = mkWorld(5);
    const founder = mkPerson(w);
    transfer(w, WORLD, founder.id, 1_000_000_00, 'seed');
    const c = foundCompany(w, w.pack.sectors[0]!.id, [founder.id]);
    expect(c.course).toBe('growth');
    expect(Object.keys(c.execs).sort()).toEqual(['commercial', 'finance', 'operations', 'product']);
    expect(Object.values(c.execs)).toEqual([null, null, null, null]);
    expect(c.board).toBeNull();
    expect([c.ceoSinceDay, c.ceoPayM]).toEqual([w.day, 0]);
    expect(rolesOf(w, c.ceoId)).toEqual([
      { personId: founder.id, companyId: c.id, kind: 'ceo', area: null, sinceDay: w.day },
    ]);
  });
});
