/** The posts the player asks for: who looks for somebody, asking, and what the companies answer. */
import { useId, useState } from 'react';
import type { PostRef } from '../../engine/types';
import type { ApplicationView, CareerView, OpenPostFilter, OpenPostView, PostPreviewView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber, fmtPay, fmtStars } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { MarkedLink } from './CompanyMark';
import { Dialog, ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { AttentionChange, limitsText, named, rivalsText, salaryText, takenBy } from './JobOffers';
import { Panel } from './Panel';
import { roleText } from './RoleList';
import { Segmented } from './Segmented';
import { ListedTag, SectorTag, StageTag } from './Tags';

const t = it.career.jobs;

const isSame = (a: PostRef, b: PostRef) => a.companyId === b.companyId && a.kind === b.kind && a.area === b.area;
const payText = (payM: number) => (payM === 0 ? t.unpaid : fill(it.governance.payM, { amount: fmtPay(payM) }));
const blockText = (why: NonNullable<OpenPostView['block']>) => t.apply.block[why] ?? it.errors[why];

interface ApplyProps {
  post: PostRef;
  /** Null where the page does not know it. */
  companyName: string | null;
  career: CareerView;
  onDone(done: string): void;
}

/** Says what the post would give and take, as an offer does, before it is asked for: a yes gives it to them. */
function ApplyDialog({ post, companyName, career, onDone, onCancel }: ApplyProps & { onCancel(): void }) {
  const run = useStore((s) => s.run);
  const preview = useSimQuery<PostPreviewView | null>('jobPreview', post);
  const wanted = useSimQuery<OpenPostView[]>('openPosts', post.kind);
  // Not before everything is there: nothing is to move under the eyes of who reads.
  if ((preview.answer === null && !preview.failed) || (wanted.answer === null && !wanted.failed)) return null;
  const change = preview.answer?.value ?? null;
  const open = wanted.answer?.value?.find((other) => isSame(other, post));
  const { kind, area } = post;
  const isHead = kind === 'ceo';
  const company = companyName ?? open?.companyName ?? t.apply.thisCompany;
  const ability = area ?? 'lead';
  const mine = career.abilities.find((view) => view.ability === ability);
  const isInside = career.posts.some((other) => other.companyId === post.companyId);
  const block = change?.block ?? null;
  const rivals = rivalsText(change?.rivals ?? null);
  const salary = change === null ? null : salaryText(change.netM, change);
  const how = takenBy(kind);
  const act = async () => {
    const why = await run({ c: 'applyFor', post: { companyId: post.companyId, kind, area } });
    return why && (t.apply.block[why as keyof typeof t.apply.block] ?? it.errors[why]);
  };
  return (
    <Dialog
      title={t.apply.confirm}
      text={fill(isHead ? t.apply.head : t.apply.text, { company, role: roleText(post) })}
      facts={[
        ...(change === null ? [] : change.payM === 0 ? [{ label: t.gross, value: t.unpaid }] : [
          { label: t.gross, value: <span className="num">{fmtPay(change.payM)}</span> },
          { label: t.net, value: <span className="num">{fmtPay(change.netM)}</span> },
        ]),
        ...(mine === undefined ? [] : [{
          label: fill(t.apply.counts, { ability: it.career.ability[ability] }),
          value: <span className="num">{fill(it.career.starsStill, { at: fmtStars(mine.at) })}</span>,
        }]),
      ]}
      disabled={block !== null}
      note={(
        <>
          <p>{t.apply.others}{rivals !== null && ` ${rivals}`}</p>
          <p>{how === 'director' ? t.apply.yes.director : t.apply.yes.works} {change !== null && limitsText(change.limits, isInside)}</p>
        </>
      )}
      act={act}
      onDone={() => onDone(fill(t.apply.done, { company }))}
      onCancel={onCancel}
    >
      {change !== null && <AttentionChange preview={change} now={career.attention} />}
      {salary !== null && <p className="dialog-line">{salary}</p>}
      {open === undefined && !isHead && !wanted.failed && <p className="dialog-line">{t.apply.notLooking}</p>}
      {block !== null && <p className="refusal">{blockText(block)}</p>}
    </Dialog>
  );
}

/** Asks for a post; `name` says which, for who cannot see what is around it. */
export function ApplyButton({ name, describedBy, disabled, onDone, ...asked }: ApplyProps & {
  name: string; describedBy?: string; disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button
        type="button" className="control" aria-label={name} aria-describedby={describedBy} disabled={disabled}
        onClick={() => setAsking(true)}
      >
        {t.apply.button}
      </button>
      {asking && (
        <ApplyDialog
          {...asked}
          onCancel={() => setAsking(false)}
          onDone={(done) => {
            setAsking(false);
            onDone(done);
          }}
        />
      )}
    </>
  );
}

/** Why nothing more can be asked of a company, and until when; the page of the company says who it is that said no. */
export function refusedText({ why, againIso }: NonNullable<ApplicationView['refused']>, saidNo: string): string {
  const date = fmtDate(againIso);
  return why === 'withdrawn' ? fill(t.applications.takenBack, { date }) : fill(saidNo, { why: t.refusedWhy[why], date });
}

function stateOf({ answersIso, refused }: ApplicationView): string {
  if (refused !== null) return refusedText(refused, t.applications.refused);
  return answersIso === null ? t.applications.waits : fill(t.applications.answers, { date: fmtDate(answersIso) });
}

function withdrawal(application: ApplicationView): Proposal {
  const { withdrawConfirm, withdrawText, withdrawn, gone } = t.applications;
  const words = { role: roleText(application), company: application.companyName };
  return {
    title: withdrawConfirm,
    text: fill(withdrawText, words),
    facts: [],
    command: { c: 'withdrawApplication', applicationId: application.id },
    refusals: { notFound: gone, notAllowed: gone },
    done: fill(withdrawn, words),
  };
}

/** What the player has asked for, and what they were told. */
export function Applications({ applications, onDone }: Pick<CareerView, 'applications'> & { onDone(done: string): void }) {
  if (applications.length === 0) return null;
  return (
    <Panel title={t.applications.title} testId="applications">
      <ul className="applications">
        {applications.map((application) => (
          <li key={application.id}>
            <div className="application-post">
              <strong>{roleText(application)}</strong>
              <MarkedLink id={application.companyId} name={application.companyName} className="company-link" />
              <span className="quiet num">{fill(t.applications.since, { date: fmtDate(application.sinceIso) })}</span>
            </div>
            <p className={application.refused === null ? undefined : 'quiet'}>{stateOf(application)} {rivalsText(application.rivals)}</p>
            {application.refused === null && (
              <ProposalButton
                label={t.applications.withdraw} name={named(t.applications.withdraw, application)} className="plain"
                proposal={withdrawal(application)} onDone={onDone}
              />
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Rows shown at first, and at each request for more. */
const SOME = 8;
const FILTERS = ['any', 'cLevel', 'director', 'ceo'] as const;
type Filter = (typeof FILTERS)[number];

function OpenPost({ post, career, onDone }: { post: OpenPostView; career: CareerView; onDone(done: string): void }) {
  const id = useId();
  const { companyId, companyName, sectorId, stage, listed, payM, netM, block } = post;
  const rivals = rivalsText(post.rivals);
  return (
    <li>
      <div className="open-post-what">
        <strong>{roleText(post)}</strong>
        <MarkedLink id={companyId} name={companyName} className="company-link" />
        <span className="open-post-tags">
          <SectorTag sectorId={sectorId} />
          <StageTag stage={stage} />
          {listed && <ListedTag />}
        </span>
      </div>
      <span className="num open-post-pay">
        {payText(payM)}{' '}
        {payM > 0 && <span className="quiet">{fill(t.search.net, { amount: fmtPay(netM) })}</span>}
      </span>
      <ApplyButton
        name={named(t.apply.button, post)} describedBy={block === null ? undefined : id} disabled={block !== null}
        post={{ companyId, kind: post.kind, area: post.area }} companyName={companyName} career={career} onDone={onDone}
      />
      {block !== null && <p className="quiet" id={id}>{blockText(block)}</p>}
      {block === null && rivals !== null && <p className="quiet">{rivals}</p>}
    </li>
  );
}

function OpenPosts({ career, onDone }: { career: CareerView; onDone(done: string): void }) {
  const [filter, setFilter] = useState<Filter>('any');
  const [shown, setShown] = useState(SOME);
  const asked: OpenPostFilter = filter === 'any' ? null : filter;
  const { answer, failed } = useSimQuery<OpenPostView[]>('openPosts', asked);
  // Those they may ask for first; the rest as the game has them.
  const posts = [...(answer?.value ?? [])].sort((a, b) => Number(a.block !== null) - Number(b.block !== null));
  const left = posts.length - shown;
  return (
    <>
      <Segmented
        label={t.search.filter}
        options={FILTERS.map((value) => ({ value, label: t.search[value] }))}
        value={filter}
        onChange={(value) => {
          setFilter(value);
          setShown(SOME);
        }}
      />
      {answer !== null && posts.length === 0 && <p className="quiet open-posts-none">{filter === 'ceo' ? t.search.noneToLead : t.search.none}</p>}
      {answer === null && failed && <p className="quiet open-posts-none">{it.common.failed}</p>}
      {posts.length > 0 && (
        <ul className="open-posts" data-testid="open-posts">
          {posts.slice(0, shown).map((post) => (
            <OpenPost key={`${post.companyId} ${post.kind} ${post.area}`} post={post} career={career} onDone={onDone} />
          ))}
        </ul>
      )}
      {left > 0 && (
        <button type="button" className="plain more" onClick={() => setShown(shown + SOME)}>
          {fill(t.search.more, { n: fmtNumber(Math.min(SOME, left)) })}
        </button>
      )}
    </>
  );
}

/** Who looks for somebody: asked for only when the player wants to see them. */
export function JobSearch({ career, onDone }: { career: CareerView; onDone(done: string): void }) {
  const [isOpen, setOpen] = useState(false);
  const id = useId();
  const toggle = (
    <button type="button" className="control" aria-expanded={isOpen} aria-describedby={id} onClick={() => setOpen(!isOpen)}>
      {isOpen ? t.search.hide : t.search.show}
    </button>
  );
  return (
    <Panel title={t.search.title} side={toggle} className="job-search" testId="job-search">
      <p className="quiet" id={id}>{t.search.lead}</p>
      {isOpen && <OpenPosts career={career} onDone={onDone} />}
    </Panel>
  );
}
