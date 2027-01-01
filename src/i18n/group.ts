/** The words of holdings and groups. The pages have theirs in groupPage.ts (Task H8). */
import type { HoldingBlock, HoldingNews, ReshapeWhat } from '../engine/types';

/** Why something cannot be done with a holding, or through one. */
export const holdingBlocks: Record<HoldingBlock, string> = {
  circle: 'Così una società finirebbe per possedere sé stessa.',
  tooManyLevels: 'Ci sono già troppe holding una sopra l’altra: più di così non si può.',
  stillAnIdea: 'È ancora troppo giovane: può entrare in una holding quando arriva alla fase «Prima crescita».',
  ownShares: 'Una società non può comprare le proprie quote.',
  worksItself: 'Un’azienda che lavora non può possedere una holding: può comprare le aziende che ci stanno sotto.',
  tooYoung: 'Questa holding è troppo giovane per la borsa: deve avere almeno 3 anni.',
  tooFewCompanies: 'Questa holding possiede troppo poche aziende per la borsa: ne servono almeno 2 che lavorano.',
  tooSmall: 'Quello che possiede questa holding vale ancora troppo poco per la borsa: servono almeno 100 milioni.',
  tooManyListed: 'Nella stessa catena ci sono già abbastanza holding in borsa.',
  listedLately: 'Un’altra holding della stessa catena è andata in borsa da poco.',
  notInCharge: 'Non sei tu a decidere per questa holding.',
  groupBlocked: 'I soci di questa holding non sono d’accordo: finché dura è bloccata.',
  notAHolding: 'Questa non è una holding.',
  isHolding: 'Una holding non ha un’attività propria: questo si può fare solo in un’azienda che lavora.',
  paidLately: 'Questa holding ha già deciso un dividendo quest’anno: si può di nuovo dal 1° gennaio. Se invece ne ha appena ricevuto uno, aspetta il trimestre seguente.',
  namedLately: 'Qui un prezzo è già stato fatto da poco: dopo tre mesi se ne può fare un altro.',
  nobodyElse: 'In questa holding non c’è nessun altro.',
  unfairPrice: 'Fra la tua holding e te, o chi è dalla tua parte, il prezzo deve essere quello di mezzo della stima pubblica, al più il 3% sopra o sotto.',
  dealtLately: 'Queste quote sono passate fra te e la tua holding da meno di due anni: per ora non possono tornare indietro.',
  hasPrivate: 'Questa holding è in borsa: le quote di un’azienda non quotata non possono finire ai suoi azionisti.',
  wontJoin: 'Ti ha detto di no. Conta quello che pensa di te, e fino alla fine del trimestre non cambia risposta.',
  nothingInside: 'Questa holding non possiede ancora niente.',
  partnerBarred: 'Chi vuoi invitare ha, o ha appena lasciato, un incarico in quell’azienda: per ora non può dare via le sue quote.',
  inAgreement: 'Serve solo quando i soci non sono d’accordo: oggi qualcuno decide.',
};

export const holdingTags: Record<HoldingNews, string> = {
  holdingFounded: 'Holding', holdingEnded: 'Holding', groupChanged: 'Gruppo', holdingBlocked: 'Holding', buyoutNamed: 'Holding', holdingDividend: 'Dividendo', othersJoined: 'Holding',
};

/** What each entry says where nothing more is known: the page of news says who and what (Task H8). */
export const holdingNews: Record<HoldingNews, { plain: string }> = {
  holdingFounded: { plain: 'Nasce la holding {company}.' },
  holdingEnded: { plain: 'La holding {company} non c’è più.' },
  groupChanged: { plain: 'Cambia qualcosa nel gruppo di {company}.' },
  holdingBlocked: { plain: 'I soci di {company} non sono d’accordo su chi decide.' },
  buyoutNamed: { plain: 'In {company} un socio ha fatto un prezzo all’altro.' },
  holdingDividend: { plain: '{company} ha ricevuto un dividendo da una sua società.' },
  othersJoined: { plain: 'Altri soci di {company} hanno messo insieme le loro quote.' },
};

