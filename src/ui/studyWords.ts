/** What a course is about and what came of it: the same words on the career page, in the notices and in the news. */
import type { Ability, SchoolLevel } from '../engine/types';
import type { CourseEnd } from '../engine/viewTypes';
import { fmtStars } from '../i18n/format';
import { fill, it } from '../i18n/it';
import { courseText, study } from '../i18n/study';

export const courseName = (id: string): string => courseText(id)?.name ?? it.common.none;

/** The ability it teaches, or the sector it is about. */
export const aboutText = ({ ability, sectorId }: { ability?: Ability | null; sectorId?: string | null }): string =>
  (ability != null ? it.career.ability[ability] : it.sector[sectorId ?? ''] ?? it.common.none);

/** «laurea, economia e finanza». */
export const degreeText = (level: SchoolLevel, field: Ability): string => `${it.career.schoolLevel[level]}, ${it.career.schoolField[field]}`;

export function courseEndText(end: CourseEnd): string {
  const t = study.end;
  if (courseText(end.courseId) === null) return t.any;
  const { ability, before, after, outcome, level } = end;
  const words = { name: courseName(end.courseId), about: aboutText(end) };
  if (outcome === 'left') return fill(t.left, words);
  const said = ability === undefined ? fill(t.sector, words)
    : before === undefined || after === undefined ? fill(t.plain, words)
      : fill(after > before ? t.better : t.same, { ...words, before: fmtStars(before), after: fmtStars(after) });
  // The evening degree changes what was studied too.
  return level === undefined || ability === undefined ? said : `${said} ${fill(t.level, { studies: degreeText(level, ability) })}`;
}
