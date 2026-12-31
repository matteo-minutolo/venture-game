/**
 * The search for somebody to lead a company, to join its executives or to lend it their face, among those the player knows or everybody who works or looks for a post: of each, whether they would come and why not. One window for every
 * place that asks for it; whoever opens the card of somebody finds it, on coming back, as it was.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Id, SoughtPost } from '../../../engine/types';
import type { SoughtAmong, SoughtPage, SoughtQuery, SoughtSort, SoughtView } from '../../../engine/viewTypes';
import { fmtDate, fmtNumber, fmtPay } from '../../../i18n/format';
import { housesPage } from '../../../i18n/housesPage';
import { fill, it } from '../../../i18n/it';
import { people, tieWord } from '../../../i18n/relations';
import { followersText, publicPage } from '../../../i18n/publicPage';
import { search as t } from '../../../i18n/search';
import { fillFamily } from '../../../i18n/surnames';
import { useFace, useKnownFaces } from '../../faces';
import { useRelationsCount } from '../../reach';
import { isOfTime } from '../../shortcuts';
import { useStore } from '../../store';
import type { SearchState } from '../../store';
import { useSettled } from '../../useSettled';
import { useSimQuery } from '../../useSimQuery';
import { WholeWindow } from '../../whole';
import { AgreedTag, TalksShut } from '../bargain/TalksLines';
import { keepTabInside, useFocusInside } from '../ConfirmDialog';
import { DataTable } from '../DataTable';
import type { Column } from '../DataTable';
import { Link } from '../Link';
import { signed } from '../person/Opinion';
import { FamilyMark } from '../person/FamilyMark';
import { PersonFace } from '../person/Portrait';
import { Segmented } from '../Segmented';
import { Stars } from '../Stars';
import { bringsText, leftShort } from '../publicLife/words';
import { answerWords, faceAnswerWords, fmtPart, whatHelps, wordsFor } from './words';
import './search.css';

/** While a name is being written nobody is looked for. */
const WRITING_MS = 250;
/** Asked for together, and by how many the rows on show move before others are. */
const AT_ONCE = 100, STEP = 50, MARGIN = 25;
const ROW_HEIGHT = 74;

type Asked = Omit<SoughtQuery, 'offset' | 'limit'>;
const NOBODY: readonly Id[] = [];
const keyOf = ({ among, name, sort, onlyComing }: Pick<Asked, 'among' | 'name' | 'sort' | 'onlyComing'>) => JSON.stringify([among, name, sort, onlyComing]);

/** The part of the list around that row. What is on show stays until what was asked for is known. */
function useSought(asked: Asked, first: number) {
  const offset = Math.max(0, Math.floor((first - MARGIN) / STEP)) * STEP;
  const { answer, failed } = useSimQuery<SoughtPage>('sought', { ...asked, offset, limit: AT_ONCE } satisfies SoughtQuery);
  const of = answer?.args[0] as SoughtQuery | undefined;
  return { page: answer?.value ?? null, of: of ?? null, at: (index: number) => answer?.value.rows[index - of!.offset], failed };
}

function Who({ row: { person, age, post, tie, house }, onOpen }: { row: SoughtView; onOpen(id: Id): void }) {
  const sex = useFace(person.id)?.sex;
  return (
    <span className="people-who" data-person={person.id}>
      <PersonFace id={person.id} name={person.name} size="card" />
      <span>
        <span className="people-first">
          <Link to="person" params={{ personId: person.id }} className="people-name" onFollow={() => onOpen(person.id)}>{person.name}</Link>
          <span className="quiet num">{fill(it.person.age, { n: fmtNumber(age) })}</span>
          {house !== undefined && <span className="search-house" title={fillFamily(housesPage.card, { name: house.name })}><FamilyMark id={house.familyId} name={house.name} size={16} /><span className="found-unseen">{fillFamily(housesPage.card, { name: house.name })}</span></span>}
          {tie !== null && sex !== undefined && <span className={`life-tie tie-${tie}`}>{tieWord(tie, sex)}</span>}
        </span>
        <span className="quiet">{post === null ? t.noPost : fill(people.postAt, { role: it.roleKind[post.kind], company: post.companyName })}</span>
      </span>
    </span>
  );
}

