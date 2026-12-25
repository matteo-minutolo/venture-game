/** The numbers of a face: which genes a person has and where they come from. No drawing here (see src/faces). */
import { hash01 } from './rng';
import type { Id, Person, World } from './types';

/** One character in base 36 for each gene, in the order of GENES. */
export type Look = string;

/**
 * Every gene is an ordered scale, so that a child can stand between two parents.
 * `usual` says how common each step is; without it they are all alike.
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
  { id: 'hairColour', steps: 8, usual: [6, 8, 8, 6, 4, 3, 2, 2] },
  /** From straight to coiled. */
  { id: 'hairKind', steps: 5, usual: [6, 6, 4, 2, 1] },
  /** Which cut: from shorn to long, then the rarer ones. */
  { id: 'style', steps: 14, usual: [2, 3, 5, 5, 5, 4, 4, 3, 4, 3, 3, 3, 2, 1] },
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
] as const satisfies readonly { id: string; steps: number; usual?: readonly number[] }[];
export type GeneId = (typeof GENES)[number]['id'];

/** Which drawing goes with these numbers. As with logos, a save does not say it: another one would say "2". */
export const FACE_GENERATOR = 1;

export function isLook(x: unknown): x is Look {
  return typeof x === 'string' && x.length === GENES.length
    && GENES.every(({ steps }, i) => /[0-9a-z]/.test(x[i]!) && parseInt(x[i]!, 36) < steps);
}

/** Which draw of `hash01` faces take, after the id. */
const FACE_DRAW = 30;
const OWN = 0, INHERITED = 1;

function stepOf({ steps, usual }: { steps: number; usual?: readonly number[] }, u: number): number {
  if (usual === undefined) return Math.floor(u * steps);
  let left = u * usual.reduce((sum, x) => sum + x, 0);
  const step = usual.findIndex((x) => (left -= x) < 0);
  return step === -1 ? steps - 1 : step;
}

/**
 * The genes somebody is born with, worked out from the seed: nothing is saved. For each gene
 * a relative takes the family's or their own, with even chances. The skin of relatives is never
 * more than one step from the family's.
 */
export function bornLook(seed: number, familyId: Id, personId: Id): Look {
  return GENES.map((gene, i) => {
    const family = stepOf(gene, hash01(seed, familyId, FACE_DRAW, i, INHERITED));
    const inherits = hash01(seed, personId, FACE_DRAW, i, INHERITED) < 0.5;
    const u = hash01(seed, personId, FACE_DRAW, i, OWN);
    if (inherits) return family;
    return gene.id === 'skin' ? Math.min(gene.steps - 1, Math.max(0, family + (u < 0.5 ? -1 : 1))) : stepOf(gene, u);
  }).map((step) => step.toString(36)).join('');
}

/** Who has a chosen or inherited look keeps it, if it is a sound one; the others have the one they were born with. */
export function lookOf(w: World, personId: Id): Look {
  const person: Pick<Person, 'familyId'> & { look?: unknown } | undefined = w.persons[personId] ?? w.past[personId];
  return isLook(person?.look) ? person.look : bornLook(w.seed, person?.familyId ?? personId, personId);
}
