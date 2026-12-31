/** Creating a holding in three steps, with it taking shape beside them: a name, what goes in it, and what it costs. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Id } from '../../engine/types';
import type { CharacterView, GroupPreview, HoldingTermsView, RulesView, ViaOption } from '../../engine/viewTypes';
import { fmtExactMoney, fmtMoney, fmtNumber } from '../../i18n/format';
import { groupPage } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { AmountInput } from '../components/AmountInput';
import { CompanyMark } from '../components/CompanyMark';
import { PROPOSALS } from '../components/founding/draft';
import '../components/founding/founding.css';
import { LogoStep } from '../components/founding/LogoStep';
import { useLogoKit } from '../components/founding/useLogoKit';
import { WhatToFound } from '../components/founding/WhatToFound';
import '../components/group/group.css';
import { goingIn, leastFor, useHoldingDraft } from '../components/group/holdingDraft';
import type { Candidate, HoldingDraft, HoldingStep } from '../components/group/holdingDraft';
import { HoldingPicture } from '../components/group/HoldingPicture';
import { aboutMoney, partText } from '../components/group/knots';
import { Fact } from '../components/Panel';
import { useStore } from '../store';
import type { FoundCommand, Founded } from '../store';
import { useSimQuery } from '../useSimQuery';

const t = groupPage.found, s = t.steps;
/** The place it has among the sectors: it has none, but its logo is drawn from there. */
const SECTOR = 'holding';
const NAME_MOST = 32, LOGO_SIDE = 64, SAFE_YEARS = 2;

/** Time stands still, so that what is agreed on is what is done. */
function useStillTime(): void {
  useEffect(() => useStore.getState().holdTime(), []);
}

function OneCompany({ one, shares, onShares }: { one: Candidate; shares: number; onShares(shares: number): void }) {
  const [isPartial, setPartial] = useState(shares > 0 && shares < one.shares);
  const isIn = shares > 0, partOf = (n: number) => fill(t.partOf, { part: partText(one.part * (n / one.shares)), worth: aboutMoney(n * one.perShare) });
  return (
    <li className={isIn ? 'going chosen' : 'going'}>
      <label>
        <input type="checkbox" checked={isIn} onChange={(e) => { onShares(e.target.checked ? one.shares : 0); setPartial(false); }} />
        <CompanyMark id={one.companyId} name={one.name} size="row" />
        <span className="going-name">{one.name}</span>
        <span className="quiet num">{partOf(isIn ? shares : one.shares)}</span>
      </label>
      {isIn && !isPartial && one.shares > 1 && <button type="button" className="plain" aria-label={`${t.lessOf}: ${one.name}`} onClick={() => setPartial(true)}>{t.lessOf}</button>}
      {isIn && isPartial && (
        <div className="going-part">
          <AmountInput label={fill(t.shares, { name: one.name })} unit="shares" available={one.shares} initial={shares} tooMuch={it.errors.insufficientShares} onValid={(n) => { if (n !== null) onShares(n); }} echo={partOf} />
          <button type="button" className="plain" onClick={() => { setPartial(false); onShares(one.shares); }}>{t.allOf}</button>
        </div>
      )}
    </li>
  );
}

interface StepProps { terms: HoldingTermsView; draft: HoldingDraft; via: ViaOption[]; change(part: Partial<HoldingDraft>): void }

/** On top, or under one of theirs: what may go in depends on it, so it is the first thing asked here. */
function Where({ via, draft, change }: Omit<StepProps, 'terms'>) {
  return via.length === 0 ? null : (
    <label className="choice where">
      {t.where}
      <select value={draft.under ?? 0} onChange={(e) => change({ under: Number(e.target.value) || null, shares: null })}>
        <option value={0}>{t.onTop}</option>
        {via.map(({ holdingId, name }) => <option key={holdingId} value={holdingId}>{fill(t.underOne, { name })}</option>)}
      </select>
      {draft.under === null && <span className="quiet">{t.whereHelp}</span>}
    </label>
  );
}

