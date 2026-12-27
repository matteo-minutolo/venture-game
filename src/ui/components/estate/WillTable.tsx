/** Who has what: the things in rows, the heirs in columns with their faces, and at the end of each row who commands afterwards. Every box is a button: it gives or takes; a number written on it is a part. */
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Id } from '../../../engine/types';
import type { EstateView, HeirView, LifePerson, RuleAfter } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { CompanyMark } from '../CompanyMark';
import { PersonFace } from '../person/Portrait';
import { ageText } from '../family/words';
import { moneyText, nameOf, partText, say } from './words';
import { partsByRule, shownParts, toggled, withPart, WHOLE } from './willDraft';
import type { Parts, RowKey, WillDraft } from './willDraft';

const t = estatePage.will;
export type Column = EstateView['relatives'][number];
interface Row { key: RowKey; name: string; help: string | null; value: number | null; rule: RuleAfter | null }

const rowsOf = (view: EstateView): Row[] => [
  ...[...view.rules].sort((a, b) => Number(b.isHolding) - Number(a.isHolding) || b.value - a.value).map((rule): Row => ({
    key: rule.company.id, name: rule.company.name, value: rule.value, rule,
    help: rule.isHolding ? (rule.inside === 1 ? t.insideOne : fill(t.inside, { n: fmtNumber(rule.inside) })) : rule.part > 0.9999 ? null : fill(t.partOf, { part: partText(rule.part) }),
  })),
  { key: 'cash', name: t.cash, help: null, value: view.cash, rule: null }, { key: 'rest', name: t.rest, help: t.restHelp, value: null, rule: null },
];

/** Who decides there afterwards, and who does today. */
function Ruler({ rule, meId }: { rule: RuleAfter; meId: Id }) {
  const { now, after, isHolding, isMine } = rule, nowName = now === null ? t.nobody : now.id === meId ? t.you : now.name;
  if (after === null) return <span className={now === null ? 'quiet' : isHolding ? 'loss' : 'weak'}>{isHolding && now !== null ? t.nobodyHolding : t.nobody}</span>;
  const before = now !== null && now.id === after.id && now.id !== meId ? null : fill(t.rulerNow, { name: nowName });
  return <span className="rules" title={before === null ? after.name : `${after.name}, ${before}`}><span className={isMine ? 'rules-mine' : undefined}>{after.name}</span>{before !== null && <small className="quiet">{before}</small>}</span>;
}

interface Props { view: EstateView; draft: WillDraft; columns: Column[]; meId: Id; mainId: Id | null; isStale: boolean; onRow(key: RowKey, parts: Parts | null): void; onHeir(id: Id): void; /** What divides all of it at once. */ children: ReactNode }

