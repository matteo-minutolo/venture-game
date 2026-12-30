/** The words of the family of the player: what somebody is to them, and what the news says of it. */
import type { CourtshipEnd, FamilyAskKind } from '../engine/household';
import type { ConditionId, Relation } from '../engine/types';
import type { FamilyAskView, LifePerson, NewsView } from '../engine/viewTypes';
import { fmtMoney } from './format';
import { fill } from './it';
import { traitText } from './traits';

/** What somebody is to somebody else, by their sex. */
export const relations: Record<Relation, { m: string; f: string }> = {
  parent: { m: 'padre', f: 'madre' }, child: { m: 'figlio', f: 'figlia' }, spouse: { m: 'marito', f: 'moglie' }, former: { m: 'ex marito', f: 'ex moglie' },
  sibling: { m: 'fratello', f: 'sorella' }, grandparent: { m: 'nonno', f: 'nonna' }, grandchild: { m: 'nipote', f: 'nipote' }, uncle: { m: 'zio', f: 'zia' },
  nephew: { m: 'nipote', f: 'nipote' }, cousin: { m: 'cugino', f: 'cugina' }, parentInLaw: { m: 'suocero', f: 'suocera' }, childInLaw: { m: 'genero', f: 'nuora' },
  siblingInLaw: { m: 'cognato', f: 'cognata' }, stepParent: { m: 'patrigno', f: 'matrigna' }, stepChild: { m: 'figliastro', f: 'figliastra' },
  ancestor: { m: 'antenato', f: 'antenata' }, descendant: { m: 'discendente', f: 'discendente' }, relative: { m: 'parente', f: 'parente' },
};
export { relations as relationWords };
/** «tua madre», «tuo nipote». */
export const yourRelation = (relation: Relation, sex: 'm' | 'f'): string => `${sex === 'm' ? 'tuo' : 'tua'} ${relations[relation][sex]}`;
export const relationWord = (relation: Relation, sex: 'm' | 'f'): string => relations[relation][sex];

export const capital = (text: string): string => text.charAt(0).toLocaleUpperCase('it') + text.slice(1);

/** Of each condition, what is felt and nothing of how it ends: of `{name}`, and of the player. */
const conditions: Record<ConditionId, { began: string; over: string; mine: { began: string; over: string } }> = {
  tired: { began: '{name} è molto stanc{o|a}.', over: '{name} si è ripres{o|a} dalla stanchezza.', mine: { began: 'La stanchezza si fa sentire: da mesi fai più di quanto si può.', over: 'La stanchezza è passata.' } },
  ailment: { began: '{name} ha qualche acciacco.', over: '{name} ha un acciacco in meno.', mine: { began: 'L’età si fa sentire con un acciacco.', over: 'Hai un acciacco in meno.' } },
  mild: { began: '{name} è malat{o|a}, ma non è grave.', over: '{name} è guarit{o|a}.', mine: { began: 'Una malattia ti rallenta, ma non è grave.', over: 'La malattia è passata.' } },
  serious: { began: '{name} è gravemente malat{o|a}.', over: '{name} è guarit{o|a} da una malattia grave.', mine: { began: 'Hai una malattia grave.', over: 'La malattia grave è passata.' } },
  lastStretch: { began: '{name} sta molto male.', over: '{name} sta meglio.', mine: { began: 'La tua salute è molto grave: è il momento di mettere in ordine le tue cose.', over: 'Stai meglio.' } },
};

const courtshipEnds: Record<CourtshipEnd, string> = {
  player: 'Tu e {name} non vi frequentate più.', them: '{name} non vuole più frequentarti.', married: 'Tu e {name} non vi frequentate più.', died: '{name} non c’è più. Vi frequentavate.',
};

/** What waits for a choice; `{name}` is whom it is about. */
const asks: Record<FamilyAskKind, string> = {
  proposal: '{name} ti chiede di sposarvi.',
  cold: '{name} pensa di lasciarti.',
  name: 'Puoi scegliere il nome di {name}.',
  school: 'C’è da scegliere la scuola per {name}.',
  studies: 'C’è da scegliere che cosa studierà {name}.',
  care: 'C’è da scegliere come curare {name}.',
  heirs: 'Dopo {name} non continuerebbe nessuno.',
};

/** Of the player themself, who may not be of age yet. */
const myAsks: Partial<Record<FamilyAskKind, string>> = { heirs: 'Dopo di te non continuerebbe nessuno, e la partita finirebbe. Ma da te discendono persone che puoi ritrovare.', care: 'C’è da scegliere come curarti.', school: 'C’è da scegliere la tua scuola.', studies: 'C’è da scegliere che cosa studierai.' };
/** Of who waits for that choice: the player is spoken to. */
export const askText = ({ kind, mine }: Pick<FamilyAskView, 'kind' | 'mine'>, name: string): string => (mine === true ? myAsks[kind] : undefined) ?? fill(asks[kind], { name });

