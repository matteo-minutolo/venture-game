/** The home of the player: the portraits of who lives in it, one beside the other as on a wall, and under them what there is to know and to do for the one chosen. */
import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Id } from '../../../engine/types';
import type { CharacterView, ChildView, FamilyAskView, FamilyView } from '../../../engine/viewTypes';
import { askText, relationWord } from '../../../i18n/family';
import { familyPage as t } from '../../../i18n/familyPage';
import { fmtDate, fmtExactMoney } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { useSaidToday } from '../../useSaidToday';
import { Link } from '../Link';
import { PersonLink } from '../PersonLink';
import { PersonFace } from '../person/Portrait';
import { Said } from '../Said';
import { Child } from './Child';
import { Closeness, Parting, Together, Wedding } from './Couple';
import { Arrivals } from '../estate/Arrivals';
import { Health } from './Health';
import { Meet } from './Meet';
import { ageText, nameOf } from './words';
import { Work } from './Work';
import { Wish } from './Wish';

/** Who, or what, is looked at: somebody by their id, meeting people, a child to come. */
type Chosen = Id | 'meet' | 'wish';
interface Frame { key: Chosen; name: string; what: string; age: number; asks: boolean }

function Costs({ costs }: { costs: FamilyView['costs'] }) {
  const c = t.costs, parts = (['own', 'spouse', 'children', 'schools', 'care', 'house'] as const).filter((part) => part === 'own' || costs[part] > 0);
  return (
    <section className="family-part" data-testid="family-costs">
      <h3>{c.title}</h3>
      <dl className="family-costs num">
        {parts.map((part) => <div key={part}><dt>{c[part]}</dt><dd>{fmtExactMoney(costs[part])}</dd></div>)}
        <div className="family-total"><dt>{c.total}</dt><dd>{fill(c.month, { sum: fmtExactMoney(costs.total) })}</dd></div>
      </dl>
      <p><Link to="character">{c.change}</Link></p>
    </section>
  );
}

