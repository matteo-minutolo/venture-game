/** The numbers of a face: which genes a person has and where they come from. No drawing here (see src/faces). */
import { hash01 } from './rng';
import type { Id, Person, World } from './types';

/**
 * Characters in base 36: which generator drew it, five of the person's own seed, then one for each gene in the
 * order of GENES. The seed is what no gene says (which way they look, whether they wear glasses, the clothes
 * they like): it stays when a gene is changed by hand.
 */
export type Look = string;

export interface Gene {
  id: string;
  steps: number;
  /** How common each step is; without it they are all alike. */
  usual?: readonly number[];
  /** Not a scale but a list: between two parents there is no middle, a child takes the one of either. */
  list?: true;
  /** For a gene added after the first faces: the generator that brought it, and what those before it have, which must draw nothing. */
  since?: number;
  absent?: number;
}

/**
 * Published: the order, the steps and `usual` never change. A new gene goes at the end with `since` and `absent`;
 * a new step of an old gene would move everybody, and must be a new gene instead.
 */
export const GENES = [
  /** From the lightest to the darkest. */
  { id: 'skin', steps: 10, usual: [7, 15, 20, 18, 12, 8, 6, 5, 5, 4] },
  /** From round to long. */
  { id: 'shape', steps: 7, usual: [2, 3, 4, 4, 4, 3, 2] },
  /** From fine to square. */
  { id: 'jaw', steps: 7, usual: [2, 3, 4, 4, 4, 3, 2] },
  { id: 'cheekbones', steps: 5 },
  /** From small to large. */
  { id: 'eyeSize', steps: 5, usual: [1, 3, 4, 3, 1] },
  /** From falling to rising, at the outer corner. */
  { id: 'eyeSlant', steps: 5, usual: [1, 3, 4, 3, 2] },
  /** From dark brown to light grey. */
  { id: 'eyeColour', steps: 7, usual: [6, 7, 5, 3, 3, 3, 2] },
  /** From thin and arched to thick and straight. */
  { id: 'brows', steps: 6, usual: [2, 3, 4, 4, 3, 2] },
  { id: 'noseLength', steps: 6, usual: [2, 3, 4, 4, 3, 2] },
  { id: 'noseWidth', steps: 6, usual: [2, 4, 4, 3, 2, 2] },
  /** From thin to full. */
  { id: 'mouth', steps: 6, usual: [2, 3, 4, 4, 3, 2] },
  /** From black to blond, the last one red. */
  { id: 'hairColour', list: true, steps: 8, usual: [6, 8, 8, 6, 4, 3, 2, 2] },
  /** From straight to coiled. */
  { id: 'hairKind', steps: 5, usual: [6, 6, 4, 2, 1] },
  /** Which cut: from shorn to long, then the rarer ones. */
  { id: 'style', list: true, steps: 14, usual: [2, 3, 5, 5, 5, 4, 4, 3, 4, 3, 3, 3, 2, 1] },
  /** From shaven to a full beard; it shows on men only. */
  { id: 'beard', steps: 8 },
  /** How early hair turns grey and thins out: from late to early. */
  { id: 'greying', steps: 6 },
  /** From slight to stout. */
  { id: 'build', steps: 6, usual: [2, 4, 4, 3, 2, 1] },
  /** From sober clothes to bright ones. */
  { id: 'dress', steps: 8 },
  /** The expression at rest: from grave to warm. */
  { id: 'mood', steps: 6, usual: [1, 2, 4, 5, 5, 4] },
  /** The look in the eyes: from open to shrewd. */
  { id: 'gaze', steps: 5, usual: [3, 4, 4, 3, 2] },
] as const satisfies readonly Gene[];
export type GeneId = (typeof GENES)[number]['id'];

/** The generator that new looks are born with: their first character. A world that does not say otherwise was begun with 1. */
export const FACE_GENERATOR = 1;
/** Before the genes: the generator and the seed. */
export const HEAD = 1, SEED_LENGTH = 5;
/** Longer than any look will ever be. */
const MOST = 200;
const FIRST = HEAD + SEED_LENGTH;
const asDigit = (n: number) => n.toString(36);

/** Genes that a generator knows: all of those that came with it or before. */
const known = (genes: readonly Gene[], generator: number) => genes.filter(({ since = 1 }) => since <= generator).length;

/**
 * Whether it can be drawn. One of a later game may be longer, or have steps that are not known here; of the
 * generators known here every gene must be there and in its range.
 */
export function isLook(x: unknown, genes: readonly Gene[] = GENES, latest = FACE_GENERATOR): x is Look {
  if (typeof x !== 'string' || x.length > MOST || !/^[1-9a-z][0-9a-z]*$/.test(x)) return false;
  const generator = parseInt(x[0]!, 36), isLater = generator > latest;
  const steps = x.slice(FIRST);
  return steps.length >= known(genes, Math.min(generator, latest)) && genes.every((gene, i) => isLater || i >= steps.length || parseInt(steps[i]!, 36) < gene.steps);
}