/** `{o|a}`: what is said of him, and of her. */
export const bySex = (line: string, sex: 'm' | 'f') => line.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, him: string, her: string) => (sex === 'f' ? her : him));
/** Of the two together: `{ati||ate}` has first what is said of a man and a woman, or of two men, then what is said of two women. */
export const coupleText = (line: string, one: 'm' | 'f' | null, other: 'm' | 'f'): string =>
  line.replace(/\{([^{}|]*)\|\|([^{}|]*)\}/g, (_, usual: string, women: string) => (one === 'f' && other === 'f' ? women : usual));
const sharesOf = (n: number) => (n === 1 ? 'le quote di un’azienda' : `le quote di ${n} aziende`);

/** What somebody of the family feels, in a sentence: «Tua madre, Fulvia, è gravemente malata.» */
export const illText = (condition: ConditionId, relation: Relation, { firstName, sex }: Pick<LifePerson, 'firstName' | 'sex'>): string =>
  fill(bySex(conditions[condition].began, sex), { name: `${capital(yourRelation(relation, sex))}, ${firstName},` });

/** What an entry about the family says, with the sex of the player for what is said of the two together; null for what has no words here, or none left. Of their own health it speaks to the player: there it says of nobody else. */
export function familyNewsText({ kind, about, data }: NewsView, mySex: 'm' | 'f' | null = null): string | null {
  if (about == null) return null;
  const say = (line: string, more: Record<string, string> = {}) => fill(bySex(coupleText(line, mySex, about.sex), about.sex), { name: `${about.firstName} ${about.lastName}`, other: String(data.other ?? ''), ...more });
  const hasOther = typeof data.other === 'string' && data.other !== '';
  /** «, tua nipote»: what they are to the player, where the entry says it. */
  const who = Object.hasOwn(relations, String(data.relation)) ? yourRelation(data.relation as Relation, about.sex) : null;
  switch (kind) {
    case 'courtshipEnded':
      return Object.hasOwn(courtshipEnds, String(data.why)) ? say(courtshipEnds[data.why as CourtshipEnd]) : null;
    case 'proposalReceived':
      return say(asks.proposal);
    case 'married':
      if (data.by === 'player') return say('Tu e {name} vi siete spos{ati||ate}.');
      return say(hasOther ? '{name}{who} si è sposat{o|a} con {other}.' : '{name}{who} si è sposat{o|a}.', { who: who === null ? '' : `, ${who},` });
    case 'marriageCold':
      return say(asks.cold);
    case 'parted': {
      if (data.by === 'relative') return say(hasOther ? '{name} si è separat{o|a} da {other}.' : '{name} si è separat{o|a}.');
      const [paid, shares] = [Number(data.paid ?? 0), Number(data.shares ?? 0)];
      const given = [...(paid > 0 ? [fmtMoney(paid)] : []), ...(shares > 0 ? [sharesOf(shares)] : [])].join(' e ');
      const said = say(data.by === 'them' ? '{name} se n’è andat{o|a}: vi siete separat{i||e}.' : 'Tu e {name} vi siete separat{i||e}.');
      return given === '' ? said : `${said} ${say('Con la separazione passano a {lui|lei} {given}.', { given })}`;
    }
    case 'childCame':
      if (data.how === 'relative') return say(hasOther ? 'È nat{o|a} {name}{who}. È figli{o|a} di {other}.' : 'È nat{o|a} {name}{who}.', { who: who === null ? '' : `, ${who}` });
      return say(data.how === 'adopted' ? '{name} entra nella tua famiglia: ora è tu{o figlio|a figlia}.' : 'È nat{o|a} {name}, tu{o figlio|a figlia}.');
    case 'cameOfAge':
      return say('{name} ha diciotto anni.');
    case 'studiesOver':
      return say('{name} ha finito gli studi.');
    case 'traitFormed': {
      const trait = traitText(String(data.trait), about.sex);
      if (trait === null) return null;
      const why = data.why === 'home' && hasOther ? ' Ha preso da {other}.' : data.why === 'mentor' && hasOther ? ' L’ha imparato da {other}, che {gli|le} insegna.' : data.why === 'card' ? ' È per quello che avete vissuto insieme.' : '';
      return say(`{name} cresce, e il suo carattere prende forma: è {trait}.${why}`, { trait: trait.name.toLocaleLowerCase('it') });
    }
    case 'healthChanged': {
      if (!Object.hasOwn(conditions, String(data.condition)) || (data.how !== 'began' && data.how !== 'over')) return null;
      const words = conditions[data.condition as ConditionId];
      return data.mine === 1 ? words.mine[data.how] : say(words[data.how]);
    }
    case 'relativeDied':
      return say('È mort{o|a} {who}, {name}. Aveva {age} anni.', { age: String(data.age), who: who ?? yourRelation('relative', about.sex) });
    default:
      return null;
  }
}
