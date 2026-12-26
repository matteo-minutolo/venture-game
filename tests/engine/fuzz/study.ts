/** The player studies: any of the courses there are, now and then on terms that are not those, and now and then leaves one. */
import { courseOffers } from '../../../src/engine/study';
import type { Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if (u(831) < 0.004) run({ c: 'leaveCourse' });
  if (u(832) >= 0.04) return;
  const offers = courseOffers(w, w.playerId!);
  const offer = offers[Math.floor(u(833) * offers.length)];
  if (offer === undefined) return;
  const { courseId, ability, sectorId, cost, part, raises } = offer;
  run({ c: 'startCourse', courseId, ability, sectorId, cost: u(834) < 0.1 ? cost + 1 : cost, part, raises });
}
