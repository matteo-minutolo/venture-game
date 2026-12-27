/** The dialogs that change a group: moving a company, bringing one in, handing one up, uniting two holdings, dissolving one, leaving with a branch, inviting a partner, naming a price. */
import { useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Cents, Id } from '../../../engine/types';
import type { GroupChangeCommand, GroupPreview, GroupView, HoldingTermsView, HoldingView, JoinerView, PortfolioRow, ViaOption } from '../../../engine/viewTypes';
import { fmtExactMoney, fmtShares } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { AmountInput } from '../AmountInput';
import { Dialog } from '../ConfirmDialog';
import { EstimateText } from '../EstimateText';
import { ChangePreview, refusalText, useChange } from './ChangePreview';
import { focusOnMap } from './focusOnMap';
import { joinGroups } from './groupLayout';
import { partText } from './knots';

const t = groupPage.change;

interface OfHolding { holdingId: Id; name: string }
/** What is about to be changed; `fromId` null: the player's own shares. */
export type Change =
  | { kind: 'move'; companyId: Id; name: string; fromId: Id | null; fromName: string; toId?: Id }
  | ({ kind: 'bring' | 'join' } & OfHolding)
  | ({ kind: 'merge'; into: HoldingView['mergeWith'] } & OfHolding)
  /** `to`: who will have what it had; null for its holders, whoever they are. */
  | ({ kind: 'dissolve'; to: 'mine' | { name: string } | null } & OfHolding)
  | ({ kind: 'handUp'; owned: HoldingView['owned'] } & OfHolding)
  | ({ kind: 'branch'; owned: HoldingView['owned']; myShares: number } & OfHolding)
  | ({ kind: 'buyout'; perShare: { low: Cents; high: Cents; exact: boolean }; sellsFrom: Cents; otherShares: number } & OfHolding);

interface FrameProps {
  title: string;
  text: string;
  command: GroupChangeCommand | null;
  /** What the preview is about, and the names for a refusal. */
  about: { id: Id; company: string; owner: string; /** The holding that takes it in or lets it go. */ holdingId?: Id | null; /** Who has the new shares, if they are not for the player's own hands. */ receiver?: { name: string; of: string } | null; outside?: { before: number; after: number } | undefined };
  ends?: string;
  children?: ReactNode;
  onClose(done: string | null): void;
}

/** The terms of a command are those of the preview: whoever confirms has read them. */
const withTerms = (command: GroupChangeCommand, { newShares, topUp }: GroupPreview): GroupChangeCommand =>
  (command.c === 'contribute' || command.c === 'askToJoin' ? { ...command, newShares: newShares ?? 0 } : command.c === 'dissolveHolding' && topUp !== null ? { ...command, topUp: topUp.amount } : command);

function Frame({ title, text, command, about, ends, children, onClose }: FrameProps) {
  const run = useStore((s) => s.run);
  const preview = useChange(command);
  const most = useSimQuery<HoldingTermsView | null>('holdingTerms').answer?.value?.maxLevels ?? 0;
  const names = { company: about.company, owner: about.owner, most };
  const act = async () => {
    if (command === null || preview === null) return null;
    const refusal = await run(withTerms(command, preview), { quiet: preview.asks.length > 0 });
    return refusal === null ? null : refusalText(refusal, names, command.c);
  };
  const isReady = preview !== null && preview.refusal === null && preview.after !== null;
  return (
    <Dialog title={title} text={text} isWide disabled={!isReady} act={act} onCancel={() => onClose(null)} onDone={() => onClose(preview!.asks[0] === undefined ? t.done : fill(t.asked, { name: preview!.asks[0].name }))}>
      {children}
      {command !== null && (preview === null ? <p className="quiet" role="status">{t.working}</p> : <ChangePreview preview={preview} asked={command.c} aboutId={about.id} holdingId={about.holdingId ?? null} receiver={about.receiver ?? null} mineOutside={about.outside} names={names} ends={ends ?? null} />)}
      {command?.c === 'askToJoin' && isReady && <p className="quiet">{t.answersHim}</p>}
    </Dialog>
  );
}

function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T | null; options: { value: T; label: string; group?: string }[]; onChange(value: T): void }) {
  const id = useId(), groups = [...new Set(options.map(({ group }) => group))];
  const drawn = (group: string | undefined) => options.filter((one) => one.group === group).map((one) => <option key={one.value} value={one.value}>{one.label}</option>);
  return (
    <div className="choice">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value ?? ''} onChange={(e) => { const found = options.find((one) => String(one.value) === e.target.value); if (found !== undefined) onChange(found.value); }}>
        <option value="" disabled>{t.move.choose}</option>
        {groups.map((group) => (group === undefined ? drawn(group) : <optgroup key={group} label={group}>{drawn(group)}</optgroup>))}
      </select>
    </div>
  );
}

