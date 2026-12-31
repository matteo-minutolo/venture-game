/** The search for somebody known who would lend their face to a company that is led by who is played, and what is read before it is signed. */
import type { Id } from '../../../engine/types';
import type { CompanyFacesView, CompanyView, SoughtView } from '../../../engine/viewTypes';
import { fmtNumber, fmtPay } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import { useSimQuery } from '../../useSimQuery';
import { BargainConfirm } from '../bargain/BargainConfirm';
import { Money } from '../Money';
import { SearchButton } from '../search/SearchButton';
import { bringsText, leftText, roughly, wholeText, yearsText } from './words';

const t = publicPage.company, s = t.sign;
const YEARS = 1;

export interface Company { id: Id; name: string }

interface Props { row: SoughtView; company: Company; faces: CompanyFacesView | null; onDone(done: string): void; onCancel(): void }

/** What it costs in a year, beside what it may bring: that it costs more than would be left of it is said before, and never forbidden. */
function FaceConfirm({ row, company, faces, onDone, onCancel }: Props) {
  const { person, face, payM, isVoted = false } = row, { answer, failed } = useSimQuery<CompanyView>('company', company.id);
  if (answer === null && !failed) return null;
  const sales = answer?.value.row?.revenueY ?? null, years = faces?.years ?? YEARS, there = faces?.deals.length ?? 0, words = { name: person.name, company: company.name, years: yearsText(years) };
  return (
    <BargainConfirm
      post={{ kind: 'face', companyId: company.id }} person={person} asked={{ payM, sharesPermille: 0 }} again={publicPage.sign.again} onDone={onDone} onCancel={onCancel}
      about={(terms, figureOf) => ({
        title: fill(s.title, words), text: fill(s.text, words), action: s.action,
        facts: [
          { label: publicPage.sign.pay, value: figureOf('payM') }, { label: wholeText(years), value: <span className="num">{fmtPay(12 * years * terms.payM)}</span> },
          ...(face === undefined ? [] : [{ label: s.brings, value: <span className="num">{bringsText(face.more)}</span> }]),
          ...(face === undefined || face.more.high <= 0 || sales === null || sales.high <= 0 ? [] : [{ label: s.sum, value: <span className="num"><Money value={roughly(face.more.low * sales.low)} /> – <Money value={roughly(face.more.high * sales.high)} /></span> }]),
          ...(face === undefined ? [] : [{ label: s.left, value: <strong className="num">{leftText(face.left)}</strong> }]),
        ],
        // By a year: what would be left of it, at the most, against what they are paid in it.
        ...(face !== undefined && face.left.high < 12 * terms.payM && { warning: s.loses }),
        note: [isVoted && s.voted, there > 0 && fill(s.second, { n: there === 1 ? s.secondOne : fill(s.secondMany, { n: fmtNumber(there) }) }), s.note].filter(Boolean).join(' '),
        command: { c: 'signFace', companyId: company.id, personId: person.id, feeM: terms.payM }, quiet: true, done: fill(isVoted ? s.asked : s.done, words), isVoted,
      })}
    />
  );
}

export function FaceSearch({ company, faces = null, label = t.search, disabled = false, describedBy, onSaid }: { company: Company; faces?: CompanyFacesView | null; label?: string; disabled?: boolean; describedBy?: string; onSaid(text: string): void }) {
  return (
    <SearchButton
      post={{ kind: 'face', companyId: company.id }} title={fill(t.searchTitle, { company: company.name })} label={label} disabled={disabled} {...(describedBy !== undefined && { describedBy })}
      confirm={({ row, close, cancel }) => <FaceConfirm row={row} company={company} faces={faces} onCancel={cancel} onDone={(done) => { close(); onSaid(done); }} />}
    />
  );
}
