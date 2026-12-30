/** The page of one great family: the reason beside each fact, and what may be asked of it with what it would do. */
import { useEffect, useRef } from 'react';
import type { Id } from '../../../engine/types';
import type { DoorView, HouseRow, HouseTieView, HouseView } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { familyPage } from '../../../i18n/familyPage';
import { fmtExactMoney, fmtNames, fmtNumber, fmtPctWithArticle, fmtStars } from '../../../i18n/format';
import { marketText } from '../../../i18n/houseNews';
import { housesPage as t } from '../../../i18n/housesPage';
import { fill, it } from '../../../i18n/it';
import { fillFamily } from '../../../i18n/surnames';
import { useStore } from '../../store';
import { MarkedLink } from '../CompanyMark';
import { ProposalButton } from '../ConfirmDialog';
import { Link } from '../Link';
import { longDate, moneyText, nameOf, yearOf } from '../estate/words';
import { FamilyMark } from '../person/FamilyMark';
import { PersonFace } from '../person/Portrait';
import { PersonLink } from '../PersonLink';
import { ageText } from './words';

/** A name worth so many stars is a reason of its own. */
const A_NAME = 3;
/** With so much of what the family has it is all theirs, near enough. */
const MOSTLY = 0.9;
const MOST_PEOPLE = 8, MOST_COMPANIES = 6;
/** After who leads it, in this order; and all the others after these. */
const NEAREST: readonly string[] = ['self', 'spouse', 'child', 'grandchild', 'childInLaw', 'sibling', 'nephew', 'parent'];
const placeOf = (relation: string): number => { const at = NEAREST.indexOf(relation); return at === -1 ? NEAREST.length : at; };

const reasonOf = ({ kind, why, market }: HouseTieView): string => (why === 'market' ? marketText(market!) : t.reasons[why === 'card' && kind === 'feud' ? 'insult' : why]);

/** Of what the player's family has, what is of who plays, where the others have a good part of it; nothing for any other. */
export function ownText({ own, worth: { low, high } }: HouseRow, words: string = t.ownPart): string | null {
  return own === undefined || own.low + own.high >= MOSTLY * (low + high) ? null : fill(words, { worth: moneyText(Math.max(0, own.low + own.high) / 2) });
}
const ownPart = (house: HouseRow): string => { const own = ownText(house); return own === null ? '' : ` (${own})`; };

/** With its article, and no more figures than it has: «lo 0,25%», «l’1%». */
const weightText = (part: number): string => { const n = Math.round(10_000 * part) / 100; return `${n < 1 ? 'lo ' : n < 2 ? 'l’' : 'il '}${String(n).replace('.', ',')}%`; };

/** Why they count: what they lead, what they have, what their name is worth. */
function whyText(house: HouseRow): string {
  const { companies, worth: { low, high }, prestige, isMine } = house;
  const words = isMine ? t.whyMine : t.why, isNamed = !isMine && prestige >= A_NAME;
  const reasons = [
    ...(companies === 0 ? [] : [companies === 1 ? words.one : fill(words.many, { n: fmtNumber(companies) })]),
    ...(companies === 0 && low <= 0 ? [] : [`${fill(words.worth, { worth: moneyText((low + high) / 2) })}${ownPart(house)}`]), ...(isNamed ? [fill(t.why.name, { stars: fmtStars(prestige) })] : []),
  ];
  return reasons.length === 0 ? fill(t.whyNone, { stars: fmtStars(prestige) }) : fill(words.them, { reasons: fmtNames(reasons) });
}

