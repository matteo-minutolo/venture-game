/** The will: what each would have if it were today, who would command, and what they would think of it; it follows every change, and is worth nothing until it is signed. */
import { Children, useMemo, useState } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateNowView, EstateView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtDate, fmtNames, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { draftOf, equally, isSame, MORE_THAN_HALF, partsByRule, WHOLE, willOf, withPart } from './willDraft';
import type { Parts, RowKey, WillDraft } from './willDraft';
import { Arrivals } from './Arrivals';
import { WillTable } from './WillTable';
import type { Column } from './WillTable';
import { someOf } from './HeirDay';
import { AskRoads, commandOver, isShort } from './TaxNeed';
import { moneyText, nameOf, ruleOf, say, yearOf } from './words';

const t = estatePage.will, n = estatePage.need;
/** As many as fit side by side; a seventh is asked for. */
const MOST_COLUMNS = 6;

/** Who has something, or is named in the will, and then the nearest of the others. */
function columnsOf(view: EstateView, draft: WillDraft, added: readonly Id[]): Column[] {
  const named = new Set<Id>([...view.heirs.map(({ person }) => person.id), ...[...draft.rows.values()].flatMap((parts) => [...parts.keys()]), ...(draft.heirId === null ? [] : [draft.heirId]), ...added]);
  const those = view.relatives.filter(({ person }) => named.has(person.id)), others = view.relatives.filter(({ person }) => !named.has(person.id));
  const shown = new Set([...those, ...others.slice(0, Math.max(0, MOST_COLUMNS - those.length))].map(({ person }) => person.id));
  return view.relatives.filter(({ person }) => shown.has(person.id));
}

function Picker({ label, people, onPick }: { label: string; people: Column[]; onPick(id: Id): void }) {
  return (
    <select aria-label={label} value="" onChange={(e) => onPick(Number(e.target.value))}>
      <option value="" disabled>{label}</option>
      {people.map(({ person }) => <option key={person.id} value={person.id}>{nameOf(person)}</option>)}
    </select>
  );
}

