/** What a change of the group comes to, before it is made: where the company is and where it goes, what is theirs before and after, what it costs, what tax now and what is only put off, and who must agree. */
import type { ReactNode } from 'react';
import type { Id } from '../../../engine/types';
import type { GroupChangeCommand, GroupNode, GroupPreview, GroupView } from '../../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNames, fmtNumber, fmtShares, withArticle } from '../../../i18n/format';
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
/** Of how many holdings besides the one it is about it is told what changes. */
const MOST_OTHERS = 4;

const OF_CHANGE: Partial<Record<GroupChangeCommand['c'], Partial<Record<Refusal, string>>>> = {
  contribute: t.refusalsOf.contribute, handUp: t.refusalsOf.handUp, takeBranch: t.refusalsOf.branch, mergeHoldings: t.refusalsOf.merge, dissolveHolding: t.refusalsOf.dissolve, askToJoin: t.refusalsOf.askToJoin,
};
/** A refusal with the names of those between whom it stands; the usual words where they are not needed. */
export function refusalText(refusal: Refusal, { company, owner, most }: { company: string; owner: string; most: number }, asked?: GroupChangeCommand['c']): string {
  const byChange = asked === undefined ? undefined : OF_CHANGE[asked];
  const own = byChange?.[refusal] ?? (Object.hasOwn(t.refusals, refusal) ? t.refusals[refusal as keyof typeof t.refusals] : null);
  return own === null || company === '' || owner === '' ? it.errors[refusal] : fill(own, { company, owner, most: String(most) });
}

/** What those holdings cost a year: also one that is not theirs to command any more goes on costing. */
const costOf = (groups: readonly GroupView[], those: ReadonlySet<Id>) => joinGroups(groups).nodes.reduce((sum, { id, costY }) => sum + (those.has(id) ? costY ?? 0 : 0), 0);
const mineIn = (groups: readonly GroupView[]) => joinGroups(groups).nodes.filter(({ isMine }) => isMine).map(({ id }) => id);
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

interface Row { label: string; now: ReactNode; then: ReactNode }

