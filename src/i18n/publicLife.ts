/** The words of public life: refusals, labels, and what each entry of the log says. Those of the page are in publicPage.ts. */
import { OTHER_FACTS } from '../engine/types';
import type { AnswerHow, OtherFactKind, PublicBlock, PublicFactKind, PublicNews } from '../engine/types';

export const publicBlocks: Record<PublicBlock, string> = {
  noPublicLife: 'In questa partita non c’è ancora una vita pubblica.',
  presenceFresh: 'Hai cambiato presenza da poco: per ora resta così.',
  facesFull: 'Questa azienda ha già tutti i testimonial che può avere.',
  faceTaken: 'Questa persona fa già pubblicità a un’azienda dello stesso settore.',
  noInterest: 'In questo momento non è interessata.',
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

/** The same where it is known who, and why. Of a contract nothing is said but that there is one, and that it is over. */
export const publicNews = {
  popularityChanged: { up: 'La tua popolarità sale: {stars}.', down: 'La tua popolarità scende: {stars}.' },
  faceSigned: { plain: '{person} fa ora pubblicità a {company}.', withFee: '{person} fa ora pubblicità a {company}, per {fee} al mese.' },
  faceCut: { less: '{company} paga {fee} al mese a {person} per la pubblicità, meno di quanto deciso: oggi per l’azienda non vale di più.', nothing: '{company} per ora non paga {person} per la pubblicità: oggi non le rende niente.' },
  faceOver: { over: 'È finito il contratto: {person} non fa più pubblicità a {company}.', left: '{person} non fa più pubblicità a {company}: il contratto è stato sciolto.', unpaid: '{person} non fa più pubblicità a {company}: in cassa non ci sono più i soldi per pagare.', gone: '{person} non fa più pubblicità a {company}.', scandal: '{person} non fa più pubblicità a {company}.' },
  publicAnswer: {
    sorry: { good: 'Hai detto che ti dispiace, e ti hanno creduto.', bad: 'Hai detto che ti dispiace, e non è bastato.' }, explains: { good: 'Hai spiegato come sono andate le cose, e molti hanno capito.', bad: 'Hai spiegato come sono andate le cose, e non è servito.' },
    denies: { good: 'Hai negato, e se ne parla già meno.', bad: 'Hai negato, e se ne parla il doppio.' }, silent: { good: 'Non hai risposto a quello che si dice di te.', bad: 'Non hai risposto a quello che si dice di te.' },
  } satisfies Record<AnswerHow, Record<'good' | 'bad', string>>,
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
  weight: { little: 'Se ne parla poco: ti costerebbe qualche follower.', some: 'Se ne parla: può costarti follower, fiducia e clienti.', much: 'Ne parlano tutti: può costarti molti follower, fiducia e clienti.' },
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
  /** After it, where they are in the advertising of a company of the player's: that one is `{ours}`. */
  face: 'È nella pubblicità di {ours}, che per qualche mese può perdere clienti.',
} satisfies Record<OtherFactKind, readonly [string, string]> & Record<'plain' | 'face', string>;
const prizes = ['{person} riceve un premio per i risultati di {company}.', '{company} cresce, e {person} riceve un premio per come la guida.'] as const;
/** Which of two ways: always the same for the same entry. The ids of what comes of work are below zero (workIds.ts). */
const oneOf = (ways: readonly [string, string], id: number): string => ways[Math.abs(id) % 2]!;
export const prizeText = (id: number): string => oneOf(prizes, id);
/** The sentence, with `{person}` and `{company}` still to be filled in; `hasWords`: whether the setback has a name. Undefined for something this version has never heard of. */
export function saidOfOther({ id, data }: { id: number; data: Record<string, string | number> }, hasWords: boolean): string | undefined {
  const fact = String(data.fact) as OtherFactKind;
  if (!OTHER_FACTS.includes(fact)) return undefined;
  const words = fact === 'badChoice' && !hasWords ? saidOfOthers.plain : oneOf(saidOfOthers[fact], id), about = words.replace('{name}', String(data.name));
  // There the company of the entry is the player's, and the other is named without a way to it.
  return data.face !== 1 ? about : `${about.replace('{company}', String(data.company ?? ''))} ${saidOfOthers.face.replace('{ours}', '{company}')}`;
}

/** The sentence for one of them. */
export function saidText({ kind, name, companyName }: { kind: string; name: string; companyName?: string }): string | undefined {
  const words: { plain: string; company?: string } | undefined = Object.hasOwn(said.about, kind) ? said.about[kind as PublicFactKind] : undefined;
  return (companyName !== undefined ? words?.company ?? words?.plain : words?.plain)?.replace('{name}', name).replace('{company}', companyName ?? '');
}