/** How one comes to know them without a wedding: a part of a company in which they have one, by name where anybody can buy it; or, for who has it already, what comes of it. */
function Way({ way: { part, companies, partner } }: { way: NonNullable<HouseView['way']> }) {
  const w = t.way, least = { part: fmtPctWithArticle(part) };
  if (partner !== null) return <p>{w.partner[0]} <MarkedLink id={partner.id} name={partner.name} /> {fill(w.partner[1], { year: yearOf(partner.sinceIso), ally: yearOf(partner.allyFromIso) })}</p>;
  if (companies.length === 0) return <p>{fill(w.closed, least)}</p>;
  return (
    <>
      <p>{fill(w.buy, least)}</p>
      <ul className="house-doors">{companies.map(({ id, name, cost, isListed }) => <li key={id}><MarkedLink id={id} name={name} /> <span className="quiet num">{fill(isListed ? w.listed : w.private, { cost: moneyText(cost) })}</span></li>)}</ul>
    </>
  );
}

/** How the two stand, since when and why, what comes of it, how long it lasts, and what may be asked. */
function Between({ house: { familyId, name, tie, may, way, past, head, speaker } }: { house: HouseView }) {
  const cash = useStore((s) => s.header?.cash ?? 0), tellDone = useStore((s) => s.tellDone), words = { name };
  // The button that did it goes, once what it has done is on the page: the keyboard begins again from what there is between the two.
  const heading = useRef<HTMLHeadingElement>(null), hasAsked = useRef(false);
  const said = (text: string) => { hasAsked.current = true; tellDone({ kind: 'done', text }); };
  useEffect(() => {
    if (!hasAsked.current || document.activeElement !== document.body) return;
    hasAsked.current = false;
    heading.current?.focus();
  });
  const { alliance, peace } = may, isShort = peace !== null && peace.cost > cash, price = peace === null ? '' : fmtExactMoney(peace.cost);
  /** Who answers for them, and would have to think better of the player. */
  const answers = speaker ?? head.person;
  return (
    <section className={`house-between${tie === null ? '' : ` ${tie.kind}`}`}>
      <h3 ref={heading} tabIndex={-1}>{t.between}</h3>
      {tie === null ? (
        <>
          <p><strong>{t.none}</strong>{past !== undefined && ` ${fill(t.past[past.kind][past.how], { date: longDate(past.dateIso) })}`}</p>
          {way !== undefined && alliance !== null && <Way way={way} />}
          <p className="quiet">{alliance === null ? t.ally.can : alliance === 'nothingInCommon' ? fill(t.how, { years: fmtNumber(way?.years ?? 0) }) : it.errors[alliance]}</p>
        </>
      ) : (
        <>
          <p><strong>{fill(t.are[tie.kind], { date: longDate(tie.sinceIso), why: reasonOf(tie) })}</strong></p>
          {tie.kind === 'alliance' && tie.market !== undefined && <p>{fill(t.worn, { why: marketText(tie.market) })}</p>}
          <p>{t.does[tie.kind]}</p>
          <p className="quiet">{fill(t.until[tie.kind], { date: longDate(tie.untilIso) })}</p>
        </>
      )}
      {tie === null && alliance === null && <ProposalButton label={t.ally.act} onDone={said} proposal={{ title: fillFamily(t.ally.title, words), text: fillFamily(t.ally.text, words), facts: [], command: { c: 'proposeAlliance', familyId }, quiet: true, done: fillFamily(t.ally.done, words) }} />}
      {peace !== null && (
        <div className="house-peace">
          <ProposalButton
            label={peace.block !== null ? t.peace.plain : fill(t.peace.act, { cost: moneyText(peace.cost) })} disabled={peace.block !== null || isShort} onDone={said}
            proposal={{ title: fillFamily(t.peace.title, words), text: fill(t.peace.text, { cost: price }), facts: [{ label: it.action.cashAfter, value: fmtExactMoney(cash - peace.cost) }], command: { c: 'offerPeace', familyId, cost: peace.cost }, quiet: true, done: fillFamily(t.peace.done, words) }}
          />
          <p className="quiet">{peace.block !== null ? [it.errors[peace.block], peace.fromIso !== undefined && fill(t.peace.from, { date: longDate(peace.fromIso) }), peace.block === 'houseBitter' && fill(t.peace.first, { name: nameOf(answers) })].filter(Boolean).join(' ') : isShort ? t.peace.short : fill(t.peace.note, { cost: price })}</p>
          {peace.block === 'houseBitter' && <p><Link to="person" params={{ personId: answers.id, ask: true }}>{fill(t.peace.toCard, { name: nameOf(answers) })}</Link></p>}
        </div>
      )}
    </section>
  );
}