function InsideStep({ terms, draft, via, change }: StepProps) {
  const { mother } = terms, words = { name: mother?.name ?? '' };
  const inside = goingIn(draft, terms), counts = new Map(inside.map(({ one, shares }) => [one.companyId, shares]));
  const may = terms.companies.filter(({ block }) => block === null), stay = terms.companies.filter(({ block }) => block !== null);
  const least = leastFor(terms, inside.length), has = Math.max(0, terms.cash - terms.cost);
  // Enough for some time, for who writes nothing.
  const usual = fmtNumber(Math.floor(Math.min(has, least * SAFE_YEARS) / 100));
  const list = (title: string, those: Candidate[], help?: string) => those.length > 0 && (
    <>
      <h3>{title}</h3>
      {help !== undefined && <p className="quiet">{help}</p>}
      <ul className="going-list">
        {those.map((one) => <OneCompany key={one.companyId} one={one} shares={counts.get(one.companyId) ?? 0} onShares={(shares) => change({ shares: new Map([...counts, [one.companyId, shares]]) })} />)}
      </ul>
    </>
  );
  return (
    <div className="inside-step">
      <div>
        <Where via={via} draft={draft} change={change} />
        {mother !== null && <p className="quiet">{fill(mother.isShared ? t.shared : may.length === 0 ? t.nothingIn : t.subHelp, words)}</p>}
        {may.length > 1 && (
          <p className="going-all">
            <button type="button" className="plain" onClick={() => change({ shares: new Map(may.filter(({ isHolding }) => mother !== null || !isHolding).map(({ companyId, shares }) => [companyId, shares])) })}>{t.all}</button>
            <button type="button" className="plain" onClick={() => change({ shares: new Map() })}>{t.none}</button>
          </p>
        )}
        {may.length === 0 && mother === null && <p className="quiet">{t.nothing}</p>}
        {list(mother === null ? t.companies : fill(t.companiesOf, words), may.filter(({ isHolding }) => mother !== null || !isHolding))}
        {mother === null && list(t.holdings, may.filter(({ isHolding }) => isHolding), t.holdingsHelp)}
        {stay.length > 0 && (
          <>
            <h3>{t.stay}</h3>
            <ul className="staying">{stay.map(({ companyId, name, block }) => <li key={companyId}><strong>{name}</strong> <span className="quiet">{it.errors[block!]}</span></li>)}</ul>
          </>
        )}
      </div>
      <div className="inside-money">
        <AmountInput
          // Another least: what is ready begins again from it, unless the player wrote an amount.
          key={draft.amountText === null ? least : 'theirs'} label={t.capital} available={has}
          initialText={draft.amountText ?? usual} check={(value) => (value < least ? fill(t.atLeast, { amount: fmtMoney(least) }) : null)}
          onValid={(capital) => change({ capital })} onText={(text) => { if (text !== (draft.amountText ?? usual)) change({ amountText: text }); }}
        />
        <p className="quiet">{t.capitalHelp}</p>
        <p className="quiet num">{fill(t.have, { amount: fmtExactMoney(Math.floor(has / 100) * 100) })}</p>
      </div>
    </div>
  );
}

function LookStep({ terms, draft, over, rate }: { terms: HoldingTermsView; draft: HoldingDraft; over: ViaOption | null; rate: number }) {
  const inside = goingIn(draft, terms);
  // Of what goes in from another holding the tax is that one's, and was put off already.
  const later = terms.mother !== null ? 0 : inside.reduce((sum, { one, shares }) => sum + Math.max(0, one.perShare * shares - Math.round(one.cost * (shares / one.shares))) * rate, 0);
  const lines = [
    t.ownsAll, t.commands, over === null || over.boardFrom === null ? t.nobody : fill(t.asks, { name: over.name }),
    ...(over === null ? [fill(t.attention, { n: String(terms.attention) })] : []), fill(t.discount, { least: partText(terms.discount.least) }),
  ];
  return (
    <div className="look-step">
      <section>
        <h3>{t.pays}</h3>
        <dl className="pairs">
          <Fact label={t.now}><span className="num">{fmtExactMoney(terms.cost)}</span></Fact>
          <Fact label={t.capitalIn}><span className="num">{fmtExactMoney(draft.capital ?? 0)}</span></Fact>
          <Fact label={t.each}><span className="num">{fmtExactMoney(terms.costY + terms.perCompanyY * inside.length)}</span></Fact>
          <Fact label={t.tax}><strong className="gain">{t.noTax}</strong></Fact>
          {later >= 100 && <Fact label={t.later}><span className="num">{fill(groupPage.about, { amount: aboutMoney(Math.round(later)) })}</span></Fact>}
        </dl>
        {later >= 100 && <p className="quiet">{t.laterHelp}</p>}
      </section>
      <section>
        <h3>{t.changes}</h3>
        <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
      </section>
    </div>
  );
}

interface StepsProps { base: HoldingTermsView; me: CharacterView | null; via: ViaOption[]; isViaKnown: boolean; rate: number; found(command: FoundCommand): Promise<Founded> }

