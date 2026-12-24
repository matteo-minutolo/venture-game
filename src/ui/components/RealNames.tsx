/** What is real and what is not, on the pages of those with a real name. */
import { useEffect, useState } from 'react';
import type { Id } from '../../engine/types';
import { fill, it } from '../../i18n/it';
import { listPacks } from '../../storage/packs';
import { useStore } from '../store';

const t = it.realNames;

/** On the page of a company with a real name: what is real of it, and why its logo may be missing. */
export function RealCompanyNote({ id }: { id: Id }) {
  const identities = useStore((s) => s.identities);
  const isReal = identities !== null && Object.hasOwn(identities.logos, id);
  const packId = isReal ? identities.packId : null;
  const [isHere, setIsHere] = useState(true);
  useEffect(() => {
    if (packId === null) return;
    let current = true;
    const tell = (here: boolean) => current && setIsHere(here);
    listPacks().then((packs) => tell(packs.some((p) => p.id === packId)), () => tell(false));
    return () => {
      current = false;
    };
  }, [packId]);
  if (!isReal) return null;
  return (
    <p className="quiet real-note" data-testid="real-company">
      {t.truth} {!isHere && fill(t.packMissing, { title: identities.title })}
    </p>
  );
}

/** On the card of a character with the name of a real person. */
export function RealPersonNote({ id }: { id: Id }) {
  const isReal = useStore((s) => s.identities?.personIds.includes(id) === true);
  return isReal ? (
    <p className="quiet real-note" data-testid="real-person">
      {t.person}
    </p>
  ) : null;
}
