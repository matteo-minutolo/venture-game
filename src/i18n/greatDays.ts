/** The days of a family that one remembers, on a large card: few words, sober for a death. */
import type { Relation } from '../engine/types';
import type { GreatDayView } from '../engine/viewTypes';
import { bySex, capital, coupleText, yourRelation } from './family';
import { familyPage } from './familyPage';
import { fmtNumber } from './format';
import { fill } from './it';
import { fillFamily } from './surnames';

export const greatDays = {
  label: 'Un giorno da ricordare', close: 'Chiudi', card: 'Apri la scheda', houses: 'Vedi le grandi famiglie',
};

const ageOf = (age: number): string => (age === 0 ? familyPage.ageNone : age === 1 ? familyPage.ageOne : fill(familyPage.age, { n: fmtNumber(age) }));

/** After the title, in a notice: that a wedding has made allies of the two families. */
export const alliedText = ({ kind, house, allianceYears }: GreatDayView): string | null =>
  (kind === 'greatHouse' || house === undefined || allianceYears === undefined ? null : fillFamily('La tua famiglia e i {family} ora sono alleati.', { family: house.name }));

/** `title` alone says all of it, in a notice too; `mySex`: of the player, for what is said of the two together. */
export function greatDayText({ kind, person, other, relation, age, how, house, allianceYears, why }: GreatDayView, mySex: 'm' | 'f' | null): { title: string; text: string | null } {
  const { firstName: name, sex } = person;
  const say = (line: string, more: Record<string, string> = {}) => fill(bySex(coupleText(line, mySex, sex), sex), { name, other: other === null ? '' : `${other.firstName} ${other.lastName}`, ...more });
  const allied = house === undefined || allianceYears === undefined ? [] : [fillFamily('La tua famiglia e i {family} sono alleati: per almeno {n} anni, e finché dura il matrimonio.', { family: house.name, n: fmtNumber(allianceYears) })];
  switch (kind) {
    case 'greatHouse':
      return { title: fillFamily('I {family} sono una grande famiglia.', { family: house?.name ?? '' }), text: why === 'name' ? 'In un’azienda importante nessuno ha più voti di te, e il tuo nome è conosciuto. Da oggi la tua famiglia è fra le grandi.' : 'In un’azienda importante nessuno ha più voti di te, e sei fra le persone più ricche. Da oggi la tua famiglia è fra le grandi.' };
    case 'death': {
      const lived = age === null ? null : say('Aveva {age}.', { age: ageOf(age) });
      if (relation === 'courted') return { title: say('È mort{o|a} {name}.'), text: ['Vi frequentavate.', lived].filter((x) => x !== null).join(' ') };
      return { title: say('È mort{o|a} {who}, {name}.', { who: yourRelation(relation as Relation, sex) }), text: lived };
    }
    case 'myWedding':
      return { title: say('Tu e {name} vi siete spos{ati||ate}.'), text: ['Da oggi avete una casa in comune, e tutto il resto da decidere insieme.', ...allied].join(' ') };
    case 'birth':
      return how === 'adopted' ? { title: say('{name} è a casa: è tu{o figlio|a figlia}.'), text: say('Benvenut{o|a}.') }
        : { title: say('È nat{o|a} {name}, tu{o figlio|a figlia}.'), text: say('Benvenut{o|a}. Per un po’ dormirete poco.') };
    case 'childWedding':
      return { title: say(other === null ? '{who} {name} si è sposat{o|a}.' : '{who} {name} ha sposato {other}.', { who: capital(yourRelation('child', sex)) }), text: other === null ? null : [say('{other} entra in famiglia.'), ...allied].join(' ') };
    case 'grandchild':
      return { title: say('È nat{o|a} {name}, {who}.', { who: yourRelation('grandchild', sex) }), text: other === null ? null : say('È figli{o|a} di {parent}.', { parent: other.firstName }) };
  }
}
