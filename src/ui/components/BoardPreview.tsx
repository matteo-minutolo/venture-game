/** A board before and after a deal on the shares of its company: shown before the deal is confirmed. */
import { useEffect } from 'react';
import type { BoardSketch, Id, SeatSketch } from '../../engine/types';
import type { BoardPreviewChange, BoardPreviewView } from '../../engine/viewTypes';
import { fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useSimQuery } from '../useSimQuery';

const t = it.boardPreview;
const g = it.governance;

/** A part as a percentage without needless decimals: 20%, 12,5%. */
export function partOf(part: number): string {
  return `${String(Math.round(part * 1000) / 10).replace('.', ',')}%`;
}

/** What a seat of the row is, in a word, for who points at it. */
function seatWord({ kind, bloc, mine }: SeatSketch): string {
  if (kind === 'vacant') return t.seat.vacant;
  return mine ? `${t.seat[bloc]}, ${t.seat.mine}` : t.seat[bloc];
}

/** One board: a seat for each square, then how they are shared out and who has more than half of them. */
function Sketch({ title, board }: { title: string; board: BoardSketch | null }) {
  if (board === null) {
    return (
      <div className="sketch">
        <h4>{title}</h4>
        <p className="quiet">{t.none}</p>
      </div>
    );
  }
  const { blocs, seats, mine } = board;
  const words = { f: fmtNumber(blocs.founders), i: fmtNumber(blocs.investors), n: fmtNumber(blocs.independent) };
  return (
    <div className="sketch">
      <h4>{title}</h4>
      {/* The words below say the same. */}
      <p className="sketch-seats" aria-hidden="true">
        {seats.map((seat, i) => (
          <i
            key={i}
            className={`seat-${seat.kind === 'vacant' ? 'vacant' : seat.bloc}${seat.mine ? ' mine' : ''}`}
            title={seatWord(seat)}
          />
        ))}
      </p>
      <p>{fill(g.blocs, words)}</p>
      {blocs.vacant > 0 && <p>{blocs.vacant === 1 ? g.vacantOne : fill(g.vacant, { n: fmtNumber(blocs.vacant) })}</p>}
      <p className="sketch-majority">{fill(g.majority, { who: g.majorityWho[blocs.majority] })}</p>
      <p className="sketch-mine num">{fill(t.mine, { n: fmtNumber(mine) })}</p>
    </div>
  );
}

interface Props {
  preview: BoardPreviewView;
  /** True for a round: the seat comes only if the subscription is taken whole and nobody takes more. */
  conditional: boolean;
  /** The part of a company that gives a seat. */
  stakePerSeat: number;
}

/**
 * The board as it is and as it would be. To a director it also says what waits for the
 * vote their board is holding and what goes at once; to anybody else, who is not told
 * whether that board votes, that the change may have to wait for one.
 */
export function BoardPreview({ preview, conditional, stakePerSeat }: Props) {
  const { before, after, afterVote, atOnce, limits } = preview;
  // What goes at once may be all that changes: it is then shown once.
  const isAllAtOnce = atOnce !== null && JSON.stringify(atOnce) === JSON.stringify(after);
  return (
    <section className="board-preview" data-testid="board-preview" aria-label={t.title}>
      <div className="sketches">
        <Sketch title={t.before} board={before} />
        {atOnce !== null && <Sketch title={t.atOnce} board={atOnce} />}
        {!isAllAtOnce && <Sketch title={afterVote === true ? t.afterVoteHead : t.after} board={after} />}
      </div>
      {conditional && <p>{t.conditional}</p>}
      {limits !== null && <p className="board-limits">{t.limits[limits]}</p>}
      {atOnce !== null && <p>{t.atOnceLost}</p>}
      {afterVote === true && !isAllAtOnce && <p>{t.afterVote}</p>}
      {afterVote === null && <p>{t.ifVoting}</p>}
      <p className="quiet">{fill(t.perSeat, { part: partOf(stakePerSeat) })}</p>
    </section>
  );
}

interface DealProps {
  companyId: Id;
  /** The deal as it stands in the fields; null while they do not add up to one. */
  change: BoardPreviewChange | null;
  conditional?: boolean;
  stakePerSeat: number;
  /** Shown even if the board stays as it is: for who has asked for a seat and would not get it. */
  always?: boolean;
  /** Told whether the answer about this very deal has come. */
  onReady?(ready: boolean): void;
}

/** Asks how that deal would change the board, and shows it if it would. */
function Asked({ companyId, change, conditional = false, stakePerSeat, always = false, onReady }: DealProps & { change: BoardPreviewChange }) {
  const { answer, failed } = useSimQuery<BoardPreviewView | null>('boardPreview', companyId, change);
  // While the fields change, the answer may still be about the deal before.
  const isCurrent = answer !== null && JSON.stringify(answer.args) === JSON.stringify([companyId, change]);
  // A question that got no answer must not keep the deal from being made: the board is then simply not shown.
  const isReady = isCurrent || failed;
  useEffect(() => {
    onReady?.(isReady);
    return () => onReady?.(true);
  }, [isReady, onReady]);
  const preview = isCurrent ? (answer.value ?? null) : null;
  if (preview === null || !(preview.changed || always)) return null;
  return <BoardPreview preview={preview} conditional={conditional} stakePerSeat={stakePerSeat} />;
}

/** The board before and after the deal in the fields, where the deal would change it; nothing is asked without a deal. */
export function DealBoardPreview(props: DealProps) {
  const { change } = props;
  return change === null ? null : <Asked {...props} change={change} />;
}
