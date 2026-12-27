/** What the page of a holding has in the place of what a company that works sells and makes: what it owns, why it goes for less, its money, and how the group may be changed. */
import { useState } from 'react';
import type { Cents, Estimate } from '../../../engine/types';
import type { CompanyRow, CompanyView, HoldingView } from '../../../engine/viewTypes';
import { fmtDate, fmtEstimate, fmtExactMoney, fmtShares, fmtStake } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { ActionForm } from '../actions/ActionForm';
import { AmountInput } from '../AmountInput';
import { MarkedLink } from '../CompanyMark';
import { ProposalButton } from '../ConfirmDialog';
import { EstimateText } from '../EstimateText';
import { Link } from '../Link';
import { Fact, Panel } from '../Panel';
import { FacedLink } from '../PersonLink';
import { Sentence } from '../Sentence';
import { useChangeDialog } from './ChangeDialog';
import type { Change } from './ChangeDialog';
import './group.css';
import { aboutMoney, middleOf, partText, shortOf } from './knots';

const t = groupPage.page, c = groupPage.change;
type Props = { row: CompanyRow; view: CompanyView; holding: HoldingView };

/** What part of all of it is the player's, by themself and through others. */
function mineOf({ row, view }: Pick<Props, 'row' | 'view'>, meId: number | null): number {
  return row.myStake + (view.owners ?? []).filter(({ path }) => path[0]!.id === meId).reduce((sum, { part }) => sum + part, 0);
}

export function HoldingFigures({ row, view, holding, meId }: Props & { meId: number | null }) {
  const mine = mineOf({ row, view }, meId);
  return (
    <dl className="figures">
      <Fact label={t.figures.value}><EstimateText value={row.valuation} /></Fact>
      <Fact label={t.figures.through}><EstimateText value={holding.through} /></Fact>
      {view.price !== null && <Fact label={t.figures.price}><span className="num">{fmtExactMoney(view.price)}</span></Fact>}
      {view.cash !== null && <Fact label={t.figures.cash}><EstimateText value={view.cash} /></Fact>}
      <Fact label={t.figures.mine}><span className="num">{mine === 0 ? t.noneMine : fmtStake(mine)}</span></Fact>
      {holding.costY !== null && <Fact label={t.figures.costY}><span className="num">{fmtExactMoney(holding.costY)}</span></Fact>}
    </dl>
  );
}

/** Its holders do not agree: what that means, how one comes out of it, and the price that one of them has named. */
export function Blocked({ row, holding, view: { sharesOutstanding: outstanding } }: Props) {
  const { blockedSinceIso, buyout } = holding;
  const tellDone = useStore((s) => s.tellDone);
  if (blockedSinceIso === null) return holding.isHeadless ? <section className="holding-blocked" data-testid="holding-blocked"><p>{t.headless}</p></section> : null;
  const price = (n: Cents) => fmtExactMoney(n);
  const words = buyout && { price: price(buyout.pricePerShare), date: fmtDate(buyout.untilIso), name: buyout.mine === 'asked' ? buyout.to.name : buyout.by.name, by: buyout.by.name, to: buyout.to.name };
  const answer = (how: 'buy' | 'sell') => {
    const shares = how === 'buy' ? buyout!.sharesBy : buyout!.sharesTo, w = { name: buyout!.by.name, shares: fmtShares(shares), total: price(shares * buyout!.pricePerShare) };
    return {
      title: fill(how === 'buy' ? t.buyTitle : t.sellTitle, w), text: fill(how === 'buy' ? t.buyText : t.sellText, w), facts: [{ label: t.worthEach, value: <EstimateText value={eachOf(holding, outstanding)} /> }],
      ...(how === 'sell' && { note: t.sellTax }), command: { c: 'answerBuyout', holdingId: row.id, how } as const, quiet: true, done: fill(how === 'buy' ? t.bought : t.sold, w),
    };
  };
  const onDone = (text: string) => tellDone({ kind: 'done', text });
  return (
    <section className="holding-blocked" data-testid="holding-blocked">
      <p>{fill(t.blocked, { date: fmtDate(blockedSinceIso) })}</p>
      {buyout !== null && words !== null && <p className="blocked-price">{fill(buyout.mine === 'asked' ? t.asked : buyout.mine === 'answers' ? t.answers : t.between, words)}</p>}
      {buyout?.mine === 'answers' && <p>{fill(t.worthNow, { worth: worthText(eachOf(holding, outstanding)) })}</p>}
      {buyout?.mine === 'answers' && (
        <div className="blocked-buttons">
          <ProposalButton label={t.buy} proposal={answer('buy')} onDone={onDone} />
          <ProposalButton label={t.sell} proposal={answer('sell')} onDone={onDone} />
        </div>
      )}
      {buyout === null && holding.deeds.buyout !== 'notInCharge' && <p className="quiet">{t.ways}</p>}
    </section>
  );
}

