/** The five abilities of a person: what they can do today, and how far they may go. */
import type { Ability } from '../../engine/types';
import type { AbilityView } from '../../engine/viewTypes';
import { it } from '../../i18n/it';
import { Panel } from './Panel';
import { rangeText, Stars } from './Stars';
import './abilities.css';

const t = it.career;

/** Whether any of them may still grow: only then there are translucent stars to explain. */
export const canGrow = (views: AbilityView[]) => views.some(({ at, upTo }) => upTo > at);

interface Props {
  views: AbilityView[];
  /** What their posts ask for: shown first, and marked with `mark`. */
  first?: Ability[];
  mark?: string;
  /** They are the player's own. */
  isMine?: boolean;
  /** What else there is to say, under them. */
  note?: string;
}

export function Abilities({ views, first = [], mark, isMine = false, note }: Props) {
  const isFirst = ({ ability }: AbilityView) => first.includes(ability);
  const rows = [...views.filter(isFirst), ...views.filter((view) => !isFirst(view))];
  // The word depends on how closely one looks, so it is nearly always the same: then once is enough.
  const words = [...new Set(views.map(({ sureness }) => sureness))];
  const common = words.length === 1 ? t.sureness[words[0]!] : null;
  return (
    <Panel
      title={t.abilities}
      className="abilities-panel"
      testId="abilities"
      side={common !== null && <span className="quiet helped" title={t.surenessHelp}>{common}</span>}
    >
      <ul className="abilities">
        {rows.map((view) => {
          const { ability, at, upTo, sureness, range } = view;
          const isWide = range.high - range.low > 1;
          return (
            <li key={ability} className={isFirst(view) ? 'asked-for' : undefined}>
              <span className="ability-title">
                <span className="ability-name">{t.ability[ability]}</span>
                {isFirst(view) && mark !== undefined && <span className="ability-mark">{mark}</span>}
              </span>
              <Stars at={at} upTo={upTo} {...(words.length > 1 && { sureness, range })} />
              {words.length === 1 && isWide && <span className="ability-range quiet num">{`${t.today} ${rangeText(range)}`}</span>}
            </li>
          );
        })}
      </ul>
      {canGrow(views) && <p className="quiet abilities-note">{isMine ? t.mine : t.starsHelp}</p>}
      {note !== undefined && <p className="quiet abilities-note">{note}</p>}
    </Panel>
  );
}
