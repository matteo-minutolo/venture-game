/** The page «Gruppo»: who has what and who decides for it, from the player down to the companies that work. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isHoldingId } from '../../engine/holdingIds';
import type { Id } from '../../engine/types';
import type { GroupView, HoldingTermsView, PortfolioRow } from '../../engine/viewTypes';
import { fmtExactMoney, fmtNumber } from '../../i18n/format';
import { groupPage as t } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { focusOnMap } from '../components/group/focusOnMap';
import { useChangeDialog } from '../components/group/ChangeDialog';
import { FirstHolding } from '../components/group/FirstHolding';
import { columnsOf, joinGroups } from '../components/group/groupLayout';
import { GroupMap, idOfKey } from '../components/group/GroupMap';
import type { Move } from '../components/group/GroupMap';
import { GroupTable } from '../components/group/GroupTable';
import { KnotDetail } from '../components/group/KnotDetail';
import { aboutMoney, LENSES, middleOf, partText } from '../components/group/knots';
import type { Lens } from '../components/group/knots';
import '../components/group/group.css';
import { WhyHolding } from '../components/group/WhyHolding';
import { Link } from '../components/Link';
import { Segmented } from '../components/Segmented';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';

type How = 'map' | 'list';
const HOWS = (['map', 'list'] as const).map((value) => ({ value, label: t.views[value] }));
const LENS_OPTIONS = LENSES.map((value) => ({ value, label: t.lens[value] }));
/** The detail stands beside the map while each column keeps at least this much; else below it. */
const SIDE = { width: 330, gap: 24, column: 290 };
const NONE: ReadonlySet<Id> = new Set();

/** A group to look at: all of the player's together, or one of somebody else. */
interface Shown { key: string; label: string; view: Pick<GroupView, 'nodes' | 'links'>; roots: Id[]; voice: GroupView['voice']; meId: Id | null; isMine: boolean }

function shownOf(groups: readonly GroupView[]): Shown[] {
  const isMine = ({ voice, meId }: GroupView) => voice !== null && voice.id === meId;
  const mine = groups.filter(isMine), others = groups.filter((one) => !isMine(one));
  const first = mine[0];
  return [
    ...(first === undefined ? [] : [{ key: 'mine', label: t.tabs.mine, view: joinGroups(mine), roots: mine.map(({ rootId }) => rootId), voice: first.voice, meId: first.meId, isMine: true }]),
    ...others.map((one) => ({
      key: String(one.rootId), view: one, roots: [one.rootId], voice: one.voice, meId: one.meId, isMine: false,
      label: one.voice === null ? fill(t.tabs.nobody, { name: one.nodes[0]!.name }) : fill(t.tabs.of, { name: one.voice.name }),
    })),
  ];
}

/** What there is of theirs in it, and what they decide for with it. */
function sumText({ view, roots, voice, isMine }: Shown): string {
  const s = t.sum, name = voice?.name ?? '';
  const tops = view.nodes.filter(({ id }) => roots.includes(id)), works = view.nodes.filter(({ isHolding }) => !isHolding);
  const mine = tops.reduce((sum, { through, value, mine: part }) => sum + part * middleOf(through ?? value), 0);
  const all = works.filter((one) => one.isMine).reduce((sum, { value }) => sum + middleOf(value), 0);
  const words = { mine: aboutMoney(mine), all: aboutMoney(all), name };
  if (!isMine) return fill(mine > 0 ? (voice === null ? s.guestNobody : s.guest) : voice === null ? s.strangerNobody : s.stranger, words);
  if (works.length === 0) return fill(s.empty, words);
  return fill(all > mine * 1.1 ? s.lever : s.whole, words);
}

/** How many there are, and what it costs to have them so. */
function sizeText({ view: { nodes }, isMine }: Shown): string {
  const s = t.sum, holdings = nodes.filter(({ isHolding }) => isHolding), n = nodes.length - holdings.length;
  const cost = isMine ? holdings.reduce((sum, { costY }) => sum + (costY ?? 0), 0) : 0;
  return fill(cost > 0 ? s.cost : s.size, {
    cost: fmtExactMoney(cost), holdings: holdings.length === 1 ? s.holdingsOne : fill(s.holdings, { n: fmtNumber(holdings.length) }),
    companies: n === 0 ? s.companiesNone : n === 1 ? s.companiesOne : fill(s.companies, { n: fmtNumber(n) }),
  });
}

/** The width of what it is put on, as it changes. */
function useRoom() {
  const [room, setRoom] = useState(1048);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const look = () => setRoom(box.current?.clientWidth || 1048);
    look();
    window.addEventListener('resize', look);
    return () => window.removeEventListener('resize', look);
  }, []);
  return { room, box };
}

