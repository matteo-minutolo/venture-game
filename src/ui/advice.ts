/**
 * What can be done about what holds a company back, and whether it is worth going on. Only from what the page of the company says
 * already to who has a post there: nothing hidden is read here.
 */
import type { Brake } from '../engine/inside';
import type { Cents, ExecArea, Stage } from '../engine/types';
import type { CompanyRow, CompanyView } from '../engine/viewTypes';
import { advice as t } from '../i18n/advice';
import { fmtMoney } from '../i18n/format';
import { fill, it } from '../i18n/it';

/** Where on the page it is done: the id of the button, or of what holds it. */
export type Place = `hire-${ExecArea}` | `team-${ExecArea}` | 'propose-replaceCeo' | 'propose-liquidation' | 'close-company' | 'add-money' | 'power-round' | 'power-course';

export interface Way {
  label: string;
  to: Place;
}

export interface Advice {
  text: string;
  ways: Way[];
  /** It takes hiring somebody, which they may do there, but not now. */
  cannotHire?: true;
}

const plain = (text: string): Advice => ({ text, ways: [] });

/** Of these an executive costs more than they save: see `tests/engine/advice.test.ts`. */
const SMALL: readonly Stage[] = ['idea', 'seed', 'early'];

function aboutPost(view: CompanyView, row: CompanyRow, brake: 'idea' | ExecArea): Advice {
  const area = brake === 'idea' ? 'product' : brake;
  const mayHire = view.mandate !== null && view.delegation !== null;
  const isEmpty = view.governance?.execs[area] === null;
  const isCost = area === 'finance' || area === 'operations';
  const words = { area: it.news.area[area] };
  if (isEmpty && isCost && SMALL.includes(row.stage)) return plain(fill(t.costs.small, words));
  const { empty, held } = isCost ? t.costs : t[brake as 'idea' | 'commercial' | 'product'];
  if (!isEmpty) {
    const canChange = mayHire && view.mandate!.dismiss === null;
    return { text: [fill(held, words), canChange && t.replace].filter(Boolean).join(' '), ways: canChange ? [{ label: t.go.team, to: `team-${area}` }] : [] };
  }
  if (!mayHire) return plain(fill(empty, words));
  return view.mandate!.hire === null
    ? { text: fill(empty, words), ways: [{ label: t.go.hire, to: `hire-${area}` }] }
    : { text: fill(empty, words), ways: [], cannotHire: true };
}

function aboutCash(view: CompanyView, row: CompanyRow): Advice {
  const own = view.founded?.addMoney?.block === null;
  const round = view.mandate?.round === null;
  const course = view.mandate?.course === null && view.governance?.course !== 'profit' && row.stage !== 'idea';
  const { lead, both, own: ownText, round: roundText, course: courseText } = t.cash;
  return {
    text: [lead, own && round ? both : own ? ownText : round && roundText, course && fill(courseText, { course: it.course.profit })].filter(Boolean).join(' '),
    ways: [
      ...(own ? [{ label: t.go.own, to: 'add-money' as const }] : []),
      ...(round ? [{ label: t.go.round, to: 'power-round' as const }] : []),
      ...(course ? [{ label: t.go.course, to: 'power-course' as const }] : []),
    ],
  };
}

/** What can be done about what holds it back most. */
export function adviceOn(view: CompanyView, row: CompanyRow, brake: Brake): Advice {
  if (brake === 'cash') return aboutCash(view, row);
  if (brake === 'fame') return plain(t.fame);
  if (brake !== 'lead') return aboutPost(view, row, brake);
  const mayPropose = view.canPropose && view.proposals.replaceCeo.reason === null;
  return { text: view.delegation !== null ? t.lead.me : t.lead.other, ways: mayPropose ? [{ label: t.go.ceo, to: 'propose-replaceCeo' }] : [] };
}

const isStill = (view: CompanyView) => view.inside?.outlook === 'flat' || view.inside?.outlook === 'down';

/** Why its sales are not expected to grow, beside what holds it back: nothing where they are. */
export function whyStill(view: CompanyView, row: CompanyRow): string[] {
  if (!isStill(view)) return [];
  if (row.stage === 'idea') return [t.why.idea];
  const isBad = row.sectorPhase === 'crisis' || row.sectorPhase === 'slowdown';
  return [...(isBad ? [t.why.market] : []), ...(row.stage === 'early' || row.stage === 'growth' ? [t.why.average] : [])];
}

/** Costs over sales, in parts of the sales of a year, from which a company that does not grow never breaks even. */
const FAR_OVER = 0.5;
/** Months behind the need for money to come: the pace of today. */
const PACE_MONTHS = 3;

/** By how much it lives beyond its sales, and what closing it would give back; null unless that has gone on for a year and no growth is expected. */
export function stopFigures(view: CompanyView, row: CompanyRow): { sales: Cents; costs: Cents; need: Cents; back: Cents | null } | null {
  const year = view.history?.slice(-12) ?? [];
  if (year.length < 12 || row.stage === 'idea' || row.listed || !isStill(view)) return null;
  const sum = (points: typeof year, of: 'revenue' | 'profit') => points.reduce((total, point) => total + point[of], 0);
  const [sales, loss] = [sum(year, 'revenue'), -sum(year, 'profit')];
  const pace = -sum(year.slice(-PACE_MONTHS), 'profit') * (12 / PACE_MONTHS);
  if (loss <= 0 || loss < FAR_OVER * sales || pace <= 0) return null;
  const cash = view.cash === null ? null : Math.max(0, (view.cash.low + view.cash.high) / 2);
  return { sales, costs: sales + loss, need: pace, back: row.myStake > 0 && cash !== null ? cash * row.myStake : null };
}

const roughly = (cents: Cents) => fmtMoney(Number(cents.toPrecision(2)));

export function stopAdvice(view: CompanyView, row: CompanyRow): Advice | null {
  const figures = stopFigures(view, row);
  if (figures === null) return null;
  const { sales, costs, need, back } = figures;
  const { now, back: gives, backWithOthers, nothing } = t.stop;
  // Under a euro there is nothing to give back.
  const end = back === null ? null : back < 100 ? nothing : fill(row.myStake === 1 ? gives : backWithOthers, { back: roughly(back) });
  const to = view.founded?.close === 'now' ? 'close-company' as const : view.canPropose && view.proposals.liquidation.reason === null ? 'propose-liquidation' as const : null;
  return {
    text: [fill(now, { sales: roughly(sales), costs: roughly(costs), need: roughly(need) }), end].filter(Boolean).join(' '),
    ways: to === null || back === null ? [] : [{ label: t.go.close, to }],
  };
}

/** Takes the player to where it is done, and opens it if it was closed. */
export function goTo(place: Place): void {
  const there = document.getElementById(place);
  const button = there instanceof HTMLButtonElement ? there : there?.querySelector('button');
  if (button === undefined || button === null) return;
  if (button.getAttribute('aria-expanded') === 'false') button.click();
  button.scrollIntoView({ block: 'center' });
  button.focus();
}
