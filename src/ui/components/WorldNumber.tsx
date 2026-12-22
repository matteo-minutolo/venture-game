import { useEffect, useState } from 'react';
import { fill, it } from '../../i18n/it';

const t = it.world;
/** For how long it is said to have been copied. */
const COPIED_MS = 2500;

/** The number of a world, as it is typed to make the same one again, and a button to copy it. */
export function WorldNumber({ seed }: { seed: number }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(seed));
      setCopied(true);
    } catch {
      // Not allowed here: the number can still be selected.
    }
  };
  return (
    <span className="world-number quiet num">
      <span>{fill(t.number, { n: String(seed) })}</span>
      <button type="button" className="plain" aria-label={copied ? t.copied : t.copyLabel} onClick={() => void copy()}>
        {copied ? t.copied : t.copy}
      </button>
    </span>
  );
}
