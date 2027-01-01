/** The words of public life: refusals, labels, and what each entry of the log says. Those of the page are in publicPage.ts. */
import { OTHER_FACTS } from '../engine/types';
import type { AnswerHow, OtherFactKind, PublicBlock, PublicFactKind, PublicNews } from '../engine/types';

export const publicBlocks: Record<PublicBlock, string> = {
  noPublicLife: 'In questa partita non c’è ancora una vita pubblica.',
  presenceFresh: 'Hai cambiato presenza da poco: per ora resta così.',
  facesFull: 'Questa azienda ha già tutti i testimonial che può avere.',
  faceTaken: 'Questa persona fa già pubblicità a un’azienda dello stesso settore.',
  noInterest: 'In questo momento non c’è un’offerta.',
  ownTooDear: 'Per fare pubblicità alla tua azienda puoi chiedere al massimo la metà di quello che chiederebbe un altro.',
};

export const publicTags: Record<PublicNews, string> = {
  popularityChanged: 'Popolarità', faceSigned: 'Pubblicità', faceCut: 'Pubblicità', faceOver: 'Pubblicità', publicTalk: 'Critiche', publicAnswer: 'Critiche', publicPrize: 'Premi',
};

export const publicPlain: Record<PublicNews, { plain: string }> = {
  popularityChanged: { plain: 'La popolarità di una persona è cambiata.' },
  faceSigned: { plain: '{company} ha un nuovo testimonial.' }, faceCut: { plain: '{company} paga meno un testimonial.' }, faceOver: { plain: 'Un testimonial non fa più pubblicità a {company}.' },
  publicTalk: { plain: 'Si parla di quello che ha fatto una persona nota.' }, publicAnswer: { plain: 'Una persona nota ha risposto alle critiche.' }, publicPrize: { plain: 'Una persona nota ha vinto un premio.' },
};

/** The same where it is known who, and why; under `real`, of a company with a real name, whose reasons nobody knows. Of a contract nothing is said but that there is one, and that it is over. */
export const publicNews = {
  popularityChanged: { up: 'La tua popolarità sale: {stars}.', down: 'La tua popolarità scende: {stars}.' },
  faceSigned: { plain: '{person} fa ora pubblicità a {company}.', withFee: '{person} fa ora pubblicità a {company}, per {fee} al mese.' },
  faceCut: { less: '{company} paga {fee} al mese a {person} per la pubblicità, meno di quanto deciso: oggi per l’azienda non vale di più.', nothing: '{company} per ora non paga {person} per la pubblicità: oggi non le rende niente.' },
  faceOver: { over: 'È finito il contratto: {person} non fa più pubblicità a {company}.', left: '{person} non fa più pubblicità a {company}: il contratto è stato sciolto.', unpaid: '{person} non fa più pubblicità a {company}: in cassa non ci sono più i soldi per pagare.', gone: '{person} non fa più pubblicità a {company}.', scandal: '{person} non fa più pubblicità a {company}.' },
  publicAnswer: {
    sorry: { good: 'Hai detto che ti dispiace, e ti hanno creduto.', bad: 'Hai detto che ti dispiace, e non è bastato.' }, explains: { good: 'Hai spiegato come sono andate le cose, e molti hanno capito.', bad: 'Hai spiegato come sono andate le cose, e non è servito.' },
    denies: { good: 'Hai negato, e se ne parla già meno.', bad: 'Hai negato, e se ne parla il doppio.' }, silent: { good: 'Non hai risposto a quello che si dice di te.', bad: 'Non hai risposto a quello che si dice di te.' },
  } satisfies Record<AnswerHow, Record<'good' | 'bad', string>>,
  real: {
    faceCut: { less: '{company} paga {fee} al mese a {person} per la pubblicità: prima era di più.', nothing: '{company} per ora non paga {person} per la pubblicità.' },
    faceOver: { unpaid: '{person} non fa più pubblicità a {company}.' },
  },
  stars: { none: 'nessuna stella', one: 'una stella su 5', many: '{n} stelle su 5' },
};