function Verdict({ row, companyId, isFace, onOpen }: { row: SoughtView; companyId: Id | null; isFace: boolean; onOpen(id: Id): void }) {
  const { id, name } = row.person, { verdict, more, way } = isFace ? faceAnswerWords(row) : answerWords(row, companyId);
  const houseId = row.answer.comes ? undefined : row.answer.house?.familyId;
  return (
    <span className={row.answer.comes ? 'search-answer comes' : 'search-answer'}>
      <strong>{verdict}</strong>
      {more !== '' && (
        <span className="quiet">
          {more}{way !== undefined && <> <Link {...(houseId === undefined ? { to: 'person', params: { personId: id, ask: true } } : { to: 'family', params: { houseId } })} label={fill(t.wayWith, { name })} onFollow={() => onOpen(id)}>{t.way}</Link></>}
        </span>
      )}
    </span>
  );
}

/** How known they are by everybody; and how much they are believed, and how well they go with what the company sells. */
const Known = ({ face }: { face: NonNullable<SoughtView['face']> }) => <span className="search-face"><Stars at={face.popularity} /><span className="quiet num">{followersText(face.followers)}</span></span>;
/** Of somebody with a real name nothing is said of what people think of them: it would be made up. */
function Suits({ id, face }: { id: Id; face: NonNullable<SoughtView['face']> }) {
  const isReal = useFace(id)?.look === null;
  return <span className="search-face"><span>{publicPage.search.fits[face.fit]}</span>{!isReal && <span className="quiet">{publicPage.search.beliefs[face.belief]}</span>}</span>;
}