export function ChangePreview({ preview, asked, aboutId, holdingId = null, receiver = null, mineOutside, names, ends = null }: {
  preview: GroupPreview;
  asked: GroupChangeCommand['c'];
  /** The company that is moved, or the holding that is changed. */
  aboutId: Id;
  /** The holding that takes it in or lets it go: it is always said what becomes of that one too. */
  holdingId?: Id | null;
  /** Who has the new shares, if not the player in person: a holding of theirs, or who is invited. */
  receiver?: { name: string; of: string } | null;
  /** What part of it they have in person, where it is in no group. */
  mineOutside?: { before: number; after: number } | undefined;
  names: { company: string; owner: string; most: number };
  /** What is said of it afterwards, if it ends. */
  ends?: string | null;
}) {
  const { refusal, backIso, before, after, fees, tax, taxPutOff, cash, topUp, asks, dealDay, worthBefore, worthAfter, newShares, hands, opened } = preview;
  if (refusal !== null || after === null) {
    return (
      <p className="change-refused" role="alert" data-testid="change-refused">
        <strong>{t.cannot}</strong> {refusal === null ? it.common.failed : refusalText(refusal, names, asked)}{backIso !== undefined && ` ${fill(t.back, { date: fmtDate(backIso) })}`}{dealDay !== undefined && ` ${dealDayText(dealDay, false)}`}
      </p>
    );
  }
  const [all, then] = [joinGroups(before), joinGroups(after)], nodeIn = (view: typeof all, id: Id) => view.nodes.find((node) => node.id === id);
  const [was, will] = [nodeIn(all, aboutId), nodeIn(then, aboutId)], [stuckWas, stuckWill] = [stuckIn(all), stuckIn(then)];
  // What they have of it in person is in no group, if nothing else of it is.
  const hand = hands.find(({ companyId }) => companyId === aboutId), outside = { before: hand === undefined ? mineOutside?.before : hand.before / hand.whole, after: hand === undefined ? mineOutside?.after : hand.after / Math.max(1, hand.wholeAfter) };
  const those = new Set([...mineIn(before), ...mineIn(after)]);
  const decides = (node: GroupNode | undefined, stuck: ReadonlySet<Id>, outside: number | undefined) =>
    (node !== undefined ? ruleText(node, ruleOf(node, stuck)) : outside === undefined ? groupPage.unknown : outside > 0.5 ? groupPage.decides.mine : outside > 0 ? groupPage.decides.notMine : groupPage.unknown);
  const mine = (node: GroupNode | undefined, outside: number | undefined) => (node !== undefined ? partText(node.mine) : outside !== undefined ? partText(outside) : groupPage.unknown);
  const arrives = (node: GroupNode | undefined) => (node === undefined ? null : fill(t.arrives, { n: fmtNumber(node.arrives * 100) }));
  const rows: Row[] = [
    { label: t.rows.mine, now: mine(was, outside.before), then: mine(will, outside.after) },
    { label: t.rows.decides, now: decides(was, stuckWas, outside.before), then: decides(will, stuckWill, outside.after) },
    ...(was !== undefined && will !== undefined ? [{ label: t.rows.arrives, now: arrives(was), then: arrives(will) }] : []),
  ];
  const ofAll: Row[] = [
    { label: t.rows.cost, now: fmtExactMoney(costOf(before, those)), then: fmtExactMoney(costOf(after, those)) },
    { label: t.rows.levels, now: fmtNumber(levelsOf(before)), then: fmtNumber(levelsOf(after)) },
    { label: t.rows.worth, now: aboutMoney((worthBefore.low + worthBefore.high) / 2), then: aboutMoney((worthAfter.low + worthAfter.high) / 2) },
  ].filter(({ label, now, then: later }) => label === t.rows.worth || now !== later);
  const inHand = (part: number | undefined) => (part !== undefined && part > 0 ? fill(t.inHand, { part: withArticle(partText(part)) }) : null);
  const lost = then.nodes.filter(({ id, isMine }) => !isMine && nodeIn(all, id)?.isMine === true);
  // Of all that is no more theirs to command the highest say it for what is under them.
  const top = lost.filter(({ id }) => !then.links.some(({ ownerId, companyId }) => companyId === id && lost.some((one) => one.id === ownerId)));
  const isMoved = (a: GroupNode, b: GroupNode) => partText(a.mine) !== partText(b.mine) || a.decides?.id !== b.decides?.id || a.isMine !== b.isMine;
  const others = all.nodes.flatMap((a) => {
    const b = nodeIn(then, a.id);
    return !a.isHolding || a.id === aboutId || b === undefined || !(a.id === holdingId || isMoved(a, b)) ? [] : [{ a, b, isMoved: isMoved(a, b) }];
  }).sort((x, y) => Number(y.a.id === holdingId) - Number(x.a.id === holdingId) || x.a.level - y.a.level).slice(0, MOST_OTHERS);
  const ofOthers = others.filter((one) => one.isMoved).map(({ a, b }) => ({
    id: a.id, title: a.name,
    rows: [{ label: t.rows.mine, now: partText(a.mine), then: partText(b.mine) }, { label: t.rows.decides, now: ruleText(a, ruleOf(a, stuckWas)), then: ruleText(b, ruleOf(b, stuckWill)) }],
  }));
  const about = { id: aboutId, title: (was ?? will)?.name ?? names.company, rows };
  // Whoever lets somebody in, or leaves, changes the holding first of all.
  const isOfHolding = asked === 'askToJoin' || asked === 'takeBranch';
  const parts = [...(isOfHolding ? [...ofOthers, about] : [about, ...ofOthers]), { id: 0, title: t.whole, rows: ofAll }];
  const inHands = hands.length > 0 && (
    <div className="change-hands" data-testid="change-hands">
      <h3>{t.hands.title}</h3>
      <ul>
        {[...hands].sort((x, y) => Number(y.after > y.before) - Number(x.after > x.before)).map(({ companyId, name, before: had, after: has, wholeAfter }) => {
          const w = { shares: fmtShares(Math.abs(has - had)), name, part: withArticle(partText(has / Math.max(1, wholeAfter))) };
          return <li key={companyId} className={has > had ? 'gain' : undefined}>{fill(has > had ? t.hands.gets : wholeAfter === 0 ? t.hands.ended : has === 0 ? t.hands.all : t.hands.left, w)}</li>;
        })}
      </ul>
    </div>
  );
  return (
    <div className="change-preview" data-testid="change-preview">
      {top.length > 0 && <p className="majority-lost" role="alert">{fill(t.lost, { names: fmtNames(top.map(({ name }) => name)) })}</p>}
      <div className="change-ways">
        <Side title={t.before} groups={before} id={aboutId} gone={inHand(outside.before) ?? t.notYet} />
        <i aria-hidden="true" />
        <Side title={t.after} groups={after} id={aboutId} gone={ends ?? inHand(outside.after) ?? t.gone} />
      </div>
      {/* Of who leaves, what they get is the first thing. */}
      {asked === 'takeBranch' && inHands}
      <table>
        <thead><tr><td /><th scope="col">{t.before}</th><th scope="col">{t.after}</th></tr></thead>
        {parts.map(({ id, title, rows: those2 }) => (
          <tbody key={id}>
            <tr className="change-of"><th colSpan={3} scope="rowgroup">{title}</th></tr>
            {those2.map(({ label, now, then: later }) => <tr key={label}><th scope="row">{label}</th><td className="num">{now}</td><td className={now === later ? 'num' : 'num moved'}>{later}</td></tr>)}
          </tbody>
        ))}
      </table>
      {others.filter((one) => !one.isMoved).map(({ a, b }) => (
        <p key={a.id} className="quiet">{fill(t.same, { name: a.name, part: withArticle(partText(b.mine)), rule: fill(t.sameRule[b.isMine ? 'mine' : b.decides !== null ? 'other' : 'nobody'], { name: b.decides?.name ?? '' }) })}</p>
      ))}
      {opened.map(({ holdingId: id, name, hasBoard }) => <p key={id} className="change-opened" data-testid="change-opened">{fill(t.opened, { name })}{hasBoard && ` ${t.openedBoard}`}</p>)}
      {asked !== 'takeBranch' && inHands}
      <dl className="pairs">
        <Fact label={t.fees}><span className="num">{fees === 0 ? t.noFees : fmtExactMoney(fees)}</span></Fact>
        <Fact label={t.tax}><span className={tax === 0 ? 'num gain' : 'num'}>{tax === 0 ? t.noTax : fmtExactMoney(tax)}</span></Fact>
        {taxPutOff > 0 && <Fact label={t.later} help={t.laterHelp}><span className="num">{fill(groupPage.about, { amount: aboutMoney(taxPutOff) })}</span></Fact>}
        {cash !== 0 && <Fact label={cash > 0 ? t.cashIn : t.cashOut}><span className="num">{fmtExactMoney(Math.abs(cash))}</span></Fact>}
      </dl>
      {(newShares ?? 0) > 0 && receiver !== null && <p>{fill(t.newShares, { who: receiver.name, shares: fmtShares(newShares!), name: receiver.of })}</p>}
      {topUp !== null && <p className="change-topup">{fill(t.topUp, { company: names.company, name: topUp.name, amount: fmtExactMoney(topUp.amount) })}</p>}
      {tax > 0 && cash > 0 && <p className="quiet">{t.taxWhy}</p>}
      <div className="change-asks">
        {asks.length === 0 ? asked !== 'askToJoin' && <p className="gain">{t.asksNobody}</p> : asks.map(({ holdingId, name, rule }) => <p key={holdingId}>{fill(t.asks[rule], { name })}</p>)}
        {asks.length > 0 && <p className="quiet">{t.asksThen}</p>}
        {asks.length > 0 && dealDay !== undefined && <p>{dealDayText(dealDay, true)}</p>}
      </div>
    </div>
  );
}