/** What is said of who is played, by what it is about: only what has happened. `{name}` may be a company, somebody or a family; `beyond`: where more is said than that. */
export const said = {
  about: {
    dismissal: { plain: 'Si parla di {name}, che ha perso il posto quando guidavi tu.', company: 'Si parla di {name}, che ha perso il posto in {company} quando guidavi tu.' },
    bankruptcy: { plain: 'Si parla del fallimento di {name}, che guidavi tu.' }, ruinedPartners: { plain: 'Si parla del fallimento di {name}: chi ci aveva messo soldi con te li ha persi.' },
    highPay: { plain: 'Si parla di quanto ti paga {name}, che intanto perde soldi.' }, feud: { plain: 'Si parla della lite fra la tua famiglia e la famiglia {name}.' }, separation: { plain: 'Si parla della fine del tuo matrimonio con {name}.' },
    tooHigh: { plain: 'Si parla di {name}: è della tua famiglia, e ha avuto un posto troppo alto per quello che sa fare.', company: 'Si parla di {name}: è della tua famiglia, e in {company} ha avuto un posto troppo alto per quello che sa fare.' },
  } satisfies Record<PublicFactKind, { plain: string; company?: string }>,
  beyond: 'E si racconta anche di più di quello che è successo.',
  /** On the card and on the page: that it is so, and when; and what it takes from who says nothing, against which the answers are told. */
  isTrue: 'È vero: è successo il {date}.', isPay: 'È vero.', isMore: 'È successo davvero, il {date}, ma si racconta anche di più.', isMorePay: 'C’è del vero, ma si racconta anche di più.',
  weight: { little: 'Se ne parla poco.', some: 'Se ne parla.', much: 'Ne parlano tutti.' },
  cost: 'Se non rispondi ti costa {what}.', costs: { followers: 'circa {n}', someFollowers: 'qualche follower', belief: 'un po’ di fiducia', clients: 'per {months} mesi, clienti di {companies}' }, mayLeave: 'Se rispondi male, chi ti paga per la pubblicità può sciogliere il contratto.',
  /** So many times what silence takes. */
  times: { none: 'niente', third: 'un terzo', half: 'la metà', almost: 'quasi lo stesso', same: 'lo stesso', more: 'un po’ di più', halfMore: 'una volta e mezzo', double: 'il doppio' }, ends: 'Ti costa {good} se va bene, {bad} se va male.', endsNone: 'Non ti costa niente se va bene, {bad} se va male.', silence: 'Ti costa quello che hai letto, né più né meno.',
  now: {
    title: 'Che cosa si dice di te', since: 'dal {date}', was: 'Che cosa si è detto di te', answers: 'Che cosa rispondi', deadline: 'Rispondi entro il {date}. Se non rispondi: «{option}».', answered: '{date}: {what}', again: 'I clienti persi così non tornano da soli.',
    ended: '{company} ha sciolto il contratto con te.', endedPlain: 'Il contratto con {company} è finito.',
    loses: '{company} vende {part} in meno ogni mese, fino al {date}.', lost: 'Ti è costato circa {n}.', over: 'Adesso non ti costa più niente.', done: 'Hai risposto: qui sotto leggi com’è andata.',
  },
  /** At the foot of the window, on the day of it. */
  notice: { loses: 'Critiche a {person}, che fa pubblicità a {company}: l’azienda perde un po’ di clienti fino al {date}.', saidOnly: 'Critiche a {person}, che fa pubblicità a {company}.',
    unpaid: '{company} non ha più i soldi per pagare la pubblicità: il contratto con {person} è finito.', unpaidMe: '{company} non ha più i soldi per pagarti: il tuo contratto per la pubblicità è finito.',
    /** Of a company with a real name no reason is given. */
    dropped: 'La tua risposta alle critiche non ha convinto, e {company} ha sciolto il tuo contratto per la pubblicità.', droppedPlain: 'Il tuo contratto per la pubblicità con {company} è finito.' },
  /** On the page of a company that the player leads. */
  company: {
    waits: 'Si parla di te: {company} può perdere clienti. Dipende da che cosa rispondi.', waitsTrades: 'Finché non rispondi non puoi comprare o vendere le sue azioni.', mine: 'Si è parlato di te, e {company} perde clienti: vende {part} in meno ogni mese, fino al {date}.', before: 'Si è parlato di chi c’era prima di te, e {company} perde clienti: vende {part} in meno ogni mese, fino al {date}.', go: 'Vai a «Vita pubblica»',
    face: 'Per questo {company} vende {part} in meno ogni mese, fino al {date}.', gone: 'Il contratto è finito.',
    trades: 'Lo sai prima dei conti: fino al {date} non puoi comprare o vendere le sue azioni.', end: 'Sciogli il contratto', endNote: 'Sciogliere non ferma questa perdita: dura lo stesso fino al {date}. I clienti già persi non tornano.', pay: 'Paga ogni mese', lost: 'Vende comunque in meno, ogni mese', until: 'Fino al',
  },
};
/**
 * And of the others, by what has happened to them: said as anything else that happens in the world, in one of two ways. `{company}` is where it was, `{name}` the other family, `{setback}` what it had come to.
 */
