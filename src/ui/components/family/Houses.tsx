/**
 * The great families: on the left who counts, in the order that is asked for, on the right the one that is looked at: why it counts, how it stands with that of the player and since when, what may be asked of it, who is of it,
 * what it leads. Walked with the arrows, as the portraits of the home. In a game begun before them there is that of the player alone, and it says so.
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Id } from '../../../engine/types';
import type { HouseRow, HouseSort, HousesView, HouseView } from '../../../engine/viewTypes';
import { fmtNumber } from '../../../i18n/format';
import { housesPage as t } from '../../../i18n/housesPage';
import { fill } from '../../../i18n/it';
import { useSimQuery } from '../../useSimQuery';
import { EstimateText } from '../EstimateText';
import { Fame } from '../Governance';
import { nameOf, yearOf } from '../estate/words';
import { PersonFace } from '../person/Portrait';
import { House, HouseAlone } from './House';
import { Tree } from './Tree';
import './houses.css';

/** As many as the game gives at once. */
const MOST = 100;
const SORTS: readonly HouseSort[] = ['name', 'prestige', 'worth', 'companies'];

/** «Alleati dal 2055», for that of the player and the family. */
const tieText = ({ tie, isMine }: HouseRow): string => (isMine ? t.mine : tie === null ? t.noTie : fill(t.tie[tie.kind], { year: yearOf(tie.sinceIso) }));

function Row({ row, isChosen, tab }: { row: HouseRow; isChosen: boolean; tab: Record<string, unknown> }) {
  const { name, head, prestige, worth, companies, tie, isMine } = row;
  return (
    <button {...tab} type="button" className={`house-row${isChosen ? ' chosen' : ''}${isMine ? ' mine' : ''}`}>
      <span className="house-who">
        <PersonFace id={head.person.id} name={nameOf(head.person)} size="card" />
        <span><strong>{name}</strong><small className="quiet">{fill(t.head, { name: head.person.firstName, age: fmtNumber(head.age) })}</small></span>
      </span>
      <span><Fame stars={prestige} /></span>
      <span className="house-worth"><EstimateText value={{ ...worth, exact: worth.low === worth.high }} /></span>
      <span className="num house-count">{fmtNumber(companies)}</span>
      <span className={`house-tie${isMine ? ' mine' : tie === null ? ' quiet' : ` ${tie.kind}`}`} aria-label={!isMine && tie === null ? t.noTieSaid : undefined}>{tieText(row)}</span>
    </button>
  );
}

/** `start`: whose page was asked for, from the card of somebody of it or from the news. */
export function Houses({ meId, start }: { meId: Id; start?: Id | undefined }) {
  const [sort, setSort] = useState<HouseSort>('prestige'), [picked, setPicked] = useState<Id | null>(start ?? null), [treeOf, setTreeOf] = useState<{ headId: Id; name: string } | null>(null);
  const { answer, failed } = useSimQuery<HousesView>('houses', sort, 0, MOST), view = answer?.value ?? null, rows = view?.rows ?? [];
  // The first that is not theirs, until somebody is chosen; and whoever was a great family and is one no more makes room for it.
  const chosen = rows.find(({ familyId }) => familyId === picked) ?? rows.find(({ isMine }) => !isMine) ?? rows[0];
  const page = useSimQuery<HouseView | null>('house', chosen?.familyId ?? 0), house = page.answer?.value?.familyId === chosen?.familyId ? page.answer?.value ?? null : null;
  const id = useId(), list = useRef<HTMLDivElement>(null), moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  });
  if (view === null) return failed ? <p className="empty">{t.failed}</p> : null;
  if (treeOf !== null) {
    return (
      <div className="house-tree">
        <p className="tree-of"><strong>{fill(t.treeOf, { name: treeOf.name })}</strong><button type="button" className="control small" onClick={() => setTreeOf(null)}>{t.back}</button></p>
        <Tree meId={treeOf.headId === view.mine?.head.person.id ? meId : treeOf.headId} start={treeOf.headId} />
      </div>
    );
  }
  const showTree = (one: HouseRow) => setTreeOf({ headId: one.head.person.id, name: one.name });
  if (!view.areThereOthers) return <HouseAlone mine={view.mine} house={house} onTree={showTree} />;
  if (chosen === undefined) return <p className="empty">{t.noOthers}</p>;
  const onKeyDown = (e: KeyboardEvent) => {
    const at = rows.indexOf(chosen), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    moved.current = true;
    setPicked(rows[(to + rows.length) % rows.length]!.familyId);
  };
  return (
    <div className="houses" data-testid="houses">
      <div className="houses-list">
        <div className="house-heads" role="group" aria-label={t.sortBy}>
          {SORTS.map((one) => <button key={one} type="button" className={`house-sort ${one}`} aria-pressed={sort === one} onClick={() => { setPicked(chosen.familyId); setSort(one); }} title={one === 'prestige' ? t.prestigeHelp : one === 'worth' ? t.worthHelp : undefined}>{t.sorts[one]}</button>)}
          <span className="quiet">{t.withYou}</span>
        </div>
        <div ref={list} className="house-rows" role="tablist" aria-orientation="vertical" aria-label={t.list} onKeyDown={onKeyDown}>
          {rows.map((row) => {
            const isChosen = row === chosen;
            return <Row key={row.familyId} row={row} isChosen={isChosen} tab={{ role: 'tab', id: `${id}-${row.familyId}`, 'aria-selected': isChosen, 'aria-controls': `${id}-page`, tabIndex: isChosen ? 0 : -1, onClick: () => setPicked(row.familyId) }} />;
          })}
          {rows.length === 1 && chosen.isMine && <p className="quiet">{t.noOthers}</p>}
        </div>
      </div>
      <div className="house-page" role="tabpanel" id={`${id}-page`} aria-labelledby={`${id}-${chosen.familyId}`}>
        {house !== null ? <House key={house.familyId} house={house} onTree={showTree} onSee={(familyId) => { moved.current = true; setPicked(familyId); }} />
          : (page.failed || page.answer?.value === null) && <p className="empty">{page.failed ? t.failed : t.gone}</p>}
      </div>
    </div>
  );
}