function People({ house: { people, head, isMine } }: { house: HouseView }) {
  const all = [...people].sort((a, b) => Number(b.isHead) - Number(a.isHead) || placeOf(a.relation) - placeOf(b.relation) || b.age - a.age), shown = all.length > MOST_PEOPLE ? all.slice(0, MOST_PEOPLE - 1) : all;
  return (
    <section>
      <h3>{t.people}</h3>
      <ul className="house-people">
        {shown.map(({ person, age, relation, isHead, hasLeft }) => (
          <li key={person.id}>
            <PersonFace id={person.id} name={nameOf(person)} size="card" />
            <span><PersonLink id={person.id} name={nameOf(person)} /><small className="quiet">{isHead || relation === 'self' ? t.theHead : fill(t.ofHead, { relation: relationWord(relation, person.sex), name: head.person.firstName })}, {ageText(age)}{hasLeft === true && `, ${t.leftBy[person.sex]}`}</small></span>
          </li>
        ))}
        {people.length > shown.length && <li className="quiet">{fill(t.more, { n: fmtNumber(people.length - shown.length) })}</li>}
      </ul>
      {!isMine && <p className="quiet">{familyPage.ofHouse.leaves}</p>}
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
          {shown.map(({ id, name, isHolding, isLight }) => <li key={id}><MarkedLink id={id} name={name} /> {(isHolding || isLight === true) && <small className="quiet">{isHolding ? t.holding : t.rise.light}</small>}</li>)}
          {all.length > shown.length && <li className="quiet">{fill(t.moreCompanies, { n: fmtNumber(all.length - shown.length) })}</li>}
        </ul>
      )}
      {all.some(({ isHolding }) => !isHolding) && <p className="quiet">{fill(t.countsFrom, { part: fmtPctWithArticle(countsFrom) })}</p>}
    </section>
  );
}

function Others({ ties, isMine, onSee }: { ties: readonly HouseTieView[]; isMine: boolean; onSee(familyId: Id): void }) {
  return ties.length === 0 ? null : (
    <section>
      <h3>{isMine ? t.othersMine : t.others}</h3>
      <ul className="house-ties">
        {ties.map((tie) => (
          <li key={tie.familyId}><button type="button" className="plain" onClick={() => onSee(tie.familyId)}>{fillFamily(t.of, { name: tie.name })}</button> <span className={tie.kind}>{fill(tie.kind === 'alliance' ? t.ally1 : t.feud1, { year: yearOf(tie.sinceIso), why: reasonOf(tie) })}</span></li>
        ))}
      </ul>
    </section>
  );
}