export function WillTable({ view, draft, columns, meId, mainId, isStale, onRow, onHeir, children }: Props) {
  const rows = rowsOf(view), box = useRef<HTMLDivElement>(null);
  const [here, setHere] = useState<[row: number, column: number]>([0, 0]);
  const [typed, setTyped] = useState<string | null>(null);
  const moved = useRef(false);
  const at: [number, number] = [Math.min(here[0], rows.length - 1), Math.min(here[1], Math.max(0, columns.length - 1))];
  useEffect(() => {
    if (!moved.current || typed !== null) return;
    moved.current = false;
    const cell = box.current?.querySelector<HTMLElement>(`[data-cell="${at.join('-')}"]`);
    cell?.focus({ preventScroll: true });
    cell?.scrollIntoView?.({ block: 'nearest' });
  });
  const go = (row: number, column: number) => {
    moved.current = true;
    setHere([Math.max(0, Math.min(rows.length - 1, row)), Math.max(0, Math.min(columns.length - 1, column))]);
  };
  // The rule divides the rest as anything else that nothing is said of.
  const free = [...view.rules.map(({ company }): Id | 'cash' => company.id), 'cash' as const].find((key) => !draft.rows.has(key));
  const shownOf = (key: RowKey): Parts => draft.rows.get(key) ?? draft.rows.get('rest') ?? (key !== 'rest' ? partsByRule(view, key) : free === undefined ? new Map() : partsByRule(view, free));
  const give = (key: RowKey, id: Id) => onRow(key, draft.rows.has(key) ? toggled(draft.rows.get(key)!, id) : key === 'rest' ? new Map([[id, WHOLE]]) : toggled(shownOf(key), id));
  const write = (key: RowKey, id: Id, text: string) => {
    const n = Number(text.replace(',', '.'));
    if (text.trim() === '' || !Number.isFinite(n)) return;
    const other = mainId !== null && mainId !== id ? mainId : columns.find(({ person }) => person.id !== id)?.person.id ?? null;
    onRow(key, withPart(shownOf(key), id, n * (WHOLE / 100), other));
  };
  const onKey = (e: KeyboardEvent, row: number, column: number) => {
    const to: Record<string, [number, number]> = { ArrowDown: [row + 1, column], ArrowUp: [row - 1, column], ArrowRight: [row, column + 1], ArrowLeft: [row, column - 1], Home: [row, 0], End: [row, columns.length - 1], PageDown: [rows.length - 1, column], PageUp: [0, column] };
    if (to[e.key] !== undefined) {
      e.preventDefault();
      go(...to[e.key]!);
    } else if (/^\d$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      setTyped(e.key);
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (draft.rows.has(rows[row]!.key)) onRow(rows[row]!.key, null);
    }
  };
  const heirOf = (id: Id): HeirView | undefined => view.heirs.find(({ person }) => person.id === id);
  const cell = ({ key, name }: Row, row: number, { person }: Column, column: number, parts: Parts, shown: ReadonlyMap<Id, number>, isRule: boolean) => {
    const n = parts.get(person.id) ?? 0, isHere = at[0] === row && at[1] === column, hundredths = shown.get(person.id) ?? 0, text = hundredths > 0 ? `${fmtNumber(hundredths)}%` : partText(n / WHOLE), who = nameOf(person);
    if (isHere && typed !== null) {
      const done = (keep: boolean, down = false) => {
        if (keep) write(key, person.id, typed);
        setTyped(null);
        go(down ? row + 1 : row, column);
      };
      return (
        <td key={person.id} className="typing">
          <input
            className="num" inputMode="decimal" autoFocus value={typed} aria-label={fill(t.edit, { person: who })} onChange={(e) => setTyped(e.target.value.replace(/[^\d.,]/g, ''))} onBlur={() => done(true)}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); done(true, true); } if (e.key === 'Escape') done(false); }}
          />
        </td>
      );
    }
    return (
      <td key={person.id} className={`${n > 0 ? 'has' : 'none'}${isRule ? ' by-rule' : ''}`}>
        <button
          type="button" data-cell={`${row}-${column}`} tabIndex={isHere ? 0 : -1} aria-pressed={n > 0} aria-label={fill(n > 0 ? t.cell : t.cellNone, { person: who, what: name, part: text })}
          style={{ backgroundSize: `${n / (WHOLE / 100)}% 100%` }} onFocus={() => { if (!isHere) setHere([row, column]); }} onKeyDown={(e) => onKey(e, row, column)} onClick={() => { setHere([row, column]); give(key, person.id); }}
        >
          {n > 0 ? text : <span aria-hidden="true">–</span>}
        </button>
      </td>
    );
  };
  return (
    <div ref={box} className={isStale ? 'will-table stale' : 'will-table'} data-testid="will-table">
      <table aria-label={t.table}>
        <thead>
          <tr>
            <th scope="col" className="will-what"><div className="will-quick">{children}</div><span>{t.goesOn}</span></th>
            {columns.map(({ person, relation, age }) => <Head key={person.id} person={person} relation={relationWord(relation, person.sex)} age={age} isMain={person.id === mainId} onHeir={() => onHeir(person.id)} />)}
            <th scope="col" className="will-ruler">{t.ruler}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const parts = shownOf(row.key), shown = shownParts(parts), isRule = !draft.rows.has(row.key);
            return (
              <tr key={row.key} className={row.rule?.isHolding === true ? 'is-holding' : undefined}>
                <th scope="row"><div>
                  {typeof row.key === 'number' ? <CompanyMark id={row.key} name={row.name} size="row" /> : <span className={`asset-sign sign-${row.key}`} aria-hidden="true" />}
                  <span className="will-name"><b title={row.name}>{row.name}</b>{row.help !== null && <small className="quiet">{row.help}</small>}</span>
                  {row.value !== null && <span className="num quiet">{moneyText(row.value)}</span>}
                </div></th>
                {columns.map((column, j) => cell(row, i, column, j, parts, shown, isRule))}
                <td className="will-ruler">
                  {row.rule !== null && <Ruler rule={row.rule} meId={meId} />}
                  {!isRule && <button type="button" className="undo-row" title={t.byRuleHelp} aria-label={fill(t.undo, { name: row.name })} onClick={() => onRow(row.key, null)}>×</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t.foot}<small className="quiet">{t.footTax}</small>{view.heirs.some(({ debt }) => debt > 0) && <small className="quiet">{t.footDebt}</small>}</th>
            {columns.map(({ person }) => {
              const heir = heirOf(person.id);
              return (
                <td key={person.id}>
                  {heir === undefined ? (
                    <><span className="quiet">{t.nothing}</span>{view.slighted.includes(person.id) && <span className="takes takes-badly" title={t.takesHelp.badly}>{say(t.takes.badly, person.sex)}</span>}</>
                  ) : (
                    <>
                      <strong className="num">{moneyText(heir.value + heir.debt)}</strong>
                      <small className="quiet num" aria-label={fill(t.taxOf, { tax: moneyText(heir.tax) })}>{moneyText(heir.tax)}</small>
                      {view.heirs.some(({ debt }) => debt > 0) && <small className="quiet num" aria-label={fill(t.debtOf, { debt: moneyText(heir.debt) })}>{moneyText(heir.debt)}</small>}
                      <span className={`takes takes-${heir.takes}`} title={t.takesHelp[heir.takes]}>{say(t.takes[heir.takes], person.sex)}</span>
                    </>
                  )}
                </td>
              );
            })}
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Head({ person, relation, age, isMain, onHeir }: { person: LifePerson; relation: string; age: number; isMain: boolean; onHeir(): void }) {
  const name = nameOf(person);
  return (
    <th scope="col" className={isMain ? 'will-heir main' : 'will-heir'}>
      <PersonFace id={person.id} name={name} size="card" />
      <b title={name}>{person.firstName}</b>
      <small className="quiet" title={ageText(age)}>{relation}, {age}</small>
      <button type="button" className="will-goes-on" aria-pressed={isMain} title={t.heirHelp} aria-label={fill(t.heirSet, { name })} onClick={onHeir}>{isMain ? t.heir : t.pick}</button>
    </th>
  );
}
