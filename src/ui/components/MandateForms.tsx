/** What whoever leads a company fills in to do something with it: each asks for what is needed, says what comes of it, and has it confirmed. */
import { useId, useState } from 'react';
import { COURSES } from '../../engine/types';
import type { Cents, Course, ErrorCode, Estimate, Id } from '../../engine/types';
import { boldChance, priceLimits } from '../../engine/roundPrice';
import type { CompanyRow, CompanyView, PurchaseTarget } from '../../engine/viewTypes';
import { fmtEstimate, fmtExactMoney, fmtMonths, fmtNumber, fmtPay, fmtPct } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { feudText } from '../../i18n/houseFeuds';
import { fill, it } from '../../i18n/it';
import { mandate } from '../../i18n/mandate';
import { valuePerShare } from '../deals';
import { useSimQuery } from '../useSimQuery';
import { ActionForm } from './actions/ActionForm';
import { AmountInput } from './AmountInput';
import { CompanyMark } from './CompanyMark';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { EstimateText } from './EstimateText';
import { Fact } from './Panel';
import { Segmented } from './Segmented';

export interface FormProps {
  view: CompanyView;
  row: CompanyRow;
  /** What to say once it is done, or asked for. */
  done: string;
  onDone(done: string): void;
}

/** No limit of its own: what is too much depends on the company, and is said when it is asked. */
const ANY = Number.MAX_SAFE_INTEGER;
const times = ({ low, high, exact }: Estimate, by: number): Estimate => ({ low: Math.round(low * by), high: Math.round(high * by), exact });

export function CourseForm({ view, row, done, onDone }: FormProps) {
  const now = view.governance?.course;
  const isAsked = (view.governance?.board?.seats.length ?? 0) > 0;
  const proposal = (course: Course): Proposal => ({
    title: fill(isAsked ? mandate.course.askConfirm : mandate.course.confirm, { course: it.course[course] }),
    text: it.courseHelp[course],
    facts: [],
    command: { c: 'setCourse', companyId: row.id, course },
    quiet: true,
    refusals: { ...mandate.block, ...mandate.blockOf.course, notAllowed: mandate.block.notReady },
    done,
  });
  return (
    <ul className="course-choices">
      {COURSES.filter((course) => course !== now).map((course) => (
        <li key={course}>
          <ProposalButton label={fill(mandate.course.to, { course: it.course[course] })} proposal={proposal(course)} onDone={onDone} />
          <p className="quiet">{it.courseHelp[course]}</p>
        </li>
      ))}
    </ul>
  );
}

/**
 * A price next to what the player thinks a share is worth: one judgement alone. Below `middle` who asks
 * for it may subscribe no more than their part, and that is said wherever in their estimate it falls.
 */
function verdictOf(price: Cents, { low, high }: Estimate, middle: Cents): 'below' | 'lower' | 'within' | 'above' {
  if (price < middle) return price < low ? 'below' : 'lower';
  return price > high ? 'above' : 'within';
}

/** An amount within the figures of the game, or why not. */
const within = (words: string, min: Cents, max: Cents) => (value: Cents): string | null =>
  (value < min || value > max ? fill(words, { min: fmtExactMoney(min), max: fmtExactMoney(max) }) : null);

/** To the euro, on the side that is accepted; as they are if there is none between. */
const inEuros = (min: Cents, max: Cents): [Cents, Cents] => {
  const [from, to] = [Math.ceil(min / 100) * 100, Math.floor(max / 100) * 100];
  return from <= to ? [from, to] : [min, max];
};

/** An amount as it is written in a field. */
const inField = (amount: Cents): string => fmtExactMoney(amount).replace(/[^\d.,]/g, '');

/** From which chance on it is called uncertain, and no longer risky. */
const OPEN_FROM = 0.3;

/** Why investors would not hear of new capital for a company valued for its idea, and what may bring somebody all the same. */
function whyBold({ why, lasts }: NonNullable<NonNullable<CompanyView['roundTerms']>['bold']>, view: CompanyView): string {
  const { lastsStill, lastsAlways, instead } = founding.addMoney;
  const reason = why === 'nobody' || lasts === undefined ? mandate.round.bold.nobody
    : lasts.months === null ? fill(lastsAlways, { below: fmtMonths(lasts.below) }) : fill(lastsStill, { time: fmtMonths(lasts.months), below: fmtMonths(lasts.below) });
  return [reason, mandate.round.bold.anyway, view.founded?.addMoney?.block === null && instead].filter(Boolean).join(' ');
}

