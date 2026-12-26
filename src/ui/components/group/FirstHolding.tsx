/** Where the player has no holding yet: what one is, with their own companies in it already in the picture. */
import type { CharacterView, HoldingTermsView, PortfolioRow } from '../../../engine/viewTypes';
import { fmtMoney, fmtPct } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill } from '../../../i18n/it';
import { useSimQuery } from '../../useSimQuery';
import { rateText } from '../actions/ActionForm';
import { Link } from '../Link';
import { HoldingPicture } from './HoldingPicture';

const t = groupPage.first;
/** As many as fit in the picture. */
const MOST = 6;

export function FirstHolding({ terms, taxRate, rows }: { terms: HoldingTermsView; taxRate: number; rows: PortfolioRow[] }) {
  const me = useSimQuery<CharacterView | null>('character').answer?.value ?? null;
  const may = terms.companies.filter(({ block }) => block === null);
  const inside = [...may].sort((a, b) => b.perShare * b.shares - a.perShare * a.shares).slice(0, MOST).map(({ companyId, name, part, perShare, shares }) => ({ id: companyId, name, part, worth: perShare * shares }));
  const words = { low: fmtPct(terms.dividendTax), high: rateText(taxRate), levels: String(terms.maxLevels) };
  return (
    <div className="first-holding" data-testid="first-holding">
      <HoldingPicture meId={me?.id ?? null} name="" logo={null} inside={inside} cash={null} isGhost label={t.title} />
      <div className="first-words">
        <h2>{t.title}</h2>
        <p className="first-lead">{t.lead}</p>
        <ul>{t.points.map((point) => <li key={point}>{fill(point, words)}</li>)}</ul>
        {may.length === 0 && rows.length > 0 && <p className="quiet">{t.noneYet}</p>}
        <p className="quiet num">{fill(t.cost, { cost: fmtMoney(terms.cost), costY: fmtMoney(terms.costY), perCompanyY: fmtMoney(terms.perCompanyY) })}</p>
        <Link to="foundHolding" className="primary">{t.go}</Link>
      </div>
    </div>
  );
}