/** Of the relatives who live elsewhere, what is known of their health. */
function Apart({ health }: { health: FamilyView['health'] }) {
  if (health.length === 0) return null;
  return (
    <section className="family-part" data-testid="family-apart">
      <h3>{t.health.apart}</h3>
      <ul>
        {health.map(({ person, conditions }) => (
          <li key={person.id}>
            <PersonLink id={person.id} name={nameOf(person)} />: {conditions.map(({ condition, sinceIso }) => `${t.health.names[condition].toLocaleLowerCase('it')} ${fill(t.health.since, { date: fmtDate(sinceIso) })}`).join(', ')}.
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What waits for a choice, and the way to it. */
function Waiting({ asks, onSee, onFind }: { asks: FamilyAskView[]; onSee(id: Id): void; onFind(): void }) {
  if (asks.length === 0) return null;
  return (
    <section className="family-waits" aria-label={t.waits} data-testid="family-asks">
      <ul>
        {asks.map(({ kind, person, untilIso, mine }) => (
          <li key={`${kind} ${person.id}`}>
            <span>
              <strong>{askText({ kind, mine }, person.firstName)}</strong>{' '}
              {untilIso !== null && <span className="quiet num">{fill(kind === 'cold' ? t.untilCold : t.until, { date: fmtDate(untilIso) })}</span>}
            </span>
            <button type="button" className="control small" onClick={() => (kind === 'heirs' ? onFind() : onSee(person.id))}>{fill(t.see[kind], { name: person.firstName })}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Home({ family, me }: { family: FamilyView; me: CharacterView }) {
  const { courtship, spouse, children, wards, asks, health, costs, arrivals } = family, [isFinding, setFinding] = useState(false);
  const others = wards.filter(({ relation }) => relation !== 'self'), self = wards.find(({ relation }) => relation === 'self');
  const whatOf = ({ person: { sex }, relation }: ChildView) => (relation === 'child' || relation === 'self' ? t.child[sex] : fill(t.ofYours[sex], { relation: relationWord(relation, sex) }));
  const partner = spouse ?? courtship;
  const waits = (id: Id) => asks.some(({ person }) => person.id === id);
  const frames: Frame[] = [
    { key: me.id, name: me.name.split(' ')[0]!, what: t.you, age: me.age, asks: waits(me.id) },
    ...(partner === null ? [] : [{ key: partner.person.id, name: partner.person.firstName, what: spouse === null ? t.courted : t.spouse[partner.person.sex], age: partner.age, asks: waits(partner.person.id) }]),
    ...[...children, ...others].map((one): Frame => ({ key: one.person.id, name: one.person.firstName, what: whatOf(one), age: one.age, asks: waits(one.person.id) })),
  ];
  // Whoever is not of age yet courts nobody, and has no children.
  const more: { key: Chosen; label: string }[] = me.age < 18 ? [] : [...(partner === null ? [{ key: 'meet' as const, label: t.meet.tab }] : []), { key: 'wish', label: t.wish.tab }];
  const keys: Chosen[] = [...frames.map(({ key }) => key), ...more.map(({ key }) => key)];
  const [picked, setPicked] = useState<Chosen | null>(null);
  // Whoever waits for an answer first, then who is closest.
  const chosen = picked !== null && keys.includes(picked) ? picked : asks[0]?.person.id ?? partner?.person.id ?? children[0]?.person.id ?? me.id;
  const [said, say] = useSaidToday();
  const id = useId(), wall = useRef<HTMLDivElement>(null);
  const look = (key: Chosen) => { setPicked(key); say(null); };
  const onKeyDown = (e: KeyboardEvent) => {
    const at = keys.indexOf(chosen), to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: keys.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = keys[(to + keys.length) % keys.length]!;
    look(next);
    wall.current?.querySelector<HTMLElement>(`[data-key="${next}"]`)?.focus();
  };
  const tab = (key: Chosen) => ({
    type: 'button', role: 'tab', 'data-key': key, id: `${id}-${key}`, 'aria-selected': key === chosen, 'aria-controls': `${id}-panel`, tabIndex: key === chosen ? 0 : -1, onClick: () => look(key),
  } as const);

  const child = [...children, ...others].find(({ person }) => person.id === chosen);
  const ills = health.find(({ person }) => person.id === chosen);
  const illness = ills && <Health person={ills.person} conditions={ills.conditions} isMine={chosen === me.id} ask={asks.find(({ kind, person }) => kind === 'care' && person.id === chosen)} say={say} />;
  const told = (head: ReactNode, body: ReactNode) => <section className="family-told"><header>{head}</header>{illness}{body}</section>;
  const panel = () => {
    if (chosen === 'meet') return <Meet say={say} />;
    if (chosen === 'wish') return <Wish family={family} say={say} />;
    if (partner !== null && chosen === partner.person.id) {
      return told(
        <>
          <h2><PersonLink id={partner.person.id} name={nameOf(partner.person)} /></h2>
          <p className="quiet num">{fill(t.since[spouse === null ? 'courted' : 'wed'], { date: fmtDate(partner.sinceIso) })}</p>
          <Closeness couple={partner} coldUntilIso={spouse?.coldUntilIso ?? null} />
        </>,
        <>
          {courtship !== null && spouse === null && <Wedding courtship={courtship} say={say} />}
          <Together couple={partner} say={say} />
          {spouse !== null && <Work personId={spouse.person.id} say={say} isAlone />}
          {spouse !== null && <Parting spouse={spouse} say={say} />}
        </>,
      );
    }
    if (child !== undefined) {
      return told(
        <>
          <h2><PersonLink id={child.person.id} name={nameOf(child.person)} /></h2>
          <p className="quiet num">{whatOf(child)}, {ageText(child.age)}.{child.otherParent !== null && ` ${fill(t.withParent, { name: nameOf(child.otherParent) })}.`}</p>
        </>,
        <Child key={child.person.id} child={child} asks={asks} say={say} />,
      );
    }
    return told(<><h2><PersonLink id={me.id} name={me.name} /></h2>{ills === undefined && <p className="quiet">{t.health.well}</p>}</>, <>{self !== undefined && <Child child={self} asks={asks} say={say} />}<Apart health={health.filter(({ person }) => !keys.includes(person.id))} /><Costs costs={costs} /></>);
  };
  return (
    <div className="family-home">
      <Waiting asks={asks} onSee={look} onFind={() => setFinding(!isFinding)} />
      {isFinding && arrivals !== null && <Arrivals arrivals={arrivals} isSaid />}
      <div className={`family-wall${frames.length > 6 ? ' many' : ''}`}>
        <div ref={wall} className="family-frames" role="tablist" aria-label={t.atHome} onKeyDown={onKeyDown}>
        {frames.map(({ key, name, what, age, asks: isAsking }, i) => (
          <button key={key} {...tab(key)} className={`family-frame${isAsking ? ' asks' : ''}${i > 1 || (partner === null && i > 0) ? ' young' : ''}`}>
            <PersonFace id={key as Id} name={name} size="page" />
            <span className="family-frame-name">{name}</span>
            <span className="quiet">{what}</span>
            <span className="quiet num">{ageText(age)}</span>
          </button>
        ))}
        <div className="family-more" role="presentation">
          {more.map(({ key, label }) => <button key={key} {...tab(key)} className="family-add">{label}</button>)}
        </div>
      </div>
        <p className="family-spent">
          <span className="quiet">{t.costs.title}</span>
          <span className="num">{fill(t.costs.month, { sum: fmtExactMoney(costs.total) })}</span>
        </p>
      </div>
      <div className="family-panel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${chosen}`}>
        {said !== null && <Said text={said} />}
        {panel()}
      </div>
    </div>
  );
}
