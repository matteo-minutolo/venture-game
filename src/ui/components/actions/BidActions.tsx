/** An investor has bid for shares of the player: they sell all those asked for, or fewer, or say no. */
import { useState } from 'react';
import type { BidView, RulesView } from '../../../engine/viewTypes';
import { fmtExactMoney, fmtNumber, fmtShares } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { saleOutcome } from '../../deals';
import { useStore } from '../../store';
import { AmountInput } from '../AmountInput';
import { Dialog, ProposalButton } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { rateText } from './ActionForm';

const t = it.deals.bid;
const a = it.action;

function refusal(b: BidView): Proposal {
  const words = {
    name: b.buyerName, company: b.companyName, shares: fmtShares(b.shares),
    total: fmtExactMoney(b.shares * b.pricePerShare),
  };
  return {
    title: fill(t.refuseTitle, words),
    text: fill(t.refuseText, words),
    facts: [],
    command: { c: 'refuseBid', bidId: b.id },
    refusals: { notFound: t.gone },
    done: t.doneRefuse,
  };
}

/** Asks how many shares to sell, all those that can go by default, and says what the sale brings. */
function AcceptDialog({ bid, rules, onClose }: { bid: BidView; rules: RulesView; onClose(): void }) {
  const run = useStore((s) => s.run);
  const tellDone = useStore((s) => s.tellDone);
  const [shares, setShares] = useState<number | null>(bid.free > 0 ? bid.free : null);
  const words = {
    name: bid.buyerName, company: bid.companyName, shares: fmtShares(bid.shares),
    price: fmtExactMoney(bid.pricePerShare), free: fmtNumber(bid.free),
  };
  // Nothing is sold of nothing: the shares may have gone while the list was open.
  const sold = Math.min(shares ?? 0, bid.held);
  const proceeds = sold * bid.pricePerShare;
  const position = { cost: bid.cost, shares: Math.max(1, bid.held), lossCarry: bid.lossCarry };
  const { gain, tax } = saleOutcome(position, sold, proceeds, rules.taxRate);
  const act = async () => {
    if (shares === null) return it.errors.invalidShares;
    const why = await run({ c: 'acceptBid', bidId: bid.id, shares });
    if (why === null) {
      tellDone({ kind: 'done', text: fill(t.done, { ...words, shares: fmtShares(shares) }) });
      return null;
    }
    const own: Partial<Record<typeof why, string>> = {
      notFound: t.gone, notAllowed: t.notNow, buyerShort: fill(t.buyerShort, words),
    };
    return own[why] ?? it.errors[why];
  };
  return (
    <Dialog
      title={fill(t.acceptTitle, words)}
      text={fill(t.acceptText, words)}
      facts={shares === null ? [] : [
        { label: t.proceeds, value: fmtExactMoney(proceeds) },
        { label: gain < 0 ? a.loss : a.gain, value: fmtExactMoney(Math.abs(gain)) },
        { label: a.tax, value: tax === 0 ? a.noTax : fmtExactMoney(tax) },
        { label: t.left, value: fmtNumber(bid.held - sold) },
      ]}
      note={fill(a.taxLaterNote, { rate: rateText(rules.taxRate) })}
      action={t.sell}
      disabled={shares === null}
      act={act}
      onDone={onClose}
      onCancel={onClose}
    >
      {bid.free > 0 && (
        <AmountInput
          label={t.shares}
          unit="shares"
          available={bid.free}
          initial={bid.free}
          tooMuch={fill(bid.free < bid.shares ? t.onlyFree : t.tooMany, words)}
          fillAll={t.all}
          echo={(n) => fmtShares(n)}
          onValid={setShares}
        />
      )}
      {bid.free < bid.shares && (
        <p className="action-note">{fill(bid.free > 0 ? t.onlyFree : t.noneFree, words)}</p>
      )}
    </Dialog>
  );
}

/** The two answers to a bid, each asking before it is given. */
export function BidActions({ bid, rules }: { bid: BidView; rules: RulesView | undefined }) {
  const [accepting, setAccepting] = useState(false);
  const words = { name: bid.buyerName, company: bid.companyName };
  return (
    <span className="bid-actions">
      <button
        type="button"
        className="control"
        aria-label={fill(t.acceptName, words)}
        disabled={rules === undefined}
        onClick={(e) => {
          // The row has its own click.
          e.stopPropagation();
          setAccepting(true);
        }}
      >
        {t.accept}
      </button>
      <ProposalButton label={t.refuse} name={fill(t.refuseName, words)} className="plain" proposal={refusal(bid)} />
      {accepting && rules !== undefined && (
        <AcceptDialog bid={bid} rules={rules} onClose={() => setAccepting(false)} />
      )}
    </span>
  );
}