/** «tra € 9 e € 11», or one figure where it is known. */
const worthText = (e: Estimate) => fmtEstimate(e, 'money');

/** What there is in it for each share. */
function eachOf({ through }: HoldingView, whole: number) {
  const n = Math.max(1, whole);
  return { low: Math.floor(through.low / n), high: Math.ceil(through.high / n), exact: through.exact };
}

/** What it owns, holdings first; whoever decides for it moves each from here. */
export function Owned({ row, view, holding, meId }: Props & { meId: number | null }) {
  const { open, dialog } = useChangeDialog();
  const mine = mineOf({ row, view }, meId), hasCost = holding.owned.some(({ cost }) => cost !== null);
  return (
    <Panel title={t.owned} testId="holding-owned" side={<Link to="group" params={{ companyId: row.id }}>{t.onMap}</Link>}>
      {holding.owned.length === 0 ? <p className="quiet">{t.ownedNone}</p> : (
        <table className="owned">
          <thead>
            <tr><th scope="col">{t.column.name}</th><th scope="col">{t.column.part}</th>{mine > 0 && mine < 0.9999 && <th scope="col">{t.column.mine}</th>}<th scope="col">{t.column.value}</th>{hasCost && <th scope="col">{t.column.cost}</th>}{holding.isMine && <td />}</tr>
          </thead>
          <tbody>
            {holding.owned.map(({ companyId, name, isHolding, part, value, cost }) => (
              <tr key={companyId}>
                <th scope="row"><MarkedLink id={companyId} name={name} className="company-link" />{isHolding && <span className="tag">{t.tag}</span>}</th>
                <td className="num">{partText(part)}</td>
                {mine > 0 && mine < 0.9999 && <td className="num">{partText(part * mine)}</td>}
                <td className="num" title={fmtEstimate(value, 'money')}>{shortOf(value)}</td>
                {hasCost && <td className="num">{cost === null ? groupPage.unknown : cost === 0 ? 0 : aboutMoney(cost)}</td>}
                {holding.isMine && <td><button type="button" className="plain" aria-label={fill(t.moveOne, { name })} disabled={holding.blockedSinceIso !== null} onClick={() => open({ kind: 'move', companyId, name, fromId: row.id, fromName: row.name })}>{t.move}</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {dialog}
    </Panel>
  );
}

/** Why it goes for less than what is in it, part by part; and what it is worth to the player, if that is another thing. */
export function Discount({ holding }: Pick<Props, 'holding'>) {
  const { discount, through, worthToMe } = holding, { total } = discount;
  const parts = (['base', 'levels', 'minority', 'noDividend'] as const).filter((key) => discount[key] > 0.0001);
  const isCapped = parts.reduce((sum, key) => sum + discount[key], 0) > total + 0.0001;
  const isWhole = worthToMe !== null && worthToMe.low === through.low && worthToMe.high === through.high;
  return (
    <Panel title={t.discount}>
      <p>{fill(t.discountLead, { total: partText(total) })}</p>
      <dl className="pairs">{parts.map((key) => <Fact key={key} label={t.parts[key]}><span className="num">−{partText(discount[key])}</span></Fact>)}</dl>
      {isCapped && <p className="quiet">{t.discountMost}</p>}
      {worthToMe !== null && <p className="quiet">{isWhole ? fill(t.toYou, { value: aboutMoney(middleOf(through)) }) : t.toYouNot}</p>}
    </Panel>
  );
}

function AddToHolding({ row, view, holding }: Props) {
  const terms = holding.addMoney, cash = view.position?.cash ?? 0;
  const [amount, setAmount] = useState<Cents | null>(null), [isOpen, setOpen] = useState(false);
  const tellDone = useStore((s) => s.tellDone);
  if (terms === null) return null;
  if (terms.block !== null) return <p className="quiet">{t.addMoneyBlock[terms.block]}</p>;
  const shares = amount === null ? 0 : Math.floor(amount / terms.pricePerShare), taken = shares * terms.pricePerShare, mine = view.position?.shares ?? 0, all = view.sharesOutstanding;
  const words = { amount: fmtExactMoney(taken), name: row.name, shares: fmtShares(shares), now: fmtStake(mine / all), after: fmtStake((mine + shares) / (all + shares)) };
  return (
    <div className="add-money">
      <button type="button" className="control" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>{t.addMoney}</button>
      {isOpen && (
        <ActionForm
          submit={t.addMoney} onDone={(text) => { setOpen(false); setAmount(null); tellDone({ kind: 'done', text }); }}
          proposal={amount === null || shares === 0 ? null : {
            title: t.addMoney, text: `${fill(t.addMoneyText, words)} ${holding.isAlone ? t.addMoneyAlone : fill(t.addMoneyPart, words)}`, facts: [{ label: it.action.cashAfter, value: fmtExactMoney(cash - taken) }],
            command: { c: 'addOwnMoney', companyId: row.id, amount }, quiet: true, done: fill(t.addMoneyDone, words),
          }}
        >
          <AmountInput label={it.action.total} available={cash} onValid={setAmount} check={(value) => (value < terms.pricePerShare ? fill(c.buyout.ready, { total: fmtExactMoney(terms.pricePerShare) }) : null)} />
        </ActionForm>
      )}
    </div>
  );
}

/** It has money for a few months: from which day it sells or fails, and what can be done about it before. */
export function ShortOfMoney(props: Props) {
  const { row, view, holding: { red, deeds, over, blockedSinceIso } } = props, r = groupPage.red;
  const { open, dialog } = useChangeDialog();
  if (red === null) return null;
  const words = { company: row.name, date: fmtDate(red.dayIso) }, names = red.dividendFrom.slice(0, MOST_NAMED);
  return (
    <section className="holding-blocked holding-short" data-testid="holding-short" aria-label={r.title}>
      <p><strong>{fill(red.owed > 0 ? r.below : r.little, words)}</strong> {fill(red.sells ? r.sells : r.fails, words)}{red.forYear > 0 && ` ${fill(r.year, { amount: fmtExactMoney(Math.ceil(red.forYear / 100_00) * 100_00) })}`}</p>
      <h3>{r.ways}</h3>
      <AddToHolding {...props} />
      <ul>
        {red.sells && blockedSinceIso === null && <li>{names.length === 0 ? r.noDividend : <Sentence template={r.dividend} words={{ names: names.map(({ companyId, name }, i) => <span key={companyId}>{i > 0 && ', '}<Link to="company" params={{ companyId }}>{name}</Link></span>) }} />}</li>}
        {red.sells && blockedSinceIso === null && <li>{r.sell}</li>}
        {deeds.dissolve === null && <li>{r.dissolve} <button type="button" className="plain" onClick={() => open({ kind: 'dissolve', holdingId: row.id, name: row.name, to: heirOf(view, over) })}>{r.dissolveGo}</button></li>}
      </ul>
      {dialog}
    </section>
  );
}
/** As many as are named among those that may pay a dividend. */
const MOST_NAMED = 3;
/** Who will have what it had, if it is dissolved: the player, the one holding that has all of it, or its holders. */
const heirOf = ({ holders, position }: CompanyView, over: HoldingView['over']) => (holders.length !== 1 ? null : over[0] ?? ((position?.shares ?? 0) > 0 ? 'mine' as const : null));

/** Its money: what was put in, what it has paid. Only for who may read its accounts. */
export function HoldingMoney(props: Props) {
  const { paidIn, taxPaid, lastPaidOutIso } = props.holding;
  if (paidIn === null) return null;
  return (
    <Panel title={t.money}>
      <dl className="pairs">
        <Fact label={t.paidIn} help={t.paidInHelp}><span className="num">{fmtExactMoney(paidIn)}</span></Fact>
        <Fact label={t.taxPaid}><span className="num">{fmtExactMoney(taxPaid ?? 0)}</span></Fact>
        <Fact label={t.lastPaidOut}><span className="num">{lastPaidOutIso === null ? t.never : fmtDate(lastPaidOutIso)}</span></Fact>
      </dl>
      {/* Where it is short of it the button is above, with the reason. */}
      {props.holding.red === null && <AddToHolding {...props} />}
    </Panel>
  );
}

type DeedKey = keyof typeof c.deeds;
/** How the group may be changed from here: each with what it does, or why not now. */
export function ChangeGroup({ row, view, holding }: Props) {
  const { open, dialog } = useChangeDialog();
  const go = useStore((s) => s.go);
  const { deeds, owned, mergeWith, over } = holding, ofIt = { holdingId: row.id, name: row.name }, mine = view.position?.shares ?? 0;
  if (view.position === null || Object.values(deeds).every((why) => why === 'notInCharge')) return null;
  const isShared = deeds.branch !== 'nobodyElse' && deeds.branch !== 'notInCharge';
  const changes: Partial<Record<DeedKey, Change>> = {
    contribute: { kind: 'bring', ...ofIt }, handUp: { kind: 'handUp', ...ofIt, owned }, merge: { kind: 'merge', ...ofIt, into: mergeWith }, dissolve: { kind: 'dissolve', ...ofIt, to: heirOf(view, over) }, join: { kind: 'join', ...ofIt }, branch: { kind: 'branch', ...ofIt, owned, myShares: mine },
    buyout: { kind: 'buyout', ...ofIt, otherShares: view.sharesOutstanding - mine, perShare: eachOf(holding, view.sharesOutstanding), sellsFrom: holding.sellsFrom },
  };
  const whyNot = (key: DeedKey) => (key === 'sub' || key === 'join' ? deeds.contribute : deeds[key as keyof typeof deeds]);
  const noMerge = mergeWith.length > 0 ? null : over.length === 0 ? c.deeds.merge.none : fill(c.deeds.merge.noneUnder, { over: over[0]!.name });
  const shown: DeedKey[] = ['contribute', 'sub', 'join', 'handUp', 'merge', ...(isShared ? ['branch', 'buyout'] as const : []), 'dissolve'];
  // For who has a part of it and does not decide only the ways out are worth a line.
  const isTheirs = shown.filter((key) => whyNot(key) !== 'notInCharge'), those = isTheirs.filter((key) => whyNot(key) !== 'groupBlocked');
  return (
    <Panel title={c.title} testId="change-group">
      <p className="quiet">{c.lead}</p>
      <ul className="deeds">
        {those.map((key) => {
          const { name, what, go: label } = c.deeds[key], refused = whyNot(key), why = refused !== null ? (key === 'buyout' && refused === 'alreadyOpen' ? c.deeds.buyout.open : it.errors[refused]) : key === 'merge' ? noMerge : null;
          return (
            <li key={key}>
              <span><strong>{name}</strong> <span className="quiet">{why ?? what}</span></span>
              <button type="button" className="control small" aria-label={`${name}: ${label}`} disabled={why !== null} onClick={() => (key === 'sub' ? go('foundHolding', { companyId: row.id }) : open(changes[key]!))}>{label}</button>
            </li>
          );
        })}
      </ul>
      {those.length < isTheirs.length && <p className="quiet">{c.stopped}</p>}
      {dialog}
    </Panel>
  );
}

/** Who has the company through holdings, up to who is at the top. */
export function Whose({ owners, meId, id }: { owners: NonNullable<CompanyView['owners']>; meId: number | null; id: number }) {
  return (
    <Panel title={t.whose} testId="whose" side={<Link to="group" params={{ companyId: id }}>{t.whoseAll}</Link>}>
      <ul className="whose">
        {owners.map(({ path, part }) => (
          <li key={path.map((one) => one.id).join('-')}>
            <span className="whose-top">{path[0]!.id === meId ? <strong>{t.whoseYou}</strong> : path[0]!.kind === 'person' ? <FacedLink id={path[0]!.id} name={path[0]!.name} /> : path[0]!.kind === 'public' ? groupPage.public : path[0]!.name}</span>
            <span className="num">{fmtStake(part)}</span>
            <span className="quiet whose-way">{path.slice(1).map((one, i) => <span key={one.id}>{i > 0 && ' › '}<Link to="company" params={{ companyId: one.id }}>{one.name}</Link></span>)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
