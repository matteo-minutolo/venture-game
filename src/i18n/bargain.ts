/** The words of bargaining with whoever is to be hired: how a proposal looks before it is made, and what they have said to it. */
import type { RiskWord } from '../engine/viewTypes';
import type { BargainBlock } from '../engine/types';

/** Of bargaining, whatever it is for. */
export const bargainBlocks: Record<BargainBlock, string> = {
  noTalks: 'Su questo non si può trattare.',
  talksShut: 'Ne avete già parlato, e non vi siete accordati: per ora non se ne riparla.',
  talksSpent: 'Questa è l’ultima proposta: accetti, o lasci stare.',
};

export const bargain = {
  open: 'Tratta', openName: 'Tratta con {name}', title: 'Tratta con {name}',
  lead: 'Fai la tua proposta. Può accettare, venirti incontro o lasciar perdere.',
  asked: 'Chiede', now: 'Adesso chiede', yours: 'La tua proposta', pay: 'Compenso al mese', part: 'Quote dell’azienda',
  likely: { likely: 'Probabile che accetti', open: 'Incerto', risky: 'Rischioso: può lasciar perdere' } satisfies Record<RiskWord, string>,
  rounds: 'Puoi fare ancora {n} proposte.', lastRound: 'Puoi fare ancora una proposta.', noRounds: 'Non puoi fare altre proposte: accetti, o lasci stare.',
  propose: 'Fai la proposta', take: 'Accetta', leave: 'Lascia stare',
  leaveNote: 'Se lasci stare, di questa azienda potrete riparlarne il mese prossimo.',
  /** What they have said. */
  said: {
    yes: '{name} accetta: {terms}.', halfway: '{name} ti viene incontro: {terms}.',
    left: '{name} lascia perdere. Di questa azienda potrete riparlarne il mese prossimo.', leftRemembers: 'Se ne ricorderà un po’.',
  },
  until: 'Vale fino al {date}.', agreed: 'Accordo raggiunto trattando', agreedNote: 'Quello che avete concordato vale finché resta.',
};