export function RoundForm({ view, row, done, onDone }: FormProps) {
  const t = mandate.round;
  const [target, setTarget] = useState<Cents | null>(null);
  const [written, setWritten] = useState<Cents | null>(null);
  const each = valuePerShare(view);
  const terms = view.roundTerms;
  const middle = terms?.estimate ?? Math.round((each.low + each.high) / 2);
  const byAmount = terms?.byAmount;
  // Those of a company valued for its idea are of the amount that is written, and of no other.
  const limits = terms === null || (byAmount !== undefined && target === null) ? null : priceLimits(terms, target ?? terms.maxTarget);
  const only = limits !== null && limits[0] === limits[1] ? limits[0] : null;
  const price = only ?? written;
  const verdict = price === null ? null : verdictOf(price, each, middle);
  // Of the new shares of a company they founded they may buy as many as they like, whatever the price they ask for.
  const isFounder = view.founded != null;
  const isCheap = !isFounder && (verdict === 'below' || verdict === 'lower');
  /** What it would take to buy more than their part is more than anybody pays. */
  const isTooDear = isCheap && limits !== null && middle > limits[1];
  const isTooSmall = target !== null && price !== null && target < price;
  const shares = target === null || price === null || isTooSmall ? null : Math.floor(target / price);
  const part = shares === null ? null : shares / (view.sharesOutstanding + shares);
  const mine = view.position?.shares ?? 0;
  const losesHalf = view.founded != null && shares !== null && 2 * mine > view.sharesOutstanding && 2 * mine <= view.sharesOutstanding + shares;
  const guess = fmtEstimate(each, 'money');
  const words = { company: row.name, amount: fmtExactMoney(target ?? 0), price: fmtExactMoney(price ?? 0) };
  const facts = shares === null ? [] : [{ label: t.newShares, value: fmtNumber(shares) }, { label: t.newPart, value: fmtPct(part!) }];
  const proposal: Proposal | null = shares === null ? null : {
    title: t.confirm,
    text: fill(t.text, words),
    facts,
    ...((isCheap || losesHalf) && { note: [isCheap && t.cheap, losesHalf && founding.addMoney.losesHalf].filter(Boolean).join(' ') }),
    command: { c: 'askRound', companyId: row.id, targetAmount: target!, pricePerShare: price! },
    refusals: { ...mandate.block, ...mandate.blockOf.round, outOfRange: t.range },
    done,
  };
  // Investors would not hear of it: why, how likely it is that somebody comes all the same at that price, and that they can put in money of their own.
  const bold = terms?.bold;
  const chance = bold === undefined ? null : boldChance(bold.base, price ?? limits?.[1] ?? 1, limits?.[1] ?? 1);
  const between = ([min, max]: [Cents, Cents]) => fill(t.fromTo, { min: fmtExactMoney(min), max: fmtExactMoney(max) });
  const targets = terms === null ? null : inEuros(terms.minTarget, terms.maxTarget);
  const usual = terms?.usual;
  return (
    <ActionForm submit={t.submit} proposal={proposal} onDone={onDone}>
      <p className="quiet">{t.lead}</p>
      {usual !== undefined && <p>{fill(t.usual, { months: fmtNumber(usual.months), days: fmtNumber(usual.restDays) })}</p>}
      {bold !== undefined && (
        <p data-testid="bold-round">
          <strong>{t.bold.word[chance! >= OPEN_FROM ? 'open' : 'risky']}</strong> {whyBold(bold, view)}
        </p>
      )}
      <div className="mandate-fields">
        <AmountInput
          label={t.target}
          initialText={usual === undefined || targets === null ? undefined : inField(Math.min(targets[1], Math.max(targets[0], usual.target)))}
          available={ANY}
          check={targets === null ? undefined : within(t.between, ...targets)}
          hint={targets === null ? undefined : <span className="quiet num">{between(targets)}</span>}
          onValid={setTarget}
        />
        {byAmount !== undefined && limits === null ? <p className="quiet round-price">{t.amountFirst}</p>
          : only !== null ? (
              <div className="round-price" data-testid="only-price">
                <p><strong className="num">{fill(t.onePrice, { price: fmtExactMoney(only) })}</strong></p>
                <p className="quiet">
                  {byAmount !== undefined && fill(t.whyOnePrice, { part: `${Math.round(100 * byAmount.partMost)}%` })}{' '}
                  {verdict === 'above' ? fill(t.whyAbove, { range: guess }) : fill(t.guess, { range: guess })}
                </p>
              </div>
            ) : (
              <AmountInput
                label={t.price}
                initialText={usual !== undefined ? inField(middle) : byAmount !== undefined ? inField(limits![1]) : undefined}
                available={ANY}
                check={limits === null ? undefined : within(t.between, ...limits)}
                hint={limits === null ? undefined : <span className="quiet num">{between(limits)}</span>}
                echo={(value) => fill(t.verdict[verdictOf(value, each, middle)], { price: fmtExactMoney(value) })}
                onValid={setWritten}
              />
            )}
      </div>
      {only === null && limits !== null && <p className="quiet num">{fill(t.guess, { range: guess })}</p>}
      {verdict !== null && only === null && (
        <p className="mandate-effect">
          {/* Whoever pays for an idea does not mind the most it may cost: it is among the prices they would pay. */}
          {byAmount !== undefined && fill(t.lessForLess, { price: fmtExactMoney(limits![1]) })}{' '}
          {isTooDear ? fill(t.fromTooDear, { least: fmtExactMoney(middle), most: fmtExactMoney(limits![1]) })
            : byAmount === undefined ? (isFounder ? founding.roundEffect : t.effect)[verdict] : verdict === 'above' ? fill(t.whyAbove, { range: guess }) : isCheap ? t.cheap : ''}{' '}
          {isCheap && !isTooDear && fill(t.from, { price: fmtExactMoney(middle) })}
        </p>
      )}
      {isTooSmall && (
        <p className="refusal" role="alert">
          {t.tooSmall}
        </p>
      )}
      {facts.length > 0 && (
        <dl className="pairs">
          {facts.map(({ label, value }) => (
            <Fact key={label} label={label}>
              <span className="num">{value}</span>
            </Fact>
          ))}
        </dl>
      )}
      {losesHalf && <p className="majority-lost">{founding.addMoney.losesHalf}</p>}
    </ActionForm>
  );
}

