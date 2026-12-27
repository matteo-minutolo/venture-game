/** The page of the family of the player: the home, the tree, what they leave and to whom, the story of who has been played, and the great families of the world with theirs among them. */
import { useState } from 'react';
import type { Id } from '../../../engine/types';
import type { CharacterView, FamilyView } from '../../../engine/viewTypes';
import { familyPage as t } from '../../../i18n/familyPage';
import { fill, it } from '../../../i18n/it';
import { personCard } from '../../../i18n/person';
import { useSimQuery } from '../../useSimQuery';
import { Link } from '../Link';
import { Segmented } from '../Segmented';
import { Estate } from '../estate/Estate';
import { StoryPage } from '../estate/StoryPage';
import { Home } from './Home';
import { Houses } from './Houses';
import { Tree } from './Tree';
import './family.css';

type Tab = 'home' | 'tree' | 'estate' | 'story' | 'houses';
const TABS = (['home', 'tree', 'estate', 'story', 'houses'] as const).map((value) => ({ value, label: t.tabs[value] }));

/** `treeOf`: whose tree was asked for, from their card; `houseOf`: the page of which great family. */
export function Family({ treeOf, houseOf }: { treeOf?: Id | undefined; houseOf?: Id | undefined }) {
  const [tab, setTab] = useState<Tab>(houseOf !== undefined ? 'houses' : treeOf === undefined ? 'home' : 'tree');
  const { answer, failed } = useSimQuery<FamilyView | null>('family');
  const me = useSimQuery<CharacterView | null>('character').answer?.value;
  const family = answer?.value ?? null;
  return (
    <section className="screen family-screen">
      <header className="screen-head">
        <h1>{family === null ? t.title : fill(t.of, { name: family.name })}</h1>
        {family !== null && <Segmented<Tab> label={t.tabs.label} value={tab} onChange={setTab} options={TABS} />}
      </header>
      {/* In a game begun before characters: until the player has one there is no family of theirs. */}
      {me != null && me.choose !== null && (
        <div className="can-choose" data-testid="family-choose">
          <p>{t.choose}</p>
          <Link to="character" className="control">{personCard.choose.toCharacter}</Link>
        </div>
      )}
      {family !== null && me != null && (tab === 'home' ? <Home family={family} me={me} /> : tab === 'tree' ? <Tree meId={me.id} start={treeOf} /> : tab === 'estate' ? <Estate meId={me.id} onHome={() => setTab('home')} /> : tab === 'story' ? <StoryPage /> : <Houses meId={me.id} start={houseOf} />)}
      {failed && answer === null && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
