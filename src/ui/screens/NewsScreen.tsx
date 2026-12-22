import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef, useState } from 'react';
import type { NewsKind } from '../../engine/types';
import type { NewsView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { NewsLine } from '../components/NewsLine';
import { Segmented } from '../components/Segmented';
import { NewsTag } from '../components/Tags';
import { useSimRows } from '../useSimQuery';

const ROW_HEIGHT = 36;

type Group = keyof typeof it.news.groups;

/** All kinds if empty. */
const KINDS: Record<Group, NewsKind[]> = {
  all: [],
  births: ['founded'],
  capital: ['roundOpened', 'roundClosed', 'roundFailed'],
  deals: ['acquired'],
  exchange: ['ipo', 'dividend'],
  ends: ['bankrupt', 'liquidated'],
};

const GROUPS = (Object.entries(it.news.groups) as [Group, string][]).map(([value, label]) => ({
  value,
  label,
}));

export function NewsScreen() {
  const [group, setGroup] = useState<Group>('all');
  const scroller = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState(0);
  const rows = useSimRows<NewsView>('news', [], [false, KINDS[group]], first);
  const virtual = useVirtualizer({
    count: rows.total ?? 0,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    onChange: (v) => setFirst(v.range?.startIndex ?? 0),
  });

  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{it.news.title}</h1>
        {rows.total !== null && (
          <p className="count num">
            {rows.total === 1 ? it.news.countOne : fill(it.news.count, { n: fmtNumber(rows.total) })}
          </p>
        )}
      </header>
      <div className="filters">
        <Segmented
          label={it.news.filter}
          options={GROUPS}
          value={group}
          onChange={(g) => {
            setGroup(g);
            scroller.current?.scrollTo(0, 0);
          }}
        />
      </div>
      {rows.total === 0 && <p className="empty">{it.news.empty}</p>}
      <div className="table-scroll" ref={scroller} tabIndex={0} role="group" aria-label={it.news.title}>
        <ul className="news-list" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map(({ index, start }) => {
            const news = rows.at(index);
            const sameDay = index > 0 && rows.at(index - 1)?.dateIso === news?.dateIso;
            return (
              <li key={index} style={{ transform: `translateY(${start}px)` }}>
                {news !== undefined && (
                  <div className="news-item" data-testid="news-item">
                    <span className={sameDay ? 'news-date num same' : 'news-date num'}>
                      {fmtDate(news.dateIso)}
                    </span>
                    <NewsTag kind={news.kind} />
                    <NewsLine news={news} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
