/** The story of the family, where the player reads it: at any time on their page, and when there is nobody left to go on as. */
import { useState } from 'react';
import { dayFromIso, yearsBetween } from '../../../engine/calendar';
import type { Id } from '../../../engine/types';
import type { FacesView, StoryView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fill } from '../../../i18n/it';
import type { SimClient } from '../../../worker/client';
import { downloadFile } from '../../library';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import type { FaceFacts } from '../person/Portrait';
import { daysOf } from './lifeDays';
import { Lived } from './Lived';
import { Gone, LifeDays, PassageFrame } from './Passage';
import { Story } from './Story';
import type { Chapter } from './storyText';

const t = estatePage.story;

/** Its faces are asked for again: the book is of all of them, and not of the pages that have been opened. */
async function keep(client: SimClient, story: StoryView, today: number): Promise<void> {
  const told = await client.query<FacesView | null>('faces', story.chapters.map(({ person }) => person.id)).catch(() => null);
  const faces = new Map<Id, FaceFacts>((told ?? []).map(([id, look, sex, birthDay, deathDay]) => [id, { look, sex, age: yearsBetween(birthDay, deathDay ?? today) }]));
  // It is a page of its own, drawn once: what draws it is brought in only by who keeps a book.
  const [{ renderToStaticMarkup }, { storyFile }] = await Promise.all([import('react-dom/server'), import('./storyFile')]);
  const days = ({ life, lived, person }: Chapter) => renderToStaticMarkup(
    <>
      {life.length > 0 && <LifeDays days={daysOf(life, Infinity).all} sex={person.sex} label={t.days} />}
      {lived.length > 0 && <Lived lived={lived} label={t.lived} />}
    </>,
  );
  downloadFile(new File([storyFile(story, faces, days)], `${fill(t.title, { family: story.family })}.html`, { type: 'text/html' }));
}

function useKeep(story: StoryView | null) {
  const client = useStore((s) => s.client), today = useStore((s) => s.header?.day ?? 0);
  return () => (client === null || story === null ? undefined : keep(client, story, today));
}

export function StoryPage() {
  const { answer, failed } = useSimQuery<StoryView | null>('story'), story = answer?.value ?? null, onKeep = useKeep(story);
  if (story === null) return failed ? <p className="empty">{estatePage.failed}</p> : null;
  return <Story story={story} onKeep={onKeep} />;
}

/** Nobody is left: first the page of who has gone, as for anybody; then the book, which opens on its last page, and from there it is read. */
export function DynastyEnd() {
  const { answer, failed } = useSimQuery<StoryView | null>('story'), story = answer?.value ?? null;
  const leaveGame = useStore((s) => s.leaveGame), go = useStore((s) => s.go), onKeep = useKeep(story);
  const [isBook, setBook] = useState(false), last = story?.chapters.at(-1);
  if (story === null || last === undefined) return failed ? <p className="empty" role="alert">{estatePage.failed}</p> : null;
  if (!isBook && last.diedIso !== null) {
    const { person, bornIso, fromIso, diedIso, age, life } = last;
    return <PassageFrame><Gone gone={{ person, bornIso, dayIso: diedIso, age: age.to, years: yearsBetween(dayFromIso(fromIso), dayFromIso(diedIso)), life }} leaving={{ how: 'last', family: story.family }} onNext={() => setBook(true)} /></PassageFrame>;
  }
  return (
    <main className="dynasty-end" data-testid="dynasty-end">
      <h1>{fill(t.title, { family: story.family })}</h1>
      <Story story={story} startAt={story.chapters.length + 1} onKeep={onKeep}>
        <button type="button" className="control" onClick={() => go('games')}>{t.games}</button>
        <button type="button" className="primary" onClick={() => leaveGame()}>{t.other}</button>
      </Story>
    </main>
  );
}
