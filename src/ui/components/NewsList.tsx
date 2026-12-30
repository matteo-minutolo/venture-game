import type { NewsView } from '../../engine/viewTypes';
import { fmtDate } from '../../i18n/format';
import { NewsLine } from './NewsLine';
import { NewsAction } from './publicLife/CompanySaid';
import { NewsTag } from './Tags';

/** A few news inside a page, each with its day. */
export function NewsList({ news, empty }: { news: NewsView[]; empty: string }) {
  if (news.length === 0) return <p className="quiet">{empty}</p>;
  return (
    <ul className="company-news">
      {news.map((n) => (
        <li key={n.id} className="news-item">
          <span className="news-date num">{fmtDate(n.dateIso)}</span>
          <NewsTag kind={n.kind} />
          <NewsLine news={n} />
          <NewsAction news={n} />
        </li>
      ))}
    </ul>
  );
}
