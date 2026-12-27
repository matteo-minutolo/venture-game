/** The days of a family that one remembers, on a large card: few words, sober for a death. */
import type { GreatDayView } from '../engine/viewTypes';
import { bySex, capital, coupleText, yourRelation } from './family';
import { familyPage } from './familyPage';
import { fmtNumber } from './format';
import { fill } from './it';

export const greatDays = {
  label: 'Un giorno da ricordare', close: 'Chiudi', card: 'Apri la scheda',
};

const ageOf = (age: number): string => (age === 0 ? familyPage.ageNone : age === 1 ? familyPage.ageOne : fill(familyPage.age, { n: fmtNumber(age) }));

/** `title` alone says all of it, in a notice too; `mySex`: of the player, for what is said of the two together. */
export function greatDayText({ kind, person, other, relation, age, how }: GreatDayView, mySex: 'm' | 'f' | null): { title: string; text: string | null } {
  const { firstName: name, sex } = person;
  const say = (line: string, more: Record<string, string> = {}) => fill(bySex(coupleText(line, mySex, sex), sex), { name, other: other === null ? '' : `${other.firstName} ${other.lastName}`, ...more });
  switch (kind) {
    case 'death': {
      const lived = age === null ? null : say('Aveva {age}.', { age: ageOf(age) });
      if (relation === 'courted') return { title: say('È mort{o|a} {name}.'), text: ['Vi frequentavate.', lived].filter((x) => x !== null).join(' ') };
      return { title: say('È mort{o|a} {who}, {name}.', { who: yourRelation(relation, sex) }), text: lived };
    }
    case 'myWedding':
      return { title: say('Tu e {name} vi siete spos{ati||ate}.'), text: 'Da oggi avete una casa in comune, e tutto il resto da decidere insieme.' };
    case 'birth':
      return how === 'adopted' ? { title: say('{name} è a casa: è tu{o figlio|a figlia}.'), text: say('Benvenut{o|a}.') }
        : { title: say('È nat{o|a} {name}, tu{o figlio|a figlia}.'), text: say('Benvenut{o|a}. Per un po’ dormirete poco.') };
    case 'childWedding':
      return { title: say('{who} {name} si è sposat{o|a}.', { who: capital(yourRelation('child', sex)) }), text: other === null ? null : say('{other} entra in famiglia.') };
    case 'grandchild':
      return { title: say('È nat{o|a} {name}, {who}.', { who: yourRelation('grandchild', sex) }), text: other === null ? null : say('È figli{o|a} di {parent}.', { parent: other.firstName }) };
  }
}
