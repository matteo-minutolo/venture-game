import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef, useState } from 'react';
import { HOUSE_NEWS, PUBLIC_NEWS } from '../../engine/types';
import type { NewsKind } from '../../engine/types';
import type { HousesView, NewsView, PublicLifeView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { publicPage } from '../../i18n/publicPage';
import { Link } from '../components/Link';
import { NewsLine } from '../components/NewsLine';
import { Segmented } from '../components/Segmented';
import { NewsAction } from '../components/publicLife/CompanySaid';
import { NewsTag } from '../components/Tags';
import { useHasPublicLife } from '../reach';
import { useStore } from '../store';
import type { NewsGroup } from '../store';
import { useKeptScroll } from '../useKeptScroll';
import { useSimQuery, useSimRows } from '../useSimQuery';
import type { Rows } from '../useSimQuery';

const ROW_HEIGHT = 36;

/** All kinds if empty. */
const KINDS: Record<NewsGroup, NewsKind[]> = {
  all: [],
  births: ['founded'],
  capital: ['roundOpened', 'roundClosed', 'roundFailed'],
  deals: ['acquired'],
  exchange: ['ipo', 'dividend'],
  growth: ['doubled'],
  sectors: ['sectorPhase'],
  ends: ['bankrupt', 'liquidated'],
  houses: [...HOUSE_NEWS],
  public: [...PUBLIC_NEWS],
};

const GROUPS = (Object.entries(it.news.groups) as [NewsGroup, string][]).map(([value, label]) => ({
  value,
  label,
}));

interface ListProps {
  total: number;
  at: Rows<NewsView>['at'];
  group: NewsGroup;
  onScrollTo(first: number): void;
}

/**
 * Many news share a day, so the day of the first one in view stays written above
 * the list; further down it is written wherever it changes.
 */
function NewsList({ total, at, group, onScrollTo }: ListProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const kept = useStore((s) => s.news.scroll);
  const setNews = useStore((s) => s.setNews);
  const initialOffset = useKeptScroll(scroller, group, kept, (scroll) => setNews({ scroll }));
  const virtual = useVirtualizer({
    count: total,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    initialOffset,
    overscan: 8,
  });
  // In this order: the first call brings the range up to date.
  const items = virtual.getVirtualItems();
  const first = virtual.range?.startIndex ?? 0;
  useEffect(() => onScrollTo(first), [first, onScrollTo]);

  const day = at(first)?.dateIso;
  return (
    <>
      <p className="news-day num" data-testid="news-day">
        {day === undefined ? '' : fmtDate(day)}
      </p>
      <div className="table-scroll" ref={scroller} tabIndex={0} role="group" aria-label={it.news.title}>
        <ul className="news-list" style={{ height: virtual.getTotalSize() }}>
          {items.map(({ index, start }) => {
            const news = at(index);
            const newDay = index !== first && at(index - 1)?.dateIso !== news?.dateIso;
            return (
              <li key={index} style={{ transform: `translateY(${start}px)` }}>
                {news !== undefined && (
                  <div className="news-item" data-testid="news-item">
                    <span className="news-date num">{newDay && fmtDate(news.dateIso)}</span>
                    <NewsTag kind={news.kind} />
                    <NewsLine news={news} isBrief />
                    <NewsAction news={news} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

/** Where only of who is played is anything told, as in a game begun before, nothing will ever come to who stays private: they are not told to wait for it. */
function NothingPublic() {
  const life = useSimQuery<PublicLifeView | null>('publicLife').answer?.value;
  if (life == null) return null;
  return life.isAdded === true && life.presence === 'reserved'
    ? <p className="empty">{publicPage.noNews} <Link to="publicLife">{publicPage.noNewsGo}</Link></p> : <p className="empty">{it.news.empty}</p>;
}

export function NewsScreen() {
  const group = useStore((s) => s.news.group);
  const setNews = useStore((s) => s.setNews);
  const [first, setFirst] = useState(0);
  const { total, at, failed } = useSimRows<NewsView>('news', [], [false, KINDS[group]], first);
  // In a game begun before the great families, or before public life, there is nothing to choose.
  const hasHouses = useSimQuery<HousesView>('houses', 'worth', 0, 0).answer?.value?.areThereOthers === true, hasPublicLife = useHasPublicLife();

  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{it.news.title}</h1>
        {total !== null && (
          <p className="count num">
            {total === 1 ? it.news.countOne : fill(it.news.count, { n: fmtNumber(total) })}
          </p>
        )}
      </header>
      <div className="filters">
        <Segmented
          label={it.news.filter}
          options={GROUPS.filter(({ value }) => (value !== 'houses' || hasHouses) && (value !== 'public' || hasPublicLife))}
          value={group}
          onChange={(chosen) => setNews({ group: chosen })}
        />
      </div>
      {total === 0 && (group === 'public' ? <NothingPublic /> : <p className="empty">{it.news.empty}</p>)}
      {total !== null && total > 0 && (
        <NewsList total={total} at={at} group={group} onScrollTo={setFirst} />
      )}
      {failed && total === null && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
