import { useEffect } from 'react';
import { founding } from '../i18n/founding';
import { groupPage } from '../i18n/groupPage';
import { fill, it } from '../i18n/it';
import { AboutCopy, DamagedCopyButton, LastGoodSave } from './components/DamagedGame';
import { Notices } from './components/Notices';
import { PageGuard } from './components/PageGuard';
import { OfAge } from './components/estate/TooYoung';
import { PassagePage, RetiredPage } from './components/estate/PassagePage';
import { InventedNotice } from './components/RealNames';
import { DoneNotice, SaveTrouble } from './components/SaveStatus';
import { SideNav } from './components/SideNav';
import { TopBar } from './components/TopBar';
import { Career } from './screens/Career';
import { Character } from './screens/Character';
import { CompanyPage } from './screens/CompanyPage';
import { Decisions } from './screens/Decisions';
import { Deals } from './screens/Deals';
import { Group } from './screens/Group';
import { FoundHolding } from './screens/FoundHolding';
import { GameOver } from './screens/GameOver';
import { Market } from './screens/Market';
import { FoundCompany } from './screens/FoundCompany';
import { Games, GamesAfterEnd, Title } from './screens/Games';
import { NewGame } from './screens/NewGame';
import { NewsScreen } from './screens/NewsScreen';
import { Overview } from './screens/Overview';
import { Family } from './components/family/Family';
import { People } from './screens/People';
import { PublicLife } from './screens/PublicLife';
import { PersonPage } from './screens/PersonPage';
import { Portfolio } from './screens/Portfolio';
import { Rankings } from './screens/Rankings';
import { Sectors } from './screens/Sectors';
import { listenToShortcuts } from './shortcuts';
import { cleanTemporaries } from '../storage/saves';
import { useLibrary } from './library';
import { followHistory, saveOnLeaving, useStore } from './store';
import { WholePage } from './whole';

/** Says that the game has stopped for good, and offers the way out. */
function CrashNotice({ error }: { error: string }) {
  const leaveGame = useStore((s) => s.leaveGame);
  const resume = useStore((s) => s.resume);
  const loading = useStore((s) => s.loading);
  const gameId = useStore((s) => s.gameId);
  /** It does not even answer: there is nothing to look at, nor to copy. */
  const isDead = useStore((s) => s.copyProblem === 'noAnswer');
  const hasSaves = useLibrary((s) => gameId !== null && (s.saves[gameId] ?? []).length > 0);
  return (
    <div className="crash" role="alert">
      <div>
        <p>
          {isDead ? it.save.damaged.noAnswer : it.app.crashed} <LastGoodSave />{' '}
          {!isDead && <span className="crash-detail">{fill(it.app.crashDetail, { error })}</span>}
        </p>
        {!isDead && <AboutCopy />}
      </div>
      <div className="crash-buttons">
        {hasSaves && (
          <button type="button" className="control" disabled={loading} onClick={() => void resume(gameId!)}>
            {it.app.loadLast}
          </button>
        )}
        {!isDead && <DamagedCopyButton />}
        <button type="button" className="control" onClick={() => leaveGame()}>
          {it.title.newGame}
        </button>
      </div>
    </div>
  );
}

const Found = () => <OfAge title={founding.title}><FoundCompany found={useStore((s) => s.found)} /></OfAge>;

const NewHolding = () => <OfAge title={groupPage.found.title}><FoundHolding found={useStore((s) => s.found)} /></OfAge>;

function CurrentScreen() {
  const screen = useStore((s) => s.screen);
  const { companyId, personId, houseId } = useStore((s) => s.params);
  switch (screen) {
    case 'person':
      return personId === undefined ? null : <PersonPage key={personId} id={personId} />;
    case 'company':
      return companyId === undefined ? null : <CompanyPage key={companyId} id={companyId} />;
    case 'overview':
      return <Overview />;
    case 'portfolio':
      return <Portfolio />;
    case 'deals':
      return <Deals />;
    case 'decisions':
      return <Decisions />;
    case 'character':
      return <Character />;
    case 'career':
      return <Career />;
    case 'publicLife':
      return <PublicLife />;
    case 'people':
      return <People />;
    case 'family':
      return <Family key={`${personId} ${houseId}`} treeOf={personId} houseOf={houseId} />;
    case 'group':
      return <Group key={companyId} at={companyId} />;
    case 'foundHolding':
      return <NewHolding />;
    case 'found':
      return <Found />;
    case 'news':
      return <NewsScreen />;
    case 'sectors':
      return <Sectors />;
    case 'rankings':
      return <Rankings />;
    case 'games':
      return <Games />;
    default:
      return <Market />;
  }
}

function View() {
  const inGame = useStore((s) => s.client !== null);
  const screen = useStore((s) => s.screen);
  const crash = useStore((s) => s.crash);
  const isOver = useStore((s) => s.header?.gameOver === true), isChoosing = useStore((s) => s.header?.choosing === true), justRetired = useStore((s) => s.justRetired);

  const at = useStore(({ screen: one, params: { companyId, personId, houseId } }) => [one, companyId, personId, houseId].join(' '));

  if (!inGame) return screen === 'newGame' ? <NewGame /> : <Title />;
  if (isOver) return screen === 'games' ? <GamesAfterEnd /> : <GameOver />;
  if (isChoosing && crash === null) return <PassagePage />;
  if (justRetired !== null && crash === null) return <RetiredPage day={justRetired} />;
  return (
    <div className="shell">
      <TopBar />
      <SideNav />
      <main className="content">
        {crash !== null && <CrashNotice error={crash} />}
        <SaveTrouble />
        <InventedNotice />
        <WholePage of={at}><PageGuard><CurrentScreen /></PageGuard></WholePage>
        <Notices />
      </main>
    </div>
  );
}

export function App() {
  useEffect(listenToShortcuts, []);
  useEffect(followHistory, []);
  useEffect(saveOnLeaving, []);
  useEffect(() => {
    // Without storage there is nothing to clean.
    cleanTemporaries().catch(() => {});
  }, []);
  return (
    <>
      <View />
      <DoneNotice />
    </>
  );
}
