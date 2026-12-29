/** The company as it is being put together: what has been chosen so far, and what follows from it. */
import { useState } from 'react';
import type { Cents, Id } from '../../../engine/types';
import type { FoundingSector, FoundingView, LeaderView, MoneyMonthsView, SoughtAmong, SoughtPage, SoughtQuery, SoughtView } from '../../../engine/viewTypes';
import { fmtHeld, fmtMonths, fmtStars } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import { fill } from '../../../i18n/it';
import type { LayeredLogo } from '../../../logos/v2/model';
import type { SimClient } from '../../../worker/client';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';

const t = founding.money;

/** As many proposals of a logo as are seen together. */
export const PROPOSALS = 8;

/** From 0, in the order of the page. */
export type Step = 0 | 1 | 2 | 3;

export interface ChosenLogo {
  logo: LayeredLogo;
  name: string;
  sectorId: string;
}
/** Whether it was chosen for a company other than the one being put together now. */
export const isForAnother = (chosen: ChosenLogo, name: string, sectorId: string | null) =>
  chosen.name !== name || chosen.sectorId !== sectorId;

/** Who is to lead it, on the terms the player has said yes to. The name is kept to say who is gone. */
export interface AcceptedLeader {
  id: Id;
  name: string;
  payM: Cents;
  sharesPermille: number;
  /** Found by the player, and among whom; absent for one of the month's few. */
  among?: SoughtAmong;
}
export const isAccepted = (lead: Draft['lead'], { person, payM, sharesPermille }: LeaderView) =>
  lead !== null && lead !== 'me' && lead.id === person.id && lead.payM === payM && lead.sharesPermille === sharesPermille;

export interface Draft {
  step: Step;
  /** The last one that has been seen. */
  reached: Step;
  name: string;
  sectorId: string | null;
  /** Which proposals are on show. */
  page: number;
  /** The logo the player has chosen or drawn, and for what; null while it is the first of the proposals. */
  chosen: ChosenLogo | null;
  /** The last logo they have made, by hand or in words: kept until they make another. */
  mine: LayeredLogo | null;
  /** One they had chosen among proposals no longer on show: kept until they leave another behind. */
  earlier: LayeredLogo | null;
  lead: 'me' | AcceptedLeader | null;
  /** Null while what is written is not an amount that can be put in. */
  capital: Cents | null;
  /** Just as it was written. */
  amountText: string;
  /** Null until the player says otherwise. */
  poolPermille: number | null;
}

const NOTHING: Draft = {
  step: 0, reached: 0, name: '', sectorId: null, page: 0, chosen: null, mine: null, earlier: null,
  lead: null, capital: null, amountText: '', poolPermille: null,
};

/** One for each game: to look at a person or a sector, the player leaves the page and comes back. */
const kept = new WeakMap<SimClient, Draft>();

/** The same through a reload of the page, for as long as the tab is open: one game's at a time. */
const STORED = 'founding-draft';
const VERSION = 1;

function store(gameId: string | null, draft: Draft | null): void {
  try {
    if (draft === null) sessionStorage.removeItem(STORED);
    else if (gameId !== null) sessionStorage.setItem(STORED, JSON.stringify({ version: VERSION, gameId, draft }));
  } catch {
    // The browser keeps nothing: it is still there until the page is left.
  }
}

function stored(gameId: string | null): Draft | null {
  try {
    const found = JSON.parse(sessionStorage.getItem(STORED) ?? 'null') as { version: number; gameId: string; draft: Draft } | null;
    return found !== null && found.version === VERSION && gameId !== null && found.gameId === gameId ? { ...NOTHING, ...found.draft } : null;
  } catch {
    return null;
  }
}

export function useDraft() {
  const client = useStore((s) => s.client);
  const gameId = useStore((s) => s.gameId);
  const [draft, setDraft] = useState(() => (client === null ? undefined : kept.get(client)) ?? stored(gameId) ?? NOTHING);
  return {
    draft,
    change(part: Partial<Draft>) {
      setDraft((before) => {
        const after = { ...before, ...part };
        if (client !== null) kept.set(client, after);
        store(gameId, after);
        return after;
      });
    },
    forget() {
      if (client !== null) kept.delete(client);
      store(gameId, null);
    },
  };
}

