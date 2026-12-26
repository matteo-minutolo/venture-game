/** In a game begun before characters: a face and some traits for the player, chosen once. What they can do, and the world, stay as they are. */
import { useState } from 'react';
import type { Look } from '../../../engine/looks';
import type { TraitId } from '../../../engine/types';
import type { CharacterView, PersonView } from '../../../engine/viewTypes';
import { personCard } from '../../../i18n/person';
import { fill } from '../../../i18n/it';
import { myTraitText } from '../../../i18n/myTraits';
import { useFace } from '../../faces';
import { ProposalButton } from '../ConfirmDialog';
import { useSimQuery } from '../../useSimQuery';
import { outfitFor, outfitOf } from '../person/view';
import './creation.css';
import { proposed } from './draft';
import { FaceEditor } from './FaceEditor';
import { LivePortrait } from './LivePortrait';
import { TraitMark } from './marks';
import { TraitStep } from './TraitStep';

const t = personCard.choose;

interface Props { me: CharacterView; choose: NonNullable<CharacterView['choose']>; onDone(done: string): void }

export function ChooseCharacter(props: Props) {
  const today = useFace(props.me.id)?.look ?? null;
  return today === null ? null : <Chooser {...props} had={today} />;
}

function Chooser({ me, choose, onDone, had }: Props & { had: Look }) {
  const { pairs, howMany: [least, most] } = choose;
  // The one they have had so far: it stays among those proposed, also while another takes its place.
  const [today] = useState(had);
  const [look, setLook] = useState(had);
  const [traits, setTraits] = useState<TraitId[]>([]);
  const [page, setPage] = useState(0);
  const [faces] = useState(() => Math.floor(Math.random() * 1e9));
  // The face they have had so far is the first of those proposed.
  const list = page === 0 ? [today, ...proposed(faces, 0).slice(1)] : proposed(faces, page);
  const isEnough = traits.length >= least;
  // Dressed as on their card, for the posts they have and what they are worth.
  const person = useSimQuery<PersonView | null>('person', me.id).answer?.value;
  const outfit = person ? outfitOf(person) : outfitFor(Math.max(0, me.cash));
  return (
    <div className="choose-character" data-testid="chooser">
      <div className="choose-side">
        <div className="choose-face">
          <LivePortrait look={look} sex={me.sex} age={me.age} size="page" {...outfit} />
          <ul className="card-traits">
            {traits.map((id) => <li key={id} ><TraitMark id={id} size={20} /> <span>{myTraitText(id, me.sex, 'player')?.name}</span></li>)}
          </ul>
        </div>
        <p className="quiet">{t.still}</p>
        <ProposalButton
          label={t.act} className="primary" disabled={!isEnough}
          proposal={{ title: t.confirm, text: t.text, facts: [], command: { c: 'chooseCharacter', look, traits }, done: t.done }} onDone={onDone}
        />
        {!isEnough && <p className="quiet">{fill(t.missing, { least: String(least) })}</p>}
      </div>
      <div className="choose-parts">
        <FaceEditor look={look} sex={me.sex} age={me.age} faces={list} page={page} choose={(part) => setLook(part.look)} onPage={setPage} />
        <h3>{t.traits}</h3>
        <TraitStep traits={traits} sex={me.sex} choose={(part) => setTraits(part.traits)} pairs={pairs} most={most} reach="player" />
      </div>
    </div>
  );
}