const MOST_ALERTS = 3;
/** What is worth stopping for: a holding that nobody would command, companies the same, who would be hurt, who is a child. */
function Alerts({ view, meId, main, onFix }: { view: EstateView; meId: Id; main: Column | undefined; onFix(companyId: Id): void }) {
  const [isOpen, setOpen] = useState(false);
  const a = t.alerts, had = view.rules.filter(({ now, after, isSure, isHolding }) => now !== null && (after === null || (isHolding && !isSure)));
  const hurt = view.relatives.filter(({ person }) => view.slighted.includes(person.id)).map(({ person }) => person.firstName), minors = view.heirs.filter(({ isMinor }) => isMinor);
  const works = had.filter(({ isHolding }) => !isHolding).map(({ company }) => company.name);
  const isWhole = view.rules.find(({ isHolding, inside, after }) => isHolding && inside > 0 && after !== null);
  const isFull = had.length > 0 && hurt.length > 0;
  const poor = view.needs.filter(isShort), mine = poor.find(({ personId }) => personId === main?.person.id), before = mine?.dues.filter(({ fromId }) => fromId !== meId) ?? [], theirs = view.relatives.filter(({ person }) => person.id !== main?.person.id && poor.some(({ personId }) => personId === person.id));
  // The gravest first. On a small window they are not to push the table away: past a few the others wait to be asked for.
  const lines = Children.toArray([
    had.filter(({ isHolding }) => isHolding).map(({ company, inside, after }) => (
      <li key={company.id} className="strong">{after === null ? fill(a.blocked, { company: company.name, n: fmtNumber(inside) }) : fill(a.divided, { company: company.name, name: after.name })}{main !== undefined && <> <button type="button" className="plain" onClick={() => onFix(company.id)}>{fill(a.fix, { name: main.person.firstName })}</button></>}</li>
    )),
    mine !== undefined && (
      <li className="strong" data-testid="will-need">
        {fill(n.will, { name: main!.person.firstName, left: moneyText(mine.left), cash: moneyText(mine.cash), year: yearOf(mine.shortIso!), lose: view.rules.some(({ isMine }) => isMine) ? n.willLose : '' })}
        {before.length > 0 && ` ${fill(n.willBefore, { now: moneyText(mine.left - before.reduce((sum, { left }) => sum + left, 0)), old: moneyText(before.reduce((sum, { left }) => sum + left, 0)), from: fmtNames(before.map(({ from }) => from?.firstName ?? estatePage.due.somebody)) })}`}
        <AskRoads need={mine} ways={view.ways} commands={commandOver(view.rules.map(({ company, isHolding, after }) => ({ isHolding, part: view.heirs.find(({ person }) => person.id === main!.person.id)?.shares.find(({ id }) => id === company.id)?.part ?? 0, isTheirs: after?.id === main!.person.id })))} pacts={mine.personId === view.heirs[0]?.person.id ? view.heirPacts : []} heir={main!.person.firstName} more={[fill(n.leaveCash, { name: main!.person.firstName })]} />
      </li>
    ),
    main !== undefined && view.heirs.length > 0 && !view.heirs.some(({ person }) => person.id === main.person.id) && <li className="strong">{say(a.empty, main.person.sex, { name: main.person.firstName })}</li>,
    theirs.length > 0 && <li>{fill(n.willMore, { names: fmtNames(theirs.map(({ person }) => person.firstName)) })}</li>,
    works.length > 0 && <li>{fill(a.nobody, { companies: someOf(works.map((name) => ({ name }))) })}</li>,
    hurt.length > 0 && <li>{fill(hurt.length === 1 ? a.slighted : a.slightedMany, { names: fmtNames(hurt) })}</li>,
    !isFull && poor.length === 0 && minors.slice(0, 1).map(({ person }) => <li key={person.id} className="quiet">{fill(a.minor, { name: person.firstName })}</li>),
    had.length === 0 && poor.length === 0 && <li className="quiet">{t.help}</li>,
    had.length === 0 && isWhole !== undefined && <li className="quiet">{fill(a.holding, { company: isWhole.company.name })}</li>,
  ]);
  const isLong = lines.length > MOST_ALERTS, shown = isLong && !isOpen ? lines.slice(0, MOST_ALERTS - 1) : lines;
  return (
    <ul className="will-alerts" aria-live="polite" data-testid="will-alerts">
      {shown}
      {isLong && <li className="more"><button type="button" className="plain" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>{isOpen ? a.fewer : fill(a.more, { n: fmtNumber(lines.length - shown.length) })}</button></li>}
    </ul>
  );
}

/** Nobody would go on: said here as in Casa, with where to do something about it. */
function Last({ isMinor, onHome }: { isMinor: boolean; onHome(): void }) {
  const { title, text, textMinor, go } = estatePage.last;
  return <div className="estate-last" role="status" data-testid="line-ends"><p><strong>{title}.</strong> {isMinor ? textMinor : text}</p><button type="button" className="control" onClick={onHome}>{go}</button></div>;
}

