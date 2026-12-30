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
import { fillFamily } from '../../../i18n/surnames';
import { useSimQuery } from '../../useSimQuery';
import { EstimateText } from '../EstimateText';
import { Fame } from '../Governance';
import { nameOf, yearOf } from '../estate/words';
import { PersonFace } from '../person/Portrait';
import { House, HouseAlone, ownText } from './House';
import { ageText } from './words';
import { Tree } from './Tree';
import './houses.css';

/** As many as the game gives at once. */
const MOST = 100;
const SORTS: readonly HouseSort[] = ['name', 'worth', 'prestige', 'companies'];

/** «Alleati dal 2055», for that of the player and the family. */
const tieText = ({ tie, isMine, mayAlly }: HouseRow): string => (isMine ? t.mine : tie === null ? mayAlly === true ? t.mayAlly : t.noTie : fill(t.tie[tie.kind], { year: yearOf(tie.sinceIso) }));

function Row({ row, isChosen, tab }: { row: HouseRow; isChosen: boolean; tab: Record<string, unknown> }) {
  const { name, head, prestige, worth, companies, tie, isMine, mayAlly } = row, own = ownText(row, t.ownShort);
  return (
    <button {...tab} type="button" className={`house-row${isChosen ? ' chosen' : ''}${isMine ? ' mine' : ''}`}>
      <span className="house-who">
        <PersonFace id={head.person.id} name={nameOf(head.person)} size="card" />
        <span><strong>{name}</strong><small className="quiet">{fill(t.head, { name: head.person.firstName, age: ageText(head.age) })}</small></span>
      </span>
      <span className="house-worth"><EstimateText value={{ ...worth, exact: worth.low === worth.high }} />{own !== null && <small className="quiet">{own}</small>}</span>
      <span><Fame stars={prestige} /></span>
      <span className="num house-count">{fmtNumber(companies)}</span>
      <span className={`house-tie${isMine ? ' mine' : tie === null ? mayAlly === true ? ' may' : ' quiet' : ` ${tie.kind}`}`} aria-label={!isMine && tie === null && mayAlly !== true ? t.noTieSaid : undefined}>{tieText(row)}</span>
    </button>
  );
}

/** `start`: whose page was asked for, from the card of somebody of it or from the news. */
export function Houses({ meId, start }: { meId: Id; start?: Id | undefined }) {
  const [sort, setSort] = useState<HouseSort>('worth'), [picked, setPicked] = useState<Id | null>(start ?? null), [treeOf, setTreeOf] = useState<{ headId: Id; name: string } | null>(null);
  const { answer, failed } = useSimQuery<HousesView>('houses', sort, 0, MOST), view = answer?.value ?? null, rows = view?.rows ?? [];
  // That of the player stands apart until it is a great one. It is what the page opens with, for there it is said what these families are for; and whoever is a great one no more makes room for it.
  const apart = view?.mine != null && !view.mine.isGreat ? view.mine : null, all = apart === null ? rows : [apart, ...rows];
  const chosen = all.find(({ familyId }) => familyId === picked) ?? all.find(({ isMine }) => isMine) ?? all[0];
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
        <p className="tree-of"><strong>{fillFamily(t.treeOf, { name: treeOf.name })}</strong><button type="button" className="control small" onClick={() => setTreeOf(null)}>{t.back}</button></p>
        <Tree meId={treeOf.headId === view.mine?.head.person.id ? meId : treeOf.headId} start={treeOf.headId} isAsked />
      </div>
    );
  }
  const showTree = (one: HouseRow) => setTreeOf({ headId: one.head.person.id, name: one.name });
  if (!view.areThereOthers) return <HouseAlone mine={view.mine} house={house} onTree={showTree} />;
  if (chosen === undefined) return <p className="empty">{t.noOthers}</p>;
  const onKeyDown = (e: KeyboardEvent) => {
    const at = all.indexOf(chosen), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    moved.current = true;
    setPicked(all[(to + all.length) % all.length]!.familyId);
  };
  const rowOf = (row: HouseRow) => {
    const isChosen = row === chosen;
    return <Row key={row.familyId} row={row} isChosen={isChosen} tab={{ role: 'tab', id: `${id}-${row.familyId}`, 'aria-selected': isChosen, 'aria-controls': `${id}-page`, tabIndex: isChosen ? 0 : -1, onClick: () => setPicked(row.familyId) }} />;
  };
  return (
    <div className="houses" data-testid="houses">
      <div className="houses-list">
        <div className="house-heads" role="group" aria-label={t.sortBy}>
          {SORTS.map((one) => <button key={one} type="button" className={`house-sort ${one}`} aria-pressed={sort === one} onClick={() => { setPicked(chosen.familyId); setSort(one); }} title={one === 'prestige' ? t.prestigeHelp : one === 'worth' ? t.worthHelp : undefined}>{t.sorts[one]}</button>)}
          <span className="quiet">{t.withYou}</span>
        </div>
        <div ref={list} className="house-rows" role="tablist" aria-orientation="vertical" aria-label={t.list} onKeyDown={onKeyDown}>
          {apart !== null && (
            <div className="house-apart" role="presentation">
              <p className="quiet" role="presentation">{t.rise.row}</p>
              {rowOf(apart)}
            </div>
          )}
          {rows.map(rowOf)}
          {rows.every(({ isMine }) => isMine) && <p className="quiet house-none">{t.noOthers}</p>}
        </div>
      </div>
      <div className="house-page" role="tabpanel" id={`${id}-page`} aria-labelledby={`${id}-${chosen.familyId}`}>
        {house !== null ? <House key={house.familyId} house={house} start={house.begin ?? null} onTree={showTree} onSee={(familyId) => { moved.current = true; setPicked(familyId); }} />
          : (page.failed || page.answer?.value === null) && <p className="empty">{page.failed ? t.failed : t.gone}</p>}
      </div>
    </div>
  );
}