const LOOSE_MOST = 5;
/** What the player has in person, out of any holding: the first of these, and what there is to be done about it. */
function Loose({ rows, why, onMove }: { rows: PortfolioRow[]; /** Of those that may not go in one today. */ why: ReadonlyMap<Id, string>; onMove(row: PortfolioRow): void }) {
  return (
    <>
      <h3>{t.map.loose}</h3>
      <ul>
        {rows.slice(0, LOOSE_MOST).map((row) => (
          <li key={row.companyId}>
            <Link to="company" params={{ companyId: row.companyId }}>{row.name}</Link><span className="num">{partText(row.stake)}</span>
            {why.has(row.companyId) ? <span className="quiet" title={why.get(row.companyId)}>{t.map.notYet}</span>
              : <button type="button" className="plain" aria-label={fill(t.map.putOne, { name: row.name })} onClick={() => onMove(row)}>{t.map.putIn}</button>}
          </li>
        ))}
      </ul>
      {rows.length > LOOSE_MOST && <Link to="portfolio">{t.map.looseMore}</Link>}
    </>
  );
}

/** The holding that has just been founded, for as long as its birth is on show. */
function useBorn(): Id | null {
  const [born] = useState(() => { const id = useStore.getState().justFounded; return id !== null && isHoldingId(id) ? id : null; });
  // The button that founded it has gone, and the keyboard with it: on to what was born.
  useEffect(() => { if (born !== null) { useStore.setState({ justFounded: null }); focusOnMap(); } }, [born]);
  return born;
}

function OneGroup({ shown, how, at, loose, why }: { shown: Shown; how: How; at: Id | undefined; loose: PortfolioRow[]; why: ReadonlyMap<Id, string> }) {
  const go = useStore((s) => s.go);
  const [lens, setLens] = useState<Lens>('mine');
  const { view, roots, meId } = shown;
  const [here, setHere] = useState<string | null>(null);
  const { room, box } = useRoom();
  const chosen = view.nodes.find(({ id }) => id === (here === null ? at ?? roots[0] : idOfKey(here))) ?? view.nodes.find(({ id }) => id === roots[0]);
  const columns = useMemo(() => columnsOf(roots, view, NONE), [roots, view]);
  const isBeside = room - SIDE.width - SIDE.gap >= columns * SIDE.column;
  const forMap = isBeside ? room - SIDE.width - SIDE.gap : room;
  const onOpen = useCallback((companyId: Id) => go('company', { companyId }), [go]);
  const born = useBorn(), bornName = view.nodes.find(({ id }) => id === born)?.name;
  const bornUnder = view.links.filter(({ companyId }) => companyId === born).map(({ ownerId }) => view.nodes.find(({ id }) => id === ownerId)?.name)[0];
  const { open, dialog } = useChangeDialog();
  const nameOf = useCallback((id: Id) => view.nodes.find((node) => node.id === id)?.name ?? '', [view]);
  const onMove = useCallback(({ companyId, fromId, toId }: Move) => open({ kind: 'move', companyId, name: nameOf(companyId), fromId, fromName: nameOf(fromId), toId }), [open, nameOf]);
  /** Out of whose hands what is looked at would go: of who has it in the line that is looked at, if the player decides there. */
  const owner = useMemo(() => {
    const over = view.links.filter(({ companyId }) => companyId === chosen?.id).map(({ ownerId }) => view.nodes.find(({ id }) => id === ownerId)!).filter(({ isMine, isHolding }) => isMine && isHolding);
    const [kind, first] = (here ?? '').split('-');
    return (kind === 'l' ? over.find(({ id }) => id === Number(first)) : undefined) ?? over[0];
  }, [view, chosen, here]);
  const start = useMemo(() => {
    if (here !== null || at === undefined) return here;
    const link = view.links.find(({ companyId }) => companyId === at);
    return view.nodes.some(({ id, isHolding }) => id === at && isHolding) ? `b-${at}` : link === undefined ? null : `l-${link.ownerId}-${at}`;
  }, [here, at, view]);
  const isTight = (forMap - (columns - 1) * 22) / columns < 262;
  return (
    <>
      <div className="group-bar">
        {bornName === undefined ? <p className="group-sum">{sumText(shown)}</p> : <p className="group-sum born">{bornUnder !== undefined ? fill(t.sum.bornUnder, { name: bornName, over: bornUnder }) : fill(view.links.some(({ ownerId }) => ownerId === born) ? t.sum.born : t.sum.bornEmpty, { name: bornName })}</p>}
        {how === 'map' && isTight && <Segmented<Lens> label={t.lens.label} options={LENS_OPTIONS} value={lens} onChange={setLens} />}
      </div>
      <div ref={box} className="group-room" />
      {how === 'list' ? <GroupTable view={view} onOpen={onOpen} /> : (
        <div className={isBeside ? 'group-body beside' : 'group-body'}>
          <GroupMap
            roots={roots} view={view} meId={meId} lens={lens} room={forMap} here={start} onHere={setHere} onOpen={onOpen} bornId={born} onMove={shown.isMine ? onMove : undefined}
            loose={shown.isMine && loose.length > 0 ? { height: 56 + 24 * Math.min(LOOSE_MOST, loose.length), content: <Loose rows={loose} why={why} onMove={({ companyId, name }) => open({ kind: 'move', companyId, name, fromId: null, fromName: '' })} /> } : null}
          />
          {chosen !== undefined && <KnotDetail view={view} node={chosen} meId={chosen.mine > 0 ? meId : null} isBeside={isBeside}>
            {shown.isMine && owner !== undefined && <button type="button" className="control" onClick={() => open({ kind: 'move', companyId: chosen.id, name: chosen.name, fromId: owner.id, fromName: owner.name })}>{t.knot.move}</button>}
            {shown.isMine && roots.includes(chosen.id) && roots.length > 1 && <button type="button" className="control" onClick={() => open({ kind: 'move', companyId: chosen.id, name: chosen.name, fromId: null, fromName: '' })}>{t.knot.move}</button>}
          </KnotDetail>}
          {dialog}
        </div>
      )}
    </>
  );
}

