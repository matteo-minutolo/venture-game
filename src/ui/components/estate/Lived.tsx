/** What somebody who was played lived with others, as the book tells it: a title, and with whom; how it went is of who lived it. */
import type { StoryView } from '../../../engine/viewTypes';
import { wordsOf } from '../person/Moments';

export function Lived({ lived, label }: { lived: StoryView['chapters'][number]['lived']; label: string }) {
  // They come by how much they counted: they are read in the order of the days.
  const all = [...lived].sort((a, b) => a.moment.dateIso.localeCompare(b.moment.dateIso));
  return (
    <ol className="life-days" aria-label={label}>
      {all.map(({ person, moment }, i) => {
        const words = wordsOf(moment, person);
        return words !== null && <li key={i}><span className="num">{moment.year}</span><span>{words.title} <span className="quiet">{person.firstName}</span></span></li>;
      })}
    </ol>
  );
}
