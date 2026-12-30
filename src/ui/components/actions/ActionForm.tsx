import { createContext, useContext, useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Cents, Command, Id } from '../../../engine/types';
import { fmtDate, fmtExactMoney, fmtNumber, fmtPct, withArticle } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill, it } from '../../../i18n/it';
import type { CompanyRow, CompanyView, PositionView, RulesView, SaleTaxView, ViaOption } from '../../../engine/viewTypes';
import { ConfirmDialog, ProposalButton } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { Link } from '../Link';
import { useStore } from '../../store';
import type { DealsTab } from '../../store';

/** What every kind of action starts from. */
export interface ActionProps {
  view: CompanyView;
  row: CompanyRow;
  position: PositionView;
  rules: RulesView;
  /** What to say of the operation just started, in place of its usual description. */
  fresh: string | null;
  /** Told what to say once something has been done; `started` if it now waits for an answer. */
  onDone(done: string, started?: boolean): void;
}

/** The holding whose money and shares are used, for whatever is asked under it; null for the player's own. */
export const Through = createContext<{ via: ViaOption; price: Cents | null; near: readonly Id[]; saleTax?: SaleTaxView; /** From which day the player may sell it shares of theirs again. */ backIn?: string | undefined; /** The others are asked for any new share of the company. */ asksForNew?: boolean } | null>(null);

/** What a deal comes to, where its size decides whether the others in the holding are asked. */
function sizeOf(command: Command, price: Cents | null): Cents {
  switch (command.c) {
    case 'subscribeRound': return command.amount;
    case 'tradeListed': return command.shares * (price ?? 0);
    case 'offerBuyPrivate':
    case 'listForSale': return command.shares * command.pricePerShare;
    default: return 0;
  }
}

/** The same proposal, done with the money of the holding: whose cash it says it is, and whether the others in it must agree. */
export function useThrough(proposal: Proposal): Proposal {
  const through = useContext(Through);
  if (through === null) return proposal;
  const { via: { holdingId, name, boardFrom }, price, near, backIn, asksForNew = false } = through, { command, facts, note, board, done } = proposal;
  // What is called off is known by its own number, but for what was put in a round.
  const command2 = command.c === 'cancelOffer' || command.c === 'cancelListing' ? command : { ...command, via: holdingId } as Command;
  const isAsked = boardFrom !== null && (sizeOf(command, price) > boardFrom || (command.c === 'offerBuyPrivate' && near.includes(command.sellerId)) || (command.c === 'subscribeRound' && asksForNew));
  const words = { name, amount: boardFrom === null ? '' : fmtExactMoney(boardFrom) };
  const { title, text } = proposal, refusals = backIn === undefined ? proposal.refusals : { ...proposal.refusals, dealtLately: fill(groupPage.via.back, { ...words, date: fmtDate(backIn) }) }, isQuiet = isAsked || proposal.quiet === true;
  return {
    title, text, ...(refusals !== undefined && { refusals }), ...(isQuiet && { quiet: true }), command: command2, facts: facts.map((one) => (one.label === it.action.cashAfter ? { ...one, label: fill(groupPage.via.leftAfter, words) } : one)),
    ...((note !== undefined || isAsked) && { note: [note, isAsked && fill(groupPage.via.toAsk, words)].filter(Boolean).join(' ') }),
    // Of what the holding sells the player may have none themself.
    ...(board !== undefined && board.change.sharesDelta >= 0 && { board }),
    done: !isAsked ? done : fill(command.c === 'subscribeRound' ? groupPage.via.askedRound : groupPage.via.asked, words),
  };
}

