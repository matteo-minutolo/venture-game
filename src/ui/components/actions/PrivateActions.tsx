/** Shares of a company that is not listed change hands between people: by an offer, or by waiting for one. */
import { useState } from 'react';
import type { Cents, Id } from '../../../engine/types';
import type { CompanyView, ListingView, OfferView } from '../../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtStake } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { valuePerShare } from '../../deals';
import { AmountInput } from '../AmountInput';
import { ProposalButton } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { EstimateText } from '../EstimateText';
import { ActionForm, rateText, sharesText } from './ActionForm';
import type { ActionProps } from './ActionForm';

const t = it.action;

export function withdrawOffer(o: OfferView): Proposal {
  const amount = fmtExactMoney(o.shares * o.pricePerShare);
  return {
    title: t.withdrawOffer,
    text: fill(t.withdrawOfferText, {
      name: o.sellerName, shares: sharesText(o.shares), company: o.companyName, amount,
    }),
    facts: [],
    command: { c: 'cancelOffer', offerId: o.id },
    done: fill(t.doneWithdraw, { amount }),
  };
}

export function withdrawListing(l: ListingView): Proposal {
  return {
    title: t.withdrawListing,
    text: fill(t.withdrawListingText, { shares: sharesText(l.shares), company: l.companyName }),
    facts: [],
    command: { c: 'cancelListing', listingId: l.id },
    done: t.doneWithdrawListing,
  };
}

function Pending({ text, proposal, onDone }: { text: string; proposal: Proposal; onDone(done: string): void }) {
  return (
    <div className="pending-item">
      <p>{text}</p>
      <ProposalButton label={it.common.withdraw} proposal={proposal} onDone={onDone} />
    </div>
  );
}

/** What the player thinks a share is worth, to compare a price with. */
function ShareValue({ view }: { view: CompanyView }) {
  return (
    <span className="quiet" title={t.perShareGuess}>
      <EstimateText value={valuePerShare(view)} />
    </span>
  );
}

/** Asks a shareholder to sell. */
export function OfferAction({ view, row, position, onDone }: ActionProps) {
  const { sellers, offers, cash } = position;
  const isBusy = (id: Id) => offers.some((o) => o.sellerId === id);
  const [chosen, setChosen] = useState<Id | null>(null);
  const [shares, setShares] = useState<number | null>(null);
  const [price, setPrice] = useState<Cents | null>(null);
  // Who was chosen may have sold everything to someone else meanwhile.
  const free = sellers.filter((s) => !isBusy(s.holderId));
  const seller = free.find((s) => s.holderId === chosen) ?? free[0];
  const stakeOf = (n: number) => fmtStake(n / view.sharesOutstanding);

  let proposal: Proposal | null = null;
  if (seller !== undefined && shares !== null && price !== null) {
    const total = fmtExactMoney(shares * price);
    proposal = {
      title: t.confirmOffer,
      text: fill(t.confirmOfferText, {
        name: seller.name, shares: sharesText(shares), company: row.name, price: fmtExactMoney(price),
      }),
      facts: [
        { label: t.setAside, value: total },
        { label: t.stakeIfYes, value: stakeOf(position.shares + shares) },
        { label: t.cashAfter, value: fmtExactMoney(cash - shares * price) },
      ],
      note: t.offerHint,
      command: {
        c: 'offerBuyPrivate', companyId: row.id, sellerId: seller.holderId, shares, pricePerShare: price,
      },
      done: fill(t.doneOffer, { name: seller.name }),
    };
  }
  return (
    <>
      {offers.map((o) => (
        <Pending
          key={o.id}
          text={fill(t.openOffer, {
            name: o.sellerName, shares: sharesText(o.shares), price: fmtExactMoney(o.pricePerShare),
            date: fmtDate(o.decidesIso),
          })}
          proposal={withdrawOffer(o)}
          onDone={onDone}
        />
      ))}
      {seller !== undefined && (
        <ActionForm submit={t.offer} proposal={proposal} onDone={onDone}>
          <label className="choice">
            {t.seller}
            <select value={seller.holderId} onChange={(e) => setChosen(Number(e.target.value))}>
              {sellers.map((s) => (
                <option key={s.holderId} value={s.holderId} disabled={isBusy(s.holderId)}>
                  {fill(isBusy(s.holderId) ? t.sellerBusy : t.sellerOption, {
                    name: s.name, stake: stakeOf(s.shares),
                  })}
                </option>
              ))}
            </select>
          </label>
          <AmountInput
            label={t.shares}
            unit="shares"
            available={seller.shares}
            tooMuch={fill(t.sellerHas, { name: seller.name, shares: sharesText(seller.shares) })}
            fillAll={t.all}
            echo={(n) => `${sharesText(n)}: ${stakeOf(n)}`}
            onValid={setShares}
          />
          <AmountInput
            label={t.price}
            hint={<ShareValue view={view} />}
            available={shares === null ? cash : Math.floor(cash / shares)}
            echo={(value) =>
              shares === null
                ? fmtExactMoney(value)
                : fill(t.offerTotal, { total: fmtExactMoney(shares * value), stake: stakeOf(shares) })
            }
            onValid={setPrice}
          />
          <p className="action-note">{t.offerNote}</p>
        </ActionForm>
      )}
    </>
  );
}

/** Puts the player's own shares up for sale. */
export function ListingAction({ view, row, position, rules, onDone }: ActionProps) {
  const [shares, setShares] = useState<number | null>(null);
  const [price, setPrice] = useState<Cents | null>(null);
  const free = position.shares - position.forSale;
  const stakeOf = (n: number) => fmtStake(n / view.sharesOutstanding);

  let proposal: Proposal | null = null;
  if (shares !== null && price !== null) {
    proposal = {
      title: t.confirmList,
      text: fill(t.confirmListText, {
        shares: sharesText(shares), company: row.name, price: fmtExactMoney(price),
      }),
      facts: [
        { label: t.askedTotal, value: fmtExactMoney(shares * price) },
        { label: t.stakeIfSold, value: stakeOf(position.shares - shares) },
        { label: t.taxLabel, value: t.taxLater },
      ],
      note: `${fill(t.taxLaterNote, { rate: rateText(rules.taxRate) })} ${t.listNote}`,
      command: { c: 'listForSale', companyId: row.id, shares, pricePerShare: price },
      done: fill(t.doneList, { shares: sharesText(shares) }),
    };
  }
  return (
    <>
      {position.listings.map((l) => (
        <Pending
          key={l.id}
          text={fill(t.openListing, {
            shares: sharesText(l.shares), price: fmtExactMoney(l.pricePerShare), date: fmtDate(l.openedIso),
          })}
          proposal={withdrawListing(l)}
          onDone={onDone}
        />
      ))}
      {free > 0 && (
        <ActionForm submit={t.list} proposal={proposal} onDone={onDone}>
          <AmountInput
            label={t.shares}
            unit="shares"
            available={free}
            tooMuch={fill(t.alreadyForSale, { shares: sharesText(free) })}
            fillAll={t.all}
            echo={(n) => `${sharesText(n)}: ${stakeOf(n)}`}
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
          <p className="action-note">{t.listNote}</p>
        </ActionForm>
      )}
    </>
  );
}