/** How many of those shares: all, unless they say otherwise. */
function Shares({ available, whole, name, onValid }: { available: number; whole: number; name: string; onValid(n: number | null): void }) {
  return (
    <AmountInput
      key={`${name}-${available}`} label={t.shares} unit="shares" available={available} initial={available} tooMuch={it.errors.insufficientShares} fillAll={t.allShares}
      echo={(n) => fill(t.unit, { part: partText(n / whole), name })} onValid={onValid}
    />
  );
}

/** Of a company in somebody's hands: how many shares it has in all, and how many of these are the player's own or that holding's. */
function useHeld(companyId: Id | null, fromId: Id | null) {
  const portfolio = useSimQuery<PortfolioRow[]>('portfolio').answer?.value;
  const groups = useSimQuery<GroupView[]>('groups').answer?.value;
  const terms = useSimQuery<HoldingTermsView | null>('holdingTerms').answer?.value;
  return useMemo(() => {
    const own = portfolio?.find((one) => one.companyId === companyId), whole = own === undefined ? 0 : Math.round(own.shares / own.stake);
    if (fromId === null) return own === undefined ? null : { shares: terms?.companies.find((one) => one.companyId === companyId)?.shares ?? own.shares, whole, own: own.stake };
    const link = joinGroups(groups ?? []).links.find((one) => one.companyId === companyId && one.ownerId === fromId);
    return link === undefined ? null : { shares: link.shares, whole: Math.round(link.shares / link.part), own: own?.stake ?? 0 };
  }, [portfolio, groups, terms, companyId, fromId]);
}

function MoveDialog({ change, onClose }: { change: Extract<Change, { kind: 'move' }>; onClose(done: string | null): void }) {
  const { companyId, name, fromId, fromName } = change;
  const via = useSimQuery<ViaOption[]>('via').answer?.value ?? [];
  const held = useHeld(companyId, fromId);
  const [chosen, setWhere] = useState<string | null>(change.toId === undefined ? null : String(change.toId));
  const [shares, setShares] = useState<number | null>(null);
  const targets = via.filter(({ holdingId }) => holdingId !== fromId && holdingId !== companyId);
  const groups = useSimQuery<GroupView[]>('groups').answer?.value ?? [];
  // Out of one that is all theirs it comes back to them.
  const view = joinGroups(groups), holders = view.nodes.find(({ id }) => id === fromId)?.others ?? [], isMine = holders.length === 1 && holders[0]!.part > 0.9999 && holders[0]!.id === groups[0]?.meId;
  // Or to the one holding that has all of it.
  const over = view.links.filter(({ companyId: id }) => id === fromId), above = holders.length === 0 && over.length === 1 ? view.nodes.find(({ id }) => id === over[0]!.ownerId)?.name : undefined;
  const options = [...(fromId === null ? [] : [{ value: 'up', label: isMine ? t.move.upMine : above !== undefined ? fill(t.move.upTo, { name: above }) : fill(t.move.up, { name: fromName }) }]), ...targets.map(({ holdingId, name: one }) => ({ value: String(holdingId), label: fill(t.move.under, { name: one }) }))];
  // With one place only there is nothing to choose.
  const where = chosen ?? (options.length === 1 ? options[0]!.value : null), to = where === null || where === 'up' ? null : Number(where), owner = targets.find(({ holdingId }) => holdingId === to)?.name ?? fromName;
  const command: GroupChangeCommand | null = where === null || shares === null ? null
    : to === null ? { c: 'handUp', holdingId: fromId!, companyId, shares } : { c: 'contribute', holdingId: to, companyId, shares, newShares: 0, ...(fromId !== null && { via: fromId }) };
  const outside = held === null || held === undefined ? undefined : { before: held.own, after: fromId === null && shares !== null ? held.own - shares / held.whole : held.own };
  return (
    <Frame title={fill(t.move.title, { name })} text={fromId === null ? t.move.textMine : fill(t.move.text, { from: fromName })} command={command} about={{ id: companyId, company: name, owner, outside, holdingId: to ?? fromId, receiver: fromId === null || to === null ? null : { name: fromName, of: owner } }} onClose={onClose}>
      <div className="change-form">
        <Choice<string> label={t.move.where} value={where} options={options} onChange={setWhere} />
        {held != null && <Shares available={held.shares} whole={held.whole} name={name} onValid={setShares} />}
      </div>
    </Frame>
  );
}

