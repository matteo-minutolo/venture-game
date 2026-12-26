/** A holding as it is being put together, kept while the player looks at something else. */
import { useState } from 'react';
import type { Cents, Id } from '../../../engine/types';
import type { HoldingTermsView } from '../../../engine/viewTypes';
import type { SimClient } from '../../../worker/client';
import { useStore } from '../../store';
import type { LogoDraft } from '../founding/LogoStep';

export type HoldingStep = 0 | 1 | 2;
export interface HoldingDraft extends LogoDraft {
  step: HoldingStep;
  reached: HoldingStep;
  name: string;
  /** What goes in, and how many shares of it; null until the player has chosen: all their companies, but no holding, and nothing of what is in another. */
  shares: ReadonlyMap<Id, number> | null;
  capital: Cents | null;
  /** Null until the player writes an amount of their own. */
  amountText: string | null;
  /** The holding it goes under; null for none. */
  under: Id | null;
}
const NOTHING: HoldingDraft = { step: 0, reached: 0, name: '', page: 0, chosen: null, mine: null, earlier: null, shares: null, capital: null, amountText: null, under: null };
const kept = new WeakMap<SimClient, HoldingDraft>();

export function useHoldingDraft() {
  const client = useStore((s) => s.client);
  const [draft, setDraft] = useState(() => (client === null ? undefined : kept.get(client)) ?? NOTHING);
  return {
    draft,
    change(part: Partial<HoldingDraft>) {
      setDraft((before) => {
        const after = { ...before, ...part };
        if (client !== null) kept.set(client, after);
        return after;
      });
    },
    forget() { if (client !== null) kept.delete(client); },
  };
}

export type Candidate = HoldingTermsView['companies'][number];
/** What goes in as things are: never more than there is, nor what may not. */
export const goingIn = ({ shares }: HoldingDraft, { companies, mother }: HoldingTermsView): { one: Candidate; shares: number }[] =>
  companies.flatMap((one) => {
    const count = one.block !== null ? 0 : shares === null ? (mother === null && !one.isHolding ? one.shares : 0) : Math.min(shares.get(one.companyId) ?? 0, one.shares);
    return count > 0 ? [{ one, shares: count }] : [];
  });
/** What it must have in cash to last its first year with so many companies. */
export const leastFor = ({ leastCapital, perCompanyY }: HoldingTermsView, companies: number): Cents => leastCapital + perCompanyY * companies;
