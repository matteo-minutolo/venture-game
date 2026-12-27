import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItProfiles } from '../../src/datapacks/fittizio-it';
import { addMonths } from '../../src/engine/calendar';
import { holdersOf } from '../../src/engine/captable';
import { loadDataPack, loadProfileContent } from '../../src/engine/datapack';
import type { DataPack } from '../../src/engine/datapack';
import { dropTombstone, endCompany, foundCompany } from '../../src/engine/lifecycle';
import { overlayIdentities, ROOMY_STAGES } from '../../src/engine/overlay';
import type { IdentitySource } from '../../src/engine/overlay';
import { createPerson, personName, whoIs } from '../../src/engine/people';
import { addPlayer } from '../../src/engine/player';
import { profileView } from '../../src/engine/profile';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, PastPost, World } from '../../src/engine/types';
import { identitiesView, personView } from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { trueValuation } from '../../src/engine/valuation';
import { PLAYER, withoutGroups } from './helpers';

type RealCompany = IdentitySource['companies'][number];
type RealPerson = IdentitySource['people'][number];

const co = (n: number, sectorId: string | null, change: Partial<RealCompany> = {}): RealCompany => ({
  id: `z${n}`, name: `Zorblax ${n} S.p.A.`, shortName: `Zorblax ${n}`, sectorId, city: 'Vattelapesca', logo: `logos/z${n}.svg`, ...change,
});
const who = (n: number, roles: RealPerson['roles'], change: Partial<RealPerson> = {}): RealPerson => ({
  id: `q${n}`, firstName: `Quixo${n}`, lastName: `Brambazza${n}`, sex: 'f', roles, ...change,
});
const source = (companies: RealCompany[], people: RealPerson[] = []): IdentitySource =>
  ({ packId: 'prova', title: 'Prova', companies, people });

/** With few words for names, so that those of companies are often taken already. */
function pack({ fewNames = false } = {}): DataPack {
  // Names decide nothing but this: for who has a real one no holding is made up (R203). What they decide besides is seen where nobody has any.
  const p = withoutGroups(loadDataPack(rawFittizioIt));
  if (fewNames) {
    p.names.companyPrefix = p.names.companyPrefix.slice(0, 12);
    p.names.companySuffix = p.names.companySuffix.slice(0, 12);
  }
  // Nobody with a real name is ever in what life brings to the player, which is then about others: of the player alone, and left out here.
  p.params.lifeEvents.perYear = 0;
  return p;
}
const small = (fewNames = false) => createWorld(pack({ fewNames }), { seed: 11, scale: 0.15 });

const withoutNames = (posts: PastPost[]) => posts.map((post) => ({ ...post, companyName: 0 }));

/** The world with nothing that says who anybody is. */
function withoutIdentities(w: World): string {
  const nameless = <T extends object>(all: Record<Id, T>) =>
    Object.fromEntries(Object.entries(all).map(([id, x]) => [id, { ...x, name: 0, firstName: 0, lastName: 0, sex: 0 }]));
  return JSON.stringify({
    ...w,
    identities: undefined,
    companies: nameless(w.companies), tombstones: nameless(w.tombstones), funds: nameless(w.funds),
    persons: nameless(w.persons), families: nameless(w.families),
    past: nameless(Object.fromEntries(Object.entries(w.past).map(([id, p]) => [id, { ...p, posts: withoutNames(p.posts) }]))),
    careers: Object.fromEntries(Object.entries(w.careers).map(([id, posts]) => [id, withoutNames(posts)])),
    news: w.news.map((n) => ({ ...n, data: { ...n.data, name: 0 } })),
  });
}

const companyNamed = (w: World, name: string) => w.companyIds.map((id) => w.companies[id]!).find((c) => c.name === name)!;
const fullName = (w: World, id: Id) => `${w.persons[id]!.firstName} ${w.persons[id]!.lastName}`;

