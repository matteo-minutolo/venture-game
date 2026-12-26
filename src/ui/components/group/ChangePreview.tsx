/** What a change of the group comes to, before it is made: where the company is and where it goes, what is theirs before and after, what it costs, what tax now and what is only put off, and who must agree. */
import type { ReactNode } from 'react';
import type { Id } from '../../../engine/types';
import type { GroupChangeCommand, GroupNode, GroupPreview, GroupView } from '../../../engine/viewTypes';
import { fmtDate, fmtEstimate, fmtExactMoney, fmtNumber } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill, it } from '../../../i18n/it';
import type { Refusal } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { Fact } from '../Panel';
import { dealDayText } from './dealDay';
import { joinGroups } from './groupLayout';
import { aboutMoney, partText, ruleOf, ruleText, stuckIn } from './knots';
import { Ways } from './KnotDetail';

const t = groupPage.change;

/** A refusal with the names of those between whom it stands; the usual words where they are not needed. */
export function refusalText(refusal: Refusal, { company, owner, most }: { company: string; owner: string; most: number }): string {
  const own = Object.hasOwn(t.refusals, refusal) ? t.refusals[refusal as keyof typeof t.refusals] : null;
  return own === null || company === '' || owner === '' ? it.errors[refusal] : fill(own, { company, owner, most: String(most) });
}

const costOf = (groups: readonly GroupView[]) => joinGroups(groups).nodes.reduce((sum, { costY, isMine }) => sum + (isMine ? costY ?? 0 : 0), 0);
const levelsOf = (groups: readonly GroupView[]) => {
  const { nodes } = joinGroups(groups);
  return nodes.reduce((most, { isHolding, level }) => (isHolding ? Math.max(most, level + 1) : most), 0);
};

function Side({ title, groups, id, gone }: { title: string; groups: readonly GroupView[]; id: Id; gone: string }) {
  const view = joinGroups(groups), isThere = view.nodes.some((node) => node.id === id);
  return (
    <div>
      <h3>{title}</h3>
      {isThere ? <Ways view={view} id={id} top={groupPage.you} /> : <p className="quiet">{gone}</p>}
    </div>
  );
}

/** What is asked beforehand of that command; null while it is not known, and for a command that says nothing yet. */
export function useChange(command: GroupChangeCommand | null): GroupPreview | null {
  const { answer } = useSimQuery<GroupPreview | null>('groupPreview', command);
  return command === null || JSON.stringify(answer?.args[0]) !== JSON.stringify(command) ? null : answer!.value;
}

