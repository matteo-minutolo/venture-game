/** What it means for the player that whoever is to lead a company there is asks for a part of it: the same words and figures on every road. */
import type { ReactNode } from 'react';
import type { CompanyRow, CompanyView } from '../../../engine/viewTypes';
import { fmtStake } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { search as t } from '../../../i18n/search';
import type { Proposal } from '../ConfirmDialog';
import { fmtPart } from './words';

const HALF = 0.5;

/** `text`: what becomes of the shares of the player and of the board; `startsBoard`: one is born with them; `written`: the part they ask for, if there is more to say of it. Nothing where nothing is asked. */
export function partTerms(company: CompanyRow, view: Pick<CompanyView, 'governance' | 'founded' | 'partThrough'>, sharesPermille: number, written: ReactNode = fmtPart(sharesPermille)): { text: string[]; facts: Proposal['facts']; startsBoard: boolean } {
  if (sharesPermille === 0) return { text: [], facts: [], startsBoard: false };
  // What is in holdings that are all theirs counts as theirs, and is given if the rest is not enough.
  const own = company.myStake, now = own + (view.partThrough ?? 0), after = now - sharesPermille / 1000, kept = view.founded?.pool.stake ?? 0, startsBoard = view.governance?.board == null;
  return {
    text: [
      sharesPermille / 1000 > own ? t.givesThrough : t.givesPart, ...(now > HALF && after <= HALF ? [t.losesHalf] : after > HALF && after - kept <= HALF ? [t.losesHalfWithPool] : []), ...(startsBoard ? [t.startsBoard] : []),
    ],
    facts: [{ label: t.asksPart, value: written }, { label: t.mine, value: fill(t.fromTo, { now: fmtStake(now), after: fmtStake(after) }) }],
    startsBoard,
  };
}