function Steps({ base, me, via, isViaKnown, rate, found }: StepsProps) {
  const go = useStore((st) => st.go), tellDone = useStore((st) => st.tellDone), client = useStore((st) => st.client), run = useStore((st) => st.run);
  const seed = useStore((st) => st.marks?.seed);
  const { draft, change, forget } = useHoldingDraft();
  const { kit, failed: kitFailed } = useLogoKit();
  /** Asked for from the page of another, it goes under that one. */
  const wanted = useStore((st) => st.params.companyId);
  useEffect(() => { if (wanted !== undefined && draft.under !== wanted && via.some(({ holdingId }) => holdingId === wanted)) change({ under: wanted, shares: null }); }, [wanted, via.length]);
  // The one it was to go under may be no more by the time they come back to it.
  useEffect(() => { if (isViaKnown && draft.under !== null && !via.some(({ holdingId }) => holdingId === draft.under)) change({ under: null, shares: null }); }, [isViaKnown, via, draft.under]);
  const own = useSimQuery<HoldingTermsView | null>('holdingTerms', draft.under).answer;
  // Until it is known what there is in that one, nothing can be put in.
  const terms = (own?.args[0] ?? null) === draft.under && own?.value != null ? own.value : draft.under === null ? base : { ...base, companies: [], mother: { id: draft.under, name: via.find(({ holdingId }) => holdingId === draft.under)?.name ?? '', isShared: false } };
  const { step, chosen } = draft, name = draft.name.trim();
  const checked = useSimQuery<'invalidName' | 'nameTaken' | null>('nameProblem', name);
  const isChecked = checked.answer?.args[0] === name, problem = isChecked && name.length > 1 ? checked.answer!.value : null;
  const logo = useMemo(() => {
    if (chosen !== null) return chosen.logo;
    return kit === null || seed === undefined || name === '' ? null : kit.generateLogo(seed, draft.page * PROPOSALS, name, SECTOR);
  }, [chosen, kit, seed, draft.page, name]);
  const inside = goingIn(draft, terms), least = leastFor(terms, inside.length);
  const over = via.find(({ holdingId }) => holdingId === draft.under) ?? null, isAsked = terms.mother?.isShared === true;
  const lacks = [name === '' ? t.missingName : problem !== null ? it.errors[problem] : null, draft.capital === null && step >= 1 ? fill(t.atLeast, { amount: fmtMoney(least) }) : null, null];
  const [told, setTold] = useState<string | null>(null);
  const [isSending, setSending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null), isFirst = useRef(true);
  useEffect(() => {
    if (!isFirst.current) heading.current?.focus();
    isFirst.current = false;
  }, [step]);
  const open = (to: HoldingStep) => { setTold(null); change({ step: to, reached: Math.max(draft.reached, to) as HoldingStep }); };
  const edit = (part: Partial<HoldingDraft>) => { setTold(null); change(part); };

  /** Under one in which there are others, who are asked first: all its shares go into that one, for new ones of its. Under one of theirs alone it is born there. */
  const putUnder = async (companyId: Id): Promise<string | null> => {
    // On top there is nothing to add: the page it opens on says it better.
    if (over === null || client === null) return null;
    if (!isAsked) return fill(t.doneUnder, { name, over: over.name });
    const rows = await client.query<{ companyId: Id; shares: number }[]>('portfolio');
    const shares = rows.find((one) => one.companyId === companyId)?.shares ?? 0;
    const ask = (newShares: number) => ({ c: 'contribute', holdingId: over.holdingId, companyId, shares, newShares }) as const;
    const preview = await client.query<GroupPreview | null>('groupPreview', ask(0));
    const why = preview === null ? 'failed' : preview.refusal ?? await run(ask(preview.newShares ?? 0));
    if (why !== null) return fill(t.notUnder, { name, why: it.errors[why] });
    return fill(preview!.asks.length === 0 ? t.doneUnder : t.asked, { name, over: over.name });
  };
  const send = async () => {
    if (isSending || draft.capital === null) return;
    setSending(true);
    const answer = await found({
      c: 'foundHolding', name, capital: draft.capital, shares: inside.map(({ one, shares }) => [one.companyId, shares]), logo: kit !== null && logo !== null ? kit.saveLogo(logo) : null,
      ...(over !== null && !isAsked && { under: over.holdingId }),
    });
    if ('refusal' in answer) {
      setSending(false);
      if (answer.refusal === 'invalidName' || answer.refusal === 'nameTaken') open(0);
      setTold(it.errors[answer.refusal]);
      return;
    }
    const text = await putUnder(answer.companyId);
    forget();
    if (text !== null) tellDone({ kind: 'done', text });
    go('group', { companyId: answer.companyId }, { instead: true });
  };
  const onNext = () => {
    const at = lacks.findIndex((lack, i) => i <= step && lack !== null);
    if (at !== -1) {
      if (at !== step) open(at as HoldingStep);
      setTold(lacks[at]!);
    } else if (step === 2) void send();
    else open((step + 1) as HoldingStep);
  };
  const upTo = Math.min(draft.reached, name === '' || problem !== null ? 0 : draft.capital === null ? 1 : 2);
  const surname = me?.name.split(' ').at(-1) ?? '';
  const mark = logo !== null && kit !== null && name !== '' ? <span key={JSON.stringify(logo)}><kit.LayeredMark logo={logo} size={LOGO_SIDE} /></span> : null;
  return (
    <>
      <header className="found-head">
        <div>
          <h1>{t.title}</h1>
          <p className="quiet">{t.lead}</p>
        </div>
        <WhatToFound now="foundHolding" />
        <nav aria-label={s.label}>
          <ol className="found-steps">
            {s.names.map((one, i) => (
              <li key={one} className={i < upTo && i !== step ? 'done-step' : undefined}>
                <button type="button" aria-label={fill(s.of, { n: String(i + 1), step: one })} aria-current={i === step ? 'step' : undefined} disabled={i > upTo} onClick={() => open(i as HoldingStep)}>
                  <i aria-hidden="true">{i + 1}</i>{one}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>
      <div className="found-body holding-body">
        <section className="found-step" aria-labelledby="holding-title">
          <div className="found-scroll">
            <h2 id="holding-title" ref={heading} tabIndex={-1}>{s.titles[step]}</h2>
            {step === 0 && (
              <>
                <div className="found-name">
                  <label htmlFor="holding-name">{t.name}</label>
                  <input
                    id="holding-name" value={draft.name} maxLength={NAME_MOST} autoComplete="off" spellCheck={false} placeholder={surname === '' ? '' : fill(t.example, { name: surname })} aria-invalid={problem !== null}
                    onChange={(e) => edit({ name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') onNext(); }}
                  />
                  <p className={problem === null ? 'gain' : 'loss'} role="status">{problem !== null ? it.errors[problem] : isChecked && name.length > 1 ? t.nameFree : ''}</p>
                </div>
                {name.length > 1 && (kit !== null && logo !== null && seed !== undefined
                  ? <LogoStep draft={draft} name={name} sectorId={SECTOR} seed={seed} shown={logo} kit={kit} onChange={edit} />
                  : <p className="quiet" role="status">{kitFailed ? it.common.failed : ''}</p>)}
              </>
            )}
            {step === 1 && <InsideStep terms={terms} draft={draft} via={via} change={edit} />}
            {step === 2 && <LookStep terms={terms} draft={draft} over={over} rate={rate} />}
          </div>
          <footer className="found-foot">
            {step > 0 && <button type="button" className="control" disabled={isSending} onClick={() => open((step - 1) as HoldingStep)}>{s.back}</button>}
            <p className="loss" role="alert">{told ?? ''}</p>
            <button type="button" className="primary" disabled={isSending} onClick={onNext}>{isSending ? s.going : step === 2 ? fill(s.go, { name }) : s.next[step]}</button>
          </footer>
        </section>
        <HoldingPicture
          meId={me?.id ?? null} over={over?.name ?? null} name={name} logo={mark} cash={step === 0 && draft.reached === 0 ? null : draft.capital} label={t.picture}
          inside={step === 0 && draft.reached === 0 ? [] : inside.map(({ one, shares }) => ({ id: one.companyId, name: one.name, part: one.part * (shares / one.shares), worth: one.perShare * shares }))}
        />
      </div>
    </>
  );
}

export function FoundHolding({ found }: Pick<StepsProps, 'found'>) {
  const { answer, failed } = useSimQuery<HoldingTermsView | null>('holdingTerms');
  const me = useSimQuery<CharacterView | null>('character').answer?.value ?? null;
  const viaAnswer = useSimQuery<ViaOption[]>('via').answer, via = viaAnswer?.value ?? [];
  const rules = useSimQuery<RulesView>('rules').answer?.value;
  useStillTime();
  const terms = answer?.value ?? null, least = terms === null ? 0 : terms.cost + terms.leastCapital;
  const isPoor = terms !== null && terms.cash < least;
  return (
    <div className="screen found" data-testid="found-holding">
      {terms !== null && !isPoor && rules !== undefined ? <Steps base={terms} me={me} via={via} isViaKnown={viaAnswer !== null} rate={rules.taxRate} found={found} /> : (
        <>
          <header className="found-head"><h1>{t.title}</h1>{terms !== null && <WhatToFound now="foundHolding" />}</header>
          {(answer !== null || failed) && <p className="empty">{answer === null ? t.failed : isPoor ? fill(t.tooPoor, { amount: fmtMoney(least) }) : t.notHere}</p>}
        </>
      )}
    </div>
  );
}