type Payout = keyof typeof mandate.dividend.parts;
const PAYOUTS = (['0.25', '0.5', '0.75', '1'] as const).map((value) => ({ value, label: mandate.dividend.parts[value] }));

export function DividendForm({ view, row, done, onDone }: FormProps) {
  const t = mandate.dividend;
  const [payout, setPayout] = useState<Payout>('0.5');
  const total = view.profitY === null ? null : times(view.profitY, Number(payout));
  const facts = total === null ? [] : [
    { label: t.total, value: <EstimateText value={total} /> },
    ...(row.myStake > 0 ? [{ label: t.mine, value: <EstimateText value={times(total, row.myStake)} /> }] : []),
  ];
  return (
    <ActionForm
      submit={t.submit}
      onDone={onDone}
      note={t.note}
      proposal={{
        title: t.confirm,
        text: fill(payout === '1' ? t.textAll : t.text, { company: row.name, part: t.partInText[payout] }),
        facts,
        note: t.note,
        command: { c: 'askDividend', companyId: row.id, payout: Number(payout) },
        refusals: { ...mandate.block, ...mandate.blockOf.dividend, outOfRange: t.range },
        done,
      }}
    >
      <p className="quiet">{t.lead}</p>
      <p>{t.part}</p>
      <Segmented<Payout> label={t.part} options={PAYOUTS} value={payout} onChange={setPayout} />
      {facts.length > 0 && (
        <dl className="pairs">
          {facts.map(({ label, value }) => (
            <Fact key={label} label={label}>
              {value}
            </Fact>
          ))}
        </dl>
      )}
    </ActionForm>
  );
}

type Premium = keyof typeof mandate.purchase.premium;
const PREMIUMS = (['0', '100', '200', '300', '500'] as const).map((value) => ({ value, label: mandate.purchase.premium[value] }));
/** Companies shown at a time: the search finds the others. */
const SHOWN = 6;

/** Why one of them cannot be bought today, in a few words. */
const whyNot = (why: ErrorCode): string => (why === 'conflict' ? mandate.purchase.mine : why === 'cooldown' ? mandate.purchase.cooldown : it.errors[why]);

