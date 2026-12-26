/** Who a company is: a few sentences, then what has happened to it in public. */
import { useId, useState } from 'react';
import type { Id } from '../../engine/types';
import type { ProfileView, StoryItem } from '../../engine/viewTypes';
import { fmtDate, fmtMonth, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { NOT_MINE, profileSummary, storyParts } from '../../i18n/profile';
import type { Mine } from '../../i18n/profile';
import { useRememberedFlag } from '../useRemembered';
import { useSimQuery } from '../useSimQuery';
import { Link } from './Link';
import { Panel } from './Panel';

const t = it.profile;

/** Lines of the story shown at first: the foundation and the latest. */
const MAIN_LINES = 6;

function StoryLine({ item, profile, mine }: { item: StoryItem; profile: ProfileView; mine: Mine }) {
  const { before, name, after } = storyParts(item, profile, mine);
  return (
    <li>
      <time className="num" dateTime={item.dateIso} title={fmtDate(item.dateIso)}>
        {fmtMonth(item.dateIso)}
      </time>
      <span>
        {before}
        {name !== null && item.companyId !== null ? (
          <Link to="company" params={{ companyId: item.companyId }}>
            {name}
          </Link>
        ) : (
          name
        )}
        {after}
      </span>
    </li>
  );
}

function Story({ profile, mine }: { profile: ProfileView; mine: Mine }) {
  const [all, setAll] = useState(false);
  const { story } = profile;
  const isLong = story.length > MAIN_LINES;
  // The foundation stays in view: what is left out comes right after it.
  const latest = isLong && !all ? story.slice(-(MAIN_LINES - 1)) : story.slice(1);
  return (
    <div className="story">
      <h3>{t.storyTitle}</h3>
      <ol data-testid="story">
        <StoryLine item={story[0]!} profile={profile} mine={mine} />
        {isLong && !all && <li className="story-gap" aria-hidden="true" />}
        {latest.map((item, i) => (
          <StoryLine key={`${item.dateIso} ${item.kind} ${i}`} item={item} profile={profile} mine={mine} />
        ))}
      </ol>
      {isLong && (
        <button type="button" className="plain more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t.lessStory : fill(t.allStory, { n: fmtNumber(story.length) })}
        </button>
      )}
    </div>
  );
}

/**
 * At the top of the page of a company, alive or not. It closes down to its header,
 * and stays as the player left it, for every company and the next time they play.
 */
export function Profile({ id, mine = NOT_MINE }: { id: Id; mine?: Mine }) {
  const profile = useSimQuery<ProfileView>('profile', id).answer?.value;
  const [open, setOpen] = useRememberedFlag('profileOpen', true);
  const bodyId = useId();
  // While the page changes, the answer may still be about the company before.
  if (profile === undefined || profile.id !== id) return null;
  const toggle = (
    <button
      type="button"
      className="fold"
      aria-expanded={open}
      aria-controls={bodyId}
      aria-label={open ? t.hide : t.show}
      title={open ? t.hide : t.show}
      onClick={() => setOpen(!open)}
    >
      <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
        <path d="M1 1.5l5 5 5-5" />
      </svg>
    </button>
  );
  return (
    <Panel title={t.title} side={toggle} className={open ? 'profile' : 'profile closed'} testId="profile">
      <div className="profile-body" id={bodyId} hidden={!open}>
        <p className="profile-summary" data-testid="profile-summary">
          {profileSummary(profile, mine).join(' ')}
        </p>
        <Story profile={profile} mine={mine} />
      </div>
    </Panel>
  );
}
