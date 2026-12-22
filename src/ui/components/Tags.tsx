import type { NewsKind, SectorPhase, Stage, Trend } from '../../engine/types';
import type { RoundOffer } from '../../engine/viewTypes';
import { fill, it } from '../../i18n/it';

const STAGES: Stage[] = ['idea', 'seed', 'early', 'growth', 'mature', 'decline'];

/** The five steps a company climbs; one in decline has climbed them all. */
const STEPS = STAGES.length - 1;

/** `labelled` where no title above it says that it is the phase of a company. */
export function StageTag({ stage, labelled = false }: { stage: Stage; labelled?: boolean }) {
  const reached = Math.min(STEPS, STAGES.indexOf(stage) + 1);
  return (
    <span className={`stage stage-${stage}`}>
      <span className="pips" aria-hidden="true">
        {Array.from({ length: STEPS }, (_, i) => (
          <i key={i} className={i < reached ? 'on' : undefined} />
        ))}
      </span>
      <span>{labelled ? fill(it.company.stage, { stage: it.stage[stage].toLowerCase() }) : it.stage[stage]}</span>
    </span>
  );
}

export function SectorTag({ sectorId }: { sectorId: string }) {
  return (
    <span className={`sector sector-${sectorId}`}>
      <i aria-hidden="true" />
      {it.sector[sectorId] ?? sectorId}
    </span>
  );
}

/** From the bottom to the top: where the sector is in its cycle. */
const PHASE_MARKS: Record<SectorPhase, string> = {
  crisis: 'M0 4.5h9L4.5 9zM0 0h9L4.5 4.5z',
  slowdown: 'M0 2h9L4.5 8z',
  normal: 'M0 3.5h9v2H0z',
  expansion: 'M0 7h9L4.5 1z',
  boom: 'M0 4.5h9L4.5 0zM0 9h9L4.5 4.5z',
};

/** How the sector is going, in words and with a mark; `labelled` where no title above says that it is about the sector. */
export function PhaseTag({ phase, labelled = false }: { phase: SectorPhase; labelled?: boolean }) {
  return (
    <span className={`phase phase-${phase}`} data-testid="phase">
      <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
        <path d={PHASE_MARKS[phase]} />
      </svg>
      {labelled ? phaseOfSector(phase) : it.sectorPhase[phase]}
    </span>
  );
}

const phaseOfSector = (phase: SectorPhase) => fill(it.sectors.labelled, { phase: it.sectorPhase[phase].toLowerCase() });

/** The mark alone, next to the name of the sector. */
export function PhaseMark({ phase }: { phase: SectorPhase }) {
  return (
    <span className={`phase phase-${phase}`} title={phaseOfSector(phase)} data-testid="phase">
      <svg width="9" height="9" viewBox="0 0 9 9" role="img" aria-label={phaseOfSector(phase)}>
        <path d={PHASE_MARKS[phase]} />
      </svg>
    </span>
  );
}

/** Down, level, up and twice up. */
const TREND_MARKS: Record<Trend, string> = {
  shrinking: 'M0 2h9L4.5 8z',
  flat: 'M0 3.5h9v2H0z',
  growing: 'M0 7h9L4.5 1z',
  boom: 'M0 4.5h9L4.5 0zM0 9h9L4.5 4.5z',
};

/**
 * How the revenue of a company is going, in words and with a mark. `fromAccounts`
 * if the observer reads it in the accounts; otherwise it is said to be an impression.
 */
export function TrendTag({ trend, fromAccounts }: { trend: Trend; fromAccounts: boolean }) {
  return (
    <span
      className={`trend trend-${trend}`}
      title={fromAccounts ? it.trendHelp.accounts : it.trendHelp.impression}
      data-testid="trend"
    >
      <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
        <path d={TREND_MARKS[trend]} />
      </svg>
      {it.trend[trend]}
    </span>
  );
}

export function ListedTag() {
  return <span className="tag tag-listed">{it.market.listed}</span>;
}

/**
 * How a price compares with what the player thinks: words, and a mark to run the
 * eye over. A low one is good news for who buys, and bad for who sells.
 */
export function VerdictTag({ verdict, side = 'buy', help = it.market.verdictHelp }: Pick<RoundOffer, 'verdict'> & {
  /** What the player would do at that price. */
  side?: 'buy' | 'sell';
  /** What is compared with what, where it is not the price of a round. */
  help?: string;
}) {
  const tone = verdict === 'within' ? undefined : (verdict === 'below') === (side === 'buy') ? 'good' : 'poor';
  return (
    <span className={`verdict${tone === undefined ? '' : ` verdict-${tone}`}`} title={help}>
      <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
        <path d={VERDICT_MARKS[verdict]} />
      </svg>
      {it.market.verdict[verdict]}
    </span>
  );
}

/** Down, level and up. */
const VERDICT_MARKS: Record<RoundOffer['verdict'], string> = {
  below: 'M0 2h9L4.5 8z', within: 'M0 3h9v3H0z', above: 'M0 7h9L4.5 1z',
};

export function OpenRoundTag() {
  return <span className="tag tag-round">{it.market.openRound}</span>;
}

/** Good, bad or neutral for the company. */
const TONES: Partial<Record<NewsKind, 'birth' | 'good' | 'deal' | 'bad' | 'weak'>> = {
  founded: 'birth',
  roundOpened: 'good',
  roundClosed: 'good',
  roundFailed: 'weak',
  acquired: 'deal',
  ipo: 'deal',
  dividend: 'good',
  bankrupt: 'bad',
  sectorPhase: 'deal',
  liquidated: 'bad',
};

/** Shapes on a 12 by 12 grid. */
const ICONS: Partial<Record<NewsKind, string>> = {
  founded: 'M6 11V5M6 6C6 3 4 2 1.5 2 1.5 5 3.5 6 6 6zM6 7.5c0-2 1.5-3.5 4.5-3.5 0 2.5-2 3.5-4.5 3.5z',
  roundOpened: 'M6 1.5v9M1.5 6h9',
  roundClosed: 'M6 10.5V2M2.5 5.5L6 2l3.5 3.5',
  roundFailed: 'M6 1.5V10M2.5 6.5L6 10l3.5-3.5',
  acquired: 'M1.5 3H6v6h4.5M8 6.5L10.5 9 8 11.5',
  ipo: 'M1.5 10.5V7M4.5 10.5V5M7.5 10.5V3M10.5 10.5V1',
  dividend: 'M6 1.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM6 4v4',
  bankrupt: 'M2 2l8 8M10 2l-8 8',
  liquidated: 'M2 6h8',
  sectorPhase: 'M1 8c2 0 2-5 4-5s2 5 6 1',
};

export function NewsTag({ kind }: { kind: NewsKind }) {
  return (
    <span className={`news-tag tone-${TONES[kind] ?? 'neutral'}`}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d={ICONS[kind] ?? 'M6 4v4M4 6h4'} />
      </svg>
      {it.news.tag[kind]}
    </span>
  );
}
