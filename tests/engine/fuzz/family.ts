/** The player meets somebody, courts, marries and parts; has children, adopts, names and schools them; puts them to work; and has who is ill looked after. Now and then on terms that are not those. */
import { adoptable } from '../../../src/engine/children';
import { familyAsks } from '../../../src/engine/household';
import { householdOf, kinOf, minorsOf, spouseOf } from '../../../src/engine/kin';
import { quarterStart, ymd } from '../../../src/engine/calendar';
import { partnersFor, separationTerms, weddingTerms } from '../../../src/engine/marriage';
import { placesFor } from '../../../src/engine/placing';
import { mentorOffers, schoolOffers, studiesOffers } from '../../../src/engine/schooling';
import { COURT_GESTURES, MEETING_PLACES } from '../../../src/engine/types';
import type { Care, Command, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if (u(861) >= 0.12) return;
  const pick = <T>(all: readonly T[], key: number): T | undefined => all[Math.floor(u(key) * all.length)];
  const off = (cost: number, key: number) => (u(key) < 0.05 ? cost + 1 : cost);
  const me = w.playerId!;
  const { courtship } = w.player!;
  if (courtship === null && spouseOf(w, me) === null) {
    const place = pick(MEETING_PLACES, 862)!, sex = u(863) < 0.5 ? 'm' as const : 'f' as const;
    const offer = pick(partnersFor(w, place, sex), 864);
    if (offer !== undefined) run({ c: 'meetSomebody', place, sex, quarter: u(865) < 0.03 ? 0 : quarterStart(w.day), index: offer.index, cost: off(offer.cost, 866) });
  }
  const gesture = pick(COURT_GESTURES, 867)!;
  if (u(868) < 0.8) run({ c: 'court', gesture, cost: off(w.pack.params.marriage.gestures[gesture].cost[w.player!.lifestyle], 869) });
  if (u(870) < 0.3) run({ c: 'marry', cost: off(weddingTerms(w)?.cost ?? 0, 871) });
  if (u(872) < 0.02) run({ c: 'endCourtship' });
  if (u(873) < 0.02) {
    const terms = separationTerms(w);
    run({ c: 'separate', settlement: off(terms?.settlement ?? 0, 874), shares: (terms?.shares ?? []).map(({ companyId }) => companyId).reverse() });
  }
  if (u(875) < 0.2) run({ c: 'tryForChild', on: u(876) < 0.8 });
  const child = pick(adoptable(w), 877);
  if (child !== undefined && u(878) < 0.1) run({ c: 'adopt', year: ymd(w.day).y, index: child.index, cost: off(child.cost, 879) });
  for (const { kind, personId } of familyAsks(w)) {
    if (kind === 'name' && u(personId, 880) < 0.5) run({ c: 'nameChild', personId, firstName: u(881) < 0.1 ? '' : 'Ada' });
    const school = pick(schoolOffers(w, personId), 882), studies = pick(studiesOffers(w, personId), 883);
    if (kind === 'school' && school !== undefined) run({ c: 'chooseSchool', personId, school: school.school, costY: off(school.costY, 884) });
    if (kind === 'studies' && studies !== undefined) run({ c: 'chooseStudies', personId, level: studies.level, field: studies.field, cost: off(studies.cost, 885) });
  }
  const minor = pick(minorsOf(w), 886);
  if (minor !== undefined) run({ c: 'chooseMentor', personId: minor, mentorId: pick(mentorOffers(w, minor), 887)?.mentorId ?? null });
  const relative = pick(kinOf(w, me).children, 888);
  const post = relative === undefined ? undefined : pick(placesFor(w, relative), 889);
  if (post !== undefined) run({ c: 'putToWork', personId: relative!, post: post.post, payM: off(post.payM, 890) });
  const ill = householdOf(w).find((id) => (w.persons[id]!.ills ?? []).some(({ id: which }) => which === 'serious'));
  const care = Math.floor(u(891) * 3) as Care;
  if (ill !== undefined) run({ c: 'chooseCare', personId: ill, care, costM: off(w.pack.params.health.care[care].costM, 892) });
}
