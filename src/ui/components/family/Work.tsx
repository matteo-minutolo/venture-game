/** Where the player may give a post to a relative who is grown, on what terms, and what it brings. */
import { useState } from 'react';
import type { Id, PostRef, SoughtPost } from '../../../engine/types';
import type { PlacesView } from '../../../engine/viewTypes';
import { familyPage } from '../../../i18n/familyPage';
import { fmtNames, fmtPay } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useSaidToday } from '../../useSaidToday';
import { useSimQuery } from '../../useSimQuery';
import { BargainConfirm } from '../bargain/BargainConfirm';
import { TalksWith } from '../bargain/TalksLines';
import { Said } from '../Said';
import { nameOf } from './words';
import './family.css';

const w = familyPage.work;
const lower = (text: string) => text.toLocaleLowerCase('it');
const roleOf = ({ kind, area }: PostRef) => (area === null ? it.roleKind[kind] : `${it.roleKind[kind]}, ${lower(it.career.ability[area])}`);

type Offer = PlacesView['offers'][number];
/** A post as it is asked of anybody. */
const askedFor = ({ companyId, area }: PostRef): SoughtPost => (area === null ? { kind: 'ceo', companyId } : { kind: 'cLevel', companyId, area });
const notesOf = ({ isEarly, isUnwanted, isVoted }: Offer): string => [...(isEarly ? [w.early] : []), ...(isUnwanted === true ? [w.unwanted] : []), ...(isVoted ? [w.voted] : [])].join(' ');

/** `isAlone`: on a card of their own, where nothing is said if there is no post to give. */
export function Work({ personId, say, isAlone = false }: { personId: Id; say(text: string): void; isAlone?: boolean }) {
  const view = useSimQuery<PlacesView | null>('places', personId).answer?.value;
  // Of a post they have left the table for, nothing is offered any more: what is asked of them is not in its line.
  const [asking, setAsking] = useState<Offer | null>(null);
  if (view == null || view.block !== null) return null;
  const { person, offers, tooGoodFor } = view;
  if (isAlone && offers.length + tooGoodFor.length === 0 && asking === null) return null;
  return (
    <section className="family-part" data-testid="family-work">
      <h3>{w.title}</h3>
      {(offers.length > 0 || tooGoodFor.length === 0) && <p className="quiet">{offers.length === 0 ? w.none : w.lead}</p>}
      {tooGoodFor.length > 0 && <p>{fill(w.tooGood, { name: person.firstName, posts: fmtNames(tooGoodFor.map(({ post, companyName }) => fill(w.tooGoodPost, { role: post.area === null ? it.roleKind.ceo : it.execArea[post.area], company: companyName }))) })}</p>}
      {/* On a card of their own it is said at its top. */}
      {!isAlone && <TalksWith personId={personId} />}
      <ul className="family-lines">
        {offers.map((offer) => {
          const { post, payM, companyName } = offer, role = roleOf(post), notes = notesOf(offer);
          return (
            <li key={`${post.companyId} ${post.kind} ${post.area}`}>
              <span>
                {role}, {companyName} <span className="quiet num">{fill(w.pay, { sum: fmtPay(payM) })}</span>
                {notes !== '' && <span className="family-note">{notes}</span>}
              </span>
              <button type="button" className="control small" aria-label={fill(w.chooseName, { role, company: companyName })} onClick={() => setAsking(offer)}>{w.choose}</button>
            </li>
          );
        })}
      </ul>
      {asking !== null && (
        <BargainConfirm
          post={askedFor(asking.post)} person={{ id: personId, name: nameOf(person) }} asked={{ payM: asking.payM, sharesPermille: 0 }} onCancel={() => setAsking(null)} onDone={(done) => { setAsking(null); say(done); }}
          about={({ payM }, figureOf) => ({
            title: w.title, text: fill(w.text, { name: nameOf(person), role: lower(roleOf(asking.post)), company: asking.companyName }), facts: [{ label: w.cost, value: figureOf('payM') }], note: notesOf(asking) || undefined,
            command: { c: 'putToWork', personId, post: asking.post, payM }, done: fill(asking.isVoted ? w.doneVoted : w.done, { name: person.firstName }), isVoted: asking.isVoted,
          })}
        />
      )}
    </section>
  );
}

/** The same on the card of a relative; nothing of who is none. */
export function WorkOnCard({ personId }: { personId: Id }) {
  const [said, say] = useSaidToday();
  return (
    <>
      {said !== null && <Said text={said} />}
      <Work personId={personId} say={say} isAlone />
    </>
  );
}
