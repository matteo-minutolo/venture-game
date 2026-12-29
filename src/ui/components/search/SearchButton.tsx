/** Opens the search for people from one of the places that ask for somebody; and by itself for whoever comes back to it from the card of one of them. */
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SoughtPost } from '../../../engine/types';
import { search as t } from '../../../i18n/search';
import { useStore } from '../../store';
import type { SearchState } from '../../store';
import { PeopleSearch } from './PeopleSearch';
import type { Picked } from './PeopleSearch';

const isSame = (a: SoughtPost, b: SoughtPost): boolean => a.kind === b.kind && ('sectorId' in a ? 'sectorId' in b && a.sectorId === b.sectorId : 'companyId' in b && a.companyId === b.companyId && (a.kind !== 'cLevel' || (b.kind === 'cLevel' && a.area === b.area)));
/** The search that was left open there for that post, if any. */
export const searchLeft = (kept: SearchState | undefined, is: (post: SoughtPost) => boolean): SearchState | null => (kept !== undefined && is(kept.post) ? kept : null);

interface Props {
  post: SoughtPost;
  title: string;
  label?: string;
  disabled?: boolean;
  describedBy?: string;
  confirm(picked: Picked): ReactNode;
}

export function SearchButton({ post, title, label = t.open, disabled = false, describedBy, confirm }: Props) {
  const kept = useStore((s) => searchLeft(s.params.search, (one) => isSame(one, post))), keepSearch = useStore((s) => s.keepSearch);
  const [isOpen, setOpen] = useState(kept !== null), left = useRef(kept).current, button = useRef<HTMLButtonElement>(null), wasReopened = useRef(kept !== null);
  const close = () => {
    setOpen(false);
    keepSearch(null);
    wasReopened.current = false;
    // Whoever had come back to it was on no button before; and what was done may have been said meanwhile, and be where the focus is.
    requestAnimationFrame(() => document.activeElement === document.body && button.current?.focus());
  };
  return (
    <>
      <button ref={button} type="button" className="control" disabled={disabled} aria-describedby={describedBy} aria-haspopup="dialog" onClick={() => setOpen(true)}>{label}</button>
      {isOpen && <PeopleSearch post={post} title={title} kept={wasReopened.current ? left : null} confirm={confirm} onClose={close} />}
    </>
  );
}