export const saidOfOthers = {
  bankruptcy: ['{company} è fallita, e si discute di come la guidava {person}.', 'Dopo il fallimento di {company} arrivano critiche a chi la guidava, {person}.'],
  feud: ['La famiglia di {person} e la famiglia {name} sono in lite, e ormai se ne discute anche fuori.', 'Si discute della lite fra la famiglia di {person} e la famiglia {name}.'],
  badChoice: ['«{setback}»: per {company} è finita male, e arrivano critiche a {person}.', 'Critiche a {person}, che guida {company}. «{setback}»: non è finita bene.'],
  fallingSales: ['In un anno {company} ha perso più di un decimo delle vendite, e arrivano critiche a {person}.', 'Critiche a {person}: le vendite di {company} scendono da un anno.'],
  /** Of a setback without words. */
  plain: 'Critiche a {person}, che guida {company}, per come è finito un imprevisto.',
  /** The same where they are in the advertising of a company of the player's, which comes first and is `{company}`; `{other}` is where it was. What it costs is told beside it. */
  face: {
    bankruptcy: 'Critiche a {person}, che fa pubblicità a {company}: guidava {other}, che è fallita.', feud: 'Critiche a {person}, che fa pubblicità a {company}: la sua famiglia è in lite con la famiglia {name}.',
    badChoice: 'Critiche a {person}, che fa pubblicità a {company}: «{setback}» è finita male per {other}.', fallingSales: 'Critiche a {person}, che fa pubblicità a {company}: le vendite di {other} scendono da un anno.',
    plain: 'Critiche a {person}, che fa pubblicità a {company}: a {other} un imprevisto è finito male.',
  },
  /** The same on one line, where there is room for what it means and not for why. */
  brief: 'Critiche a {person}, che fa pubblicità a {company}: può perdere clienti.',
} satisfies Record<OtherFactKind, readonly [string, string]> & { plain: string; brief: string; face: Record<OtherFactKind | 'plain', string> };
const prizes = ['{person} riceve un premio per i risultati di {company}.', '{company} cresce, e {person} riceve un premio per come la guida.'] as const;
/** Which of two ways: always the same for the same entry. The ids of what comes of work are below zero (workIds.ts). */
const oneOf = (ways: readonly [string, string], id: number): string => ways[Math.abs(id) % 2]!;
export const prizeText = (id: number): string => oneOf(prizes, id);
/** The sentence, with `{person}` and `{company}` still to be filled in; `hasWords`: whether the setback has a name. Undefined for something this version has never heard of. */
export function saidOfOther({ id, data }: { id: number; data: Record<string, string | number> }, hasWords: boolean): string | undefined {
  const fact = String(data.fact) as OtherFactKind;
  if (!OTHER_FACTS.includes(fact)) return undefined;
  const isPlain = fact === 'badChoice' && !hasWords;
  // There the company of the entry is the player's, and the other is named without a way to it.
  if (data.face === 1) return saidOfOthers.face[isPlain ? 'plain' : fact].replace('{name}', String(data.name)).replace('{other}', String(data.company ?? ''));
  return (isPlain ? saidOfOthers.plain : oneOf(saidOfOthers[fact], id)).replace('{name}', String(data.name));
}

/** The sentence for one of them. */
export function saidText({ kind, name, companyName }: { kind: string; name: string; companyName?: string }): string | undefined {
  const words: { plain: string; company?: string } | undefined = Object.hasOwn(said.about, kind) ? said.about[kind as PublicFactKind] : undefined;
  return (companyName !== undefined ? words?.company ?? words?.plain : words?.plain)?.replace('{name}', name).replace('{company}', companyName ?? '');
}
