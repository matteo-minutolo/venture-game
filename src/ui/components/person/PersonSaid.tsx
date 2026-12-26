/** Where what somebody thinks of the player, or the fame of the player, has really counted: one line, with their face. Nothing where it has not. */
import type { LeanView, MarkView } from '../../../engine/viewTypes';
import { leanings as t, leanText, mayText } from '../../../i18n/leanings';
import type { Setting } from '../../../i18n/leanings';
import { PersonLink } from '../PersonLink';
import { PersonFace } from './Portrait';

export type OfPerson = Extract<MarkView, { who: unknown }>;
/** The first of somebody: the character of the player, in the same list, has words of its own. */
export const ofPerson = (marks: readonly MarkView[] | undefined): OfPerson | undefined => marks?.find((mark): mark is OfPerson => 'who' in mark);

function Head({ who: { id, name, isPerson } }: Pick<LeanView, 'who'>) {
  return isPerson ? <PersonFace id={id} name={name} size="row" /> : null;
}

const Name = ({ who: { id, name, isPerson } }: Pick<LeanView, 'who'>) => (isPerson ? <PersonLink id={id} name={name} /> : <strong>{name}</strong>);

export function PersonSaid({ mark, which, setting }: { mark: OfPerson; which: number; setting?: Setting }) {
  return (
    <span className="trait-said person-said" data-testid="person-said">
      <Head who={mark.who} /> <span><Name who={mark.who} />{leanText(mark, which, setting)}</span>
    </span>
  );
}

/** The same where there is room for the face alone: the words come to who asks. */
export function PersonHint({ mark, which, setting }: { mark: OfPerson; which: number; setting?: Setting }) {
  const text = mark.who.name + leanText(mark, which, setting);
  return <span className="trait-hint person-hint" data-testid="person-hint" role="img" aria-label={text} title={text}>{mark.who.isPerson ? <Head who={mark.who} /> : <CompanyDot />}</span>;
}
/** For a fund or a company, which has no face. */
const CompanyDot = () => <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true"><path d="M6.5 1l5.500 5.500-5.500 5.500L1 6.500z" fill="currentColor" /></svg>;

/** Who has voted otherwise than they would have, each on a line. */
export const LeansSaid = ({ leans, which }: { leans: readonly LeanView[] | undefined; which: number }) =>
  (leans ?? []).map((lean, i) => <PersonSaid key={lean.who.id} mark={{ ...lean, what: 'vote' }} which={which + i} />);

/** Before they vote: who may be led by it, as far as the player can tell, and that it is no promise. */
export function Leanings({ leanings, which }: { leanings: readonly LeanView[] | undefined; which: number }) {
  if (leanings === undefined || leanings.length === 0) return null;
  return (
    <section className="leanings" data-testid="leanings" aria-label={t.title}>
      <h4>{t.title}</h4>
      <ul>
        {leanings.map((lean, i) => (
          <li key={lean.who.id} className={lean.way === 'helped' ? 'for-good' : 'for-bad'}>
            <Head who={lean.who} /> <span><Name who={lean.who} />{mayText(lean, which + i)}</span>
          </li>
        ))}
      </ul>
      <p className="quiet">{t.note}</p>
    </section>
  );
}
