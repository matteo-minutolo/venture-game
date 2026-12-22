import { useEffect } from 'react';
import { it } from '../i18n/it';
import { SideNav } from './components/SideNav';
import { TopBar } from './components/TopBar';
import { CompanyPage } from './screens/CompanyPage';
import { Market } from './screens/Market';
import { NewGame, Title } from './screens/NewGame';
import { NewsScreen } from './screens/NewsScreen';
import { Rankings } from './screens/Rankings';
import { listenToShortcuts } from './shortcuts';
import { followHistory, useStore } from './store';

function CurrentScreen() {
  const screen = useStore((s) => s.screen);
  const { companyId } = useStore((s) => s.params);
  switch (screen) {
    case 'company':
      return companyId === undefined ? null : <CompanyPage key={companyId} id={companyId} />;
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
  const crashed = useStore((s) => s.crashed);

  useEffect(listenToShortcuts, []);
  useEffect(followHistory, []);

  if (!inGame) return screen === 'newGame' ? <NewGame /> : <Title />;
  return (
    <div className="shell">
      <TopBar />
      <SideNav />
      <main className="content">
        {crashed && (
          <p className="crash" role="alert">
            {it.app.crashed}
          </p>
        )}
        <CurrentScreen />
      </main>
    </div>
  );
}
