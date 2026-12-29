import type { SoughtPage, SoughtQuery, SoughtView } from '../../../src/engine/viewTypes';
import { ability } from '../helpers';

const lead = (at: number) => ability('lead', { at, upTo: 4.5 });
const COMES = { comes: true, leaves: null, seats: 0 } as const;

/** Whoever the player knows: a friend at the head of another company, somebody free, and one who says no for now. */
export const KNOWN: SoughtView[] = [
  {
    person: { id: 601, name: 'Livia Serra', fameStars: 4 }, age: 51, ability: lead(4.5), payM: 9_000_00, sharesPermille: 450, opinion: 62, tie: 'friend', post: { kind: 'ceo', companyId: 88, companyName: 'Sarvuna Tech' },
    answer: { comes: true, leaves: { kind: 'ceo', companyId: 88, companyName: 'Sarvuna Tech' }, seats: 2 },
  },
  { person: { id: 602, name: 'Aldo Pini', fameStars: 1 }, age: 38, ability: lead(3), payM: 2_000_00, sharesPermille: 75, opinion: 8, tie: null, post: null, answer: COMES },
  {
    person: { id: 603, name: 'Rita Mori', fameStars: 3 }, age: 44, ability: lead(4), payM: 6_000_00, sharesPermille: 300, opinion: 12, tie: null, post: { kind: 'cLevel', companyId: 89, companyName: 'Crestarda Design' },
    answer: { comes: false, why: 'betterPlace', unless: { friend: true, fameStars: 3.5 } },
  },
];
/** All the others: enough of them that they are not asked for at once. */
export const MARKET: SoughtView[] = Array.from({ length: 240 }, (_, i) => ({
  person: { id: 700 + i, name: `Persona ${i + 1}`, fameStars: 1 }, age: 30 + (i % 30), ability: lead(3), payM: (2_000 + i) * 100, sharesPermille: 100, opinion: null, tie: null, post: null, answer: COMES,
}));

/** What the engine would answer of them, for whoever may choose `road`. */
export const soughtIn = (known = KNOWN, market = MARKET, road: SoughtPage['road'] = 'atOnce') => ([query]: unknown[]): SoughtPage => {
  const { among, name, onlyComing, offset, limit } = query as SoughtQuery;
  const all = (among === 'known' ? known : market).filter(({ person }) => person.name.toLowerCase().includes(name.toLowerCase())), coming = all.filter(({ answer }) => answer.comes);
  const rows = onlyComing ? coming : all;
  return { total: rows.length, coming: coming.length, road, rows: rows.slice(offset, offset + limit) };
};
