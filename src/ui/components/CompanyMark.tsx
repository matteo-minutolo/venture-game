/**
 * The mark of a company next to its name: its logo from the player's file, if it bears a real
 * name, or its initials; if it is the game's own, the logo the player has given it, or the automatic one. The one place where marks are drawn.
 */
import { memo, useEffect } from 'react';
import type { Id } from '../../engine/types';
import { useLogo } from '../packs';
import { isMarkTold, useStore } from '../store';
import type { Params } from '../store';
import { Link } from './Link';
import { PersonFace } from './person/Portrait';
import { useGeneratedMark } from './useGeneratedMark';

const initialsOf = (name: string) =>
  name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((word) => word.charAt(0).toLocaleUpperCase('it')).join('');

/** Far apart for companies born one after the other, and always the same for each. */
const hueOf = (id: Id) => (id * 137) % 360;

/** `row`: in a list; `page`: beside a title; `text`: before a sentence. */
type Size = 'row' | 'page' | 'text';

/** The side of an automatic logo, in pixels: as much as `.mark-square` makes room for. */
const SIDE: Record<Size, number> = { row: 20, page: 56, text: 16 };

/** The generator of a game that does not say which one it was begun with; see `born.ts`. It must never become another. */
export const FIRST_GENERATOR = 1;

/**
 * The room of a mark. Real logos may be wide, and beside them the others stay in line; where
 * all are automatic, or there is only one, a square is enough.
 */
function useRoom(size: Size): string {
  const hasRealNames = useStore((s) => s.identities !== null);
  return `mark mark-${size}${hasRealNames && size !== 'page' ? '' : ' mark-square'}`;
}

/** The logo of a real company, or its initials: the game does not invent one that would pass for its own. */
function RealMark({ packId, logo: key, id, name, size }: Props & { packId: string; logo: string | null }) {
  const logo = useLogo(packId, key);
  const className = `mark mark-${size}`;
  // The name is written beside it: whoever does not see it misses nothing.
  if (logo === undefined) return <span className={className} aria-hidden="true" />;
  if (logo !== null) {
    // Always a PNG: see logoPicture.ts. On a tile of its own: drawn for paper, many would vanish on a dark page.
    return (
      <span className={className}>
        <img
          className={logo.dark ? 'mark-tile dark' : 'mark-tile'} src={logo.address} alt="" draggable={false} data-testid="company-logo"
        />
      </span>
    );
  }
  return (
    <span className={className} aria-hidden="true">
      <span className="mark-initials" style={{ backgroundColor: `hsl(${hueOf(id)} 32% 30%)` }}>
        {initialsOf(name)}
      </span>
    </span>
  );
}

/** The logo of a company of the game. Its room is empty until it can be drawn; one the world has forgotten has neither. */
function InventedMark({ id, size }: Pick<Props, 'id' | 'size'>) {
  const marks = useStore((s) => s.marks);
  const askMark = useStore((s) => s.askMark);
  const known = marks?.byId.get(id);
  // Born since they were last asked for: again when others have come and this one has not.
  useEffect(() => {
    if (known === undefined && marks !== null) askMark(id);
  }, [known, marks, askMark, id]);
  const Generated = useGeneratedMark();
  const className = useRoom(size);
  if (marks !== null && known === undefined && isMarkTold(marks, id)) return null;
  return (
    <span className={className} aria-hidden="true">
      {marks !== null && known !== undefined && Generated !== null && (
        <Generated
          seed={marks.seed} companyId={id} sector={marks.sectors[known[0]] ?? ''} name={known[1]} saved={known[2]} version={FIRST_GENERATOR} size={SIDE[size]}
        />
      )}
    </span>
  );
}

interface Props {
  id: Id;
  name: string;
  size: Size;
}

export const CompanyMark = memo(function CompanyMark({ id, name, size }: Props) {
  const identities = useStore((s) => s.identities);
  return identities !== null && Object.hasOwn(identities.logos, id)
    ? <RealMark id={id} name={name} size={size} packId={identities.packId} logo={identities.logos[id]!} />
    : <InventedMark id={id} size={size} />;
});

/** As much room as the mark of a sentence takes. */
function NoMark() {
  return <span className={useRoom('text')} aria-hidden="true" />;
}

/** Before a piece of news: the mark of its company, or as much room if it is of none. A company the world has forgotten has neither. */
export function NewsMark({ id, name }: { id: Id | null; name: string | null }) {
  if (id === null) return <NoMark />;
  return name === null ? null : <CompanyMark id={id} name={name} size="text" />;
}

/** The face of the person a piece of news begins with, in as much room. */
export function NewsFace({ id, name, dead }: { id: Id; name: string; dead: boolean }) {
  return <span className={useRoom('text')}><PersonFace id={id} name={name} size="row" dead={dead} /></span>;
}

/** The name of a company with its mark, as lists show it: it opens its page. */
export function MarkedLink({ id, name, className, narrow = false }: {
  id: Id;
  name: string;
  className?: string;
  /** Between many columns: less room for a wide logo, more for the name. */
  narrow?: boolean;
}) {
  const params: Params = { companyId: id };
  return (
    <span className={narrow ? 'marked narrow' : 'marked'} title={name}>
      <CompanyMark id={id} name={name} size="row" />
      <Link to="company" params={params} className={className}>
        {name}
      </Link>
    </span>
  );
}
