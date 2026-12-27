import { useState } from 'react';
import { PUBLIC } from '../../../engine/types';
import type { Cents, Id } from '../../../engine/types';
import { fmtExactMoney, fmtNumber, fmtShares, fmtStake } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { saleFigures } from '../../deals';
import { AmountInput } from '../AmountInput';
import type { Proposal } from '../ConfirmDialog';
import { Fact } from '../Panel';
import { costFacts, dividendFact, gainFacts } from '../SaleFacts';
import { ActionForm, useTaxNote, useWhyTax } from './ActionForm';
import type { ActionProps } from './ActionForm';
import { TradingBlock } from './TradingBlock';

const t = it.action;

type Trade = Pick<ActionProps, 'view' | 'row' | 'position' | 'rules'> & { price: Cents };

/** Not in games begun when trading was free. */
const costFact = (cost: Cents) => (cost > 0 ? [{ label: t.dealingCost, value: fmtExactMoney(cost) }] : []);

/** On the market the other side of a trade is the public. */
function boardOf(companyId: Id, sharesDelta: number, stakePerSeat: number): Proposal['board'] {
  return { companyId, stakePerSeat, change: { sharesDelta, viaRoundId: null, amount: 0, wantsSeat: false, otherId: PUBLIC } };
}

function purchase({ view, row, position, rules, price }: Trade, shares: number): Proposal {
  const cost = Math.round(shares * price * rules.dealingCost);
  const total = shares * price + cost;
  const words = { shares: fmtShares(shares), company: row.name, price: fmtExactMoney(price) };
  return {
    title: t.confirmBuy,
    text: fill(t.confirmBuyText, words),
    facts: [
      ...costFact(cost),
      { label: t.total, value: fmtExactMoney(total) },
      { label: t.stakeAfter, value: fmtStake((position.shares + shares) / view.sharesOutstanding) },
      { label: t.cashAfter, value: fmtExactMoney(position.cash - total) },
    ],
    command: { c: 'tradeListed', companyId: row.id, side: 'buy', shares },
    board: boardOf(row.id, shares, rules.stakePerSeat),
    done: fill(t.doneBuy, { shares: fmtShares(shares), total: fmtExactMoney(total) }),
  };
}

function sale({ view, row, position, rules, price }: Trade, shares: number, taxNote: ReturnType<typeof useTaxNote>): Proposal {
  const figures = saleFigures(position, shares, price, rules);
  const { fees: cost, proceeds: total, tax } = figures;
  const words = { shares: fmtShares(shares), company: row.name, price: fmtExactMoney(price) };
  return {
    title: t.confirmSell,
    text: fill(t.confirmSellText, words),
    facts: [
      ...costFacts(figures),
      ...costFact(cost),
      { label: t.proceeds, value: fmtExactMoney(total) },
      ...gainFacts(figures, position.costDays, t),
      ...dividendFact(position.dividends),
      { label: t.tax, value: tax === 0 ? t.noTax : fmtExactMoney(tax) },
      { label: t.stakeAfter, value: fmtStake((position.shares - shares) / view.sharesOutstanding) },
      { label: t.cashAfter, value: fmtExactMoney(position.cash + total - tax) },
    ],
    note: taxNote(t.taxNote, rules.taxRate, row.name),
    command: { c: 'tradeListed', companyId: row.id, side: 'sell', shares },
    board: boardOf(row.id, -shares, rules.stakePerSeat),
    done: fill(t.doneSell, { shares: fmtShares(shares), total: fmtExactMoney(total) }),
  };
}

/** Buys or sells shares in the stock market, at once. */
export function MarketAction({ side, price, onDone, ...rest }: ActionProps & { side: 'buy' | 'sell'; price: Cents }) {
  const { position } = rest;
  const [shares, setShares] = useState<number | null>(null);
  const isBuying = side === 'buy';
  const affordable = Math.max(0, Math.floor(position.cash / (price * (1 + rest.rules.dealingCost))));
  const stakeOnMarket = rest.view.holders.find((h) => h.kind === 'public')?.stake ?? 0;
  const onMarket = Math.round(stakeOnMarket * rest.view.sharesOutstanding);
  const cap = isBuying ? position.buyableToday : position.sellableToday;
  const available = isBuying ? Math.min(cap, affordable) : cap;

  const tooMuch = () => {
    if (!isBuying && position.shares === cap) {
      return fill(t.notHeld, { shares: fmtShares(position.shares) });
    }
    if (isBuying && cap === 0 && onMarket === 0) return t.noFloat;
    if (isBuying && cap === onMarket && affordable >= cap) return fill(t.floatLeft, { shares: fmtShares(cap) });
    if (!isBuying || affordable > cap || cap === 0) return it.errors.volumeCap;
    return affordable === 0 ? it.errors.insufficientCash : fill(t.affordable, { n: fmtNumber(affordable) });
  };
  const taxNote = useTaxNote(), whyTax = useWhyTax(rest.row.name);
  const trade = { ...rest, price };
  const { tradingBlock } = rest.view;
  return (
    <>
      <dl className="pairs">
        <Fact label={t.today}>
          <span className="num">{fmtExactMoney(price)}</span>
        </Fact>
        <Fact label={t.cap} help={t.capHelp}>
          <span className="num">{fmtNumber(cap)}</span>
        </Fact>
      </dl>
      {!isBuying && whyTax}
      {tradingBlock !== null ? (
        <TradingBlock block={tradingBlock} isListed submit={isBuying ? t.buy : t.sell} />
      ) : (
        <ActionForm
          submit={isBuying ? t.buy : t.sell}
          proposal={shares === null ? null : isBuying ? purchase(trade, shares) : sale(trade, shares, taxNote)}
          onDone={onDone}
          note={rest.rules.dealingCost > 0 ? `${t.capHelp} ${fill(t.dealingCostNote, { rate: fmtStake(rest.rules.dealingCost) })}` : t.capHelp}
        >
          <AmountInput
            label={t.shares}
            unit="shares"
            available={available}
            tooMuch={tooMuch()}
            fillAll={t.all}
            echo={(n) => fill(t.marketTotal, { total: fmtExactMoney(n * price) })}
            onValid={setShares}
          />
        </ActionForm>
      )}
    </>
  );
}
