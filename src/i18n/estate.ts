/** The words of what one leaves: refusals, labels, and what each entry of the log says where nothing more is known. The entries in full are in estateNews.ts; the pages have theirs here too (Task 19). */
import type { EstateBlock, EstateNews } from '../engine/types';

export const estateBlocks: Record<EstateBlock, string> = {
  notOfAge: 'Prima dei 18 anni questo non si può fare.',
  mustChoose: 'Prima scegli con chi continuare.',
  notAnHeir: 'Questa persona non può ricevere la tua eredità.',
  willParts: 'Le parti devono fare in tutto il 100%.',
  enoughGifts: 'Quest’anno hai già fatto tutte le donazioni possibili.',
  notOldEnough: 'È presto per ritirarti: si può dai 60 anni.',
  hasPact: 'Su questa azienda uno di voi ha già un patto.',
  pactLately: 'Con una di queste persone un patto è finito da meno di un anno: per ora non potete farne un altro.',
  notMet: 'Uno dei parenti non ti conosce ancora, e non si fida: prima fatevi conoscere.',
  wontAgree: 'Uno dei parenti non vuole votare come dici tu.',
  nobodyToFind: 'Non ci sono altre persone della famiglia da ritrovare.',
};

export const estateTags: Record<EstateNews, string> = {
  willWritten: 'Testamento', willMended: 'Testamento', giftMade: 'Donazione', giftAnswers: 'Donazione', headDied: 'Lutto', headRetired: 'Famiglia', inherited: 'Eredità', spouseInherited: 'Eredità', slighted: 'Eredità', reconciled: 'Eredità',
  seatsPassed: 'Consiglio', seatsLeft: 'Consiglio', leaderless: 'Incarico', affairsClosed: 'Eredità', promiseCut: 'Quote', contactsPassed: 'Contatti', estateTax: 'Tasse', taxShort: 'Tasse', taxPart: 'Tasse', taxOver: 'Tasse', taxWaits: 'Tasse', taxSale: 'Tasse', estateSold: 'Quote',
  pactMade: 'Patto', pactRenewed: 'Patto', pactLeft: 'Patto', pactLed: 'Patto', pactOver: 'Patto', yearsAhead: 'Salute', lineEnds: 'Famiglia', descendantsCame: 'Famiglia', dynastyEnded: 'Famiglia',
};

export const estatePlain: Record<EstateNews, { plain: string }> = {
  willWritten: { plain: 'Hai scritto il tuo testamento.' }, willMended: { plain: 'Una parte del testamento non valeva più.' },
  giftMade: { plain: 'Hai fatto una donazione.' }, giftAnswers: { plain: 'Una donazione risponde dei debiti di chi l’ha fatta.' },
  headDied: { plain: 'È finita una vita, e la partita continua.' }, headRetired: { plain: 'Qualcuno si è ritirato, e la partita continua.' },
  inherited: { plain: 'Hai ricevuto un’eredità.' }, spouseInherited: { plain: 'La persona con cui sei in matrimonio ha ricevuto un’eredità.' }, slighted: { plain: 'Un erede è scontento di quello che ha avuto.' }, reconciled: { plain: 'Un vecchio malumore per l’eredità è passato.' },
  seatsPassed: { plain: 'Hai ereditato dei posti in consiglio.' }, seatsLeft: { plain: 'Chi si è ritirato ha lasciato dei posti in consiglio.' }, leaderless: { plain: '{company} ha cambiato guida.' }, affairsClosed: { plain: 'Si chiude quello che era in sospeso.' },
  promiseCut: { plain: 'Le quote promesse in {company} non bastano più.' }, contactsPassed: { plain: 'Hai ereditato delle conoscenze.' },
  estateTax: { plain: 'C’è la tassa di successione.' }, taxShort: { plain: 'I soldi non bastano per la prossima rata della tassa di successione.' }, taxPart: { plain: 'Hai pagato una parte della tassa di successione.' }, taxOver: { plain: 'La tassa di successione è pagata tutta.' }, taxWaits: { plain: 'Il resto della tassa di successione aspetta.' },
  taxSale: { plain: 'Hai venduto quote di {company} per la tassa di successione.' }, estateSold: { plain: 'Le quote di chi non ha lasciato eredi sono state vendute.' },
  pactMade: { plain: 'C’è un nuovo patto su {company}.' }, pactRenewed: { plain: 'Il patto su {company} continua.' }, pactLeft: { plain: 'Qualcuno esce dal patto su {company}.' },
  pactLed: { plain: 'Cambia chi guida il patto su {company}.' }, pactOver: { plain: 'Il patto su {company} è finito.' },
  lineEnds: { plain: 'Dopo di te non continuerebbe nessuno.' },
  yearsAhead: { plain: 'Hai davanti alcuni anni sicuri.' }, descendantsCame: { plain: 'Hai ritrovato delle persone della tua famiglia.' }, dynastyEnded: { plain: 'La storia della famiglia finisce qui.' },
};
