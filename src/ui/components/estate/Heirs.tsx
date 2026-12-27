/** One person chosen among some, each with their face: to whom, or as whom. A group of choices, moved by the arrows. */
import type { ReactNode } from 'react';
import { useId } from 'react';
import type { Id, Relation } from '../../../engine/types';
import type { LifePerson } from '../../../engine/viewTypes';
import { relationWord } from '../../../i18n/family';
import { ageText } from '../family/words';
import { PersonFace } from '../person/Portrait';
import { nameOf } from './words';

export interface Someone { person: LifePerson; relation: Relation; age?: number; /** Why not, or what else there is to say of them. */ note?: ReactNode; isOut?: boolean }

export function PickPerson({ label, people, value, onPick }: { label: string; people: readonly Someone[]; value: Id | null; onPick(id: Id): void }) {
  const name = useId();
  return (
    <fieldset className="pick-person">
      <legend>{label}</legend>
      <div>
        {people.map(({ person, relation, age, note, isOut = false }) => (
          <label key={person.id} className={isOut ? 'out' : value === person.id ? 'chosen' : undefined}>
            <input type="radio" name={name} checked={value === person.id} disabled={isOut} onChange={() => onPick(person.id)} />
            <PersonFace id={person.id} name={nameOf(person)} size="card" />
            <span><b>{person.firstName}</b><small className="quiet">{relationWord(relation, person.sex)}{age !== undefined && `, ${ageText(age)}`}</small>{note}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
