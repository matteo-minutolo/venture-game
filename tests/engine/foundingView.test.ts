/** What the player is told about founding a company, and about one they have founded; and what they are never told. */
import { describe, expect, it } from 'vitest';
import { transferShares } from '../../src/engine/captable';
import { notePaid } from '../../src/engine/founded';
import { ideaQuality, leadersFor, minCapital, monthsOfMoney, sectorYears } from '../../src/engine/founding';
import { openMotion } from '../../src/engine/governance';
import { stars } from '../../src/engine/knowledge';
import { endCompany } from '../../src/engine/lifecycle';
import { addRole } from '../../src/engine/roles';
import { serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import type { Command, Company, SavedShape, World } from '../../src/engine/types';
import { companyView, foundingView, leadersView, marksView, portfolioView } from '../../src/engine/views';
import { motionView } from '../../src/engine/views/motions';
import type { CareerView, CompanyView, FoundingView, LeaderView, MarksView, MoneyMonthsView } from '../../src/engine/viewTypes';
import { createSimHandler } from '../../src/worker/handler';
import { addFounded, smallWorld, withPlayer } from './helpers';

/** A small world with people to choose from. */
const fresh = () => withPlayer('medium', { world: smallWorld(5, 0.2) });

/** What the worker answers to each question. */
function asking(w: World) {
  const sent: { t: string; ok?: boolean; value?: unknown }[] = [];
  const handler = createSimHandler((m) => void sent.push(m as never));
  handler.handle({ t: 'load', world: w });
  return <T>(q: string, ...args: unknown[]): T => {
    handler.handle({ t: 'query', rid: 1, q, args });
    const last = sent.at(-1)!;
    expect(last, `${q} ${JSON.stringify(args)}`).toMatchObject({ t: 'reply', ok: true });
    return last.value as T;
  };
}

describe('what it takes to found a company', () => {
  it('is said for every sector in the order of the pack, as the rules have it', () => {
    const w = fresh();
    const me = w.playerId!;
    const view = foundingView(w, me)!;
    const { cost, lock, poolMostPermille } = w.pack.params.founder;
    expect(view).toMatchObject({ cash: w.cash[me], cost, lockMonths: lock.monthsMost, poolMostPermille });
    expect(view.sectors.map(({ id }) => id)).toEqual(w.pack.sectors.map(({ id }) => id));
    for (const { id, minCapital: least, costsM, phase } of view.sectors) {
      expect(least).toBe(minCapital(w, id));
      expect(costsM).toBeGreaterThan(0);
      expect(phase).toBe(w.markets[id]!.phase);
    }
    expect(view.lead).toEqual({ attention: 100, after: 100, limit: 100, focus: 1, focusAfter: 1, salaryLost: 0 });
  }, 30_000);

  it('counts the years of who has worked in a sector, and what they already have to follow', () => {
    const w = fresh();
    const me = w.playerId!;
    const c = Object.values(w.companies)[0]!;
    addRole(w, { personId: me, companyId: c.id, kind: 'director', area: null, sinceDay: w.day - 731 });
    const view = foundingView(w, me)!;
    for (const { id, experienceYears } of view.sectors) {
      expect(experienceYears).toBe(sectorYears(w, me, id));
      expect(experienceYears > 0).toBe(id === c.sectorId);
    }
    expect(view.lead.after).toBeGreaterThan(100);
    expect(view.lead.focusAfter).toBeLessThan(1);
  }, 30_000);

  it('is nothing for who only watches, and for who is out of the game', () => {
    const watched = smallWorld(5, 0.05);
    expect(foundingView(watched, 0)).toBeNull();
    expect(leadersView(watched, 0, watched.pack.sectors[0]!.id)).toEqual([]);
    const w = fresh();
    w.player!.gameOver = true;
    expect(foundingView(w, w.playerId!)).toBeNull();
    expect(leadersView(w, w.playerId!, w.pack.sectors[0]!.id)).toEqual([]);
  }, 30_000);

  it('tells for how long the money lasts, and whether for longer', () => {
    const w = fresh();
    const ask = asking(w);
    const { id } = w.pack.sectors[0]!;
    for (const capital of [30_000_00, 200_000_00, 5_000_000_00]) {
      expect(ask<MoneyMonthsView>('moneyMonths', id, capital, 2_000_00)).toEqual(monthsOfMoney(w, id, capital, 2_000_00));
    }
    expect(ask('moneyMonths', id, 5_000_000_00, 0)).toEqual({ months: 24, orMore: true });
    expect(ask('moneyMonths', 'nessuno', 30_000_00, 0)).toEqual({ months: 0, orMore: false });
  }, 30_000);
});

describe('who would lead it', () => {
  const someSector = (w: World) => w.pack.sectors.map(({ id }) => id).find((id) => leadersFor(w, w.playerId!, id).length > 1)!;

  it('come in the order of the rules, with what they ask and what the player can tell of them', () => {
    const w = fresh();
    const sectorId = someSector(w);
    const seen = leadersView(w, w.playerId!, sectorId);
    expect(seen.map(({ person, payM, sharesPermille }) => ({ personId: person.id, payM, sharesPermille })))
      .toEqual(leadersFor(w, w.playerId!, sectorId));
    for (const { ability, post, age } of seen) {
      expect(ability.ability).toBe('lead');
      expect(post).toBeNull();
      expect(age).toBeGreaterThan(17);
    }
  });

  it('are nobody in a sector that does not exist', () => {
    const w = fresh();
    expect(leadersView(w, w.playerId!, 'nessuno')).toEqual([]);
  });
});

/** All that may be asked before founding. */
function before(w: World): string[] {
  const ask = asking(w);
  const sectors = w.pack.sectors.map(({ id }) => id);
  return [
    ask<FoundingView>('founding'),
    ...sectors.map((id) => ask<LeaderView[]>('leaders', id)),
    ...sectors.map((id) => ask('moneyMonths', id, 100_000_00, 2_000_00)),
    ...['nameProblem', 'header', 'overview', 'career', 'character', 'portfolio', 'decisions', 'deals'].map((q) => ask(q, 'Officine Prova')),
  ].map((answer) => JSON.stringify(answer));
}

describe('how good the idea would be', () => {
  /** Two worlds that differ only in what the idea is made of. */
  function twoWorlds(change: (quality: World['pack']['params']['founder']['quality']) => void, prepare: (w: World) => void = () => {}) {
    const worlds = [fresh(), fresh()] as const;
    worlds.forEach(prepare);
    change(worlds[1].pack.params.founder.quality);
    // They do differ.
    const [one, other] = worlds.map((w) => ideaQuality(w, w.playerId!, w.pack.sectors[0]!.id));
    expect(Math.abs(one! - other!)).toBeGreaterThan(0.001);
    return worlds;
  }
  /** The same draw, counting for much more. */
  const otherLuck = (quality: { luck: number }) => { quality.luck = 0.5; };

  it('is in no answer before the company is there: with other luck, everything is said alike', () => {
    const [w, other] = twoWorlds(otherLuck);
    expect(before(other)).toEqual(before(w));
  }, 30_000);

  it('nor is anything else it is made of', () => {
    const [w, other] = twoWorlds((quality) => { Object.assign(quality, { mean: 0.9, byAbility: 0, perSectorYear: 0, perYoung: 0 }); });
    expect(before(other)).toEqual(before(w));
  }, 30_000);

  it('nor when they have founded another before', () => {
    const [w, other] = twoWorlds(otherLuck, (one) => void addFounded(one));
    expect(before(other)).toEqual(before(w));
  }, 30_000);
});

/** A world in which the player has founded a company, with a logo and shares kept, that somebody else leads. */
function founder(change: (c: Company, w: World) => void = () => {}) {
  const w = fresh();
  const c = addFounded(w);
  change(c, w);
  return { w, c, me: w.playerId! };
}

describe('a company the player has founded', () => {
  it('has on its page what others make of the idea, in classes, and the shares kept for executives', () => {
    const { w, c, me } = founder();
    const { founded, qualityStars } = companyView(w, me, c.id);
    expect(founded).toMatchObject({ byIdea: true, pool: { shares: 1_000, stake: 0.1 } });
    const { idea, expected, why, ...rest } = founded!.interest!;
    expect(rest).toEqual({});
    expect(['strong', 'ordinary', 'weak', 'grown']).toContain(idea);
    expect(['nobody', 'few', 'many']).toContain(expected);
    expect(why === null || typeof why === 'string').toBe(true);
    // After, it is seen in stars, as by whoever is inside.
    expect(qualityStars).toEqual(stars(w, me, c, 'quality'));
    expect(portfolioView(w, me).find(({ companyId }) => companyId === c.id)).toMatchObject({ byIdea: true });
  });

  it('answers alike for two ideas that nobody can tell apart', () => {
    const [w, other] = [0.5, 0.502].map((quality) => founder((c) => { c.quality = quality; }));
    const told = ({ w: world, c, me }: ReturnType<typeof founder>) => {
      const ask = asking(world);
      expect(me).toBe(world.playerId);
      return ['company', 'portfolio', 'header', 'companies', 'deals', 'overview']
        .map((q) => JSON.stringify(q === 'companies' ? ask(q, {}, { by: 'valuation', dir: 'desc' }, 0, 500) : ask(q, c.id)));
    };
    expect(told(other!)).toEqual(told(w!));
  }, 30_000);

  it('never tells a figure of what outsiders think', () => {
    const { w, c, me } = founder((one) => { one.quality = 0.512345; });
    expect(JSON.stringify(companyView(w, me, c.id).founded!.interest)).not.toMatch(/\d/);
  });

  it('is nobody else’s to read, and once it has grown the idea is no longer spoken of', () => {
    const { w, c, me } = founder();
    expect(companyView(w, c.ceoId, c.id).founded).toBeNull();
    const another = Object.values(w.companies).find(({ id }) => id !== c.id)!;
    expect(companyView(w, me, another.id).founded).toBeNull();
    c.stage = 'growth';
    delete w.player!.founded![c.id]!.pool;
    const { founded } = companyView(w, me, c.id);
    expect(founded).toMatchObject({ pool: { shares: 0, stake: 0 } });
    expect(founded).not.toHaveProperty('byIdea');
    expect(founded).not.toHaveProperty('interest');
  });

  it('is seen from within by who founded it and leads it', () => {
    const { w, c, me } = founder((one, world) => { appointCeo(world, one, world.playerId!, 'founded'); });
    expect(companyView(w, me, c.id)).toMatchObject({ access: 'insider', founded: { byIdea: true } });
  });

  it('changes nothing by being looked at', () => {
    const { w, c, me } = founder();
    const kept = serialize(w);
    companyView(w, me, c.id);
    foundingView(w, me);
    leadersView(w, me, c.sectorId);
    marksView(w, 0);
    expect(serialize(w)).toBe(kept);
  });
});

describe('what the founder then does, as the interface asks it', () => {
  /** Founds in the first sector for which somebody would lead it, on the terms that are shown. */
  function founded() {
    const w = fresh();
    const sent: { t: string; value?: unknown; notices?: { kind: string }[] }[] = [];
    const handler = createSimHandler((m) => void sent.push(m as never));
    handler.handle({ t: 'load', world: w });
    const ask = <T>(q: string, ...args: unknown[]): T => {
      handler.handle({ t: 'query', rid: 1, q, args });
      return sent.at(-1)!.value as T;
    };
    const command = (cmd: Command) => {
      handler.handle({ t: 'command', rid: 2, cmd });
      return sent.filter(({ t }) => t === 'reply').at(-1)!.value as { ok: boolean; companyId?: number; error?: string };
    };
    const { sectors } = ask<FoundingView>('founding');
    const { id: sectorId, minCapital: capital } = sectors.find(({ id }) => ask<LeaderView[]>('leaders', id).length > 0)!;
    const [first] = ask<LeaderView[]>('leaders', sectorId);
    const lead = { personId: first!.person.id, payM: first!.payM, sharesPermille: first!.sharesPermille };
    const logo: SavedShape = [2, 'linea', 100, 'ff0000', [['s', 'cerchio', 50, 50, 60, '0']]];
    const found = (change: object = {}) =>
      command({ c: 'foundCompany', sectorId, name: 'Officine Prova', capital, lead, poolPermille: 100, logo, ...change });
    return { ask, command, found, lead, logo, sectorId, handler, sent };
  }

  it('what was shown is accepted, and the page of the company and its mark agree with it', () => {
    const { ask, found, lead, logo } = founded();
    const { ok, companyId } = found();
    expect(ok).toBe(true);
    const page = ask<CompanyView>('company', companyId);
    expect(page.row).toMatchObject({ name: 'Officine Prova', stage: 'idea', myStake: 1 });
    expect(page.ceo!.id).toBe(lead.personId);
    expect(page.founded).toMatchObject({ close: 'now', mayChangeLogo: true, byIdea: true, pool: { shares: 1_000, stake: 0.1 } });
    expect(ask<MarksView>('marks', companyId! - 1).companies.find(([id]) => id === companyId)![3]).toEqual(logo);
  }, 30_000);

  it('is refused with its reason on other terms, or with what is no logo, and nothing changes', () => {
    const { ask, found, lead } = founded();
    const kept = JSON.stringify([ask('portfolio'), ask('header')]);
    expect(found({ lead: { ...lead, payM: lead.payM - 1 } })).toEqual({ ok: false, error: 'termsChanged' });
    expect(found({ logo: [2, 'linea', 100, 'ff0000', { x: 1 }] })).toEqual({ ok: false, error: 'invalidLogo' });
    expect(JSON.stringify([ask('portfolio'), ask('header')])).toBe(kept);
  }, 30_000);

  it('they change its logo, and close it: the mark stays', () => {
    const { ask, command, found } = founded();
    const companyId = found().companyId!;
    const other: SavedShape = [2, 'linea', 100, '00ff00', [['s', 'cerchio', 50, 50, 40, '0']]];
    expect(command({ c: 'setLogo', companyId, logo: other })).toMatchObject({ ok: true });
    expect(command({ c: 'setLogo', companyId, logo: ['x'] as never })).toEqual({ ok: false, error: 'invalidLogo' });
    expect(command({ c: 'closeCompany', companyId })).toMatchObject({ ok: true });
    expect(ask<CompanyView>('company', companyId)).toMatchObject({ status: 'ended', founded: null });
    expect(ask<MarksView>('marks', companyId - 1).companies.find(([id]) => id === companyId)![3]).toEqual(other);
    expect(command({ c: 'setLogo', companyId, logo: null })).toEqual({ ok: false, error: 'notFound' });
  }, 30_000);

  it('who has led nothing but what they founded is told so, and not who has led nothing', () => {
    const { ask, found } = founded();
    expect(ask<CareerView>('career').ledOnlyNewborn).toBe(false);
    found({ lead: null });
    expect(ask<CareerView>('career').ledOnlyNewborn).toBe(true);
  }, 30_000);

  it('they are told at once that leading it too is more than they can follow', () => {
    const { handler, found, sent } = founded();
    const w = handler.world!;
    const c = Object.values(w.companies)[0]!;
    c.execs.finance = { personId: w.playerId!, sinceDay: w.day, salaryM: 0 };
    addRole(w, { personId: w.playerId!, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    expect(found({ lead: null }).ok).toBe(true);
    expect(sent.at(-1)!.notices?.map(({ kind }) => kind)).toEqual(['overload']);
  }, 30_000);
});

describe('who must agree to close it', () => {
  it('nobody while the others were given their shares, then whoever has paid; not the rules of every company, unless it is listed', () => {
    const { w, c } = founder();
    const other = Object.values(w.persons).find(({ id }) => id !== w.playerId)!.id;
    const asks = () => companyView(w, w.playerId!, c.id).founded!.closeAsks;
    expect(asks()).toBe('nobody');
    transferShares(w, c.id, w.playerId!, other, 100);
    expect(asks()).toBe('nobody');
    notePaid(w, c.id, other, 50, 10_000_00);
    expect(asks()).toBe('payers');
    const m = openMotion(w, c.id, 'liquidation', w.playerId!);
    expect(motionView(w, w.playerId!, m).closeAsks).toBe('payers');
    c.stage = 'early';
    expect(asks()).toBe('bought');
    c.listed = true;
    expect(asks()).toBeUndefined();
  }, 30_000);
});

describe('its logo', () => {
  const markOf = (w: World, id: number) => marksView(w, 0).companies.find(([one]) => one === id)!;

  it('comes with the marks, of that company alone, and also once it is no more', () => {
    const { w, c } = founder();
    const { logo } = w.player!.founded![c.id]!;
    expect(markOf(w, c.id)).toEqual([c.id, w.pack.sectors.findIndex(({ id }) => id === c.sectorId), c.name, logo]);
    expect(marksView(w, 0).companies.filter((mark) => mark.length > 3)).toHaveLength(1);
    endCompany(w, c.id, 'bankrupt');
    expect(w.tombstones[c.id]).toBeDefined();
    expect(markOf(w, c.id)[3]).toEqual(logo);
  }, 30_000);

  it('is absent where they have left the automatic one', () => {
    const { w, c } = founder((one, world) => { delete world.player!.founded![one.id]!.logo; });
    expect(markOf(w, c.id)).toHaveLength(3);
  }, 30_000);

  it('comes back as it is even with markup inside: data, for the interface to refuse', () => {
    const logo: SavedShape = [2, 'linea', 100, 'ff0000', [['t', 50, 50, '<img src=x onerror=alert(1)>']]];
    const { w, c } = founder((one, world) => { world.player!.founded![one.id]!.logo = logo; });
    const { companies } = asking(w)<{ companies: unknown[][] }>('marks', 0);
    expect(companies.find(([id]) => id === c.id)![3]).toEqual(logo);
  }, 30_000);
});