export function ChangePreview({ preview, aboutId, mineOutside, names, ends = null }: {
  preview: GroupPreview;
  /** The company that is moved, or the holding that is changed. */
  aboutId: Id;
  /** What part of it they have in person, where it is in no group. */
  mineOutside?: { before: number; after: number } | undefined;
  names: { company: string; owner: string; most: number };
  /** What is said of it afterwards, if it ends. */
  ends?: string | null;
}) {
  const { refusal, backIso, before, after, fees, tax, taxPutOff, cash, topUp, asks, dealDay, worthBefore, worthAfter, newShares } = preview;
  if (refusal !== null || after === null) {
    return (
      <p className="change-refused" role="alert" data-testid="change-refused">
        <strong>{t.cannot}</strong> {refusal === null ? it.common.failed : refusalText(refusal, names)}{backIso !== undefined && ` ${fill(t.back, { date: fmtDate(backIso) })}`}{dealDay !== undefined && ` ${dealDayText(dealDay, false)}`}
      </p>
    );
  }
  const nodeIn = (groups: readonly GroupView[]) => joinGroups(groups).nodes.find(({ id }) => id === aboutId);
  const [was, will] = [nodeIn(before), nodeIn(after)], [stuckWas, stuckWill] = [stuckIn(joinGroups(before)), stuckIn(joinGroups(after))];
  const decides = (node: GroupNode | undefined, stuck: ReadonlySet<Id>, outside: number | undefined) =>
    (node !== undefined ? ruleText(node, ruleOf(node, stuck)) : outside !== undefined && outside > 0.5 ? groupPage.decides.mine : groupPage.unknown);
  const mine = (node: GroupNode | undefined, outside: number | undefined) => (node !== undefined ? partText(node.mine) : outside !== undefined ? partText(outside) : groupPage.unknown);
  const arrives = (node: GroupNode | undefined) => (node === undefined ? null : fill(t.arrives, { n: fmtNumber(node.arrives * 100) }));
  const rows: { label: string; now: ReactNode; then: ReactNode }[] = [
    { label: t.rows.mine, now: mine(was, mineOutside?.before), then: mine(will, mineOutside?.after) },
    { label: t.rows.decides, now: decides(was, stuckWas, mineOutside?.before), then: decides(will, stuckWill, mineOutside?.after) },
    ...(was !== undefined && will !== undefined ? [{ label: t.rows.arrives, now: arrives(was), then: arrives(will) }] : []),
    { label: t.rows.cost, now: fmtExactMoney(costOf(before)), then: fmtExactMoney(costOf(after)) },
    { label: t.rows.levels, now: fmtNumber(levelsOf(before)), then: fmtNumber(levelsOf(after)) },
    { label: t.rows.worth, now: aboutMoney((worthBefore.low + worthBefore.high) / 2), then: aboutMoney((worthAfter.low + worthAfter.high) / 2) },
  ];
  return (
    <div className="change-preview" data-testid="change-preview">
      <div className="change-ways">
        <Side title={t.before} groups={before} id={aboutId} gone={t.notYet} />
        <i aria-hidden="true" />
        <Side title={t.after} groups={after} id={aboutId} gone={ends ?? t.gone} />
      </div>
      <table>
        <thead><tr><td /><th scope="col">{t.before}</th><th scope="col">{t.after}</th></tr></thead>
        <tbody>{rows.map(({ label, now, then }) => <tr key={label}><th scope="row">{label}</th><td className="num">{now}</td><td className={now === then ? 'num' : 'num moved'}>{then}</td></tr>)}</tbody>
      </table>
      <dl className="pairs">
        <Fact label={t.fees}><span className="num">{fees === 0 ? t.noFees : fmtExactMoney(fees)}</span></Fact>
        <Fact label={t.tax}><span className={tax === 0 ? 'num gain' : 'num'}>{tax === 0 ? t.noTax : fmtExactMoney(tax)}</span></Fact>
        {taxPutOff > 0 && <Fact label={t.later} help={t.laterHelp}><span className="num">{fmtEstimate({ low: taxPutOff, high: taxPutOff, exact: false }, 'money')}</span></Fact>}
        {cash !== 0 && <Fact label={cash > 0 ? t.cashIn : t.cashOut}><span className="num">{fmtExactMoney(Math.abs(cash))}</span></Fact>}
        {(newShares ?? 0) > 0 && <Fact label={t.newShares}><span className="num">{fmtNumber(newShares!)}</span></Fact>}
      </dl>
      {topUp !== null && <p className="change-topup">{fill(t.topUp, { company: names.company, name: topUp.name, amount: fmtExactMoney(topUp.amount) })}</p>}
      {tax > 0 && cash > 0 && <p className="quiet">{t.taxWhy}</p>}
      <div className="change-asks">
        {asks.length === 0 ? <p className="gain">{t.asksNobody}</p> : asks.map(({ holdingId, name, rule }) => <p key={holdingId}>{fill(t.asks[rule], { name })}</p>)}
        {asks.length > 0 && <p className="quiet">{t.asksThen}</p>}
        {asks.length > 0 && dealDay !== undefined && <p>{dealDayText(dealDay, true)}</p>}
      </div>
    </div>
  );
}