/** `today`: what needs no working out; the rest is asked once, for what is written or for what is being written. */
export function Will({ meId, today, onHome }: { meId: Id; today: EstateNowView; onHome(): void }) {
  /** Null until something is touched. */
  const [touched, setTouched] = useState<WillDraft | null>(null), [added, setAdded] = useState<Id[]>([]);
  const asked = useMemo(() => (touched === null ? null : willOf(touched)), [touched]);
  const next = useSimQuery<EstateView | null>('estate', ...(touched === null ? [] : [asked]));
  const run = useStore((s) => s.run), tellDone = useStore((s) => s.tellDone);
  const [refusal, setRefusal] = useState<string | null>(null);
  const view = next.answer?.value ?? null;
  // Of a game of before, who would be left with nobody: the way out is here, and not only where one retires.
  const find = today.arrivals?.wouldEnd === true ? <Arrivals arrivals={today.arrivals} /> : null;
  const last = today.isLast && find === null ? <Last isMinor={!today.isOfAge} onHome={onHome} /> : null;
  if (today.relatives.length === 0) return <>{find}{last}{find === null && last === null && <p className="empty">{estatePage.nobody}</p>}</>;
  if (view === null) return next.failed ? <p className="empty">{estatePage.failed}</p> : null;
  const written = draftOf(today.will), draft = touched ?? written, isChanged = !isSame(draft, written);
  const isStale = touched !== null && JSON.stringify(next.answer?.args ?? []) !== JSON.stringify([asked]);
  const columns = columnsOf(view, draft, added), mainId = draft.heirId ?? view.heirs[0]?.person.id ?? null, main = columns.find(({ person }) => person.id === mainId);
  const change = (part: Partial<WillDraft>) => { setRefusal(null); setTouched({ ...draft, ...part }); };
  const onRow = (key: RowKey, parts: Parts | null) => {
    const rows = new Map(draft.rows);
    if (parts === null) rows.delete(key);
    else rows.set(key, parts);
    change({ rows });
  };
  const allTo = (parts: Parts, heirId: Id | null = draft.heirId) => change({ heirId, rows: new Map<RowKey, Parts>([['rest', parts]]) });
  const sign = async () => {
    const why = await run({ c: 'writeWill', will: asked });
    if (why !== null) { setRefusal(it.errors[why]); return; }
    setTouched(null);
    tellDone({ kind: 'done', text: t.signed });
  };
  const years = view.taxYears > 1 ? fill(t.years, { n: fmtNumber(view.taxYears) }) : '', others = view.relatives.filter((one) => !columns.includes(one));
  const debts = view.heirs.reduce((sum, one) => sum + one.debt, 0), debt = debts === 0 ? '' : fill(t.debt, { debt: moneyText(debts) });
  return (
    <div className="will">
      {find}{last}
      <p className="will-sum" title={t.sumHelp}><span className="quiet">{t.today}</span> <strong>{view.tax > 0 ? fill(t.sum, { total: moneyText(view.total + debts), debt, tax: moneyText(view.tax), years }) : fill(t.noTax, { total: moneyText(view.total + debts), debt })}</strong></p>
      <p className="will-tax quiet">{fill(t.taxRule, ruleOf(view.taxRule))}</p>
      <WillTable view={view} draft={draft} columns={columns} meId={meId} mainId={mainId} isStale={isStale} onRow={onRow} onHeir={(heirId) => change({ heirId })}>
        <Picker label={t.all} people={columns} onPick={(id) => allTo(new Map([[id, WHOLE]]), id)} />
        <button type="button" className="control small" onClick={() => allTo(equally(view.heirs.length > 1 ? view.heirs.map(({ person }) => person.id) : columns.map(({ person }) => person.id)))}>{t.equal}</button>
        <button type="button" className="control small" disabled={draft.rows.size === 0 && draft.heirId === null} onClick={() => change({ heirId: null, rows: new Map() })}>{t.law}</button>
        {others.length > 0 && <Picker label={t.add} people={others} onPick={(id) => setAdded([...added, id])} />}
      </WillTable>
      <footer className="will-foot">
        <Alerts view={view} meId={meId} main={main} onFix={(id) => { if (mainId !== null) onRow(id, withPart(draft.rows.get(id) ?? partsByRule(view, id), mainId, MORE_THAN_HALF, columns.find(({ person }) => person.id !== mainId)?.person.id ?? null)); }} />
        <div className="will-sign">
          {view.omitted !== null && <p data-testid="will-omitted"><strong>{fill(draft.heirId === view.omitted.id ? t.omittedHeir : t.omittedMost, { name: nameOf(view.omitted) })}</strong></p>}
          <p className={refusal !== null || view.block !== null ? 'loss' : 'quiet'} role="status">
            {refusal ?? (view.block !== null ? it.errors[view.block] : isChanged ? t.changed : today.will === null ? `${t.none} ${t.rule}` : fill(t.written, { date: fmtDate(today.will.writtenIso) }))}
          </p>
          <div>
            {isChanged && <button type="button" className="plain" onClick={() => setTouched(null)}>{t.undoAll}</button>}
            {!isChanged && today.will !== null && <ProposalButton label={t.tear} className="plain" proposal={{ title: t.tearTitle, text: t.tearText, facts: [], command: { c: 'writeWill', will: null }, quiet: true, done: t.torn }} onDone={(text) => { setTouched(null); tellDone({ kind: 'done', text }); }} />}
            <button type="button" className="primary" disabled={!isChanged || isStale || view.block !== null} onClick={() => void sign()}>{t.sign}</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
