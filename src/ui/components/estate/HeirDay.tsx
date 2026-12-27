/** What somebody finds the day they come after who is played: the same words before one retires, on the day of the passage, and beside the figure that stands at the top of every page. */
import type { ReactNode } from 'react';
import type { HeirDayView, LifePerson } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtExactMoney, fmtNames, fmtNumber } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { EstimateText } from '../EstimateText';
import { partText } from '../group/knots';
import { commandOver, isShort, Roads, TaxNeed } from './TaxNeed';
import type { Command } from './TaxNeed';
import { moneyText, nameOf } from './words';

const t = estatePage.passage;
const MOST_COMPANIES = 5;

export const Block = ({ title, className, children }: { title?: string; className: string; children: ReactNode }) => <section className={`passage-block ${className}`}>{title !== undefined && <h2>{title}</h2>}{children}</section>;

/** The first of them by name, and how many more there are. */
export const someOf = (those: readonly { name: string }[]): string => (those.length <= MOST_COMPANIES - 1 ? fmtNames(those.map(({ name }) => name)) : `${those.slice(0, MOST_COMPANIES - 2).map(({ name }) => name).join(', ')} e ${fmtNumber(those.length - MOST_COMPANIES + 2)} altri`);

export const commandIn = ({ held, person }: HeirDayView): Command => commandOver(held.map(({ isHolding, part, ruler }) => ({ isHolding, part, isTheirs: ruler?.id === person.id })));

/** Who decides there from that day; `isYou`: who reads is the heir already. */
function rulerText({ ruler, leader }: HeirDayView['held'][number], { person }: HeirDayView, isYou: boolean): string {
  if (ruler !== null) return ruler.id !== person.id ? fill(t.rulesOther, { name: ruler.name }) : isYou ? t.rules : fill(t.rulesOther, { name: person.firstName });
  return leader === null ? t.rulesNobody : leader.id !== person.id ? fill(t.ledBy, { name: leader.name }) : isYou ? t.ledByYou : fill(t.ledBy, { name: person.firstName });
}

/** The figure is that of every other page from then on; what is owed is under it, and is not taken from it. Of somebody else, before it is theirs, who would command is said under its own title, with what mends it. */
export function Yours({ day, isYou = true, more }: { day: HeirDayView; isYou?: boolean; more?: ReactNode }) {
  const { worth, cash, held, need, person, isLeftOut, gone } = day;
  return (
    <Block {...(isYou && { title: t.yours })} className="block-yours">
      {isYou && isLeftOut && <p className="weak">{fill(t.leftOut, { name: gone.person.firstName })}</p>}
      <p className="passage-worth" data-testid="heir-worth"><strong><EstimateText value={worth} /></strong> <span className="quiet">{t.worth}{need !== null && `, ${fill(t.worthOwed, { left: moneyText(need.left) })}`}</span></p>
      <ul><li><span>{t.cash}</span><b className="num">{moneyText(Math.max(0, cash))}</b></li></ul>
      {!isYou && held.length > 0 && <h2 className="heir-rules">{estatePage.will.ruler}</h2>}
      <ul>
        {held.slice(0, MOST_COMPANIES).map((one) => <li key={one.company.id}><span>{one.company.name} <small className="quiet num">{partText(one.part)}</small></span><b className={one.ruler?.id === person.id ? 'rules-mine' : 'quiet'} title={one.ruler === null ? t.noMost : undefined}>{rulerText(one, day, isYou)}</b></li>)}
      </ul>
      {held.length > MOST_COMPANIES && <p className="quiet">{fill(t.restShares, { n: fmtNumber(held.length - MOST_COMPANIES) })}</p>}
      {!isYou && day.firstMonth !== null && <p className="weak">{firstMonthOf(day.firstMonth)}</p>}
      {more}
    </Block>
  );
}

export function Owed({ day, todayIso, isYou = true }: { day: HeirDayView; todayIso: string; isYou?: boolean }) {
  return day.need === null ? null : <Block title={estatePage.need.title} className="block-tax"><TaxNeed need={day.need} todayIso={todayIso} commands={commandIn(day)} isMinor={day.isMinor} isYou={isYou} /></Block>;
}

/** What can be done where the cash is not enough, or where they do not command and could. */
export function WhatNow({ day, isYou = true }: { day: HeirDayView; isYou?: boolean }) {
  const short = day.need !== null && isShort(day.need) ? day.need : null;
  if (short === null && day.pacts.length === 0) return null;
  return (
    <Block title={estatePage.need.whatNow} className="block-roads">
      <Roads need={short} ways={day.ways} commands={commandIn(day)} pacts={day.pacts} heir={isYou ? null : day.person.firstName} />
    </Block>
  );
}

/** Their cash does not cover the first month: what a figure so small means. */
export const firstMonthOf = ({ comesIn, goesOut }: NonNullable<HeirDayView['firstMonth']>): string => fill(t.firstMonth, { comesIn: fmtExactMoney(comesIn), goesOut: fmtExactMoney(goesOut) });

/** Why what the others have had does not go with the figure above: the tax counts the same for all, who looks at their own shares does not. */
export const byTaxOf = ({ value, person }: HeirDayView, isYou = true): string => fill(isYou ? t.byTax : t.byTaxOf, { value: moneyText(value), name: person.firstName });

/** What each of the others has had, in words. */
export const othersOf = ({ others }: HeirDayView): { person: LifePerson; name: string; text: string }[] =>
  others.map(({ person, value, tax }) => ({ person, text: fill(tax > 0 ? t.othersOwe : t.othersGet, { name: person.firstName, value: moneyText(value), tax: moneyText(tax) }), name: nameOf(person) }));
