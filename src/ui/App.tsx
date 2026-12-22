import { useEffect } from 'react';
import { fill, it } from '../i18n/it';
import { DecisionNotice } from './components/DecisionNotice';
import { SideNav } from './components/SideNav';
import { TopBar } from './components/TopBar';
import { Character } from './screens/Character';
import { CompanyPage } from './screens/CompanyPage';
import { Decisions } from './screens/Decisions';
import { Deals } from './screens/Deals';
import { GameOver } from './screens/GameOver';
import { Market } from './screens/Market';
import { NewGame, Title } from './screens/NewGame';
import { NewsScreen } from './screens/NewsScreen';
import { Overview } from './screens/Overview';
import { Portfolio } from './screens/Portfolio';
import { Rankings } from './screens/Rankings';
import { listenToShortcuts } from './shortcuts';
import { followHistory, useStore } from './store';

/** Says that the game has stopped for good, and offers the way out. */
function CrashNotice({ error }: { error: string }) {
  const leaveGame = useStore((s) => s.leaveGame);
  return (
    <div className="crash" role="alert">
      <p>
        {it.app.crashed} <span className="crash-detail">{fill(it.app.crashDetail, { error })}</span>
      </p>
      <button type="button" className="control" onClick={leaveGame}>
        {it.title.newGame}
      </button>
    </div>
  );
}

function CurrentScreen() {
  const screen = useStore((s) => s.screen);
  const { companyId } = useStore((s) => s.params);
  switch (screen) {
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
    case 'news':
      return <NewsScreen />;
    case 'rankings':
      return <Rankings />;
    default:
      return <Market />;
  }
}

export function App() {
  const inGame = useStore((s) => s.client !== null);
  const screen = useStore((s) => s.screen);
  const crash = useStore((s) => s.crash);
  const isOver = useStore((s) => s.header?.gameOver === true);

  useEffect(listenToShortcuts, []);
  useEffect(followHistory, []);

  if (!inGame) return screen === 'newGame' ? <NewGame /> : <Title />;
  if (isOver) return <GameOver />;
  return (
    <div className="shell">
      <TopBar />
      <SideNav />
      <main className="content">
        {crash !== null && <CrashNotice error={crash} />}
        <CurrentScreen />
        <DecisionNotice />
      </main>
    </div>
  );
}
