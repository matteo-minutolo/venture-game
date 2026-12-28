/** The story of who has been played, to be read as a book: two pages at a time, one generation after the other, with their faces; and to be kept. */
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { StoryView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { useStore } from '../../store';
import '../person/person.css';
import { FamilyMark } from '../person/FamilyMark';
import { PersonFace } from '../person/Portrait';
import { daysOf } from './lifeDays';
import { Lived } from './Lived';
import { LifeDays } from './Passage';
import './story.css';
import { chapterText, spanText, storyText, sumText } from './storyText';
import type { Chapter } from './storyText';
import { nameOf } from './words';

const t = estatePage.story;
const MOST_DAYS = 7;
/** Of what they lived with others so much is on the page, and the days are as many fewer. */
const MOST_LIVED = 3;
/** With more chapters than these only the faces fit in the index. */
const MOST_NAMES = 7;

const Leaf = ({ side, children }: { side: 'left' | 'right'; children: ReactNode }) => <div className={`leaf ${side}`}>{children}</div>;

function Cover({ story }: { story: StoryView }) {
  const first = story.chapters[0];
  return (
    <>
      <Leaf side="left"><span className="book-family"><FamilyMark id={story.familyId} name={story.family} size={150} /></span></Leaf>
      <Leaf side="right">
        <div className="book-cover">
          <p>{t.cover}</p>
          <h2>{story.family}</h2>
          <p className="num">{first !== undefined && spanText(first.fromIso, story.endedIso)}</p>
        </div>
      </Leaf>
    </>
  );
}

function ChapterPages({ chapter, before, n }: { chapter: Chapter; before: Chapter | null; n: number }) {
  const { person, bornIso, diedIso, life, lived } = chapter, name = nameOf(person), { chosen } = daysOf(life, MOST_DAYS - Math.min(MOST_LIVED, lived.length));
  return (
    <>
      <Leaf side="left">
        <p className="book-mark">{chapterText(n)}</p>
        <div className="book-portrait"><PersonFace id={person.id} name={name} size="page" dead={diedIso !== null} /></div>
        <h2>{name}</h2>
        <p className="book-years num">{spanText(bornIso, diedIso)}</p>
      </Leaf>
      <Leaf side="right">
        <div className="book-text"><p>{storyText(chapter, before).join(' ')}</p></div>
        {chosen.length > 0 && <><h3>{t.days}</h3><LifeDays days={chosen} sex={person.sex} label={t.days} /></>}
        {lived.length > 0 && <><h3>{t.lived}</h3><Lived lived={lived.slice(0, MOST_LIVED)} label={t.lived} /></>}
      </Leaf>
    </>
  );
}

function End({ story, onRead }: { story: StoryView; onRead(): void }) {
  const last = story.chapters.at(-1)!;
  return (
    <>
      <Leaf side="left"><ol className="book-line">{story.chapters.map(({ person, fromIso, toIso, diedIso }) => <li key={person.id}><PersonFace id={person.id} name={nameOf(person)} size="card" dead={diedIso !== null} /><span>{person.firstName}<small className="num">{spanText(fromIso, toIso)}</small></span></li>)}</ol></Leaf>
      <Leaf side="right">
        <div className="book-end">
          <h2>{fill(t.end, { family: story.family })}</h2>
          <p>{fill(t.endText, { name: nameOf(last.person) })}</p>
          {sumText(story).map((line) => <p key={line} className="num">{line}</p>)}
          <p><button type="button" className="plain" onClick={onRead}>{t.read}</button></p>
        </div>
      </Leaf>
    </>
  );
}

/** `startAt`: the page it opens on; `children`: what else can be done from here. */
export function Story({ story, startAt = 0, onKeep, children }: { story: StoryView; startAt?: number; onKeep(): Promise<void> | void; children?: ReactNode }) {
  const { chapters, endedIso } = story, count = 1 + chapters.length + (endedIso === null ? 0 : 1);
  const [at, setAt] = useState(Math.min(startAt, count - 1)), tellDone = useStore((s) => s.tellDone);
  const book = useRef<HTMLElement>(null);
  useEffect(() => book.current?.focus({ preventScroll: true }), []);
  const go = (to: number) => setAt(Math.max(0, Math.min(count - 1, to)));
  const onKeyDown = (e: KeyboardEvent) => {
    const to: Record<string, number> = { ArrowRight: at + 1, PageDown: at + 1, ArrowLeft: at - 1, PageUp: at - 1, Home: 0, End: count - 1 };
    if (to[e.key] === undefined) return;
    e.preventDefault();
    go(to[e.key]!);
  };
  const keep = async () => { await onKeep(); tellDone({ kind: 'done', text: t.kept }); };
  const chapter = at > 0 ? chapters[at - 1] : undefined;
  return (
    <div className="saga" onKeyDown={onKeyDown} data-testid="story">
      <div className="book-place">
        <button type="button" className="book-turn" aria-label={t.prev} disabled={at === 0} onClick={() => go(at - 1)}>‹</button>
        <article ref={book} className="book" tabIndex={-1} aria-label={fill(t.title, { family: story.family })} aria-live="polite">
          <div key={at} className={at === 0 ? 'spread cover' : 'spread'}>{at === 0 ? <Cover story={story} /> : chapter !== undefined ? <ChapterPages chapter={chapter} before={chapters[at - 2] ?? null} n={at - 1} /> : <End story={story} onRead={() => go(0)} />}</div>
        </article>
        <button type="button" className="book-turn" aria-label={t.next} disabled={at === count - 1} onClick={() => go(at + 1)}>›</button>
      </div>
      <footer className="saga-foot">
        <nav className={chapters.length > MOST_NAMES ? 'saga-index many' : 'saga-index'} aria-label={t.index}>
          <ol>{chapters.map(({ person, fromIso }, i) => <li key={person.id}><button type="button" aria-current={at === i + 1 ? 'page' : undefined} title={nameOf(person)} onClick={() => go(i + 1)}><PersonFace id={person.id} name={nameOf(person)} size="row" /><span>{person.firstName}</span><small className="num">{fromIso.slice(0, 4)}</small></button></li>)}</ol>
        </nav>
        <span className="quiet num">{fill(t.page, { n: fmtNumber(at + 1), of: fmtNumber(count) })}</span>
        <button type="button" className="control" title={t.keepHelp} onClick={() => void keep()}>{t.keep}</button>
        {children}
      </footer>
    </div>
  );
}