/** An operation under way here: the latest, with a link to the list of the others so that the form stays in view. */
export function Pending({ text, more, fresh, others, tab, proposal, isHeld = false, onDone }: {
  text: string;
  /** Under it. */
  more?: ReactNode;
  fresh: string | null;
  others: number;
  /** Where the others are listed. */
  tab: DealsTab;
  proposal: Proposal;
  /** It cannot be taken back now: the block shown under it says why. */
  isHeld?: boolean;
  onDone(done: string): void;
}) {
  const setDealsTab = useStore((s) => s.setDealsTab);
  const through = useThrough(proposal);
  const { otherOne, otherMany } = it.action;
  return (
    <div className={fresh === null ? 'pending-item' : 'pending-item fresh'}>
      <p role={fresh === null ? undefined : 'status'}>{fresh ?? text}</p>
      {more}
      <div>
        <ProposalButton label={it.common.withdraw} className="plain" disabled={isHeld} proposal={through} onDone={onDone} />
        {others > 0 && (
          <Link to="deals" onFollow={() => setDealsTab(tab)}>
            {others === 1 ? otherOne : fill(otherMany, { n: fmtNumber(others) })}
          </Link>
        )}
      </div>
    </div>
  );
}

export function rateText(taxRate: number): string {
  return Number.isInteger(Math.round(taxRate * 1e6) / 1e4) ? `${fmtNumber(taxRate * 100)}%` : fmtPct(taxRate);
}

/** The same with its article: «il 26%», «l’1,2%». */
export const theRate = (taxRate: number): string => withArticle(rateText(taxRate));

/** What is said of the tax beside a sale: of the player's own shares `usual`; of those of a holding also why it is so much, and from which day it would be less. */
export function useTaxNote(): (usual: string, taxRate: number, company: string) => string {
  const through = useContext(Through);
  return (usual, taxRate, company) => [fill(usual, { rate: theRate(taxRate) }), through?.saleTax !== undefined && saleTaxText(through.saleTax, { name: through.via.name, company })].filter(Boolean).join(' ');
}

/** The same by itself, above the fields, for who sells the shares of a holding: the day it changes is worth knowing before a price is written. */
export function useWhyTax(company: string): ReactNode {
  const through = useContext(Through);
  return through?.saleTax === undefined ? null : <p className={`sale-tax ${through.saleTax.why}`} data-testid="sale-tax">{saleTaxText(through.saleTax, { name: through.via.name, company }, true)}</p>;
}

/** Why a holding pays that on what it gains by selling shares of that company. */
export const saleTaxText = ({ why, fromIso, low, high, leastPart }: SaleTaxView, words: { name: string; company: string }, isShort = false): string =>
  fill((isShort ? groupPage.saleTax.short : groupPage.saleTax)[why], { ...words, low: theRate(low), high: theRate(high), part: rateText(leastPart), date: fromIso === null ? '' : fmtDate(fromIso) });

function Confirm({ proposal, onCancel, onDone }: { proposal: Proposal; onCancel(): void; onDone(done: string): void }) {
  const through = useThrough(proposal);
  return <ConfirmDialog proposal={through} onCancel={onCancel} onDone={() => onDone(through.done)} />;
}

/** Fields, and a button that asks to confirm what they add up to: nothing, while they are incomplete. */
export function ActionForm({
  submit, proposal, onDone, note, children,
}: {
  submit: string;
  proposal: Proposal | null;
  onDone(done: string): void;
  /** What else there is to know. After the button, so that however long it is the button stays in view. */
  note?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const [asking, setAsking] = useState(false);
  // What was possible may stop being so while the dialog is open: back to the fields, which say why.
  if (asking && proposal === null) setAsking(false);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (proposal !== null) setAsking(true);
  };
  return (
    <form className="action-form" onSubmit={onSubmit}>
      {children}
      <button type="submit" className="primary" disabled={proposal === null} aria-describedby={note ? id : undefined}>
        {submit}
      </button>
      {note && (
        <div id={id} className="action-note">
          {note}
        </div>
      )}
      {asking && proposal !== null && <Confirm proposal={proposal} onCancel={() => setAsking(false)} onDone={onDone} />}
    </form>
  );
}
