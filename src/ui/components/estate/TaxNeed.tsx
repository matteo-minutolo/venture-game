/** A tax against what there is to pay it with, and the roads there are where it is not enough: whoever does nothing would sell in a hurry, and command no more. */
import { useState } from 'react';
import { isHoldingId } from '../../../engine/holdingIds';
import type { CashWay, TaxNeedView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNames, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { longDate, moneyText, yearOf } from './words';

const t = estatePage.need;

/** The cash is not enough, and nor is what the shares pay out in a year. */
export const isShort = ({ shortIso, earnedY, part }: TaxNeedView): boolean => shortIso !== null && earnedY < part;

/** `more`: the roads of who can still change what is left. */
export function Roads({ need, ways, more = [] }: { need: TaxNeedView; ways: readonly CashWay[]; more?: readonly string[] }) {
  const lines = [
    ...more, ...(ways.length === 0 ? [] : [fill(t.dividend, { ways: fmtNames(ways.map(({ company, most }) => fill(t.way, { company: company.name, most: moneyText(most) }))) })]), t.sell, ...(ways.some(({ company }) => isHoldingId(company.id)) ? [] : [t.holding]),
    need.parts > 1 ? fill(t.time, { years: fmtNumber(need.parts) }) : t.timeOne,
  ];
  return <ul className="estate-notes tax-roads">{lines.map((line) => <li key={line}>{line}</li>)}</ul>;
}

/** The roads, asked for: where there is little room for them. */
export function AskRoads(props: Parameters<typeof Roads>[0]) {
  const [isOpen, setOpen] = useState(false);
  return <> <button type="button" className="plain" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>{isOpen ? t.hide : t.whatNow}</button>{isOpen && <Roads {...props} />}</>;
}

/** What it comes to, in a word: whether waiting is enough. `todayIso`: the day it is looked at. */
export function verdictOf(need: TaxNeedView, todayIso: string): string {
  if (need.shortIso === null) return t.enough;
  if (!isShort(need)) return t.earns;
  // The first part of all is asked for within a year.
  return need.cash < need.part || Date.parse(need.shortIso) - Date.parse(todayIso) < 367 * 86_400_000 ? t.shortNow : fill(t.short, { year: yearOf(need.shortIso) });
}

/** The figures side by side, for who has it to pay. */
export function TaxNeed({ need, nextIso, todayIso }: { need: TaxNeedView; nextIso: string; todayIso: string }) {
  return (
    <div className="tax-need" data-testid="tax-need">
      <dl>
        <div><dt>{t.left}</dt><dd className="num">{moneyText(need.left)}</dd></div>
        <div><dt>{fill(t.yearly, { date: longDate(nextIso) })}</dt><dd className="num">{moneyText(need.part)}</dd></div>
        <div><dt>{t.cash}</dt><dd className="num">{moneyText(need.cash)}</dd></div>
        <div><dt>{t.earned}</dt><dd className="num">{moneyText(need.earnedY)}</dd></div>
      </dl>
      <p className={isShort(need) ? 'weak' : 'quiet'}>{verdictOf(need, todayIso)}</p>
    </div>
  );
}
