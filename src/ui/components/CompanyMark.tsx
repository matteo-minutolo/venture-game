/**
 * The mark of a company next to its name: its logo, in a game begun with real names, or
 * its initials. The one place where marks are drawn. For now there are none in a game
 * whose names are all invented.
 */
import type { Id } from '../../engine/types';
import { useLogo } from '../packs';
import { useStore } from '../store';

const initialsOf = (name: string) =>
  name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toLocaleUpperCase('it')).join('');

/** Far apart for companies born one after the other, and always the same for each. */
const hueOf = (id: Id) => (id * 137) % 360;

interface Props {
  id: Id;
  name: string;
  /** `row`: in a list; `page`: beside a title; `text`: before a sentence. */
  size: 'row' | 'page' | 'text';
}

export function CompanyMark({ id, name, size }: Props) {
  const identities = useStore((s) => s.identities);
  const address = useLogo(identities?.packId ?? null, identities?.logos[id] ?? null);
  if (identities === null) return null;
  const className = `mark mark-${size}`;
  // The name is written beside it: whoever does not see it misses nothing.
  if (address === undefined) return <span className={className} aria-hidden="true" />;
  if (address !== null) {
    // As a picture from a file, never as part of the page: whatever is written in an SVG stays dead.
    return <img className={`${className} mark-logo`} src={address} alt="" draggable={false} data-testid="company-logo" />;
  }
  return (
    <span className={`${className} mark-initials`} style={{ backgroundColor: `hsl(${hueOf(id)} 32% 30%)` }} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}

/** Before a piece of news: the mark of its company, or as much room, so that the sentences stay in line. */
export function NewsMark({ id, name }: { id: Id | null; name: string | null }) {
  const hasMarks = useStore((s) => s.identities !== null);
  if (!hasMarks) return null;
  return id === null || name === null ? <span className="mark mark-text" aria-hidden="true" /> : <CompanyMark id={id} name={name} size="text" />;
}
