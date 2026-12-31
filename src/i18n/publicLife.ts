/** The words of public life: refusals, labels, and what each entry of the log says. Those of the page are in publicPage.ts. */
import type { PublicBlock, PublicNews } from '../engine/types';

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
  real: {
    faceCut: { less: '{company} paga {fee} al mese a {person} per la pubblicità: prima era di più.', nothing: '{company} per ora non paga {person} per la pubblicità.' },
    faceOver: { unpaid: '{person} non fa più pubblicità a {company}.' },
  },
  stars: { none: 'nessuna stella', one: 'una stella su 5', many: '{n} stelle su 5' },
};
