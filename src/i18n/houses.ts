/** The words of the great families: refusals, labels, and what each entry of the log says where nothing more is known. The entries in full are in houseNews.ts; the pages have theirs here too (Task 27). */
import type { HouseBlock, HouseNews } from '../engine/types';

export const houseBlocks: Record<HouseBlock, string> = {
  notAHouse: 'Questa non è una delle altre grandi famiglie.',
  houseTied: 'Fra le vostre famiglie c’è già un’alleanza, o una lite.',
  nothingInCommon: 'Niente unisce ancora le due famiglie: serve un matrimonio, o anni da soci.',
  noFeud: 'Con questa famiglia non sei in lite.',
  houseUnsure: 'Chi decide per questa famiglia non ti stima abbastanza per un’alleanza.',
  alliesFull: 'La tua famiglia ha già tutte le alleanze che può tenere vive.',
  feudFresh: 'La lite è ancora troppo fresca: per ora non ne vogliono sapere.',
  houseBitter: 'Chi decide per questa famiglia ti stima troppo poco per fare la pace.',
  nobodyAnswers: 'Chi guida questa famiglia ha meno di 18 anni, e nessun adulto può rispondere al suo posto.',
};

export const houseTags: Record<HouseNews, string> = {
  houseRose: 'Famiglie', houseFell: 'Famiglie', houseWedding: 'Nozze', houseHead: 'Famiglie', houseDivided: 'Eredità', allianceMade: 'Alleanza', feudBegun: 'Lite', houseTieOver: 'Famiglie', prestigeChanged: 'Prestigio', allianceWorn: 'Alleanza', mayAlly: 'Alleanza',
};

export const housePlain: Record<HouseNews, { plain: string }> = {
  houseRose: { plain: 'C’è una nuova grande famiglia.' }, houseFell: { plain: 'Una grande famiglia non è più tale.' }, houseWedding: { plain: 'Un matrimonio unisce due famiglie importanti.' },
  houseHead: { plain: 'Una grande famiglia ha una nuova guida.' }, houseDivided: { plain: 'Il patrimonio di una grande famiglia è stato diviso.' }, allianceMade: { plain: 'Due grandi famiglie sono alleate.' },
  feudBegun: { plain: 'Due grandi famiglie sono in lite.' }, houseTieOver: { plain: 'Fra due grandi famiglie è finita un’alleanza, o una lite.' }, prestigeChanged: { plain: 'Il prestigio della tua famiglia è cambiato.' },
  allianceWorn: { plain: 'Un’alleanza fra due grandi famiglie si è incrinata per un mercato.' },
  mayAlly: { plain: 'Ora puoi proporre un’alleanza a una grande famiglia.' },
};
