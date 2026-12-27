/** The page of one great family: the reason beside each fact, and what may be asked of it with what it would do. */
import type { Id } from '../../../engine/types';
import type { HouseRow, HouseTieView, HouseView } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { fmtExactMoney, fmtNames, fmtNumber, fmtPctWithArticle, fmtStars } from '../../../i18n/format';
import { marketText } from '../../../i18n/houseNews';
import { housesPage as t } from '../../../i18n/housesPage';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { MarkedLink } from '../CompanyMark';
import { ProposalButton } from '../ConfirmDialog';
import { longDate, moneyText, nameOf, yearOf } from '../estate/words';
import { FamilyMark } from '../person/FamilyMark';
import { PersonFace } from '../person/Portrait';
import { PersonLink } from '../PersonLink';

/** A name worth so many stars is a reason of its own. */
const A_NAME = 3;
const MOST_PEOPLE = 8, MOST_COMPANIES = 6;
/** After who leads it, in this order; and all the others after these. */
const NEAREST: readonly string[] = ['self', 'spouse', 'child', 'grandchild', 'childInLaw', 'sibling', 'nephew', 'parent'];
const placeOf = (relation: string): number => { const at = NEAREST.indexOf(relation); return at === -1 ? NEAREST.length : at; };

const reasonOf = ({ kind, why, market }: HouseTieView): string => (why === 'market' ? marketText(market!) : t.reasons[why === 'card' && kind === 'feud' ? 'insult' : why]);

/** Why they count: what they lead, what they have, what their name is worth. */
function whyText({ companies, worth: { low, high }, prestige, isMine }: HouseRow): string {
  const words = isMine ? t.whyMine : t.why, isNamed = !isMine && prestige >= A_NAME;
  const reasons = [
    ...(companies === 0 ? [] : [companies === 1 ? words.one : fill(words.many, { n: fmtNumber(companies) })]),
    ...(companies === 0 && low <= 0 ? [] : [fill(words.worth, { worth: moneyText((low + high) / 2) })]), ...(isNamed ? [fill(t.why.name, { stars: fmtStars(prestige) })] : []),
  ];
  return reasons.length === 0 ? fill(t.whyNone, { stars: fmtStars(prestige) }) : fill(words.them, { reasons: fmtNames(reasons) });
}

/** How the two stand, since when and why, what comes of it, how long it lasts, and what may be asked. */
function Between({ house: { familyId, name, tie, may } }: { house: HouseView }) {
  const cash = useStore((s) => s.header?.cash ?? 0), tellDone = useStore((s) => s.tellDone), said = (text: string) => tellDone({ kind: 'done', text }), words = { name };
  const { alliance, peace } = may, isShort = peace !== null && peace.cost > cash, price = peace === null ? '' : fmtExactMoney(peace.cost);
  return (
    <section className={`house-between${tie === null ? '' : ` ${tie.kind}`}`}>
      <h3>{t.between}</h3>
      {tie === null ? <p><strong>{t.none}</strong> <span className="quiet">{alliance === null ? t.ally.can : alliance === 'nothingInCommon' ? t.how : it.errors[alliance]}</span></p> : (
        <>
          <p><strong>{fill(t.are[tie.kind], { date: longDate(tie.sinceIso), why: reasonOf(tie) })}</strong></p>
          {tie.kind === 'alliance' && tie.market !== undefined && <p>{fill(t.worn, { why: marketText(tie.market) })}</p>}
          <p>{t.does[tie.kind]}</p>
          <p className="quiet">{fill(t.until[tie.kind], { date: longDate(tie.untilIso) })}</p>
        </>
      )}
      {tie === null && alliance === null && <ProposalButton label={t.ally.act} onDone={said} proposal={{ title: fill(t.ally.title, words), text: fill(t.ally.text, words), facts: [], command: { c: 'proposeAlliance', familyId }, quiet: true, done: fill(t.ally.done, words) }} />}
      {peace !== null && (
        <div className="house-peace">
          <ProposalButton
            label={fill(t.peace.act, { cost: moneyText(peace.cost) })} disabled={peace.block !== null || isShort} onDone={said}
            proposal={{ title: fill(t.peace.title, words), text: fill(t.peace.text, { cost: price }), facts: [{ label: it.action.cashAfter, value: fmtExactMoney(cash - peace.cost) }], command: { c: 'offerPeace', familyId, cost: peace.cost }, quiet: true, done: fill(t.peace.done, words) }}
          />
          <p className="quiet">{peace.block !== null ? it.errors[peace.block] : isShort ? t.peace.short : fill(t.peace.note, { cost: price })}</p>
        </div>
      )}
    </section>
  );
}

