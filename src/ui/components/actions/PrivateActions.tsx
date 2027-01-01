/** Shares of a company that is not listed change hands between people: by an offer, or by waiting for one. */
import { useState } from 'react';
import type { Cents, Id } from '../../../engine/types';
import type { CompanyView, ListingView, OfferView } from '../../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtShares, fmtStake } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import { groupPage } from '../../../i18n/groupPage';
import { fill, it } from '../../../i18n/it';
import { useRelationsCount } from '../../reach';
import { saleFigures, valuePerShare } from '../../deals';
import { AmountInput } from '../AmountInput';
import type { Proposal } from '../ConfirmDialog';
import { EstimateText } from '../EstimateText';
import { TraitSaid } from '../person/TraitSaid';
import { costFacts, dividendFact, gainFacts, lockedText } from '../SaleFacts';
import { ActionForm, Pending, useTaxNote, useWhyTax } from './ActionForm';
import type { ActionProps } from './ActionForm';
import { TradingBlock } from './TradingBlock';

const t = it.action, through = groupPage.via;

export function withdrawOffer(o: OfferView, cash: Cents): Proposal {
  const total = o.shares * o.pricePerShare;
  const amount = fmtExactMoney(total);
  return {
    title: t.withdrawOffer,
    text: fill(t.withdrawOfferText, {
      name: o.sellerName, shares: fmtShares(o.shares), company: o.companyName, amount,
    }),
    facts: [
      { label: t.backToCash, value: amount },
      { label: t.cashAfter, value: fmtExactMoney(cash + total) },
    ],
    command: { c: 'cancelOffer', offerId: o.id },
    done: fill(t.doneWithdraw, { amount }),
  };
}

export function withdrawListing(l: ListingView): Proposal {
  return {
    title: t.withdrawListing,
    text: fill(t.withdrawListingText, { shares: fmtShares(l.shares), company: l.companyName }),
    facts: [],
    command: { c: 'cancelListing', listingId: l.id },
    done: t.doneWithdrawListing,
  };
}

/** What the player thinks a share is worth, to compare a price with. */
function ShareValue({ view }: { view: CompanyView }) {
  return (
    <span className="quiet" title={t.perShareGuess}>
      <EstimateText value={valuePerShare(view)} />
    </span>
  );
}

/** In place of the fields while the shareholders decide on a sale or a listing; what is pending stays. */
function Frozen() {
  return <p className="action-note">{t.frozen}</p>;
}

/** Under this part of the least that the player thinks they are worth, an offer may be taken badly. */
const LOW = 0.7;

