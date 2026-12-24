/** The stored games: as the first screen, after the end of a game, and as a screen of the running one. */
import { useEffect } from 'react';
import { MAX_GAMES } from '../../storage/saves';
import { fmtAgo, fmtBytes, fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { DamagedGame } from '../components/DamagedGame';
import { GameActions } from '../components/GameActions';
import { GameList, GameWorth } from '../components/GameList';
import { newestOf, refreshLibrary, useLibrary } from '../library';
import { useStore } from '../store';
import { Opening } from './NewGame';

const t = it.games;

function Count() {
  const n = useLibrary((s) => s.games?.length ?? 0);
  return <p className="count num">{fill(t.count, { n: fmtNumber(n), max: fmtNumber(MAX_GAMES) })}</p>;
}

function Space() {
  const space = useLibrary((s) => s.space);
  if (space === null) return null;
  return (
    <p className="quiet num">
      {fill(t.space, { used: fmtBytes(space.usage), all: fmtBytes(space.quota) })}
    </p>
  );
}

/** One click back to where the player was. */
function Resume() {
  const game = useLibrary((s) => s.games?.find((g) => g.dateIso !== ''));
  const newest = useLibrary((s) => newestOf((game && s.saves[game.id]) ?? []));
  const loading = useStore((s) => s.loading);
  const resume = useStore((s) => s.resume);
  if (game === undefined || newest === undefined) return null;
  return (
    <section className="resume" data-testid="resume">
      <div>
        <h2>{game.name}</h2>
        <p className="num">
          {fmtDate(newest.dateIso)} · {t.netWorth} <GameWorth game={game} />
        </p>
        <p className="quiet">{fill(t.savedAt, { when: fmtAgo(newest.savedAt, Date.now()) })}</p>
      </div>
      <button type="button" className="primary" autoFocus disabled={loading} onClick={() => void resume(game.id)}>
        {loading ? t.loading : t.resume}
      </button>
    </section>
  );
}

/** What the player finds on opening the page: the way back to their games, or into the first one. */
export function Title() {
  const games = useLibrary((s) => s.games);
  const problem = useLibrary((s) => s.problem);
  useEffect(() => void refreshLibrary(), []);
  if (games === null) return <Opening>{null}</Opening>;
  const isFirstTime = games.length === 0;
  return (
    <Opening wide={!isFirstTime}>
      <h1>{it.app.title}</h1>
      {isFirstTime ? <p className="lead">{it.title.lead}</p> : <Resume />}
      {!isFirstTime && (
        <>
          <header className="games-head">
            <h2>{t.yours}</h2>
            <Count />
          </header>
          <div className="games-scroll">
            <GameList />
          </div>
        </>
      )}
      <GameActions prominent={isFirstTime} />
      {isFirstTime ? null : <Space />}
      {problem !== null && isFirstTime && <p className="no-saves">{it.errors[problem]}</p>}
    </Opening>
  );
}

/** The games in place of the end of one. */
export function GamesAfterEnd() {
  const go = useStore((s) => s.go);
  useEffect(() => void refreshLibrary(), []);
  return (
    <Opening wide>
      <div className="opening-head">
        <h1>{t.title}</h1>
        <button type="button" className="plain" onClick={() => go('overview')}>
          {t.back}
        </button>
      </div>
      <DamagedGame />
      <div className="games-scroll">
        <GameList />
      </div>
      <GameActions />
    </Opening>
  );
}

export function Games() {
  useEffect(() => void refreshLibrary(), []);
  return (
    <div className="screen games-screen">
      <header className="screen-head">
        <h1>{t.title}</h1>
        <Count />
        <Space />
      </header>
      <div className="page">
        <GameActions />
        <GameList />
      </div>
    </div>
  );
}
