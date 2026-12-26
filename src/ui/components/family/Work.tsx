/** Where the player may give a post to a relative who is grown, on what terms, and what it brings. */
import type { Id, PostRef } from '../../../engine/types';
import type { PlacesView } from '../../../engine/viewTypes';
import { familyPage } from '../../../i18n/familyPage';
import { fmtNames, fmtPay } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useSaidToday } from '../../useSaidToday';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Said } from '../Said';
import { nameOf } from './words';
import './family.css';

const w = familyPage.work;
const lower = (text: string) => text.toLocaleLowerCase('it');
const roleOf = ({ kind, area }: PostRef) => (area === null ? it.roleKind[kind] : `${it.roleKind[kind]}, ${lower(it.career.ability[area])}`);

/** `isAlone`: on a card of their own, where nothing is said if there is no post to give. */
export function Work({ personId, say, isAlone = false }: { personId: Id; say(text: string): void; isAlone?: boolean }) {
  const view = useSimQuery<PlacesView | null>('places', personId).answer?.value;
  if (view == null || view.block !== null) return null;
  const { person, offers, tooGoodFor } = view;
  if (isAlone && offers.length + tooGoodFor.length === 0) return null;
  return (
    <section className="family-part" data-testid="family-work">
      <h3>{w.title}</h3>
      {(offers.length > 0 || tooGoodFor.length === 0) && <p className="quiet">{offers.length === 0 ? w.none : w.lead}</p>}
      {tooGoodFor.length > 0 && <p>{fill(w.tooGood, { name: person.firstName, posts: fmtNames(tooGoodFor.map(({ post, companyName }) => fill(w.tooGoodPost, { role: post.area === null ? it.roleKind.ceo : it.execArea[post.area], company: companyName }))) })}</p>}
      <ul className="family-lines">
        {offers.map(({ post, payM, isEarly, isVoted, isUnwanted, companyName }) => {
          const role = roleOf(post);
          const notes = [...(isEarly ? [w.early] : []), ...(isUnwanted === true ? [w.unwanted] : []), ...(isVoted ? [w.voted] : [])].join(' ');
          return (
            <li key={`${post.companyId} ${post.kind} ${post.area}`}>
              <span>
                {role}, {companyName} <span className="quiet num">{fill(w.pay, { sum: fmtPay(payM) })}</span>
                {notes !== '' && <span className="family-note">{notes}</span>}
              </span>
              <ProposalButton
                label={w.choose} name={fill(w.chooseName, { role, company: companyName })} className="control small" onDone={say}
                proposal={{
                  title: w.title, text: fill(w.text, { name: nameOf(person), role: lower(role), company: companyName }), facts: [{ label: w.cost, value: fill(w.pay, { sum: fmtPay(payM) }) }], ...(notes !== '' && { note: notes }),
                  command: { c: 'putToWork', personId, post, payM }, done: fill(isVoted ? w.doneVoted : w.done, { name: person.firstName }),
                }}
              />
            </li>
          );
        })}
      </ul>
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