function BringDialog({ change: { holdingId, name }, onClose }: { change: OfHolding; onClose(done: string | null): void }) {
  const terms = useSimQuery<HoldingTermsView | null>('holdingTerms').answer?.value ?? null;
  const [chosen, setCompany] = useState<Id | null>(null);
  const [shares, setShares] = useState<number | null>(null);
  const may = (terms?.companies ?? []).filter((one) => one.companyId !== holdingId), companyId = chosen ?? (may.length === 1 ? may[0]!.companyId : null), one = may.find((each) => each.companyId === companyId);
  const command: GroupChangeCommand | null = one === undefined || shares === null ? null : { c: 'contribute', holdingId, companyId: one.companyId, shares, newShares: 0 };
  const whole = one === undefined ? 1 : Math.round(one.shares / one.part);
  return (
    <Frame title={fill(t.bring.title, { name })} text={t.bring.text} command={command} onClose={onClose} about={{ id: companyId ?? 0, company: one?.name ?? '', owner: name, holdingId, outside: one && { before: one.part, after: one.part - (shares ?? 0) / whole } }}>
      <div className="change-form">
        <Choice<Id> label={t.bring.which} value={companyId} options={may.map((each) => ({ value: each.companyId, label: each.name }))} onChange={setCompany} />
        {one !== undefined && <Shares available={one.shares} whole={whole} name={one.name} onValid={setShares} />}
      </div>
    </Frame>
  );
}

function HandUpDialog({ change: { holdingId, name, owned }, onClose }: { change: Extract<Change, { kind: 'handUp' }>; onClose(done: string | null): void }) {
  const [companyId, setCompany] = useState<Id | null>(owned.length === 1 ? owned[0]!.companyId : null);
  const [shares, setShares] = useState<number | null>(null);
  const one = owned.find((each) => each.companyId === companyId);
  return (
    <Frame title={fill(t.handUp.title, { name })} text={t.handUp.text} onClose={onClose} about={{ id: companyId ?? 0, company: one?.name ?? '', owner: name, holdingId }} command={one === undefined || shares === null ? null : { c: 'handUp', holdingId, companyId: one.companyId, shares }}>
      <div className="change-form">
        <Choice<Id> label={t.handUp.which} value={companyId} options={owned.map((each) => ({ value: each.companyId, label: each.name }))} onChange={setCompany} />
        {one !== undefined && <Shares available={one.shares} whole={Math.round(one.shares / one.part)} name={one.name} onValid={setShares} />}
      </div>
    </Frame>
  );
}

function MergeDialog({ change: { holdingId, name, into: others }, onClose }: { change: Extract<Change, { kind: 'merge' }>; onClose(done: string | null): void }) {
  const [into, setInto] = useState<Id | null>(others.length === 1 ? others[0]!.holdingId : null);
  return (
    <Frame
      title={fill(t.merge.title, { name })} text={fill(t.merge.text, { name })} onClose={onClose} about={{ id: into ?? 0, company: name, owner: others.find((one) => one.holdingId === into)?.name ?? '' }}
      command={into === null ? null : { c: 'mergeHoldings', fromId: holdingId, intoId: into }}
    >
      <div className="change-form"><Choice<Id> label={t.merge.into} value={into} options={others.map((one) => ({ value: one.holdingId, label: one.name }))} onChange={setInto} /></div>
    </Frame>
  );
}

function BranchDialog({ change: { holdingId, name, owned, myShares }, onClose }: { change: Extract<Change, { kind: 'branch' }>; onClose(done: string | null): void }) {
  const [subId, setSub] = useState<Id | null>(owned.length === 1 ? owned[0]!.companyId : null);
  const [shares, setShares] = useState<number | null>(null);
  return (
    <Frame title={fill(t.branch.title, { name })} text={t.branch.text} onClose={onClose} about={{ id: subId ?? 0, company: owned.find((one) => one.companyId === subId)?.name ?? '', owner: name, holdingId }} command={subId === null || shares === null ? null : { c: 'takeBranch', holdingId, subId, shares }}>
      <div className="change-form">
        <Choice<Id> label={t.branch.which} value={subId} options={owned.map((one) => ({ value: one.companyId, label: one.name }))} onChange={setSub} />
        <AmountInput label={t.branch.back} unit="shares" available={myShares} initial={myShares} tooMuch={it.errors.insufficientShares} fillAll={t.allShares} echo={fmtShares} onValid={setShares} />
      </div>
    </Frame>
  );
}