/** Asks a shareholder to sell. */
export function OfferAction({ view, row, position, rules, fresh, onDone }: ActionProps) {
  const { sellers, offers, cash } = position;
  const block = view.tradingBlock;
  const isBusy = (id: Id) => offers.some((o) => o.sellerId === id);
  const [seller, setSeller] = useState<{ holderId: Id; name: string; shares: number } | null>(null);
  const [lost, setLost] = useState<string | null>(null);
  const [shares, setShares] = useState<number | null>(null);
  const [price, setPrice] = useState<Cents | null>(null);
  const relationsCount = useRelationsCount();
  const free = sellers.filter((s) => !isBusy(s.holderId));
  // Who was chosen may have sold everything meanwhile: the offer must not go to someone else.
  const current = free.find((s) => s.holderId === seller?.holderId) ?? null;
  if (seller !== null && current === null) {
    setLost(seller.name);
    setSeller(null);
  } else if (current !== null && current.shares !== seller?.shares) {
    setSeller(current);
  }
  // Whoever paid for their shares of a small company would only refuse less.
  const paid = current === null ? undefined : view.founded?.paidBy?.find(({ holderId }) => holderId === current.holderId);
  const stakeOf = (n: number) => fmtStake(n / view.sharesOutstanding);
  // With the money of a holding, from who is on their side: the rule says between what prices, and at these they sell.
  const even = current?.even, least = even === undefined ? 0 : Math.max(even.low, even.paid ?? 0);
  const evenWords = even !== undefined && { name: current!.name, low: fmtExactMoney(least), high: fmtExactMoney(even.high), paid: fmtExactMoney(even.paid ?? 0) };
  const isNever = even !== undefined && least > even.high;
  const offerHint = even === undefined ? t.offerHint : `${through.evenNote} ${through.evenKeeps}`;

  let proposal: Proposal | null = null;
  if (seller !== null && shares !== null && price !== null) {
    const total = fmtExactMoney(shares * price);
    // By what the player thinks they are worth: what the other thinks nobody tells them.
    const isLow = relationsCount && current?.isPerson === true && price < LOW * row.valuation.low / view.sharesOutstanding;
    proposal = {
      title: t.confirmOffer,
      text: fill(t.confirmOfferText, {
        name: seller.name, shares: fmtShares(shares), company: row.name, price: fmtExactMoney(price),
      }),
      facts: [
        { label: t.setAside, value: total },
        { label: t.stakeIfYes, value: stakeOf(position.shares + shares) },
        { label: t.cashAfter, value: fmtExactMoney(cash - shares * price) },
      ],
      note: isLow && even === undefined ? `${offerHint} ${fill(t.lowOffer, { name: seller.name })}` : offerHint,
      command: {
        c: 'offerBuyPrivate', companyId: row.id, sellerId: seller.holderId, shares, pricePerShare: price,
      },
      board: {
        companyId: row.id, stakePerSeat: rules.stakePerSeat,
        change: { sharesDelta: shares, viaRoundId: null, amount: 0, wantsSeat: false, otherId: seller.holderId },
      },
      refusals: { notAllowed: t.notNow },
      done: fill(t.doneOffer, { name: seller.name }),
    };
  }
  const latest = offers.at(-1);
  const latestText = latest === undefined ? '' : fill(t.openOffer, {
    name: latest.sellerName, shares: fmtShares(latest.shares), price: fmtExactMoney(latest.pricePerShare),
    total: fmtExactMoney(latest.shares * latest.pricePerShare), date: fmtDate(latest.decidesIso),
  });
  return (
    <>
      {latest !== undefined && (
        <Pending
          key={latest.id}
          text={latestText}
          fresh={fresh && fill(t.justStarted, { text: latestText })}
          more={<TraitSaid marks={latest.marks} which={latest.id} />}
          others={offers.length - 1}
          tab="offers"
          proposal={withdrawOffer(latest, cash)}
          onDone={onDone}
        />
      )}
      {block !== null && <TradingBlock block={block} isListed={false} submit={t.offer} />}
      {block === null && view.dealFrozen && <Frozen />}
      {block === null && !view.dealFrozen && (free.length > 0 || lost !== null) && (
        <ActionForm
          submit={t.offer} proposal={proposal} onDone={(done) => onDone(done, true)}
          note={latest === undefined && (even === undefined ? t.offerNote : offerHint)}
        >
          <label className="choice">
            {t.seller}
            <select
              value={seller?.holderId ?? ''}
              onChange={(e) => {
                setSeller(free.find((s) => s.holderId === Number(e.target.value)) ?? null);
                setLost(null);
              }}
            >
              <option value="" disabled>
                {t.noSeller}
              </option>
              {sellers.map((s) => (
                <option key={s.holderId} value={s.holderId} disabled={isBusy(s.holderId)}>
                  {fill(isBusy(s.holderId) ? t.sellerBusy : t.sellerOption, {
                    name: s.name, stake: stakeOf(s.shares),
                  })}
                </option>
              ))}
            </select>
          </label>
          {lost !== null && (
            <p className="amount-note error" role="alert">
              {fill(t.sellerLost, { name: lost })}
            </p>
          )}
          <AmountInput
            label={t.shares}
            unit="shares"
            available={seller?.shares ?? view.sharesOutstanding}
            tooMuch={
              seller === null
                ? it.errors.insufficientShares
                : fill(t.sellerHas, { name: seller.name, shares: fmtShares(seller.shares) })
            }
            fillAll={seller === null ? undefined : t.all}
            echo={(n) => `${fmtShares(n)}: ${stakeOf(n)}`}
            onValid={setShares}
          />
          <AmountInput
            label={t.price}
            hint={evenWords && !isNever ? <span className="quiet num">{fill(through.even, evenWords)}</span> : <ShareValue view={view} />}
            available={shares === null ? cash : Math.floor(cash / shares)}
            check={(value) => (evenWords && (isNever || value < least || value > even.high) ? fill(isNever ? through.evenPaid : through.evenOut, evenWords) : paid !== undefined && value < paid.pricePerShare
              ? fill(founding.addMoney.sellerPaid, { name: current!.name, amount: fmtExactMoney(paid.pricePerShare) }) : null)}
            echo={(value) =>
              shares === null
                ? fmtExactMoney(value)
                : fill(t.offerTotal, { total: fmtExactMoney(shares * value), stake: stakeOf(shares) })
            }
            onValid={setPrice}
          />
        </ActionForm>
      )}
    </>
  );
}

