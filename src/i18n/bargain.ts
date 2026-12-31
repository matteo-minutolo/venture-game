/** The words of bargaining, whatever it is for: how a proposal looks before it is made, and what they have said to it. */
import type { BargainWhy, RiskWord } from '../engine/viewTypes';
import type { BargainBlock } from '../engine/types';

/** Of bargaining, whatever it is for. */
export const bargainBlocks: Record<BargainBlock, string> = {
  noTalks: 'Su questo non si può trattare.',
  talksShut: 'Ne avete già parlato, e non vi siete accordati: per ora non se ne riparla.',
  talksSpent: 'Questa è l’ultima proposta: accetti, o lasci stare.',
};

/** Who pays: `us`, the player or a company of theirs, and the others ask; `them`, and the others offer. */
export type Payer = 'us' | 'them';

export const bargain = {
  open: 'Tratta', openName: 'Tratta con {name}',
  yours: 'La tua proposta', pay: 'Compenso al mese', part: 'Quote dell’azienda',
  /** What they say today: `{terms}` as in `terms`, whose `{part}` has its article. */
  says: { us: 'Chiede {terms}.', them: 'Offre {terms}.' } satisfies Record<Payer, string>,
  terms: { pay: '{pay} al mese', part: '{part} dell’azienda', both: '{pay} al mese e {part} dell’azienda' },
  /** Beside a figure that was another. */
  before: { us: 'prima chiedeva {was}', them: 'prima offriva {was}' } satisfies Record<Payer, string>,
  likely: { likely: 'Probabile che accetti', open: 'Incerto', risky: 'Rischioso: può lasciar perdere' } satisfies Record<RiskWord, string>,
  noGain: { us: 'Così non guadagni niente: chiedi qualcosa in meno.', them: 'Così non guadagni niente: chiedi qualcosa in più.' } satisfies Record<Payer, string>,
  range: 'Scegli da {least} a {most}.',
  risk: 'Può accettare, venirti incontro o lasciar perdere. Se lascia perdere, potrete riparlarne solo {again}.', again: 'il mese prossimo',
  rounds: 'Puoi fare ancora {n} proposte.', lastRound: 'Puoi fare ancora una proposta.', noRounds: 'Non puoi fare altre proposte: accetti, o lasci stare.',
  propose: 'Fai la proposta', waiting: 'Ci pensa…', take: { us: 'Accetta quello che chiede', them: 'Accetta quello che offre' } satisfies Record<Payer, string>,
  /** What they have said. */
  said: {
    yes: '{name} accetta: {terms}.', halfway: '{name} ti viene incontro: {terms}.', stays: { us: '{name} non scende oltre: {terms}.', them: '{name} non sale oltre: {terms}.' } satisfies Record<Payer, string>,
    left: '{name} lascia perdere. Potrete riparlarne dopo il {date}.', leftRemembers: 'Se ne ricorderà un po’.', pushed: 'Se vi accordate, si ricorderà un po’ che hai tirato sul prezzo.',
  },
  /** Of a company with a real name: what is on the table, and nothing of what it thinks of it, nor why (R324). */
  real: {
    likely: { likely: 'Buon esito probabile', open: 'Esito incerto', risky: 'Rischioso: la trattativa può finire' } satisfies Record<RiskWord, string>,
    risk: 'L’offerta può salire o restare com’è, e la trattativa può finire. Se finisce, può riaprirsi solo {again}.', waiting: 'Un momento…',
    said: { yes: 'L’accordo con {name} c’è: {terms}.', halfway: 'L’offerta di {name} adesso è: {terms}.', stays: 'L’offerta di {name} resta: {terms}.', left: 'La trattativa con {name} è finita. Può riaprirsi dopo il {date}.' },
  },
  /** What may have moved them, one way or the other: only what the player can tell. */
  why: {
    helps: { opinion: 'ha una buona opinione di te', character: 'per carattere viene incontro agli altri', others: 'oggi non è dirigente di nessuna azienda', skill: 'te la cavi bene quando si tratta' },
    hinders: { opinion: 'non ha una buona opinione di te', character: 'per carattere tiene molto ai soldi', others: 'ha già un posto da dirigente, e può trovarne altri', skill: 'non hai molta esperienza nel trattare' },
    says: 'Può aver contato questo: {why}.',
  } satisfies { helps: Record<BargainWhy, string>; hinders: Record<BargainWhy, string>; says: string },
  /** The same where it is about lending one's face: of whoever asks for it, or of the company that would pay who is played. */
  whyFace: {
    us: {
      helps: { opinion: 'ha una buona opinione di te', character: 'per carattere viene incontro agli altri', others: 'oggi poche altre aziende vogliono questa persona', skill: 'te la cavi bene quando si tratta' },
      hinders: { opinion: 'non ha una buona opinione di te', character: 'per carattere tiene molto ai soldi', others: 'anche altre aziende vogliono questa persona', skill: 'non hai molta esperienza nel trattare' },
    },
    them: {
      helps: { opinion: 'chi guida l’azienda ha una buona opinione di te', character: 'chi guida l’azienda viene incontro agli altri', others: 'anche altre aziende ti vorrebbero', skill: 'te la cavi bene quando si tratta' },
      hinders: { opinion: 'chi guida l’azienda non ha una buona opinione di te', character: 'chi guida l’azienda tiene molto ai soldi', others: 'per ora poche altre aziende ti vorrebbero', skill: 'non hai molta esperienza nel trattare' },
    },
  } satisfies Record<Payer, { helps: Record<BargainWhy, string>; hinders: Record<BargainWhy, string> }>,
  until: 'Vale fino al {date}.',
  /** Where others vote on it, on a day that may come later. */
  untilVoted: 'Se lo proponi entro il {date}, vale anche dopo.',
  /** Beside what somebody asks, wherever it is shown. */
  tag: 'dopo aver trattato',
  /** Under a list from which who has left is gone; and on their card, by company. */
  gone: { one: '{names} ha lasciato perdere: potrete riparlarne dopo il {date}.', many: '{names} hanno lasciato perdere: potrete riparlarne dopo il {date}.' },
  card: { onTable: 'Per {company} oggi chiede {terms}. {until}', gone: 'Per {company} ha lasciato perdere: potrete riparlarne dopo il {date}.', newCompany: 'una tua nuova azienda' },
};