export function PurchaseForm({ view, row, done, onDone }: FormProps) {
  const t = mandate.purchase;
  const id = useId();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<CompanyRow | null>(null);
  const [premium, setPremium] = useState<Premium>('200');
  // In the order of the game: those that the cash can pay first, the dearest of them before the others.
  const { answer, failed } = useSimQuery<{ rows: PurchaseTarget[] }>('purchaseTargets', row.id, text, Number(premium), 0, SHOWN);
  const found = answer?.value.rows ?? [];
  // As it is now, if it is still among those on show: its estimate moves with time.
  const now = found.find((c) => c.row.id === chosen?.id);
  const target = now?.row ?? chosen;
  const cost = target === null ? null : times(target.valuation, 1 + Number(premium) / 1000);
  const facts = cost === null ? [] : [
    { label: t.cost, value: <EstimateText value={{ ...cost, exact: false }} /> },
    ...(view.cash === null ? [] : [{ label: t.cash, value: <EstimateText value={view.cash} /> }]),
  ];
  const proposal: Proposal | null = target === null ? null : {
    title: fill(t.confirm, { target: target.name }),
    text: fill(t.text, { company: row.name, target: target.name }),
    facts,
    note: t.premiumNote, ...(now?.feud !== undefined && { warning: feudText('takeover', now.feud) }),
    command: { c: 'askPurchase', companyId: row.id, targetId: target.id, premiumPermille: Number(premium) },
    refusals: {
      ...mandate.block, notAllowed: t.refused, notFound: t.refused, noCash: t.noCash, conflict: t.conflict, cooldown: t.cooldown, outOfRange: t.range,
    },
    done,
  };
  const choice = ({ row: company, canPay, block }: PurchaseTarget, i: number) => {
    // Too little cash is said and not barred: another premium may do.
    const isBarred = block !== null && block !== 'noCash';
    return (
      <li key={company.id}>
        <label className="target">
          <input
            type="radio"
            name={id}
            checked={target?.id === company.id}
            disabled={isBarred}
            aria-describedby={`${id}-${i}`}
            onChange={() => setChosen(company)}
          />
          <span className="target-name">
            <CompanyMark id={company.id} name={company.name} size="row" />
            {company.name}
          </span>
          <span className="quiet num" id={`${id}-${i}`}>
            {isBarred ? whyNot(block) : fmtEstimate(company.valuation, 'money')}
            {!isBarred && !canPay && `, ${t.beyond}`}
          </span>
        </label>
      </li>
    );
  };
  return (
    <ActionForm submit={t.submit} proposal={proposal} onDone={onDone}>
      <p className="quiet">{t.lead}</p>
      <input type="search" className="target-search" value={text} placeholder={t.search} aria-label={t.search} onChange={(e) => setText(e.target.value)} />
      {answer === null && failed && <p className="quiet">{it.common.failed}</p>}
      {answer !== null && found.length === 0 && <p className="quiet">{t.none}</p>}
      <ul className="targets" role="radiogroup" aria-label={t.which}>
        {found.map(choice)}
      </ul>
      <p>{t.more}</p>
      <Segmented<Premium> label={t.more} options={PREMIUMS} value={premium} onChange={setPremium} />
      <dl className="pairs">
        {facts.map(({ label, value }) => (
          <Fact key={label} label={label}>
            {value}
          </Fact>
        ))}
      </dl>
    </ActionForm>
  );
}

export function PayForm({ view, row, done, onDone }: FormProps & { row: { id: Id; name: string } }) {
  const t = mandate.ownPay;
  const [payM, setPay] = useState<Cents | null>(null);
  // To the euro, on the side that is accepted.
  const terms = view.payTerms && {
    usual: view.payTerms.usual, min: Math.ceil(view.payTerms.min / 100) * 100, max: Math.floor(view.payTerms.max / 100) * 100,
  };
  return (
    <ActionForm
      submit={t.submit}
      onDone={onDone}
      proposal={payM === null ? null : {
        title: t.confirm,
        text: fill(t.text, { company: row.name, amount: fmtExactMoney(payM) }),
        facts: [],
        ...(done === mandate.asked.board && { note: t.note }),
        command: { c: 'askOwnPay', companyId: row.id, payM },
        quiet: true,
        refusals: { ...mandate.block, outOfRange: t.range },
        done,
      }}
    >
      {terms !== null && (
        <p className="quiet">
          {fill(t.lead, { usual: fmtPay(terms.usual), min: fmtExactMoney(terms.min), max: fmtExactMoney(terms.max) })}
        </p>
      )}
      <div className="mandate-fields">
        <AmountInput
          label={t.field} available={ANY} check={terms === null ? undefined : within(t.between, terms.min, terms.max)} onValid={setPay}
        />
      </div>
    </ActionForm>
  );
}
