/** What it means for the player that whoever is to lead a company there is asks for a part of it: the same words and figures on every road. */
import type { CompanyRow, CompanyView } from '../../../engine/viewTypes';
import { fmtStake } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { search as t } from '../../../i18n/search';
import type { Proposal } from '../ConfirmDialog';
import { fmtPart } from './words';

const HALF = 0.5;

/** `text`: what becomes of the shares of the player and of the board; `startsBoard`: one is born with them. Nothing where nothing is asked. */
export function partTerms(company: CompanyRow, view: Pick<CompanyView, 'governance' | 'founded'>, sharesPermille: number): { text: string[]; facts: Proposal['facts']; startsBoard: boolean } {
  if (sharesPermille === 0) return { text: [], facts: [], startsBoard: false };
  const now = company.myStake, after = now - sharesPermille / 1000, kept = view.founded?.pool.stake ?? 0, startsBoard = view.governance?.board == null;
  return {
    text: [
      t.givesPart, ...(now > HALF && after <= HALF ? [t.losesHalf] : after > HALF && after - kept <= HALF ? [t.losesHalfWithPool] : []), ...(startsBoard ? [t.startsBoard] : []),
    ],
    facts: [{ label: t.asksPart, value: fmtPart(sharesPermille) }, { label: t.mine, value: fill(t.fromTo, { now: fmtStake(now), after: fmtStake(after) }) }],
    startsBoard,
  };
}
