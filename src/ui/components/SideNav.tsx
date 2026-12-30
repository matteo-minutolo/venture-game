import { isHoldingId } from '../../engine/holdingIds';
import { fmtNumber } from '../../i18n/format';
import { familyPage } from '../../i18n/familyPage';
import { it } from '../../i18n/it';
import { useHasPublicLife } from '../reach';
import { useStore } from '../store';
import type { Screen } from '../store';
import { Link } from './Link';
import { SaveStatus } from './SaveStatus';

/** Screens to come later are left out, not shown as disabled. */
const PLAYER_ENTRIES = [
  'overview', 'portfolio', 'group', 'market', 'sectors', 'deals', 'decisions', 'news', 'rankings', 'character', 'family', 'career', 'people', 'publicLife', 'games',
] as const satisfies readonly Screen[];
/** Who only watches has no affairs of their own. */
const OBSERVER_ENTRIES = ['market', 'sectors', 'news', 'rankings', 'games'] as const satisfies readonly Screen[];

export function SideNav() {
  const screen = useStore((s) => s.screen);
  const isHolding = useStore((s) => s.params.companyId !== undefined && isHoldingId(s.params.companyId));
  const gameName = useStore((s) => s.gameName);
  const hasPlayer = useStore((s) => s.hasPlayer), hasPublicLife = useHasPublicLife();
  const offers = useStore((s) => s.header?.pendingOfferIds.length ?? 0);
  const family = useStore((s) => s.header?.pendingFamily ?? 0);
  // The count of all that waits has these too: they are answered in the career, and at home.
  const pending = useStore((s) => s.header?.pendingDecisions ?? 0) - offers - family;
  const bids = useStore((s) => s.header?.pendingBidIds.length ?? 0);
  return (
    <nav className="side" aria-label={it.nav.label}>
      <p className="game-name" title={gameName}>
        {gameName}
      </p>
      <SaveStatus />
      <ul>
        {(hasPlayer ? PLAYER_ENTRIES : OBSERVER_ENTRIES).filter((entry) => entry !== 'publicLife' || hasPublicLife).map((entry) => (
          <li key={entry}>
            <Link
              to={entry}
              current={screen === entry}
              className={(entry === (isHolding ? 'group' : 'market') && screen === 'company') || (entry === 'group' && screen === 'foundHolding') || (entry === 'career' && screen === 'found') || (entry === 'people' && screen === 'person') ? 'within' : undefined}
            >
              {it.nav[entry]}
              {/* The top bar says the same in words. */}
              {entry === 'decisions' && pending > 0 && (
                <span className="badge num" aria-hidden="true">
                  {fmtNumber(pending)}
                </span>
              )}
              {entry === 'deals' && bids > 0 && (
                <span className="badge num" title={it.nav.bids}>
                  {fmtNumber(bids)}
                </span>
              )}
              {entry === 'family' && family > 0 && (
                <span className="badge num" title={familyPage.badge}>
                  {fmtNumber(family)}
                </span>
              )}
              {entry === 'career' && offers > 0 && (
                <span className="badge num" title={it.career.jobs.badge}>
                  {fmtNumber(offers)}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <dl className="keys" aria-label={it.nav.keys}>
        <dt>
          <kbd>{it.topBar.space}</kbd>
        </dt>
        <dd>{it.nav.keySpace}</dd>
        <dt>
          <kbd>1</kbd>–<kbd>4</kbd>
        </dt>
        <dd>{it.nav.keySpeed}</dd>
        <dt>
          <kbd>Ctrl</kbd>+<kbd>S</kbd>
        </dt>
        <dd>{it.nav.keySave}</dd>
      </dl>
    </nav>
  );
}