function JoinDialog({ change: { holdingId, name }, onClose }: { change: OfHolding; onClose(done: string | null): void }) {
  const answer = useSimQuery<JoinerView[]>('joiners', holdingId).answer;
  const [key, setKey] = useState<string | null>(null);
  const all = answer?.value ?? [], keyOf = ({ person, companyId }: JoinerView) => `${person.id}-${companyId}`, one = all.find((each) => keyOf(each) === key);
  return (
    <Frame
      title={fill(t.join.title, { name })} text={t.join.text} onClose={onClose} about={{ id: one?.companyId ?? 0, company: one?.companyName ?? '', owner: name, holdingId, receiver: one === undefined ? null : { name: one.person.name, of: name } }}
      command={one === undefined ? null : { c: 'askToJoin', holdingId, personId: one.person.id, companyId: one.companyId, shares: one.shares, newShares: 0 }}
    >
      {answer !== null && all.length === 0 && <p className="quiet">{t.join.none}</p>}
      {all.length > 0 && (
        <div className="change-form">
          <Choice<string>
            label={t.join.who} value={key} onChange={setKey}
            options={all.map((each) => ({ value: keyOf(each), label: fill(t.join.option, { person: each.person.name, part: partText(each.part), company: each.companyName }), group: each.isRelative ? t.join.relative : t.join.others }))}
          />
        </div>
      )}
    </Frame>
  );
}

function BuyoutDialog({ change: { holdingId, name, perShare, sellsFrom, otherShares }, onClose }: { change: Extract<Change, { kind: 'buyout' }>; onClose(done: string | null): void }) {
  const run = useStore((s) => s.run), cash = useStore((s) => s.header?.cash ?? 0);
  const [price, setPrice] = useState<Cents | null>(null);
  const act = async () => {
    const refusal = await run({ c: 'offerBuyout', holdingId, pricePerShare: price! }, { quiet: true });
    return refusal === null ? null : it.errors[refusal];
  };
  return (
    <Dialog title={fill(t.buyout.title, { name })} text={fill(t.buyout.text, { least: fmtExactMoney(sellsFrom) })} disabled={price === null} act={act} onCancel={() => onClose(null)} onDone={() => onClose(t.buyout.done)}>
      <div className="change-form buyout-form"><AmountInput
        label={t.buyout.price} available={Math.floor(Number.MAX_SAFE_INTEGER / Math.max(1, otherShares))} tooMuch={it.errors.invalidAmount}
        check={(value) => (value * otherShares > cash ? fill(t.buyout.tooMuch, { total: fmtExactMoney(value * otherShares), cash: fmtExactMoney(cash) }) : null)} hint={<span className="quiet">{groupPage.page.worthEach}: <EstimateText value={perShare} /></span>}
        echo={(value) => fill(t.buyout.ready, { total: fmtExactMoney(value * otherShares) })} onValid={setPrice}
      /></div>
    </Dialog>
  );
}

export function ChangeDialog({ change, onClose }: { change: Change; onClose(done: string | null): void }) {
  switch (change.kind) {
    case 'move': return <MoveDialog change={change} onClose={onClose} />;
    case 'bring': return <BringDialog change={change} onClose={onClose} />;
    case 'handUp': return <HandUpDialog change={change} onClose={onClose} />;
    case 'merge': return <MergeDialog change={change} onClose={onClose} />;
    case 'dissolve':
      return <Frame title={fill(t.dissolve.title, { name: change.name })} text={fill(t.dissolve.text, { name: change.name })} command={{ c: 'dissolveHolding', holdingId: change.holdingId }} about={{ id: change.holdingId, company: change.name, owner: change.name }} ends={change.to === 'mine' ? t.dissolvedMine : change.to === null ? t.dissolved : fill(t.dissolvedTo, { over: change.to.name })} onClose={onClose} />;
    case 'branch': return <BranchDialog change={change} onClose={onClose} />;
    case 'join': return <JoinDialog change={change} onClose={onClose} />;
    case 'buyout': return <BuyoutDialog change={change} onClose={onClose} />;
  }
}

/** A dialog that opens on a change, and says in the page what came of it. */
export function useChangeDialog(): { open(change: Change): void; dialog: ReactNode } {
  const [change, setChange] = useState<Change | null>(null);
  const tellDone = useStore((s) => s.tellDone);
  const onClose = (done: string | null) => {
    setChange(null);
    if (done === null) return;
    tellDone({ kind: 'done', text: done });
    focusOnMap();
  };
  return { open: setChange, dialog: change === null ? null : <ChangeDialog change={change} onClose={onClose} /> };
}

