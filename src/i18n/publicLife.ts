/** The words of public life: refusals, labels, and what each entry of the log says where nothing more is known. The entries in full, and the page, have theirs here too once they are built. */
import type { BargainBlock, PublicBlock, PublicNews } from '../engine/types';

export const publicBlocks: Record<PublicBlock, string> = {
  noPublicLife: 'In questa partita non c’è ancora una vita pubblica.',
  presenceFresh: 'Hai cambiato presenza da poco: per ora resta così.',
  facesFull: 'Questa azienda ha già tutti i testimonial che può avere.',
  faceTaken: 'Questa persona fa già pubblicità a un’azienda dello stesso settore.',
  noInterest: 'In questo momento non è interessata.',
  ownTooDear: 'Per fare pubblicità alla tua azienda puoi chiedere al massimo la metà di quello che chiederebbe un altro.',
};

export const publicTags: Record<PublicNews, string> = {
  popularityChanged: 'Popolarità', faceSigned: 'Pubblicità', faceOver: 'Pubblicità', publicTalk: 'Critiche', publicAnswer: 'Critiche', publicPrize: 'Premi',
};

export const publicPlain: Record<PublicNews, { plain: string }> = {
  popularityChanged: { plain: 'La popolarità di una persona è cambiata.' },
  faceSigned: { plain: '{company} ha un nuovo testimonial.' }, faceOver: { plain: 'Un testimonial non fa più pubblicità a {company}.' },
  publicTalk: { plain: 'Si parla di quello che ha fatto una persona nota.' }, publicAnswer: { plain: 'Una persona nota ha risposto alle critiche.' }, publicPrize: { plain: 'Una persona nota ha vinto un premio.' },
};

/** Of bargaining, whatever it is for. */
export const bargainBlocks: Record<BargainBlock, string> = {
  noTalks: 'Su questo non si può trattare.',
  talksShut: 'Ne avete già parlato, e non vi siete accordati: per ora non se ne riparla.',
  talksSpent: 'Questa è l’ultima proposta: accetti, o lasci stare.',
};
