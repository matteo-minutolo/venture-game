/** The words of the courses for adults: by id, as the pack has them. */
import type { StudyBlock } from '../engine/types';

const courses: Record<string, { name: string; what: string }> = {
  breve: { name: 'Corso breve', what: 'Tre mesi per imparare le basi di una materia.' },
  specializzazione: { name: 'Specializzazione', what: 'Nove mesi per approfondire una materia.' },
  master: { name: 'Master', what: 'Un anno e mezzo impegnativo, per andare a fondo in una materia.' },
  serale: { name: 'Laurea serale', what: 'Tre anni di lezioni la sera: alla fine hai un titolo di studio più alto.' },
  coach: { name: 'Coach personale', what: 'Sei mesi con chi ti insegna a guidare le persone.' },
  settore: { name: 'Scuola di settore', what: 'Quattro mesi dentro un settore: contano come un anno di esperienza se ci fondi un’azienda.' },
};

/** Null for a course of a later game. */
export const courseText = (id: string): { name: string; what: string } | null => (Object.hasOwn(courses, id) ? courses[id]! : null);

/** Those that may add to how far one may go: of them it is said when this time they would not. */
export const MAY_RAISE: readonly string[] = ['master', 'serale'];

const block: Record<StudyBlock | 'insufficientCash', string> = {
  alreadyStudying: 'Segui già un corso: finiscilo o lascialo, poi ne scegli un altro.',
  nothingToLearn: 'L’hai già seguito tutte le volte che serviva: non ti insegnerebbe più niente.',
  levelReached: 'Hai già un titolo di studio così alto: questo corso non ti serve.',
  insufficientCash: 'Non hai abbastanza soldi.',
};

export const study = {
  title: 'Studi da adulto',
  lead: 'Un corso costa soldi e attenzione, e insegna solo se lo finisci. Se ne segue uno alla volta.',
  show: 'Vedi i corsi',
  hide: 'Nascondi i corsi',
  failed: 'I corsi non sono arrivati. Riprova più tardi.',
  /** The one being followed. {name} a course, {about} an ability or a sector. */
  now: 'Stai seguendo: {name}, {about}',
  ends: 'Finisce il {date}: quel giorno impari quello che insegna.',
  takes: 'Ti prende {n} punti di attenzione.',
  progress: 'Quanto ne hai già seguito',
  leave: 'Lascia il corso',
  leaveConfirm: 'Vuoi lasciare il corso?',
  leaveText: 'Perdi {cost} e tutto quello che avresti imparato: la lezione arriva solo l’ultimo giorno.',
  left: 'Hai lasciato il corso: {name}.',
  gone: 'Il corso era già finito.',
  past: 'Corsi finiti',
  kind: 'Quale corso',
  about: 'Su che cosa',
  sector: 'Quale settore',
  months: '{n} mesi',
  free: 'gratis',
  today: 'Oggi in {ability}',
  lesson: {
    /** What it would leave them today, about. */
    half: 'Impareresti molto: circa mezza stella, o di più.',
    less: 'Impareresti qualcosa: meno di mezza stella.',
    little: 'Impareresti pochissimo.',
    nearLimit: 'Sei già quasi al tuo limite: impareresti pochissimo.',
    /** Because it has been done before; because of the age; for both. */
    again: 'L’hai già seguito: stavolta insegna la metà.',
    late: 'Alla tua età un corso insegna la metà.',
    both: 'L’hai già seguito, e alla tua età un corso insegna meno: stavolta insegna un quarto.',
    /** With the name of the trait, said only where it changes the lesson. It is in what comes before. */
    quick: 'Da {name} impari più in fretta di altri: è già contato.',
    slow: 'Da {name} impari più piano di altri: è già contato.',
  },
  raises: 'Può anche spostare un po’ più in là il limite a cui puoi arrivare. È uno dei {most} miglioramenti così che si possono avere in una vita, e per {years} anni non ne avrai altri: né da un corso, né da un successo.',
  raised: { one: 'Finora ne hai avuto uno.', many: 'Finora ne hai avuti {n}.' },
  noRaise: 'Stavolta non sposta il limite a cui puoi arrivare: succede solo da giovani, al massimo {most} volte in una vita, e mai due volte in {years} anni.',
  /** What it takes from the posts they have; nothing is said to who has none. */
  noHarm: 'I tuoi incarichi non ne risentono.',
  harm: 'Finché dura, i tuoi incarichi ne risentono.',
  level: 'Alla fine hai un nuovo titolo di studio: {studies}. Prende il posto di quello di oggi.',
  start: 'Iscriviti',
  startName: 'Iscriviti: {name}, {about}',
  confirm: 'Vuoi iscriverti?',
  text: '{name}, {about}. Paghi subito, e la lezione arriva alla fine: se lasci prima, perdi tutto.',
  cost: 'Costo',
  lasts: 'Durata',
  attention: 'Attenzione',
  changed: 'Le condizioni del corso sono cambiate: guardalo di nuovo prima di iscriverti.',
  started: 'Hai cominciato: {name}.',
  block,
  /** What came of one: the same words in the news and in the notice. */
  end: {
    better: 'Finisci {name}, {about}: passi da {before} a {after} stelle.',
    same: 'Finisci {name}, {about}: hai imparato qualcosa, meno di mezza stella. Le tue stelle restano {after}.',
    plain: 'Finisci {name}, {about}.',
    sector: 'Finisci {name}, {about}: conta come esperienza se ci fondi un’azienda.',
    level: 'Ora il tuo titolo di studio è: {studies}.',
    left: 'Non segui più {name}, {about}: la lezione è persa.',
    any: 'Il tuo corso è finito.',
  },
};
