/** The words of the page «Vita pubblica», and of whoever lends their face to a company of the player's. Facts and no mockery; of a real person or company nothing but that there is a contract. */
import { fmtNumber } from './format';
import { fill } from './it';
import type { Belief, Fit, SoughtSort } from '../engine/viewTypes';
import type { Presence, ProfileCare, WhyNot } from '../engine/types';

export const publicPage = {
  title: 'Vita pubblica',
  /** Once, to who goes on with a game begun before there was any of this. */
  added: { text: 'Novità: c’è la pagina «Vita pubblica». Se vuoi, puoi farti conoscere da tutti. Se non fai niente, giochi come prima.', open: 'Vedi la pagina' },
  views: { label: 'Che cosa guardare', mine: 'La tua', popular: 'I più popolari' },

  /** How known they are, by stars: from so many on. */
  levels: [[4.5, 'Ti conoscono tutti'], [3.5, 'Ti conosce quasi tutto il paese'], [2.5, 'Ti conosce molta gente'], [1.5, 'C’è chi ti riconosce per strada'], [0.5, 'Ti conosce poca gente'], [0, 'Ti conosce solo chi lavora con te']] as const,
  audience: 'Quanta gente ti conosce: {stars} stelle su 5.', audienceNone: 'Quanta gente ti conosce: per ora nessuna stella.',
  followers: 'Follower', popularity: 'Popolarità', belief: 'Quanto ti credono', noStar: 'Nessuna stella',
  beliefs: { high: 'Molto', fair: 'Abbastanza', low: 'Poco' } satisfies Record<Belief, string>,
  since: { up: '{n} in più da gennaio', down: '{n} in meno da gennaio', same: 'come a gennaio' },
  thousand: '{n} mila', million: '{n} milioni', oneMillion: '1 milione', 
  someFollowers: '{n} follower', millionFollowers: '{n} di follower',
  years: 'I tuoi follower, anno per anno: {first} nel {from}, {last} oggi.',
  moves: {
    up: 'La tua popolarità sale: {why}.', down: 'La tua popolarità scende: {why}.', still: 'La tua popolarità è stabile.',
    why: {
      up: { company: 'guidi {company}, che conoscono in molti', fame: 'fra gli imprenditori hai molta fama', rich: 'il tuo patrimonio è fra i più grandi', house: 'la tua è una grande famiglia', shown: 'ti fai vedere', time: 'è questione di tempo' },
      down: { company: 'non guidi più un’azienda conosciuta come prima', fame: 'fra gli imprenditori la tua fama è scesa', rich: 'il tuo patrimonio non è più fra i più grandi', house: 'la tua famiglia conta meno di prima', shown: 'ti fai vedere meno di prima', time: 'con il tempo la gente dimentica' },
    },
  },

  /** What there is to gain and to risk now. */
  now: {
    gain: 'Che cosa ci guadagni adesso', risk: 'Che cosa rischi adesso',
    offers: { one: '{company} ti offre {pay} al mese.', many: 'Hai {n} offerte, fino a {pay} al mese.' },
    deals: { one: 'Un contratto ti rende {pay} al mese.', many: '{n} contratti ti rendono {pay} al mese.' },
    clients: '{company} vende circa il {part} in più, perché ti conoscono.',
    doors: 'Chi cerchi per un posto ti ascolta un po’ più volentieri.',
    /** Until a company has come forward for the first time: to who begins from nothing, and to who is known already; and from then on. */
    notYet: 'Per ora niente, ed è normale: chi parte da zero riceve la prima offerta di solito nel terzo o nel quarto anno. Intanto non devi fare nulla.',
    nothingYet: 'Per ora niente: nessuna azienda si è ancora fatta avanti. Intanto non devi fare nulla.', nothing: 'Oggi niente. Le aziende si fanno avanti una volta ogni anno o due.',
    /** The same after `doors`, which is something already. */
    offersLater: { notYet: 'Nessuna azienda si è ancora fatta avanti, ed è normale: chi parte da zero riceve la prima offerta di solito nel terzo o nel quarto anno.', nothingYet: 'Nessuna azienda si è ancora fatta avanti.', nothing: 'Oggi non ci sono offerte: arrivano una volta ogni anno o due.' },
    clash: '{company} è del settore di una tua azienda: se firmi, ti crederanno meno.',
    talked: 'Si parla di te: conta che cosa rispondi, e quando.', talkedOver: { one: 'Si è parlato di te, e {companies} perde clienti.', many: 'Si è parlato di te, e perdono clienti {companies}.' }, again: 'Si è parlato di te da poco: di solito non succede due volte in un anno.',
    low: 'Ti credono poco, e i prossimi contratti valgono meno. Con il tempo la fiducia torna.', fair: 'Ti credono un po’ meno di prima. Ogni altro contratto pesa.', fairAlone: 'Ti credono un po’ meno di prima. Con il tempo la fiducia torna.',
    second: 'Poco. Ma con altri contratti ti crederebbero un po’ meno.', little: 'Quasi niente: per ora ci metti solo {cost}.', points: { one: 'un punto di attenzione', many: '{n} punti di attenzione' },
  },

  /** For who stays private. */
  private: {
    title: 'La tua è una vita riservata', text: 'Va bene così: giochi come sempre, e nessuna azienda ti cerca per la pubblicità. Se vuoi, qui puoi farti conoscere: si sceglie una volta, e poi va avanti da sé.',
    fading: 'Ti seguono {n} persone, e calano piano: se vuoi tenerle, scegli una presenza.', fromNothing: 'Se parti da zero, la prima offerta di un’azienda arriva di solito nel terzo o nel quarto anno. Intanto non devi fare nulla.',
    searchFor: 'Cerca un testimonial per {company}',
    companies: 'Anche con una vita riservata, le tue aziende possono pagare una persona nota per la loro pubblicità:',
  },

  profile: {
    title: 'Il tuo profilo', change: 'Cambia', choose: 'Come vuoi presentarti?', lead: 'Si sceglie una volta e va avanti da sé. Non c’è niente da scrivere.',
    presence: 'Presenza', care: 'Chi lo cura',
    names: { reserved: 'Riservata', normal: 'Normale', bold: 'Molto presente' } satisfies Record<Presence, string>,
    is: { reserved: 'Vita riservata', normal: 'Ti fai vedere ogni tanto', bold: 'Ti fai vedere spesso' } satisfies Record<Presence, string>,
    gives: { reserved: 'Nessuna offerta, nessuna distrazione.', normal: 'Qualche azienda può volerti nella sua pubblicità.', bold: 'Più gente ti segue, e le aziende offrono di più.' } satisfies Record<Presence, string>,
    towards: 'Verso {followers}, in una decina d’anni', stays: 'Circa {followers}, come oggi', noFollowers: 'Senza follower', losing: 'I follower che hai calano piano',
    takes: { none: 'Non ti toglie attenzione', one: '1 punto di attenzione', many: '{n} punti di attenzione' }, free: 'Non costa niente', costs: '{pay} al mese', attentionHelp: 'È la stessa attenzione che dai ai tuoi incarichi.',
    cares: { self: 'Tu', paid: 'Una persona pagata' } satisfies Record<ProfileCare, string>,
    careHelp: { self: 'Non costa soldi, solo attenzione.', paid: 'Costa {pay} al mese. Ti prende {paid} di attenzione invece di {self}.', paidFree: 'Per ora non costa quasi niente. Ti prende {paid} di attenzione invece di {self}.' }, point: '1 punto', points: '{n} punti',
    kept: { self: 'Lo curi tu: {points}.', paid: 'Lo cura una persona pagata: {pay} al mese, {points}.' } satisfies Record<ProfileCare, string>,
    rests: 'Poi la presenza resta così per {months}.', fresh: 'La presenza potrai cambiarla dal {date}. Chi cura il profilo, quando vuoi.', months: '{n} mesi', month: 'un mese',
    begin: 'Comincia così', confirm: 'Da oggi è così', now: 'Oggi è così', done: { reserved: 'Da oggi la tua è una vita riservata.', other: 'Fatto. Il tuo profilo va avanti da sé.' },
  },

  offers: {
    title: 'Offerte', none: 'Oggi non c’è nessuna offerta. Quando un’azienda ti vuole, la trovi qui.', pay: '{pay} al mese', years: { one: 'per un anno', many: 'per {n} anni' }, until: 'Vale fino al {date}', beforeTax: 'prima delle tasse', short: { until: 'fino al {date}', clash: 'Conflitto con {company}, dello stesso settore.' },
    asks: 'Vuole il tuo volto nella sua pubblicità, e il tuo nome.', take: 'Accetta', bargain: 'Tratta', refuse: 'Rifiuta',
    takeName: 'Accetta l’offerta di {company}', bargainName: 'Tratta con {company}', refuseName: 'Rifiuta l’offerta di {company}', clash: 'È dello stesso settore di {company}, che è tua: ti crederebbero meno.', falls: 'Con un altro contratto ti crederebbero meno.', notice: '{company} ti vuole nella sua pubblicità: {pay} al mese.', gone: 'Questa offerta non c’è più.',
    refuseTitle: 'Rifiuti l’offerta di {company}?', refuseText: '{company} cercherà qualcun altro.', refused: 'Hai rifiutato l’offerta di {company}.',
    propose: 'Proponiti a un’azienda', proposeTitle: 'A chi vuoi proporti?', proposeLead: 'Oggi puoi proporti a queste aziende.', proposeNone: 'Oggi non c’è nessuna azienda a cui proporti. Conta quanta gente ti segue, e quanto ti credono.', proposeLater: 'Hai firmato un contratto da poco: troppa pubblicità stanca. Puoi proporti di nuovo dal {date}.', chooseName: 'Proponiti a {company}', choose: 'Proponiti',
  },
  /** In the news of a game that tells of public life only what is of who is played, while they stay private. */
  noNews: 'Qui non arriva niente finché la tua vita resta riservata: in questa partita si racconta solo la tua, non quella degli altri.', noNewsGo: 'Vai a «Vita pubblica»',
  /** Of a company with a real name: that there is an offer, or that there is not any more, and nothing of what it wants or thinks (R324). */
  real: { notice: '{company} ti offre un contratto per la pubblicità: {pay} al mese.', refuseText: 'L’offerta finisce qui.', cut: 'Erano {agreed}.' },
  sign: {
    title: 'Vuoi fare pubblicità a {company}?', text: 'Per {years} il tuo volto e il tuo nome sono nella pubblicità di {company}. Con un’altra azienda dello stesso settore non potrai farlo.', years: { one: 'un anno', many: '{n} anni' },
    pay: 'Compenso al mese', whole: { one: 'In un anno', many: 'In tutto' }, net: 'Ti restano al mese, dopo le tasse', belief: 'Quanto ti crederanno', action: 'Firma', done: 'Hai firmato con {company}.', again: 'fra qualche mese',
  },

  deals: {
    title: 'Contratti', none: 'Non fai pubblicità a nessuno.', terms: '{pay} al mese, fino al {date}', termsFree: 'Gratis, fino al {date}', cut: 'Erano {agreed}: oggi per l’azienda non vale di più. Torna com’era se la situazione migliora.', paid: 'Finora ti ha dato {sum}', nothingYet: 'Non ti ha ancora dato niente', renews: 'Rinnova quando finisce', renewsToday: 'Rinnova, al prezzo di allora', renewsName: 'Rinnova il contratto con {name} quando finisce', leave: 'Sciogli', leaveName: 'Sciogli il contratto con {name}',
    earned: 'In tutto ti hanno dato {sum}, prima delle tasse', leaveTitle: 'Sciogli il contratto con {company}?', leaveText: 'Da oggi non fai più pubblicità a {company}, e {company} smette di pagarti.', leaveNote: 'Quello che hai già ricevuto resta tuo. Per qualche mese non potrete riparlarne.', left: 'Non fai più pubblicità a {company}.',
  },

  popular: {
    title: 'I più popolari', lead: 'Le persone che conoscono tutti, non solo gli imprenditori.', all: 'Vedi i primi cento', columns: { rank: 'Posto', person: 'Persona', post: 'Che cosa fa', popularity: 'Popolarità', followers: 'Follower' }, none: 'Per ora nessuno è conosciuto da tutti.',
    mine: 'Tu sei al posto {n}.', free: 'Senza incarichi',
  },

  // ---- Whoever lends their face to a company of the player's
  company: {
    title: 'Pubblicità con una persona nota', count: '{n} su {most}',
    sells: { good: 'Chi segue una persona nota compra di più.', fair: 'In questo settore una persona nota aiuta meno che altrove.', little: 'Questa azienda non vende al pubblico: servirebbe a poco.' } satisfies Record<Fit, string>,
    drawn: 'Oggi vende circa {part} in più, grazie a chi la gente conosce: chi le fa pubblicità e chi la guida.',
    unsold: 'Non vende ancora niente: per ora una persona nota non le porta clienti.',
    search: 'Cerca un testimonial', searchTitle: 'Chi vuoi per la pubblicità di {company}?',
    brings: 'Vendite in più in un anno: {range}', more: 'Porta {range} di vendite in più', noMore: 'Oggi non porta vendite in più', bringsNone: 'niente', paid: 'Finora ha avuto {sum}', nothingYet: 'Non ha ancora avuto niente',
    leaveTitle: 'Sciogli il contratto con {name}?', leaveText: 'Da oggi {name} non fa più pubblicità a {company}, e l’azienda smette di pagare. Con il tempo se ne vanno anche i clienti che ha portato.', leaveNote: 'Quello che ha già avuto non torna indietro. Per qualche mese non potrete riparlarne.', leaveOwnNote: 'Quello che hai già avuto resta tuo.', left: '{name} non fa più pubblicità a {company}.',
    you: 'Tu',
    /** The same of the player, who is the face of it themself. */
    mine: { more: 'Porti {range} di vendite in più', noMore: 'Oggi non porti vendite in più', paid: 'Finora hai avuto {sum}', nothingYet: 'Non hai ancora avuto niente', leaveTitle: 'Smetti di fare pubblicità a {company}?', leaveText: 'Da oggi non fai più pubblicità a {company}, e l’azienda smette di pagarti. Con il tempo se ne vanno anche i clienti che hai portato.', leaveFree: 'Da oggi non fai più pubblicità a {company}. Con il tempo se ne vanno anche i clienti che hai portato.', left: 'Non fai più pubblicità a {company}.' },
    /** What the others vote on: that the player is paid. */
    vote: { title: 'Il tuo compenso per la pubblicità', what: 'Chiedi {pay} al mese per fare tu la pubblicità dell’azienda.' },
    own: { open: 'Fai tu la pubblicità', title: 'Vuoi fare tu la pubblicità di {company}?', text: 'Per {years} il volto della pubblicità è il tuo. Se ti fai pagare, costi al massimo la metà di un’altra persona.', pay: 'Compenso', free: 'Gratis', paid: 'Fatti pagare, fino a {most} al mese', amount: 'Compenso al mese', tooMuch: 'Puoi chiedere al massimo {most} al mese.', tax: 'Ti restano {net} al mese, dopo le tasse.', voted: 'Se ti fai pagare, decidono gli altri soci con un voto.', done: 'Sei il volto della pubblicità di {company}.', asked: 'Hai chiesto un compenso: decidono gli altri soci, con un voto.' },
    sign: {
      title: '{name} per la pubblicità di {company}?', text: 'Per {years} {name} fa pubblicità a {company}.', brings: 'Vendite in più in un anno', sum: 'Cioè, più o meno', left: 'Di guadagno, più o meno', leftNone: 'niente', upTo: 'al massimo {sum}', note: 'Sono stime, non promesse. Il guadagno è quello che resta delle vendite in più, prima di pagare il compenso. I clienti arrivano in un anno e restano finché c’è qualcuno che conoscono. Paga l’azienda.', voted: 'È della tua famiglia: decidono gli altri soci, con un voto.', loses: 'Costa più di quello che può far guadagnare: l’azienda ci rimetterebbe.', second: 'Hai già {n} in pubblicità: questa volta rende meno.', secondOne: 'un’altra persona', secondMany: 'altre {n} persone',
      action: 'Firma', done: '{name} fa ora pubblicità a {company}.', asked: 'Hai proposto {name}: decidono gli altri soci.',
    },
  },

  /** What the search says where it is a face that is sought, in place of its own words for a post. */
  search: {
    lead: 'Per ognuno leggi quanto è conosciuto, quanto chiede e che cosa può portare in un anno. Le risposte valgono tutto il mese.', onlyComing: 'Solo chi direbbe di sì',
    sorts: { ability: 'Quanti clienti porta', pay: 'Quanto chiede', opinion: 'Quanto ti stima' } satisfies Record<SoughtSort, string>,
    columns: { known: 'Quanto è conosciuto', suits: 'Per questa azienda', brings: 'Vendite in più', answer: 'Direbbe di sì?' },
    count: { coming: '{n} persone direbbero di sì', one: 'Una persona direbbe di sì', all: '{total} persone, {n} direbbero di sì', allOne: '{total} persone, una direbbe di sì', allNone: '{total} persone, nessuna direbbe di sì', single: { yes: 'Una persona, e direbbe di sì', no: 'Una persona, e direbbe di no' } },
    empty: {
      nameComing: 'Nessuno con questo nome direbbe di sì. Togli «Solo chi direbbe di sì» per leggere perché.', known: 'Fra le persone che conosci oggi nessuna direbbe di sì. Togli «Solo chi direbbe di sì» per leggere perché, o guarda fra tutti.', market: 'Oggi nessuno direbbe di sì. Togli «Solo chi direbbe di sì» per leggere perché.',
      nobody: 'Fra le persone che conosci non c’è nessuno di conosciuto.',
    },
    /** Under what they would sell more: an estimate of what is left of it, before they are paid; a month, as what they ask. */
    left: 'guadagno: circa {sum} al mese', leftNone: 'nessun guadagno',
    notNow: 'Adesso questa azienda non può cercare un testimonial.', market: 'Tutte le persone note',
    fits: { good: 'Va bene per il settore', fair: 'Va abbastanza bene per il settore', little: 'C’entra poco con il settore' } satisfies Record<Fit, string>, beliefs: { high: 'Ispira molta fiducia', fair: 'Ispira abbastanza fiducia', low: 'Ispira poca fiducia' } satisfies Record<Belief, string>,
    yes: 'Direbbe di sì.', no: { rival: 'fra voi c’è una rivalità.', betterPlace: 'per ora non ha interesse a farlo.' } satisfies Partial<Record<WhyNot, string>>,
    unless: { friend: 'Direbbe di sì se ci fosse amicizia fra voi.', fame: 'Direbbe di sì se tu avessi {stars} stelle di fama.', both: 'Direbbe di sì se ci fosse amicizia fra voi, o se tu avessi {stars} stelle di fama.' },
  },
};

const NBSP = '\u00a0';
const EXACT_BELOW = 10_000;
const one = (n: number): string => (Math.round(n * 10) / 10).toString().replace('.', ',');

/** So many people: exact while they are few, then as one says it. */
export function peopleText(n: number): string {
  if (n < EXACT_BELOW) return fmtNumber(n);
  if (n < 999_500) return fill(publicPage.thousand, { n: fmtNumber(n / 1000) }).replace(' ', NBSP);
  const millions = one(n / 1_000_000);
  return (millions === '1' ? publicPage.oneMillion : fill(publicPage.million, { n: millions })).replace(' ', NBSP);
}

export const followersText = (n: number): string => fill(n >= 999_500 ? publicPage.millionFollowers : publicPage.someFollowers, { n: peopleText(n) });
