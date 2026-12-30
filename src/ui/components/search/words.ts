/** What the search says of each: whether they would come, what they would leave, and what would change their mind. */
import type { Id, SoughtPost } from '../../../engine/types';
import type { SoughtView } from '../../../engine/viewTypes';
import { fmtNumber, fmtStars } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import { search as t } from '../../../i18n/search';
import { fillFamily } from '../../../i18n/surnames';

/** Thousandths as a percentage: 25%, 7,5%. */
export const fmtPart = (permille: number): string => `${fmtStars(permille / 10)}%`;

const f = publicPage.search;
/** What the window says, for a post or for somebody's face. */
export const wordsFor = ({ kind }: SoughtPost) =>
  (kind !== 'face' ? { ...t, isFace: false } : { ...t, ...f, among: { ...t.among, market: f.market }, columns: { ...t.columns, ...f.columns }, empty: { ...t.empty, ...f.empty }, isFace: true });

/** Of whoever would lend their face to a company: they leave nothing, and come to nothing but the advertising. */
export function faceAnswerWords({ answer }: Pick<SoughtView, 'answer'>): ReturnType<typeof answerWords> {
  if (answer.comes) return { verdict: f.yes, more: '' };
  const { why, unless: { friend, fameStars, isRare } } = answer, said = answerWords({ answer }), own = (f.no as Partial<Record<typeof why, string>>)[why];
  const verdict = own === undefined ? said.verdict : fill(t.no, { why: own });
  if (friend !== true && fameStars === undefined) return { ...said, verdict, more: said.way === undefined ? '' : said.more };
  const more = fill(friend !== true ? f.unless.fame : fameStars === undefined ? f.unless.friend : f.unless.both, { stars: fameStars === undefined ? '' : fmtStars(fameStars) });
  return { ...said, verdict, more: isRare === true ? `${more} ${t.unless.rare}` : more };
}

/** `companyId`: the company they would come to, where some may work already. `verdict` in a few words, and beside it what there is more to know: why not, and what would do; or what to mind of who comes; `way`: what may be done about it, on their card, or, of a feud, on the page of their family. */
export function answerWords({ answer }: Pick<SoughtView, 'answer'>, companyId: Id | null = null): { verdict: string; more: string; way?: 'friend' | 'peace' | 'feud' } {
  if (answer.comes) {
    const { leaves, seats, isEarly, isUnwanted } = answer, words = { company: leaves?.companyName ?? '', n: fmtNumber(seats) };
    const verdict = leaves === null ? (seats === 0 ? t.yes : seats === 1 ? t.seat : t.seats) : seats === 0 ? t.leaves : seats === 1 ? t.leavesSeat : t.leavesSeats;
    const isFromHere = leaves !== null && leaves.companyId === companyId;
    return { verdict: isFromHere ? t.fromHere : fill(verdict, words), more: [isEarly === true && t.early, isUnwanted === true && t.unwanted].filter(Boolean).join(' ') };
  }
  const { why, unless: { friend, fameStars, together, isRare } } = answer, verdict = fill(t.no, { why: answer.house === undefined ? t.why[why] : fillFamily(t.why[why], { family: answer.house.name }) });
  if (why === 'feud') return { verdict, more: t.unless.housePeace, way: 'feud' };
  if (why === 'dislikes' || why === 'rival') return { verdict, more: t.unless.peace, way: 'peace' };
  const needed = fameStars ?? together, words = { stars: needed === undefined ? '' : fmtStars(needed) };
  const friendly = friend === true ? (fameStars === undefined ? t.unless.friend : t.unless.both) : together !== undefined ? t.unless.together : null;
  // Where the two seldom would be friends, for how they are, nobody is sent after it.
  if (friendly !== null) return { verdict, more: fill(isRare === true ? `${friendly} ${t.unless.rare}` : friendly, words), ...(isRare !== true && { way: 'friend' as const }) };
  if (fameStars !== undefined) return { verdict, more: fill(t.unless.fame, words) };
  // Of a post they cannot have at all there is nothing that would do, and it is plain from the reason.
  return { verdict, more: why === 'tooGood' || why === 'betterPlace' ? t.unless.none : '' };
}

/** What of the rows on show asks for more to be said: that a friendship would do, or fame. */
export function whatHelps(rows: readonly Pick<SoughtView, 'answer'>[]): { friend: boolean; fame: boolean } {
  const all = rows.flatMap(({ answer }) => (answer.comes ? [] : [answer.unless]));
  return { friend: all.some(({ friend, together, isRare }) => isRare !== true && (friend === true || together !== undefined)), fame: all.some(({ fameStars, together }) => (fameStars ?? together) !== undefined) };
}
