/** How long the page may take to be drawn again after a change, how long the keyboard must have stayed where it is for that to be over, and how often it is looked at. */
const PATIENCE_MS = 6000, SETTLED_MS = 1500, EVERY_MS = 60;
/** What the player does: from then on the keyboard is where they want it. */
const ACTS = ['keydown', 'pointerdown'] as const;

let stop = () => {};

/**
 * Where the keyboard goes when what it was on has gone, after a change of the group: to the box the map is at, or to the title of the page. The page may be drawn more than once, and late. It never takes it
 * from anything else, nor from a player who has done something meanwhile.
 */
export function focusOnMap(): void {
  stop();
  const page = document;
  let timer: ReturnType<typeof setTimeout>;
  let last: Element | null = null, since = performance.now();
  const until = since + PATIENCE_MS;
  const end = stop = () => {
    clearTimeout(timer);
    for (const act of ACTS) page.removeEventListener(act, end, true);
  };
  const look = () => {
    // The page may be no more: its window has been closed.
    if (globalThis.document !== page) return end();
    const isLost = () => document.activeElement === null || document.activeElement === document.body;
    if (isLost()) (document.querySelector<HTMLElement>('[data-testid="group-map"] [tabindex="0"]') ?? document.querySelector<HTMLElement>('main h1[tabindex]'))?.focus({ preventScroll: true });
    if (isLost() || document.activeElement !== last) [last, since] = [document.activeElement, performance.now()];
    if (performance.now() >= until || performance.now() - since >= SETTLED_MS) return end();
    timer = setTimeout(look, EVERY_MS);
  };
  for (const act of ACTS) page.addEventListener(act, end, true);
  timer = setTimeout(look);
}
