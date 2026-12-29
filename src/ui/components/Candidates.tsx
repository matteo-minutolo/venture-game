/** Who would come to a post this month, side by side, for who may propose one of them by name. */
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { CandidateView, CompanyRow, CompanyView } from '../../engine/viewTypes';
import { fmtPay } from '../../i18n/format';
import { feudText } from '../../i18n/houseFeuds';
import { fill, it } from '../../i18n/it';
import { willMindIfPassed } from '../../i18n/relations';
import { useRelationsCount } from '../reach';
import { useSimQuery } from '../useSimQuery';
import { MarkedLink } from './CompanyMark';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { Fame } from './Governance';
import { Fact } from './Panel';
import { FacedLink } from './PersonLink';
import { TraitBadges } from './person/Traits';
import { roleText } from './RoleList';
import { partTerms } from './search/partTerms';
import { fmtPart } from './search/words';
import { Stars } from './Stars';

const t = it.chair;
/** Each is also the name of its texts. */
export type Opening = 'ceo' | 'director';

function proposalOf(company: CompanyRow, view: CompanyView, opening: Opening, { person, payM, sharesPermille }: CandidateView, hurts: string | null): Proposal {
  const words = { name: person.name, company: company.name };
  // Of a small company of the player's, an executive asks for a part to lead it: said here as in the search.
  const part = partTerms(company, view, sharesPermille ?? 0);
  const { confirm, text, done } = t[opening], feud = opening === 'ceo' && view.dismissFeud !== undefined ? feudText('dismissal', view.dismissFeud) : null;
  return {
    title: fill(confirm, words),
    text: [fill(text, words), ...part.text].join(' '),
    facts: [
      ...(payM > 0 ? [{ label: t.candidate.asked, value: fmtPay(payM) }] : []),
      ...part.facts,
    ],
    command: {
      c: 'proposeMotion', companyId: company.id, kind: opening === 'ceo' ? 'replaceCeo' : 'appointIndependent', personId: person.id, ...(sharesPermille !== undefined && { payM, sharesPermille }),
    },
    ...((hurts !== null || feud !== null) && { note: [hurts !== null && fill(willMindIfPassed, { name: hurts }), feud].filter(Boolean).join(' ') }),
    // Nothing to vote on before the meeting: time goes on.
    quiet: true,
    refusals: {
      alreadyOpen: t.candidate.waiting, notAllowed: t.candidate.unavailable, notFound: t.candidate.unavailable,
    },
    done: fill(done, words),
  };
}

/** Where somebody works now. */
export function PostNow({ post }: Pick<CandidateView, 'post'>) {
  if (post === null) return <>{t.candidate.free}</>;
  return (
    <>
      {fill(t.candidate.now, { role: roleText({ kind: post.kind, area: null }).toLocaleLowerCase('it') })}{' '}
      <MarkedLink id={post.companyId} name={post.companyName} />
    </>
  );
}

function List({ company, view, opening, outgoing, onDone }: Pick<Props, 'company' | 'view' | 'opening' | 'outgoing' | 'onDone'>) {
  const relationsCount = useRelationsCount();
  const { answer, failed } = useSimQuery<CandidateView[]>('candidates', company.id, opening);
  if (answer === null) return failed ? <p className="quiet">{it.common.failed}</p> : null;
  if (answer.value.length === 0) return <p className="quiet">{t[opening].none}</p>;
  return (
    <ul className="candidates" data-testid={`candidates-${opening}`}>
      {answer.value.map((candidate) => {
        const { person, age, ability, payM, sharesPermille = 0 } = candidate;
        return (
          <li key={person.id}>
            <div className="candidate-who">
              <FacedLink id={person.id} name={person.name} />
              <span className="quiet num">
                {fill(it.company.age, { n: String(age) })}, <PostNow post={candidate.post} />
              </span>
              <TraitBadges id={person.id} traits={candidate.traits} />
            </div>
            <dl className="pairs">
              <Fact label={ability.ability === 'lead' ? it.career.howTheyLead : it.career.ability[ability.ability]}>
                <Stars {...ability} />
              </Fact>
              <Fact label={it.career.fame}>
                <Fame stars={person.fameStars} />
              </Fact>
            </dl>
            <div className="candidate-do">
              {payM > 0 && <span className="quiet num">{fill(sharesPermille > 0 ? t.candidate.payPart : t.candidate.pay, { amount: fmtPay(payM), part: fmtPart(sharesPermille) })}</span>}
              <ProposalButton
                label={t.candidate.propose}
                name={fill(t.candidate.proposeName, { name: person.name })}
                proposal={proposalOf(company, view, opening, candidate, relationsCount ? outgoing : null)}
                onDone={onDone}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

interface Props {
  company: CompanyRow;
  view: CompanyView;
  opening: Opening;
  /** Who loses the place to whoever comes, and is not the player; null for nobody. */
  outgoing: string | null;
  /** Why nobody can be proposed now, in words; null if they can. */
  block: string | null;
  onDone(done: string): void;
  /** Another way to fill it, next to the button. */
  children?: ReactNode;
  /** Under the month's few: the way to everybody else. */
  more?: ReactNode;
  /** They are on show already. */
  startsOpen?: boolean;
}

/** Asked for only when the player wants to see them. */
export function Candidates({ company, view, opening, outgoing, block, onDone, children, more, startsOpen = false }: Props) {
  const [isOpen, setOpen] = useState(startsOpen);
  const id = useId();
  const shown = isOpen && block === null;
  return (
    <section>
      <div className="desk-row">
        <div>
          <h3>{t[opening].title}</h3>
          <p className="quiet" id={id}>
            {block ?? t[opening].lead}
          </p>
        </div>
        <div className="desk-buttons">
          <button
            type="button"
            className="control"
            aria-expanded={shown}
            aria-describedby={id}
            disabled={block !== null}
            onClick={() => setOpen(!isOpen)}
          >
            {shown ? t.candidate.hide : t[opening].show}
          </button>
          {block === null && children}
        </div>
      </div>
      {shown && (
        <List
          company={company}
          view={view}
          opening={opening}
          outgoing={outgoing}
          onDone={(done) => {
            setOpen(false);
            onDone(done);
          }}
        />
      )}
      {shown && more !== undefined && <p className="search-more">{more}</p>}
    </section>
  );
}
