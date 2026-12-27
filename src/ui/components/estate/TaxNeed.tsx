/** A tax against what there is to pay it with, and the roads there are where it is not enough: whoever does nothing would sell in a hurry, and command no more. */
import { useState } from 'react';
import { isHoldingId } from '../../../engine/holdingIds';
import type { CashWay, PactWay, TaxDueView, TaxNeedView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtNames, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { longDate, moneyText, yearOf } from './words';

const t = estatePage.need;

/** The cash is not enough, and nor is what the shares pay out in a year. */
export const isShort = ({ shortIso, earnedY, part }: TaxNeedView): boolean => shortIso !== null && earnedY < part;

/** What somebody decides: anywhere at all, which they could lose; with more than half, some of which can be sold; and companies with no holding over them. */
export interface Command { any: boolean; most: boolean; apart: boolean }
export const commandOver = (those: readonly { isHolding: boolean; part: number; isTheirs: boolean }[]): Command => {
  const theirs = those.filter(({ isTheirs }) => isTheirs);
  return { any: theirs.length > 0, most: theirs.some(({ part }) => part > 0.5), apart: theirs.some(({ isHolding }) => !isHolding) && !theirs.some(({ isHolding }) => isHolding) };
};

/**
 * `commands`: what they decide; `pacts`: what relatives would do for them; `heir`: whom it is about, if it is not who reads; `more`: the roads of
 * who can still change what is left. With no `need` only what gives command back.
 */
export function Roads({ need, ways, commands, pacts = [], heir = null, more = [] }: { need: TaxNeedView | null; ways: readonly CashWay[]; commands: Command; pacts?: readonly PactWay[]; heir?: string | null; more?: readonly string[] }) {
  const lines = [
    ...more, ...pacts.map(({ company, people }) => fill(heir === null ? t.pact : t.pactOf, { heir: heir ?? '', company: company.name, people: fmtNames(people.map(({ firstName }) => firstName)) })),
    ...(need === null ? [] : [
      ...(ways.length === 0 ? [] : [fill(t.dividend, { ways: fmtNames(ways.map(({ company, most }) => fill(t.way, { company: company.name, most: moneyText(most) }))) })]), commands.most ? t.sell : t.sellFew,
      ...(!commands.apart || ways.some(({ company }) => isHoldingId(company.id)) ? [] : [t.holding]), need.parts > 1 ? fill(t.time, { years: fmtNumber(need.parts) }) : t.timeOne,
    ]),
  ];
  return <ul className="estate-notes tax-roads">{lines.map((line) => <li key={line}>{line}</li>)}</ul>;
}

/** The roads, asked for: where there is little room for them. */
export function AskRoads(props: Parameters<typeof Roads>[0]) {
  const [isOpen, setOpen] = useState(false);
  return <> <button type="button" className="plain" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>{isOpen ? t.hide : t.whatNow}</button>{isOpen && <Roads {...props} />}</>;
}

/** What it comes to, in a word: whether waiting is enough. `todayIso`: the day it is looked at. */
export function verdictOf(need: TaxNeedView, todayIso: string, commands: Command, isYou = true): string {
  const lose = !commands.any ? '' : isYou ? t.lose : t.willLose;
  if (need.shortIso === null) return t.enough;
  if (!isShort(need)) return isYou ? t.earns : t.earnsOf;
  // The first part of all is asked for within a year.
  return need.cash < need.part || Date.parse(need.shortIso) - Date.parse(todayIso) < 367 * 86_400_000 ? fill(isYou ? t.shortNow : t.shortNowOf, { lose }) : fill(isYou ? t.short : t.shortOf, { year: yearOf(need.shortIso), lose });
}

/** What each of them is for: of one alone by its name; of more, which is of today and which was there. */
const dueText = ({ from }: TaxDueView, i: number, n: number): string => fill(n === 1 ? t.of : i === 0 ? t.now : t.before, { name: from?.firstName ?? estatePage.due.somebody });

/** The figures side by side, for who has it to pay: the cash stands above, with the rest of what is theirs. `isYou`: who reads is that one. */
export function TaxNeed({ need, todayIso, commands, isMinor, isYou = true }: { need: TaxNeedView; todayIso: string; commands: Command; isMinor: boolean; isYou?: boolean }) {
  const next = need.dues.reduce((first, one) => (one.nextIso < first ? one.nextIso : first), need.dues[0]?.nextIso ?? todayIso);
  return (
    <div className="tax-need" data-testid="tax-need">
      <dl>
        {need.dues.map((due, i) => <div key={i}><dt>{dueText(due, i, need.dues.length)}</dt><dd className="num">{moneyText(due.left)}</dd></div>)}
        <div><dt>{fill(t.yearly, { date: longDate(next) })}</dt><dd className="num">{moneyText(need.part)}</dd></div>
        <div><dt>{t.earned}</dt><dd className="num">{moneyText(need.earnedY)}</dd></div>
      </dl>
      <p className={isShort(need) ? 'weak' : 'quiet'}>{verdictOf(need, todayIso, commands, isYou)}{isMinor && isShort(need) && ` ${t.minor}`}</p>
    </div>
  );
}
