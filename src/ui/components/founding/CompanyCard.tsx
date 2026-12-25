import type { FoundingSector, FoundingView, LeaderView } from '../../../engine/viewTypes';
import { fmtMoney } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import type { LayeredLogo } from '../../../logos/v2/model';
import { Fact } from '../Panel';
import { SectorTag, StageTag } from '../Tags';
import { fmtPermille, lastsText, mineOf, netOf, poolOf } from './draft';
import type { Draft, MoneyMonths } from './draft';
import type { LogoKit } from './useLogoKit';

const t = founding.card;
const SIDE = 148;

interface Props {
  view: FoundingView;
  draft: Draft;
  sector: FoundingSector | null;
  leader: LeaderView | null;
  /** That the money lasts. */
  months: MoneyMonths;
  logo: LayeredLogo | null;
  kit: LogoKit | null;
}

/** The company as its page will show it, filled in as it is decided. */
export function CompanyCard({ view, draft, sector, leader, months, logo, kit }: Props) {
  const name = draft.name.trim();
  const { capital, lead } = draft;
  const isLed = lead === 'me' || leader !== null;
  const toChoose = <span className="quiet">{t.toChoose}</span>;
  const pool = poolOf(draft, view);
  const parts = [
    { key: 'mine', label: t.mine, permille: mineOf(draft, view, leader) },
    ...(leader === null ? [] : [{ key: 'leader', label: leader.person.name, permille: leader.sharesPermille }]),
    ...(pool === 0 ? [] : [{ key: 'pool', label: t.pool, permille: pool }]),
  ];
  const lasts = months === null ? t.waiting : months === 'unknown' ? t.unknown : lastsText(months);
  return (
    <aside className="found-company" aria-label={t.label}>
      <div className="found-face">
        {/* A key of its own for each, so that a new one comes into view. */}
        {logo !== null && kit !== null ? <span key={JSON.stringify(logo)}><kit.LayeredMark logo={logo} size={SIDE} /></span> : <i aria-hidden="true" />}
      </div>
      <p className={name === '' ? 'found-title quiet' : 'found-title'}>{name === '' ? t.noName : name}</p>
      <p className="found-tags">
        {sector === null ? <span className="quiet">{t.noSector}</span> : <SectorTag sectorId={sector.id} />}
        <StageTag stage="idea" />
      </p>
      <dl className="pairs">
        <Fact label={t.leader}>{lead === 'me' ? t.me : leader?.person.name ?? toChoose}</Fact>
        <Fact label={t.cash}>{capital === null ? toChoose : <span className="num">{fmtMoney(netOf(capital, view))}</span>}</Fact>
        <Fact label={t.lasts}>
          {/* It depends on the pay of who leads it. */}
          {capital === null || !isLed ? toChoose : <span className="num">{lasts}</span>}
        </Fact>
      </dl>
      {draft.reached >= 2 && isLed && (
        <div className="found-whose">
          <h3>{t.whose}</h3>
          <div className="found-parts" aria-hidden="true">
            {parts.map(({ key, permille }) => <i key={key} className={`part-${key}`} style={{ flexGrow: permille }} />)}
          </div>
          <dl className="pairs">
            {parts.map(({ key, label, permille }) => (
              <div key={key} className="fact">
                <dt><i className={`part-${key}`} aria-hidden="true" />{label}</dt>
                <dd className="num">{fmtPermille(permille)}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </aside>
  );
}