/** Rows are drawn a moment after they are known: for how many frames they are waited for. */
const FRAMES = 30;
/** Where the focus goes on coming back: to whom the card was of. */
function useFocusOn(box: { current: HTMLElement | null }, personId: Id | null, isThere: boolean): void {
  const wanted = useRef(personId);
  useEffect(() => {
    if (!isThere || wanted.current === null) return;
    let frame = 0, left = FRAMES;
    const look = () => {
      const link = box.current?.querySelector<HTMLElement>(`[data-person="${wanted.current}"] a`);
      if (link != null) link.focus({ preventScroll: true });
      if (link != null || --left === 0) wanted.current = null;
      else frame = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [box, isThere]);
}

/** Who has been chosen, and what they were found by. */
export interface Picked { row: SoughtView; road: SoughtPage['road']; among: SoughtAmong; close(): void; cancel(): void }

interface Props {
  post: SoughtPost;
  title: string;
  /** How it was left, for whoever comes back to it. */
  kept: SearchState | null;
  /** Asks before somebody is taken: says what they ask, and what it changes. `close`: once it is done. */
  confirm(picked: Picked): ReactNode;
  onClose(): void;
}

export function PeopleSearch({ post, title, kept, confirm, onClose }: Props) {
  const [among, setAmong] = useState<SoughtAmong>(kept?.among ?? 'known'), [sort, setSort] = useState<SoughtSort>(kept?.sort ?? 'ability');
  const [written, setWritten] = useState(kept?.name ?? ''), [onlyComing, setOnlyComing] = useState(kept?.onlyComing ?? true);
  const [first, setFirst] = useState(0), [picked, setPicked] = useState<SoughtView | null>(null);
  const relationsCount = useRelationsCount(), w = useMemo(() => wordsFor(post), [post.kind]);
  const name = useSettled(written, WRITING_MS).trim();
  const asked: Asked = { post, among, name, sort, onlyComing }, rowsKey = keyOf(asked);
  const { page, of, at, failed } = useSought(asked, first);
  const box = useFocusInside(), id = useId(), keepSearch = useStore((s) => s.keepSearch), go = useStore((s) => s.go);
  useFocusOn(box, kept?.personId ?? null, page !== null);
  // Before the rows, which are drawn a moment later and say who somebody is to the player by whether they are a man or a woman.
  useKnownFaces(page?.rows.map(({ person }) => person.id) ?? NOBODY);

  // Whoever knows nobody who would come begins with all the others: until they have chosen where to look themself.
  const hasChosen = useRef(kept !== null);
  useEffect(() => {
    if (hasChosen.current || page === null) return;
    hasChosen.current = true;
    if (page.coming === 0) setAmong('market');
  }, [page]);
  const choose = <T,>(set: (value: T) => void) => (value: T) => { hasChosen.current = true; set(value); };

  const keep = (personId: Id) => keepSearch({ post, among, name: written, sort, onlyComing, personId, scroll: { key: rowsKey, top: box.current?.querySelector('.table-scroll')?.scrollTop ?? 0 } });
  const open = (personId: Id) => { keep(personId); go('person', { personId }); };
  const columns: Column<SoughtView, never>[] = [
    { id: 'person', title: t.columns.person, width: w.isFace ? 'minmax(236px, 1.4fr)' : 'minmax(270px, 1.25fr)', cell: (row) => <Who row={row} onOpen={keep} /> },
    ...(w.isFace ? [
      { id: 'known', title: publicPage.search.columns.known, width: '138px', cell: ({ face }: SoughtView) => face !== undefined && <Known face={face} /> },
      { id: 'suits', title: publicPage.search.columns.suits, width: 'minmax(150px, 0.8fr)', cell: ({ person, face }: SoughtView) => face !== undefined && <Suits id={person.id} face={face} /> },
      { id: 'brings', title: publicPage.search.columns.brings, width: '146px', cell: ({ face }: SoughtView) => face !== undefined && <span className="search-face num"><span>{bringsText(face.more)}</span>{face.more.high > 0 && <span className="quiet">{leftShort(face.left)}</span>}</span> },
    ] : [{ id: 'ability', title: t.columns.ability, width: '128px', cell: ({ ability }: SoughtView) => <Stars {...ability} /> }]),
    ...(relationsCount && !w.isFace ? [{ id: 'opinion', title: t.columns.opinion, width: '72px', cell: ({ opinion, answer }: SoughtView) => <Opinion value={opinion} isUntold={!answer.comes && answer.why === 'unavailable'} /> }] : []),
    {
      id: 'asks', title: t.columns.asks, width: w.isFace ? '134px' : '150px',
      cell: ({ payM, sharesPermille, asksNothing, isAgreed }) => <span className="search-asks num">{payM === 0 && sharesPermille === 0 ? (asksNothing === true ? t.nothing : it.common.none) : payM > 0 && <span>{fill(t.aMonth, { pay: fmtPay(payM) })}</span>}{sharesPermille > 0 && <span>{fill(t.part, { part: fmtPart(sharesPermille) })}</span>}<AgreedTag isAgreed={isAgreed} /></span>,
    },
    { id: 'answer', title: w.columns.answer, width: w.isFace ? 'minmax(164px, 1.2fr)' : 'minmax(250px, 1.5fr)', cell: (row) => <Verdict row={row} isFace={w.isFace} companyId={'companyId' in post ? post.companyId : null} onOpen={keep} /> },
    {
      id: 'act', title: t.columns.act, width: '88px',
      cell: (row) => row.answer.comes && <button type="button" className="control small" aria-label={fill(t.chooseName, { name: row.person.name })} onClick={(e) => { e.stopPropagation(); setPicked(row); }}>{t.choose}</button>,
    },
  ];
  const helps = useMemo(() => whatHelps(page?.rows ?? []), [page]);
  const sorts = useMemo(() => (Object.keys(t.sorts) as SoughtSort[]).filter((one) => relationsCount || one !== 'opinion').map((value) => ({ value, label: w.sorts[value] })), [relationsCount, w]);
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    // Time obeys the keyboard here as everywhere (shortcuts.ts); what moves in the window is of nobody else.
    if (!isOfTime(e)) e.stopPropagation();
    if (e.key === 'Escape') onClose();
    if (e.key === 'Tab') keepTabInside(e);
  };
  return <WholeWindow>{(coming) => createPortal(
    <div className={`veil${coming}`} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.target === e.currentTarget && e.preventDefault()}>
      <div ref={box} className="dialog search" role="dialog" aria-modal="true" data-time-goes-on aria-labelledby={`${id}-title`} aria-describedby={`${id}-lead`} tabIndex={-1} onKeyDown={onKeyDown} data-testid="people-search">
        <header>
          <div>
            <h2 id={`${id}-title`}>{title}</h2>
            <p id={`${id}-lead`} className="quiet">{w.lead}</p>
          </div>
          <TimeNow />
          <button type="button" className="control" onClick={onClose}>{t.close}</button>
        </header>
        <div className="search-filters">
          <Segmented<SoughtAmong> label={t.among.label} value={among} onChange={choose(setAmong)} options={(['known', 'market'] as const).map((value) => ({ value, label: w.among[value] }))} />
          <input type="search" className="search-name" aria-label={t.name} placeholder={t.name} value={written} onChange={(e) => choose(setWritten)(e.target.value)} />
          <label className="search-sort">{t.sort} <select value={sort} onChange={(e) => setSort(e.target.value as SoughtSort)}>{sorts.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="check"><input type="checkbox" checked={onlyComing} onChange={(e) => choose(setOnlyComing)(e.target.checked)} />{w.onlyComing}</label>
        </div>
        <p className="quiet num search-count" role="status">{page !== null && of !== null && page.total > 0 && countText(page, of.onlyComing, w)}</p>
        {!w.isFace && (helps.friend || helps.fame) && <p className="quiet search-how">{[helps.friend && t.how.friend, helps.fame && t.how.fame].filter(Boolean).join(' ')}</p>}
        <TalksShut companyId={'companyId' in post ? post.companyId : null} />
        {page !== null && of !== null && (page.total === 0 ? <p className="empty">{emptyText(of, w)}</p> : (
          <DataTable
            label={t.list} columns={columns} total={page.total} rowAt={at} layout="tall" rowHeight={ROW_HEIGHT} rowTestId="sought" onScrollTo={setFirst} rowsKey={keyOf(of)}
            onOpen={({ person }) => open(person.id)} {...(kept !== null && { scroll: kept.scroll })}
          />
        ))}
        {failed && page === null && <p className="empty">{it.common.failed}</p>}
        {picked !== null && page !== null && confirm({ row: picked, road: page.road, among: of?.among ?? among, close: onClose, cancel: () => setPicked(null) })}
      </div>
    </div>,
    document.body,
  )}</WholeWindow>;
}

/** The bar that says it is under the window. */
function TimeNow() {
  const dateIso = useStore((s) => s.header?.dateIso), isStill = useStore((s) => s.speed === 0);
  return dateIso === undefined ? null : <span className="quiet num search-time" data-testid="search-time">{fill(isStill ? t.time.still : t.time.runs, { date: fmtDate(dateIso) })}</span>;
}

function Opinion({ value, isUntold }: { value: number | null; isUntold: boolean }) {
  return value === null ? <span className="quiet" title={isUntold ? t.notTold : t.unknown}>{it.common.none}</span> : <strong className={`num ${value > 0 ? 'opinion-for' : value < 0 ? 'opinion-against' : 'opinion-even'}`}>{signed(value)}</strong>;
}

type Words = ReturnType<typeof wordsFor>;
function countText({ total, coming }: SoughtPage, onlyComing: boolean, { count: c }: Words): string {
  const words = { total: fmtNumber(total), n: fmtNumber(coming) };
  if (onlyComing) return coming === 1 ? c.one : fill(c.coming, words);
  if (total === 1) return coming === 1 ? c.single.yes : c.single.no;
  return fill(coming === 0 ? c.allNone : coming === 1 ? c.allOne : c.all, words);
}

function emptyText({ among, name, onlyComing }: SoughtQuery, { empty, where, notNow }: Words): string {
  if (name !== '') return onlyComing ? empty.nameComing : fill(empty.name, { where: where[among] });
  return onlyComing ? empty[among] : among === 'known' ? empty.nobody : notNow;
}