/** Every sector full of real companies, names the game itself would draw among them, and people for every post. */
function crowded(w: World): IdentitySource {
  const { sectors, names } = w.pack;
  const companies = Array.from({ length: 400 }, (_, n) => co(n, n % 9 === 0 ? null : sectors[n % sectors.length]!.id));
  // Out of room, but nobody else may have their names.
  companies.push(co(900, sectors[0]!.id, { name: `${names.companyPrefix[0]!} ${names.companySuffix[0]!}`, shortName: 'Zorblax' }));
  companies.push(co(901, sectors[0]!.id, { name: 'Zorblax Uno', shortName: names.companyPrefix[1]! }));
  const people = companies.slice(0, 300).flatMap((c, n) => [
    who(3 * n, [{ companyId: c.id, kind: 'ceo' }]),
    who(3 * n + 1, [{ companyId: c.id, kind: 'chair' }], { sex: 'm' }),
    who(3 * n + 2, [{ companyId: c.id, kind: 'owner' }], { sex: null }),
  ]);
  return source(companies, people);
}

describe('a world with real names', () => {
  it('has the same economy as without them, on the first day and three years later', () => {
    const plain = small(true);
    const named = small(true);
    overlayIdentities(named, crowded(named));
    addPlayer(plain, PLAYER);
    addPlayer(named, PLAYER);
    expect(Object.keys(named.identities!.companies).length).toBeGreaterThan(50);
    expect(withoutIdentities(named)).toBe(withoutIdentities(plain));
    advanceDays(plain, 3 * 365);
    advanceDays(named, 3 * 365);
    expect(withoutIdentities(named) === withoutIdentities(plain)).toBe(true);
    expect(Object.keys(plain.companies).length).toBeGreaterThan(100);
  }, 120_000);

  it('lives sixty years, saved and opened again each of them, with the same economy and nobody lost', () => {
    const make = () => createWorld(pack({ fewNames: true }), { seed: 11, scale: 0.1 });
    const plain = make();
    let named = make();
    overlayIdentities(named, crowded(named));
    addPlayer(plain, PLAYER);
    addPlayer(named, PLAYER);
    const { personIds, familyIds, companies } = named.identities!;
    const nameOf = new Map(personIds.map((id) => [id, fullName(named, id)]));
    let [forgotten, remembered] = [0, 0];
    for (let year = 1; year <= 60; year++) {
      const days = addMonths(named.day, 12) - named.day;
      advanceDays(plain, days);
      advanceDays(named, days);
      expect(problemsInSave(named), `year ${year}`).toEqual([]);
      const text = serialize(named);
      named = deserialize(text);
      expect(serialize(named) === text, `year ${year}`).toBe(true);
    }
    expect(withoutIdentities(named) === withoutIdentities(plain)).toBe(true);
    const now = named.identities!;
    for (const id of personIds) {
      if (whoIs(named, id) === null) {
        forgotten += 1;
        expect(now.personIds).not.toContain(id);
        continue;
      }
      // Alive or in the short record, under the name of the file, and the page says whose it is.
      expect(now.personIds).toContain(id);
      expect(personName(named, id)).toBe(nameOf.get(id));
      expect(personView(named, WORLD, id)!.realName).toBe('whole');
      if (named.persons[id] === undefined) remembered += 1;
    }
    expect(Math.min(forgotten, remembered)).toBeGreaterThan(0);
    // Whoever still bears a surname of the file is said to, though the real one of the family may be long forgotten.
    const relatives = Object.values(named.persons).filter((p) => familyIds.includes(p.familyId) && !now.personIds.includes(p.id));
    expect(relatives.length).toBeGreaterThan(0);
    for (const p of relatives) expect(personView(named, WORLD, p.id)!.realName).toBe('surname');
    expect(Object.keys(now.companies).length).toBeLessThan(Object.keys(companies).length);
    // No name is of two companies, be one of them ended.
    const names = [...Object.values(named.companies), ...Object.values(named.tombstones)].map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  }, 240_000);

  it('goes on the same from a save', () => {
    const w = small(true);
    overlayIdentities(w, crowded(w));
    const copy = deserialize(serialize(w));
    expect(copy.identities).toEqual(w.identities);
    advanceDays(w, 200);
    advanceDays(copy, 200);
    expect(serialize(copy) === serialize(w)).toBe(true);
  }, 60_000);

  it('gives the largest names of a sector to its largest companies, listed ones first', () => {
    const w = small();
    const sector = w.pack.sectors.map((s) => s.id).find((id) =>
      w.companyIds.some((c) => w.companies[c]!.listed && w.companies[c]!.sectorId === id))!;
    const expected = w.companyIds.map((id) => w.companies[id]!)
      .filter((c) => c.sectorId === sector && ROOMY_STAGES.includes(c.stage))
      .sort((a, b) => Number(b.listed) - Number(a.listed) || trueValuation(w, b) - trueValuation(w, a))
      .slice(0, 3).map((c) => c.id);
    overlayIdentities(w, source([co(1, sector), co(2, sector), co(3, sector)]));
    expect(expected.map((id) => w.companies[id]!.name)).toEqual(['Zorblax 1', 'Zorblax 2', 'Zorblax 3']);
    expect(Object.keys(w.identities!.companies).map(Number).sort()).toEqual([...expected].sort());
  });

  it('gives those without a sector what is left, by size, and leaves out what does not fit', () => {
    const w = small();
    const first = w.pack.sectors[0]!.id;
    const room = w.companyIds.filter((id) => ROOMY_STAGES.includes(w.companies[id]!.stage));
    const inFirst = room.filter((id) => w.companies[id]!.sectorId === first).length;
    const real = [
      co(0, null), co(1, 'settore-che-non-esiste'), ...Array.from({ length: inFirst + 5 }, (_, n) => co(n + 10, first)),
    ];
    overlayIdentities(w, source(real));
    const names = w.companyIds.map((id) => w.companies[id]!.name);
    expect(names).toContain('Zorblax 0');
    expect(names).toContain('Zorblax 1');
    expect(names).toContain(`Zorblax ${10 + inFirst - 1}`);
    expect(names).not.toContain(`Zorblax ${10 + inFirst}`);
    // A company that has only just been thought of is nobody's idea of a real one.
    for (const id of Object.keys(w.identities!.companies)) expect(ROOMY_STAGES).toContain(w.companies[Number(id)]!.stage);
  });

  it('tells two companies with the same short name apart', () => {
    const w = small();
    const sector = w.pack.sectors[0]!.id;
    overlayIdentities(w, source([co(1, sector), co(2, sector, { shortName: 'Zorblax 1' }), co(3, sector, { name: 'ZORBLAX 1', shortName: 'zorblax 1' })]));
    const real = Object.keys(w.identities!.companies).map((id) => w.companies[Number(id)]!.name).sort();
    expect(real).toEqual(['Zorblax 1', 'Zorblax 2 S.p.A.']);
  });

  it('gives each person one character, the one with their post', () => {
    const w = small();
    const sector = w.pack.sectors[0]!.id;
    overlayIdentities(w, source([co(1, sector), co(2, sector)], [
      who(1, [{ companyId: 'z2', kind: 'ceo' }, { companyId: 'z1', kind: 'ceo' }]),
      who(2, [{ companyId: 'z1', kind: 'owner' }], { sex: 'm' }),
      who(3, [{ companyId: 'z1', kind: 'ceo' }]),
      who(4, [{ companyId: 'z9', kind: 'ceo' }]),
      who(5, []),
    ]));
    const [one, two] = [companyNamed(w, 'Zorblax 1'), companyNamed(w, 'Zorblax 2')];
    expect(fullName(w, one.ceoId)).toBe('Quixo1 Brambazza1');
    // The post is taken: nobody is made up for the third.
    expect(fullName(w, two.ceoId)).not.toContain('Brambazza');
    const largest = holdersOf(w, one.id).map((h) => h.holderId).filter((id) => w.persons[id] && id !== one.ceoId)[0];
    if (largest !== undefined) expect(fullName(w, largest)).toBe('Quixo2 Brambazza2');
    const real = w.identities!.personIds.map((id) => fullName(w, id));
    expect(new Set(real).size).toBe(real.length);
    expect(real).not.toContain('Quixo3 Brambazza3');
    expect(real).not.toContain('Quixo4 Brambazza4');
  });

  it('changes the name of the whole family, of its fund and of what the log tells of them', () => {
    const w = small();
    const first = w.pack.sectors[0]!.id;
    const target = w.companyIds.map((id) => w.companies[id]!)
      .filter((c) => c.sectorId === first && ROOMY_STAGES.includes(c.stage))
      .sort((a, b) => Number(b.listed) - Number(a.listed) || trueValuation(w, b) - trueValuation(w, a))[0]!;
    const ceo = w.persons[target.ceoId]!;
    const real = ceo.sex === 'm' ? 'f' : 'm';
    const relative = createPerson(w, { familyId: ceo.familyId });
    const fund = { ...Object.values(w.funds)[0]!, id: w.nextId++, kind: 'familyHolding' as const, familyId: ceo.familyId, name: `${ceo.lastName} Holding` };
    w.funds[fund.id] = fund;
    w.news.push({ id: 1, day: w.day, kind: 'ceoChanged', companyId: target.id, personId: ceo.id, data: { name: fullName(w, ceo.id), how: 'hired' }, concernsPlayer: false });
    w.news.push({ id: 2, day: w.day, kind: 'doubled', companyId: target.id, personId: null, data: { name: target.name }, concernsPlayer: false });
    overlayIdentities(w, source([co(1, first)], [who(1, [{ companyId: 'z1', kind: 'ceo' }], { sex: real })]));
    expect(relative.lastName).toBe('Brambazza1');
    expect(w.families[ceo.familyId]!.name).toBe('Brambazza1');
    expect(fund.name).toBe('Brambazza1 Holding');
    expect(w.news.at(-2)!.data.name).toBe('Quixo1 Brambazza1');
    expect(w.news.at(-1)!.data.name).toBe('Zorblax 1');
    expect(ceo.sex).toBe(real);
    // Whoever inherits later bears it too.
    expect(createPerson(w, { familyId: ceo.familyId }).lastName).toBe('Brambazza1');
  });

  it('does not give one family two names', () => {
    const w = small();
    const first = w.pack.sectors[0]!.id;
    const real = source([co(1, first), co(2, first)], [
      who(1, [{ companyId: 'z1', kind: 'ceo' }]), who(2, [{ companyId: 'z2', kind: 'ceo' }]),
    ]);
    const copy = structuredClone(w);
    overlayIdentities(copy, real);
    const [a, b] = [companyNamed(copy, 'Zorblax 1').ceoId, companyNamed(copy, 'Zorblax 2').ceoId];
    // The two were of the same family all along.
    const [pa, pb] = [w.persons[a]!, w.persons[b]!];
    w.families[pb.familyId]!.memberIds = w.families[pb.familyId]!.memberIds.filter((id) => id !== b);
    Object.assign(pb, { familyId: pa.familyId, lastName: pa.lastName });
    w.families[pa.familyId]!.memberIds.push(b);
    overlayIdentities(w, real);
    expect(fullName(w, a)).toBe('Quixo1 Brambazza1');
    expect(w.persons[b]!.lastName).toBe('Brambazza1');
    expect(w.persons[b]!.firstName).not.toBe('Quixo2');
  }, 30_000);

  it('gives nobody else a name of the pack, neither at the start nor later', () => {
    const w = small(true);
    const { names, sectors } = w.pack;
    names.male = names.male.slice(0, 3);
    names.female = names.female.slice(0, 3);
    names.last = names.last.slice(0, 3);
    const person = (firstName: string, lastName: string) => who(999, [], { firstName, lastName });
    const people = [person(names.male[0]!, names.last[0]!), person(names.female[1]!, names.last[1]!)];
    const [p, q] = [names.companyPrefix[0]!, names.companyPrefix[1]!];
    const s = names.companySuffix[0]!;
    // Written as such names are written: with the form of the company, and in capitals.
    overlayIdentities(w, source([co(1, null, { name: `${p} ${s} S.p.A.`.toUpperCase(), shortName: 'Zorblax' }), co(2, null, { shortName: q })], people));
    const founder = Object.values(w.persons).find((x) => x.deathDay === null)!.id;
    for (let i = 0; i < 150; i++) {
      foundCompany(w, sectors[0]!.id, [founder]);
      createPerson(w);
    }
    const invented = w.companyIds.filter((id) => w.identities!.companies[id] === undefined).map((id) => w.companies[id]!.name);
    expect(invented.filter((name) => name === `${p} ${s}` || name.startsWith(`${p} ${s} `))).toEqual([]);
    expect(invented.filter((name) => name.startsWith(`${q} `))).toEqual([]);
    const all = w.companyIds.map((id) => w.companies[id]!.name);
    expect(new Set(all).size).toBe(all.length);
    const everyone = Object.values(w.persons).map((x) => `${x.firstName} ${x.lastName}`);
    // Only those already of the world with a surname that comes from elsewhere could still be there.
    for (const { firstName, lastName } of people) expect(everyone).not.toContain(`${firstName} ${lastName}`);
  }, 30_000);

  it('keeps the identity of a company that is no more, and frees nothing of its own until the world forgets it', () => {
    const w = small();
    overlayIdentities(w, source([co(1, w.pack.sectors[0]!.id)]));
    const { id } = companyNamed(w, 'Zorblax 1');
    const drawn = w.identities!.drawnNames[id]!;
    endCompany(w, id, 'liquidated');
    expect(w.tombstones[id]!.name).toBe('Zorblax 1');
    expect(w.identities!.companies[id]).toEqual({ city: 'Vattelapesca', logo: 'logos/z1.svg' });
    expect(w.identities!.drawnNames[id]).toBe(drawn);
    expect(problemsInSave(w)).toEqual([]);
    dropTombstone(w, id);
    expect(w.identities).toMatchObject({ companies: {}, drawnNames: {} });
    expect(problemsInSave(w)).toEqual([]);
  });

  it('says where a real company is, and nothing made up of what it does', () => {
    const w = small();
    const content = loadProfileContent(rawFittizioItProfiles, w.pack);
    overlayIdentities(w, source([co(1, null), co(2, null, { city: null })]));
    expect(profileView(w, WORLD, companyNamed(w, 'Zorblax 1').id, content)).toMatchObject({ town: 'Vattelapesca', line: null });
    expect(profileView(w, WORLD, companyNamed(w, 'Zorblax 2').id, content)).toMatchObject({ town: '', line: null });
    const other = w.companyIds.find((id) => w.identities!.companies[id] === undefined)!;
    expect(profileView(w, WORLD, other, content).town).not.toBe('');
  });

  it('tells the interface who is real, and nothing in a world of its own', () => {
    const w = small();
    expect(identitiesView(w)).toBeNull();
    overlayIdentities(w, source([co(1, null), co(2, null, { logo: null })], [who(1, [{ companyId: 'z1', kind: 'ceo' }])]));
    const [one, two] = [companyNamed(w, 'Zorblax 1'), companyNamed(w, 'Zorblax 2')];
    expect(identitiesView(w)).toEqual({
      packId: 'prova', title: 'Prova', logos: { [one.id]: 'logos/z1.svg', [two.id]: null },
    });
    const relative = createPerson(w, { familyId: w.persons[one.ceoId]!.familyId });
    const realName = (id: Id) => personView(w, WORLD, id)!.realName;
    expect([one.ceoId, relative.id, createPerson(w).id].map(realName)).toEqual(['whole', 'surname', null]);
  }, 30_000);

  it('refuses a save whose identities are damaged', () => {
    const w = small();
    overlayIdentities(w, source([co(1, null)]));
    const broken = JSON.parse(serialize(w));
    broken.identities.companies = { 5: 7 };
    expect(() => deserialize(JSON.stringify(broken))).toThrow(/identities/);
    broken.identities = 3;
    expect(() => deserialize(JSON.stringify(broken))).toThrow(/identities/);
    for (const change of [{ companies: { 999999: { city: null, logo: null } } }, { personIds: [999999] }, { drawnNames: {} }, { drawnNames: { 999999: 'X' } }]) {
      const wrong = JSON.parse(serialize(w));
      Object.assign(wrong.identities, change);
      expect(() => deserialize(JSON.stringify(wrong)), JSON.stringify(change)).toThrow(/identities/);
    }
    broken.identities = null;
    expect(() => deserialize(JSON.stringify(broken))).toThrow(/identities/);
  }, 30_000);
});
