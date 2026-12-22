import { it } from '../../i18n/it';
import { useStore } from '../store';
import type { Screen } from '../store';
import { Link } from './Link';

/** Screens to come later are left out, not shown as disabled. */
const ENTRIES = ['market', 'news', 'rankings'] as const satisfies readonly Screen[];

export function SideNav() {
  const screen = useStore((s) => s.screen);
  const gameName = useStore((s) => s.gameName);
  return (
    <nav className="side" aria-label={it.nav.label}>
      <p className="game-name" title={gameName}>
        {gameName}
      </p>
      <ul>
        {ENTRIES.map((entry) => (
          <li key={entry}>
            <Link
              to={entry}
              current={screen === entry}
              className={entry === 'market' && screen === 'company' ? 'within' : undefined}
            >
              {it.nav[entry]}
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
      </dl>
    </nav>
  );
}
