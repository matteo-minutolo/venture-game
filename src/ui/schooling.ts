/** What a person studied, in words. */
import type { Schooling } from '../engine/types';
import { fill, it } from '../i18n/it';

/** The shortest studies are the same for everybody: they have no field. */
export function schoolingText({ level, field }: Schooling): string {
  const t = it.career;
  return level === 'basic'
    ? fill(t.schoolingPlain, { level: t.schoolLevel[level] })
    : fill(t.schooling, { level: t.schoolLevel[level], field: t.schoolField[field] });
}
