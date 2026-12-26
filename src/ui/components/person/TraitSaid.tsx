/** Where the character of the player has really counted, and what others think of them: one line for each of the two. Nothing where they have not. */
import type { CareerView, MarkView, TraitMark as Moved } from '../../../engine/viewTypes';
import { markText, traitYear as t, yearText } from '../../../i18n/traitMarks';
import type { Around } from '../../../i18n/traitMarks';
import { traitText } from '../../../i18n/traits';
import { fill } from '../../../i18n/it';
import { useMySex } from '../../reach';
import { TraitMark } from '../creation/marks';
import { Panel } from '../Panel';
import type { Setting } from '../../../i18n/leanings';
import { ofPerson, PersonHint, PersonSaid } from './PersonSaid';

/** The first of a trait: what others think of the player, in the same list, has words of its own. */
const ofTrait = (marks: readonly MarkView[] | undefined): Moved | undefined => marks?.find((mark): mark is Moved => 'trait' in mark);

interface Said { marks: readonly MarkView[] | undefined; which: number; around?: Around & Setting }

/** Of each of the two the strongest alone: more than one would be a list, and nobody reads those. `which`: see `markText`. */
export function TraitSaid({ marks, which, around }: Said) {
  const first = ofTrait(marks), who = ofPerson(marks);
  return (
    <>
      {first !== undefined && <Line mark={first} which={which} around={around} />}
      {who !== undefined && <PersonSaid mark={who} which={which} setting={around} />}
    </>
  );
}

function Line({ mark, which, around }: { mark: Moved; which: number; around: Around | undefined }) {
  const sex = useMySex();
  return sex === null ? null : (
    <span className={`trait-said${mark.size === 'much' ? ' much' : ''}`} data-testid="trait-said">
      <TraitMark id={mark.trait} size={16} /> <span>{markText(mark, sex, which, around)}</span>
    </span>
  );
}

/** The same where there is room for the mark alone: the words come to who asks. */
export function TraitHint({ marks, which, around }: Said) {
  const first = ofTrait(marks), who = ofPerson(marks);
  return (
    <>
      {first !== undefined && <Hint mark={first} which={which} around={around} />}
      {who !== undefined && <PersonHint mark={who} which={which} setting={around} />}
    </>
  );
}

function Hint({ mark, which, around }: { mark: Moved; which: number; around: Around | undefined }) {
  const sex = useMySex();
  if (sex === null) return null;
  const text = markText(mark, sex, which, around);
  return <span className="trait-hint" data-testid="trait-hint" role="img" aria-label={text} title={text}><TraitMark id={mark.trait} size={15} /></span>;
}

/** What their character has done in the year: a few lines, the strongest first; nothing in a year in which it did nothing. */
export function TraitYear({ year }: { year: CareerView['traitYear'] }) {
  const sex = useMySex();
  if (year === null || sex === null) return null;
  return (
    <Panel title={year.isOver ? fill(t.titleOver, { year: String(year.year) }) : t.title} testId="trait-year">
      <p className="quiet">{t.lead}</p>
      <ul className="trait-year">
        {[...new Set(year.lines.map(({ trait }) => trait))].map((trait) => (
          <li key={trait}>
            <TraitMark id={trait} size={26} />
            <div>
              <strong>{traitText(trait, sex)?.name}</strong>
              {year.lines.filter((line) => line.trait === trait).map((line) => (
                <p key={`${line.what} ${line.way}`} className={line.way === 'helped' ? 'for-good' : 'for-bad'}>{yearText(line)}</p>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
