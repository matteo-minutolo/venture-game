/** How long the page may take to be drawn again after a change, and how often it is looked at. */
const PATIENCE_MS = 1500, EVERY_MS = 60;

/** Where the keyboard goes when what it was on has gone, after a change of the group: to the box the map is at, or to the title of the page. It never takes it from anything else. */
export function focusOnMap(): void {
  const until = performance.now() + PATIENCE_MS;
  const look = () => {
    const at = document.activeElement;
    if (at === null || at === document.body) (document.querySelector<HTMLElement>('[data-testid="group-map"] [tabindex="0"]') ?? document.querySelector<HTMLElement>('main h1[tabindex]'))?.focus({ preventScroll: true });
    if (performance.now() < until) setTimeout(look, EVERY_MS);
  };
  setTimeout(look);
}
