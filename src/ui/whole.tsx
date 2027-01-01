/**
 * What is on a page is asked of the game piece by piece, and comes a moment after the page. Shown as it comes, each piece would push down what is below it, under the pointer of who is about to press it. So a page, a window or a part of a page
 * that is changed for another is shown once all that it has asked for is there: drawn already, and not seen, so that what waits for the keyboard has it. Of a page the title is seen from the first, and after a while, if it has none yet, that it is coming.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { it } from '../i18n/it';
import './whole.css';

/** Nothing is hidden for longer than this, whatever has not come: better a page that moves than none. */
const LONGEST_MS = 4_000;

/** Counts what has been asked for the first time and has not come yet: here, and in all that this is a part of. */
class Waits {
  private open = 0;
  private readonly told = new Set<() => void>();
  constructor(private readonly around: Waits | null) {}
  hold(): () => void {
    this.open += 1;
    const letGo = this.around?.hold();
    return () => { this.open -= 1; letGo?.(); };
  }
  get isOver(): boolean { return this.open === 0; }
  /** Only once all that has just been drawn has said what it waits for: what comes may ask for more. */
  check(): void {
    if (this.isOver) for (const tell of [...this.told]) tell();
    this.around?.check();
  }
  whenOver(tell: () => void): () => void {
    this.told.add(tell);
    return () => { this.told.delete(tell); };
  }
}

const Around = createContext<Waits | null>(null);

/** For whatever asks the game for something: whether it still has no answer at all. */
export function useWaiting(isWaiting: boolean): void {
  const waits = useContext(Around);
  // Holds are taken while the page is drawn, and looked at once it is.
  useLayoutEffect(() => (isWaiting ? waits?.hold() : undefined), [waits, isWaiting]);
  useEffect(() => {
    if (waits === null) return;
    if (!isWaiting) return waits.check();
    // Gone before it came: looked at in a moment, for in development React takes everything away and puts it back at once.
    return () => queueMicrotask(() => waits.check());
  }, [waits, isWaiting]);
}

/** Whether all that is asked by `waits` has come, since it began to be `of` that. */
function useIsOver(waits: Waits, of: unknown): boolean {
  const [shown, setShown] = useState<{ of: unknown } | null>(null), isShown = shown !== null && shown.of === of;
  /** What has come may make the page ask for more, once it is drawn with it: how many times it has seemed to be all. */
  const [seemed, setSeemed] = useState(0), since = useRef<{ of: unknown; at: number; seemed: number }>();
  useEffect(() => {
    if (isShown) return;
    if (since.current === undefined || since.current.of !== of) since.current = { of, at: performance.now(), seemed };
    const show = () => setShown({ of }), look = () => setSeemed((n) => n + 1);
    if (waits.isOver) return since.current.seemed === seemed ? look() : show();
    since.current.seemed = seemed;
    const stop = waits.whenOver(look), timer = setTimeout(show, since.current.at + LONGEST_MS - performance.now());
    return () => { stop(); clearTimeout(timer); };
  }, [waits, of, isShown, seemed]);
  return isShown;
}

/** `of`: what it shows; it waits again whenever that is another. */
export function Whole({ of = null, children }: { of?: string | null; children: ReactNode }) {
  const around = useContext(Around), waits = useMemo(() => new Waits(around), [around]), isShown = useIsOver(waits, of);
  return <Around.Provider value={waits}><div className={isShown ? 'whole' : 'whole coming'}>{children}</div></Around.Provider>;
}

/** The same for a whole page, whose title is seen while the rest is waited for (whole.css). */
export function WholePage({ of, children }: { of: string; children: ReactNode }) {
  const waits = useMemo(() => new Waits(null), []), isShown = useIsOver(waits, of);
  return (
    <Around.Provider value={waits}>
      <div className={isShown ? 'whole' : 'whole coming titled'}>{children}</div>
      {!isShown && <p key={of} className="whole-moment" role="status">{it.common.confirming}</p>}
    </Around.Provider>
  );
}

/** The same for a window, which is not inside what has opened it: it waits for what has been asked there too, for that is often what it is about. `coming`: the class of its veil. */
export function WholeWindow({ children }: { children(coming: string): ReactNode }) {
  const around = useContext(Around), waits = useMemo(() => new Waits(around), [around]), isShown = useIsOver(around ?? waits, null);
  return <Around.Provider value={waits}>{children(isShown ? '' : ' coming')}</Around.Provider>;
}