/** What is usually kept for executives, unless the game allows less. */
const USUAL_POOL = 100;
const POOL_STEP = 50;

export const poolOf = (draft: Draft, { poolMostPermille }: FoundingView) => Math.min(draft.poolPermille ?? USUAL_POOL, poolMostPermille);

/** What is the player's own, in thousandths: neither the leader's nor kept for executives. */
export const mineOf = (draft: Draft, view: FoundingView, leader: LeaderView | null) =>
  1000 - poolOf(draft, view) - (leader?.sharesPermille ?? 0);

export const poolChoices = ({ poolMostPermille }: FoundingView): number[] =>
  Array.from({ length: Math.floor(poolMostPermille / POOL_STEP) + 1 }, (_, i) => i * POOL_STEP);

/** Thousandths as a percentage: 6%, 2,5%. */
export const fmtPermille = (permille: number) => `${fmtStars(permille / 10)}%`;

/** What the company spends in its first month. */
export const spendM = (sector: FoundingSector, leader: LeaderView | null): Cents => (leader === null ? sector.leanCostsM : sector.costsM + leader.payM);

/** What reaches the company of what is put in. */
export const netOf = (capital: Cents, { cost }: FoundingView): Cents => capital - Math.round(capital * cost);

const DAYS_A_MONTH = 30.44;
/** Months in words, as years where they are: 3 anni. The day more is for the rounding. */
export const monthsText = (months: number) => fmtHeld(months * DAYS_A_MONTH + 1);

/** Null while it is being worked out. */
export type MoneyMonths = MoneyMonthsView | 'unknown' | null;

/** In words: circa 7 mesi. */
export function lastsText({ months, orMore }: MoneyMonthsView): string {
  if (months === 0) return t.underMonth;
  return fill(orMore ? t.orMore : t.about, { time: fmtMonths(months) });
}

/**
 * For how many whole months the money put in lasts, as the game works it out: the costs grow with the company. `payM` is null if the player leads it. An
 * answer about other figures does not count.
 */
export function useMoneyMonths(sectorId: string, capital: Cents, payM: Cents | null): MoneyMonths {
  const { answer, failed } = useSimQuery<MoneyMonthsView>('moneyMonths', sectorId, capital, payM);
  const isOfThese = answer?.args[0] === sectorId && answer.args[1] === capital && answer.args[2] === payM;
  if (isOfThese) return answer.value;
  return failed ? 'unknown' : null;
}

/** Asked for nobody: nothing is looked up. */
const NOBODY = '\u0000';
/** Whoever the player has found by themself, as they answer now: null for nobody, and `waiting` until it is known. Those of the month's few are in their own list. */
export function useSoughtLead(sectorId: string, lead: Draft['lead']): { row: SoughtView | null; isWaiting: boolean; failed: boolean } {
  const sought = lead !== null && lead !== 'me' && lead.among !== undefined ? lead : null;
  const query: SoughtQuery = { post: { kind: 'founding', sectorId }, among: sought?.among ?? 'known', name: sought?.name ?? NOBODY, sort: 'ability', onlyComing: false, offset: 0, limit: 100 };
  const { answer, failed } = useSimQuery<SoughtPage>('sought', query);
  if (sought === null) return { row: null, isWaiting: false, failed: false };
  const isOfThis = JSON.stringify(answer?.args[0]) === JSON.stringify(query);
  return { row: isOfThis ? answer!.value.rows.find(({ person }) => person.id === sought.id) ?? null : null, isWaiting: !isOfThis && !failed, failed };
}

/** The least, and so many times as much: amounts ready to be chosen. */
const TIMES = [1, 2, 4, 8];
export const readyAmounts = ({ minCapital }: FoundingSector): Cents[] => TIMES.map((times) => minCapital * times);