/** Puts the player's own shares up for sale. */
export function ListingAction({ view, row, position, rules, fresh, onDone }: ActionProps) {
  const [shares, setShares] = useState<number | null>(null);
  const [price, setPrice] = useState<Cents | null>(null);
  const taxNote = useTaxNote(), whyTax = useWhyTax(row.name);
  const free = position.shares - position.forSale - (position.locked?.shares ?? 0);
  const locked = lockedText(position.locked);
  const block = view.tradingBlock;
  const stakeOf = (n: number) => fmtStake(n / view.sharesOutstanding);

  let proposal: Proposal | null = null;
  if (shares !== null && price !== null) {
    const text = fill(t.confirmListText, {
      shares: fmtShares(shares), company: row.name, price: fmtExactMoney(price),
    });
    // The lot sells whole and at this price, so its gain is known but for what happens meanwhile.
    const figures = saleFigures(position, shares, price, { taxRate: rules.taxRate, dealingCost: 0 });
    const { tax } = figures;
    proposal = {
      title: t.confirmList,
      text: shares === 1 ? text : `${text} ${t.confirmListWhole}`,
      facts: [
        { label: t.askedTotal, value: fmtExactMoney(shares * price) },
        { label: t.stakeIfSold, value: stakeOf(position.shares - shares) },
        ...costFacts(figures),
        ...gainFacts(figures, position.costDays, t),
        ...dividendFact(position.dividends),
        { label: t.tax, value: tax === 0 ? t.noTax : fmtExactMoney(tax) },
      ],
      note: `${taxNote(t.taxLaterNote, rules.taxRate, row.name)} ${t.listNote}`,
      command: { c: 'listForSale', companyId: row.id, shares, pricePerShare: price },
      // Who buys is not known yet: only what the player would lose is.
      board: {
        companyId: row.id, stakePerSeat: rules.stakePerSeat,
        change: { sharesDelta: -shares, viaRoundId: null, amount: 0, wantsSeat: false, otherId: null },
      },
      refusals: { notAllowed: t.notNow },
      done: fill(t.doneList, { shares: fmtShares(shares) }),
    };
  }
  const latest = position.listings.at(-1);
  const latestText = latest === undefined ? '' : fill(t.openListing, {
    shares: fmtShares(latest.shares), price: fmtExactMoney(latest.pricePerShare),
    total: fmtExactMoney(latest.shares * latest.pricePerShare), date: fmtDate(latest.openedIso),
  });
  return (
    <>
      {latest !== undefined && (
        <Pending
          key={latest.id}
          text={latestText}
          fresh={fresh && fill(t.justStarted, { text: latestText })}
          others={position.listings.length - 1}
          tab="listings"
          proposal={withdrawListing(latest)}
          onDone={onDone}
        />
      )}
      {free > 0 && whyTax}
      {block !== null && <TradingBlock block={block} isListed={false} submit={t.list} />}
      {block === null && view.dealFrozen && <Frozen />}
      {block === null && !view.dealFrozen && locked !== null && <p className="action-note">{locked}</p>}
      {block === null && !view.dealFrozen && free > 0 && (
        <ActionForm
          submit={t.list} proposal={proposal} onDone={(done) => onDone(done, true)}
          note={latest === undefined && t.listNote}
        >
          <AmountInput
            label={t.shares}
            unit="shares"
            available={free}
            tooMuch={fill(t.alreadyForSale, { shares: fmtShares(free) })}
            fillAll={t.all}
            echo={(n) => `${fmtShares(n)}: ${stakeOf(n)}`}
            onValid={setShares}
          />
          <AmountInput
            label={t.price}
            hint={<ShareValue view={view} />}
            // No limit but that of the numbers the game can count.
            available={Math.floor(Number.MAX_SAFE_INTEGER / (shares ?? 1))}
            tooMuch={it.errors.invalidAmount}
            echo={(value) =>
              shares === null
                ? fmtExactMoney(value)
                : fill(t.askTotal, { total: fmtExactMoney(shares * value), stake: stakeOf(shares) })
            }
            onValid={setPrice}
          />
        </ActionForm>
      )}
    </>
  );
}