/** Why these families matter, what an ally does and how one begins: on the page with which all of it opens. */
function Start({ part, years, nearest, grown, free }: NonNullable<HouseView['begin']>) {
  const words = { part: fmtPctWithArticle(part), years: fmtNumber(years) };
  const costOf = ({ isListed, cost }: DoorView) => fill(isListed ? t.way.listed : t.way.private, { cost: moneyText(cost) });
  const isFree = ({ hasFree, name }: DoorView) => hasFree !== undefined && ` ${fillFamily(hasFree ? t.start.free.yes : t.start.free.no, { name })}`;
  return (
    <section className="house-start" data-testid="house-start">
      <p>{t.lead}</p>
      <dl>{t.start.lines.map(([head, line]) => (
        <div key={head}>
          <dt>{head}</dt>
          <dd>
            {fill(line, words)}
          </dd>
        </div>
      ))}
        {([[t.start.nearest, nearest], [t.start.grown, grown], [t.start.free.title, free]] as const).map(([head, door]) => door !== undefined && (
          <div key={head}>
            <dt>{head}</dt>
            <dd><MarkedLink id={door.company.id} name={door.company.name} />, {fillFamily(t.start.of, { name: door.name })} {costOf(door)}.{door.isYoung === true && ` ${fill(t.start.young, words)}`}{(door === nearest || door.familyId !== nearest?.familyId) && isFree(door)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** How far the companies of today can take a name: said by its stars, or that it is as high as they do. */
const limitText = (prestige: number, limit: number | null): string =>
  (limit === null ? t.limit.none : prestige >= limit && prestige > 1 ? t.limit.there : limit === 1 ? t.limit.canOne : fill(t.limit.can, { stars: fmtStars(limit) }));

/** What makes a family great, and what of it that of the player has; and, if it lacks nothing, when it will be one: it is looked at on the first of each month. */
function Rise({ rise: { votes, weight, richest, stars, counts, known, fame, nearest } }: { rise: NonNullable<HouseView['rise']> }) {
  const words = { part: fmtPctWithArticle(votes), weight: weightText(weight), n: fmtNumber(richest), stars: fmtStars(stars), fame: fmtStars(fame) };
  return (
    <section className="house-between" data-testid="house-rise">
      <h3>{t.rise.title}</h3>
      <ul className="house-rise">
        {([[counts, t.rise.counts], [known, fame === 1 ? t.rise.knownOne : t.rise.known]] as const).map(([isDone, line], i) => (
          <li key={line} className={isDone ? 'is-there' : 'is-missing'}><strong>{isDone ? t.rise.done : t.rise.todo}</strong> <span>{fill(line, words)}{i === 0 && !isDone && nearest !== undefined && <> {t.rise.nearest[0]} <MarkedLink id={nearest.company.id} name={nearest.company.name} />: {fill(t.rise.nearest[nearest.isListed ? 1 : 2], { part: fmtPctWithArticle(nearest.part), cost: moneyText(nearest.cost) })}</>}</span></li>
        ))}
      </ul>
      {counts && known && <p>{t.rise.soon}</p>}
    </section>
  );
}

export function House({ house, start, onTree, onSee }: { house: HouseView; start: NonNullable<HouseView['begin']> | null; onTree(house: HouseRow): void; onSee(familyId: Id): void }) {
  const { familyId, name, isMine, head, sinceIso, prestige, isFading, ties, speaker, rise, isGreat, nameLimit } = house;
  return (
    <article className="house" data-testid="house">
      <header>
        <FamilyMark id={familyId} name={name} size={34} />
        <div>
          <h2>{fillFamily(isMine ? t.ofMine : t.of, { name })}</h2>
          <p className="quiet">{isGreat ? fill(t.since, { year: yearOf(sinceIso) }) : rise?.lost === true ? t.rise.lost : t.rise.notYet}<br />{isMine ? t.guideMine : fill(t.guide, { name: nameOf(head.person), age: ageText(head.age) })}{!isMine && speaker !== undefined && ` ${speaker === null ? it.errors.nobodyAnswers : fill(t.speaker, { name: nameOf(speaker) })}`}</p>
        </div>
        <button type="button" className="control" aria-label={isMine ? t.treeMine : t.tree} onClick={() => onTree(house)}>{t.treeShort}</button>
      </header>
      {start !== null && <Start {...start} />}
      <p className="house-why">{whyText(house)}</p>
      {isFading && <p className="weak">{isMine && rise !== undefined ? fill(t.fadingMine, { part: fmtPctWithArticle(rise.votes) }) : t.fading}</p>}
      {rise !== undefined && !isGreat && <Rise rise={rise} />}
      {isMine ? <section className="house-between"><h3>{t.name}</h3><p>{prestige === 1 ? t.nameWorthOne : fill(t.nameWorth, { stars: fmtStars(prestige) })}{nameLimit !== undefined && ` ${limitText(prestige, nameLimit)}`}</p></section> : <Between house={house} />}
      <div className="house-two">
        <People house={house} />
        <div><Companies house={house} /><Others ties={ties.filter((tie) => !tie.isMine)} isMine={isMine} onSee={onSee} /></div>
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