/** The same, where it is known what happened. The names in {braces} are links. */
export const holdingTold = {
  ended: { merge: 'La holding {company} entra in {into}, e finisce lì.', dissolve: 'La holding {company} si scioglie: quello che aveva va ai suoi soci.' },
  changed: {
    contribute: '{company} passa sotto {to}.', handUp: '{from} dà ai suoi soci le quote di {company}.', branch: 'Un socio esce da {from} e prende {company}.', forced: '{from} era senza soldi, e ha dovuto vendere quote di {company}.',
  },
  /** `{who}` have put what they have in `{holding}`: together, against the player alone; and what can be done. */
  joined: {
    some: '{who} hanno messo insieme le loro quote di {company} nella holding {holding}. Insieme hanno il {theirs}, tu il {mine}: da oggi decidono loro, finché vanno d’accordo.',
    none: '{who} hanno messo insieme le loro quote di {company} nella holding {holding}. Insieme hanno il {theirs}: da oggi decidono loro, finché vanno d’accordo.',
    leads: 'Possono anche cambiare chi guida l’azienda: oggi sei tu.',
    can: 'Puoi offrire a uno di loro di comprare la sua parte della holding, cercare di andarci d’accordo, o vendere le tue quote.', canLead: 'Puoi offrire a uno di loro di comprare la sua parte della holding, o cercare di andarci d’accordo.',
  },
  blocked: 'I soci di {company} non sono d’accordo. Finché dura, la holding non vota, non compra e non paga.',
  unblocked: 'In {company} qualcuno decide di nuovo: la holding torna a funzionare.',
  /** What has come of a price: first of one that the player named, then of one named to them. */
  buyout: {
    bought: '{other} ha comprato le tue quote di {company} al prezzo che avevi fatto: {price} per azione. Lì non hai più niente.',
    sold: '{other} ti ha venduto le sue quote di {company} al prezzo che avevi fatto: {price} per azione.',
    noMoney: '{other} dice di no al tuo prezzo per {company}. Non ha i soldi per comprare, e il prezzo è troppo basso per vendere. Fra tre mesi se ne può fare un altro.',
    tooLow: '{other} dice di no al tuo prezzo per {company}. Non vuole comprare, e il prezzo è troppo basso per vendere. Fra tre mesi se ne può fare un altro.',
    youShort: '{other} era d’accordo a venderti le sue quote di {company}, ma non hai più i soldi per comprarle. Il prezzo non vale più.',
    late: 'Il prezzo che avevi fatto a {other} per {company} è scaduto.', lateYours: 'Non hai risposto in tempo al prezzo che {other} ti aveva fatto per {company}. Non vale più.',
    left: 'Il prezzo fatto fra te e {other} per {company} non vale più: uno dei due non ha più quote.',
    agreed: 'Il prezzo fatto fra te e {other} per {company} non serve più: qualcuno decide di nuovo.',
  },
  named: 'Hai fatto un prezzo a {other} per {company}: {price} per azione.',
  asked: '{other} ti ha fatto un prezzo per {company}: {price} per azione. Scegli tu se comprare o vendere.',
  paid: '{company} riceve un dividendo da {from}: {net}, tolte le tasse.',
} as const;

/** A change of a group, as what is voted on. */
export const reshapes: Record<ReshapeWhat, string> = {
  contribute: 'mettere {target} sotto {to}', handUp: 'dare ai soci le quote di {target}', merge: 'unire {target} a {to}', dissolve: 'sciogliere questa holding',
  branch: 'lasciare a un socio {target} in cambio delle sue quote',
};

/** On which days a deal can be carried out, where the shares it is about may not be traded on all. `{from}` is one of the three. */
export const dealDays = {
  from: { exact: 'dal {date}', earliest: 'dal {date}, se niente cambia', latest: 'entro il {date}' },
  someDays: 'Le azioni di cui si tratta non si possono scambiare tutti i giorni: ora sì, fino al {last}, e poi di nuovo {from}. Se il sì arriva nel mezzo, l’affare aspetta.',
  lastOnly: 'Le azioni di cui si tratta si possono scambiare fino al {last}. Se il sì arriva dopo, l’affare aspetta che si possa di nuovo.',
  notToday: 'Le azioni di cui si tratta oggi non si possono scambiare: si potrà {from}.',
  unknown: 'Le azioni di cui si tratta oggi non si possono scambiare, e ancora non si sa da quando si potrà.',
  thenWaits: 'Se il sì arriva prima, l’affare aspetta quel giorno.',
  waits: 'Approvata, ma l’affare aspetta: si fa appena queste azioni si possono scambiare, {from}. Se non succede entro il {until}, la votazione non conta più.',
  waitsUnknown: 'Approvata, ma l’affare aspetta il giorno in cui queste azioni si potranno scambiare. Se non arriva entro il {until}, la votazione non conta più.',
};

/** The votes on what a holding does with who decides for it, or with much of what it has. */
export const holdingMotions = {
  reshape: 'I soci decidono se {change}.',
  buys: 'I soci decidono se la holding compra {shares} di {target} a {price} l’una.',
  sells: 'I soci decidono se la holding vende {shares} di {target} a {price} l’una.',
  from: 'Le vende {name}.', to: 'Le compra {name}.',
  total: 'In tutto',
  notYou: 'Qui tu non voti, perché l’affare è anche tuo. Decidono gli altri soci.',
  /** Of any other vote, for who has no shares there, or whose shares somebody else votes with. */
  noVote: 'Qui tu non hai un voto. Decidono i soci.', by: 'La votazione si chiude entro il {date}.',
  wait: 'Aspetti la loro risposta entro il {date}.',
};