function People({ house: { people, head } }: { house: HouseView }) {
  const all = [...people].sort((a, b) => Number(b.isHead) - Number(a.isHead) || placeOf(a.relation) - placeOf(b.relation) || b.age - a.age), shown = all.length > MOST_PEOPLE ? all.slice(0, MOST_PEOPLE - 1) : all;
  return (
    <section>
      <h3>{t.people}</h3>
      <ul className="house-people">
        {shown.map(({ person, age, relation, isHead }) => (
          <li key={person.id}>
            <PersonFace id={person.id} name={nameOf(person)} size="card" />
            <span><PersonLink id={person.id} name={nameOf(person)} /><small className="quiet">{isHead || relation === 'self' ? t.theHead : fill(t.ofHead, { relation: relationWord(relation, person.sex), name: head.person.firstName })}, {age === 1 ? t.one : fill(t.years, { n: fmtNumber(age) })}</small></span>
          </li>
        ))}
        {people.length > shown.length && <li className="quiet">{fill(t.more, { n: fmtNumber(people.length - shown.length) })}</li>}
      </ul>
    </section>
  );
}

function Companies({ house: { led, isMine, countsFrom } }: { house: HouseView }) {
  // Those that work first: a holding is only how they are held.
  const all = [...led].sort((a, b) => Number(a.isHolding) - Number(b.isHolding)), shown = all.length > MOST_COMPANIES ? all.slice(0, MOST_COMPANIES - 1) : all;
  return (
    <section>
      <h3>{isMine ? t.companiesMine : t.companies}</h3>
      {all.length === 0 ? <p className="quiet">{t.noCompanies}</p> : (
        <ul className="house-companies">
          {shown.map(({ id, name, isHolding }) => <li key={id}><MarkedLink id={id} name={name} /> {isHolding && <small className="quiet">{t.holding}</small>}</li>)}
          {all.length > shown.length && <li className="quiet">{fill(t.moreCompanies, { n: fmtNumber(all.length - shown.length) })}</li>}
        </ul>
      )}
      {all.some(({ isHolding }) => !isHolding) && <p className="quiet">{fill(t.countsFrom, { part: fmtPctWithArticle(countsFrom) })}</p>}
    </section>
  );
}

function Others({ ties, onSee }: { ties: readonly HouseTieView[]; onSee(familyId: Id): void }) {
  return ties.length === 0 ? null : (
    <section>
      <h3>{t.others}</h3>
      <ul className="house-ties">
        {ties.map((tie) => (
          <li key={tie.familyId}><button type="button" className="plain" onClick={() => onSee(tie.familyId)}>{fill(t.of, { name: tie.name })}</button> <span className={tie.kind}>{fill(tie.kind === 'alliance' ? t.ally1 : t.feud1, { year: yearOf(tie.sinceIso), why: reasonOf(tie) })}</span></li>
        ))}
      </ul>
    </section>
  );
}

export function House({ house, onTree, onSee }: { house: HouseView; onTree(house: HouseRow): void; onSee(familyId: Id): void }) {
  const { familyId, name, isMine, head, sinceIso, prestige, isFading, ties, speaker } = house;
  return (
    <article className="house" data-testid="house">
      <header>
        <FamilyMark id={familyId} name={name} size={34} />
        <div>
          <h2>{fill(isMine ? t.ofMine : t.of, { name })}</h2>
          <p className="quiet">{fill(t.since, { year: yearOf(sinceIso) })}<br />{isMine ? t.guideMine : fill(t.guide, { name: nameOf(head.person), age: fmtNumber(head.age) })}{!isMine && speaker !== undefined && ` ${speaker === null ? it.errors.nobodyAnswers : fill(t.speaker, { name: nameOf(speaker) })}`}</p>
        </div>
        <button type="button" className="control" aria-label={isMine ? t.treeMine : t.tree} onClick={() => onTree(house)}>{t.treeShort}</button>
      </header>
      <p className="house-why">{whyText(house)}</p>
      {isFading && <p className="weak">{t.fading}</p>}
      {isMine ? <section className="house-between"><h3>{t.name}</h3><p>{prestige === 1 ? t.nameWorthOne : fill(t.nameWorth, { stars: fmtStars(prestige) })}</p></section> : <Between house={house} />}
      <div className="house-two">
        <People house={house} />
        <div><Companies house={house} /><Others ties={ties.filter((tie) => !tie.isMine)} onSee={onSee} /></div>
      </div>
    </article>
  );
}

/** A game begun before them: what there is, why there is no more, and where there would be. */
export function HouseAlone({ mine, house, onTree }: { mine: HouseRow | null; house: HouseView | null; onTree(house: HouseRow): void }) {
  return (
    <div className="houses-alone" data-testid="houses-alone">
      {mine !== null && <FamilyMark id={mine.familyId} name={mine.name} size={72} />}
      <h2>{t.alone.title}</h2>
      <p>{t.alone.text}</p>
      <p>{t.alone.next}</p>
      {mine !== null && <button type="button" className="control" onClick={() => onTree(mine)}>{t.treeMine}</button>}
      {house !== null && house.led.length > 0 && <Companies house={house} />}
    </div>
  );
}