/** `at`: the company to look at; without one, the player's own group. */
export function Group({ at }: { at?: Id | undefined }) {
  const { answer, failed } = useSimQuery<GroupView[]>('groups');
  const own = useMemo(() => shownOf(answer?.value ?? []), [answer]);
  const isOwn = at === undefined || own.some(({ view }) => view.nodes.some(({ id }) => id === at));
  const other = useSimQuery<GroupView | null>('group', at ?? 0);
  const foreign = at !== undefined && other.answer?.args[0] === at ? other.answer.value : null;
  const all = isOwn || foreign === null ? own : [...own, ...shownOf([foreign])];
  const [how, setHow] = useState<How>('map');
  const [tab, setTab] = useState<string | null>(null), [isWhy, setWhy] = useState(false);
  const shown = all.find(({ key }) => key === tab) ?? all.find(({ view }) => view.nodes.some(({ id }) => id === at)) ?? all[0];
  const portfolio = useSimQuery<PortfolioRow[]>('portfolio').answer?.value ?? [];
  const terms = useSimQuery<HoldingTermsView | null>('holdingTerms').answer?.value ?? null;
  const inGroups = new Set(all.flatMap(({ view }) => view.nodes.map(({ id }) => id)));
  const loose = portfolio.filter(({ companyId }) => !inGroups.has(companyId));
  const why = useMemo(() => new Map((terms?.companies ?? []).flatMap(({ companyId, block }) => (block === null ? [] : [[companyId, it.errors[block]] as const]))), [terms]);
  const isKnown = answer !== null && (isOwn || other.answer !== null);
  return (
    <section className="screen group-screen">
      <header className="screen-head">
        <h1>{t.title}</h1>
        {all.length > 1 && <Segmented label={t.tabs.label} options={all.map(({ key, label }) => ({ value: key, label }))} value={shown?.key ?? ''} onChange={setTab} />}
        {shown !== undefined && <p className="count num">{sizeText(shown)}</p>}
        {shown !== undefined && terms !== null && <button type="button" className="plain" aria-expanded={isWhy} onClick={() => setWhy(!isWhy)}>{isWhy ? t.whyHide : t.whyHave}</button>}
        {shown !== undefined && <Segmented<How> label={t.views.label} options={HOWS} value={how} onChange={setHow} />}
        {all.length > 0 && terms !== null && <Link to="foundHolding" className="control found-link">{t.create}</Link>}
      </header>
      {isWhy && isKnown && shown !== undefined && terms !== null && (
        <section className="why-have" aria-label={t.whyHave}><WhyHolding terms={terms} companies={shown.isMine ? shown.view.nodes.filter(({ isHolding }) => !isHolding).length : 0} /></section>
      )}
      {isKnown && shown !== undefined && <OneGroup key={shown.key} shown={shown} how={how} at={at} loose={loose} why={why} />}

      {isKnown && shown === undefined && (terms === null ? <p className="empty">{t.failed}</p> : <FirstHolding terms={terms} rows={loose} />)}
      {!isKnown && failed && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