/** What a sound look says: genes it does not have are at `absent`, those not known here are left out. */
export function readLook(look: Look, genes: readonly Gene[] = GENES): { generator: number; seed: string; genes: number[] } {
  const own = genes.map(({ steps, absent = 0 }, i) => {
    const digit = look[FIRST + i];
    return digit === undefined ? absent : Math.min(steps - 1, parseInt(digit, 36));
  });
  return { generator: parseInt(look[0]!, 36), seed: look.slice(HEAD, FIRST), genes: own };
}

/** The same person with one gene changed: nothing else about them moves. */
export function withGene(look: Look, id: GeneId, step: number): Look {
  const at = FIRST + GENES.findIndex((gene) => gene.id === id);
  return look.slice(0, at) + asDigit(step) + look.slice(at + 1);
}

/** Which draw of `hash01` faces take, after the id. */
const FACE_DRAW = 30;
const OWN = 0, INHERITED = 1, SEED = 2, MIXED = 3, NOISE = 4;
/** How often a child is a step further than what their two parents make, one way or the other. */
const A_STEP_OFF = 0.3;

function stepOf({ steps, usual }: Gene, u: number): number {
  if (usual === undefined) return Math.floor(u * steps);
  let left = u * usual.reduce((sum, x) => sum + x, 0);
  const step = usual.findIndex((x) => (left -= x) < 0);
  return step === -1 ? steps - 1 : step;
}

/**
 * The genes somebody is born with, worked out from the seed: nothing is saved. For each gene
 * a relative takes the family's or their own, with even chances. The skin of relatives is never
 * more than one step from the family's. `generator` is the one the world was begun with.
 */
export function bornLook(seed: number, familyId: Id, personId: Id, generator = FACE_GENERATOR, genes: readonly Gene[] = GENES): Look {
  const own = Math.floor(hash01(seed, personId, FACE_DRAW, 0, SEED) * 36 ** SEED_LENGTH).toString(36).padStart(SEED_LENGTH, '0');
  return asDigit(generator) + own + genes.slice(0, known(genes, generator)).map((gene, i) => {
    const family = stepOf(gene, hash01(seed, familyId, FACE_DRAW, i, INHERITED));
    const inherits = hash01(seed, personId, FACE_DRAW, i, INHERITED) < 0.5;
    const u = hash01(seed, personId, FACE_DRAW, i, OWN);
    if (inherits) return family;
    return gene.id === 'skin' ? Math.min(gene.steps - 1, Math.max(0, family + (u < 0.5 ? -1 : 1))) : stepOf(gene, u);
  }).map(asDigit).join('');
}

/**
 * The face of a child of those two: of each gene somewhere between theirs, now and then a step beside it; where there is no middle, that of one of the two. What no gene
 * says is their own: `nature`, below `NATURES`, which tells one child from another (`natureOf`). Nothing is saved of where it comes from.
 */
export function mixLooks(seed: number, one: Look, other: Look, nature: number, genes: readonly Gene[] = GENES): Look {
  const [a, b] = [readLook(one, genes), readLook(other, genes)];
  const generator = Math.max(a.generator, b.generator, FACE_GENERATOR);
  return asDigit(generator) + nature.toString(36).padStart(SEED_LENGTH, '0') + genes.slice(0, known(genes, generator)).map((gene, i) => {
    const [x, y] = [a.genes[i]!, b.genes[i]!];
    const u = hash01(seed, nature, FACE_DRAW, i, MIXED);
    if (gene.list === true) return u < 0.5 ? x : y;
    const noise = hash01(seed, nature, FACE_DRAW, i, NOISE);
    const off = noise < A_STEP_OFF / 2 ? -1 : noise < A_STEP_OFF ? 1 : 0;
    const between = Math.min(x, y) + Math.floor(u * (Math.abs(x - y) + 1));
    return Math.min(gene.steps - 1, Math.max(0, between + off));
  }).map(asDigit).join('');
}

/** How many different people there may be by what no gene says. */
export const NATURES = 36 ** SEED_LENGTH;
/**
 * What tells apart who was born in a family of the game, or adopted: the part of their face that no gene says. All that is drawn of who they are starts from it and not from their
 * id, which hangs on who else has come into the world before them. Of who has no face of their own written, their id.
 */
export const natureOf = ({ id, look }: Pick<Person, 'id' | 'look'>): number => (isLook(look) ? parseInt(look.slice(HEAD, FIRST), 36) : id);

/** Who has a chosen or inherited look keeps it, if it is a sound one; the others have the one they were born with. */
export function lookOf(w: World, personId: Id): Look {
  const person: Pick<Person, 'familyId'> & { look?: unknown } | undefined = w.persons[personId] ?? w.past[personId];
  return isLook(person?.look) ? person.look : bornLook(w.seed, person?.familyId ?? personId, personId);
}
