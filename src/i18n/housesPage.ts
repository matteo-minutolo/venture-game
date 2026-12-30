/** The words of the page of the great families: who counts and why, how they stand with that of the player, what may be asked. Nobody has to know a rule to read them: beside each fact is its reason. */
import type { HouseSort } from '../engine/viewTypes';
import type { HouseReason, HouseTie } from '../engine/types';

export const housesPage = {
  tab: 'Grandi famiglie', title: 'Le grandi famiglie', list: 'Le grandi famiglie, dalla prima',
  lead: 'Le famiglie che contano di più nelle aziende importanti. Come stanno con la tua può far pendere un voto o un prezzo.',
  /** On the page of the player's own, with which it opens: why they matter, what an ally does, how one begins. */
  start: {
    title: 'A che cosa servono',
    lines: [
      ['Perché contano', 'Nelle loro aziende nessuno ha più voti di loro, e lì si vota anche su quello che chiedi tu.'],
      ['Che cosa fa un’alleata', 'Quando è in dubbio sta più facilmente dalla tua parte, e ti presenta la sua gente.'],
      ['Come si comincia', 'Compra almeno {part} di un’azienda dove una di loro ha almeno altrettanto: da quel giorno ti presentano i loro. Con un matrimonio siete subito alleati, da soci dopo {years} anni.'],
    ],
    /** Before the company, of whom it is; then for how much (`way`). */
    nearest: 'La meno cara oggi', grown: 'Già cresciuta', of: 'dei {name}:',
    /** Of one still small: what may become of a part of it. */
    young: 'È ancora piccola: può fallire, o la tua parte può scendere sotto {part} quando entrano altri soci.',
    /** Whether somebody of theirs could be met and married today. */
    free: { title: 'Con qualcuno da sposare', yes: 'Fra i {name} oggi c’è qualcuno che potresti sposare.', no: 'Fra i {name} oggi nessuno è libero di sposarti.' },
  },
  /** What it takes to be one, by the measure of the others. */
  rise: {
    notYet: 'Non è ancora una grande famiglia.', lost: 'Non è più una grande famiglia, ma può tornare a esserlo.', row: 'La tua famiglia, che oggi non è fra le grandi',
    title: 'Che cosa serve per diventarlo', done: 'Fatto', todo: 'Manca', soon: 'Se niente cambia, lo diventa il primo giorno del mese prossimo.',
    counts: 'Avere più voti di chiunque altro in un’azienda matura o in borsa, e almeno {part}. L’azienda deve contare nel suo settore: almeno {weight} di quello che si vende.',
    /** After the company; `{part}` with its article. */
    nearest: ['Oggi la meno cara è', '{part} costa circa {cost}, in borsa.', '{part} costa circa {cost}, da più soci.'], light: 'pesa ancora poco nel suo settore',
    known: 'Essere fra le {n} persone più ricche, oppure avere {stars} stelle di fama: oggi ne hai {fame}.', knownOne: 'Essere fra le {n} persone più ricche, oppure avere {stars} stelle di fama: oggi ne hai una.',
  },
  sortBy: 'Metti in ordine per', sorts: { name: 'Famiglia', prestige: 'Prestigio', worth: 'Quanto possiedono', companies: 'Aziende' } satisfies Record<HouseSort, string>,
  withYou: 'Con la tua famiglia', mine: 'La tua', head: '{name}, {age}',
  /** Of the row, in a few words. */
  tie: { alliance: 'Alleati dal {year}', feud: 'In lite dal {year}' } satisfies Record<HouseTie['kind'], string>, noTie: '–', noTieSaid: 'né alleati né in lite',
  starsHelp: 'Il prestigio è quanto vale il loro nome, da una a cinque stelle.',
  prestigeHelp: 'Quanto vale il nome della famiglia, da una a cinque stelle. Sale negli anni in cui vanno bene le aziende mature o in borsa che guida, o dove ha la parte più grande dei voti. Scende con i fallimenti e i litigi.',
  worthHelp: 'Quello che possiedono tutti insieme, per quanto se ne può dire da fuori.',

  /** The page of one. */
  of: 'I {name}', ofMine: 'La tua famiglia, i {name}', since: 'Una grande famiglia dal {year}.', mineShort: 'La tua famiglia', guide: 'La guida {name}, {age}.', guideMine: 'La guidi tu.',
  /** Of one led by somebody under age. */
  speaker: 'Per ora risponde {name}, al posto suo.',
  why: { them: 'Contano perché {reasons}.', one: 'hanno la parte più grande dei voti in un’azienda', many: 'hanno la parte più grande dei voti in {n} aziende', worth: 'possiedono circa {worth}', name: 'il loro nome vale {stars} stelle su 5' },
  whyMine: { them: 'La tua famiglia {reasons}.', one: 'ha la parte più grande dei voti in un’azienda', many: 'ha la parte più grande dei voti in {n} aziende', worth: 'possiede circa {worth}' },
  whyNone: 'Oggi in nessuna azienda contano più degli altri, e di loro resta soprattutto il nome: {stars} su 5.',
  /** Of the player's: how far its name can go. */
  limit: { can: 'Con le aziende di oggi, se vanno bene, può arrivare a {stars} stelle.', canOne: 'Con le aziende di oggi, anche se vanno bene, resta a una stella.', there: 'Con le aziende di oggi non può salire di più: servono altre aziende importanti, o guidarne una.', none: 'Oggi nessuna azienda lo fa salire.' },
  /** Of what the family has, what is of who plays. */
  ownPart: 'di cui tuoi circa {worth}', /** The same in a row, where there is little room. */ ownShort: 'tuoi circa {worth}', mayAlly: 'Potete allearvi',
  fading: 'Il loro nome si sta spegnendo: se niente cambia, fra qualche anno non saranno più fra le grandi famiglie.',
  /** Of the player's own, with what would hold it up. */
  fadingMine: 'Il nome della tua famiglia si sta spegnendo: se niente cambia, fra qualche anno non sarà più fra le grandi. Per restarci dovete avere, tutti insieme, più voti di chiunque altro in un’azienda matura o in borsa, e almeno {part}. Va bene anche un’azienda che pesa poco nel suo settore. Soldi e fama non bastano.',
  name: 'Il nome della tua famiglia', nameWorth: 'Vale {stars} stelle su 5. Sale negli anni in cui vanno bene le aziende mature o in borsa che guidate voi, o dove avete la parte più grande dei voti: più del triplo, se le guida uno di voi. Scende con i fallimenti, con i litigi in famiglia e se per anni nessuno combina niente.', nameWorthOne: 'Vale una stella su 5. Sale negli anni in cui vanno bene le aziende mature o in borsa che guidate voi, o dove avete la parte più grande dei voti: più del triplo, se le guida uno di voi. Scende con i fallimenti, con i litigi in famiglia e se per anni nessuno combina niente.',

  between: 'Fra voi', none: 'Fra le vostre famiglie non c’è né un’alleanza né una lite.',
  how: 'Un’alleanza nasce da un matrimonio fra le due famiglie, o da {years} anni da soci nella stessa azienda.',
  /** How one comes to know them: `buy` is followed by the companies. */
  way: {
    buy: 'Per conoscerli, compra almeno {part} di un’azienda dove hanno una parte anche loro: da quel giorno ti presentano la loro gente.', listed: 'in borsa, circa {cost}', private: 'da un socio che venda, circa {cost}',
    closed: 'Oggi non hanno almeno {part} di nessuna azienda: entrare in una delle loro, per ora, non si può.',
    partner: ['Siete soci in', 'dal {year}: ti presentano la loro gente. Come soci potrete allearvi dal {ally}, con un matrimonio anche prima.'],
  },
  /** What there was, where there is nothing today. */
  past: {
    feud: { peace: 'Eravate in lite: avete fatto pace il {date}.', time: 'Eravate in lite: si è spenta da sola il {date}.', gone: 'Eravate in lite, fino al {date}.', worn: 'Eravate in lite, fino al {date}.' },
    alliance: { peace: 'Eravate alleati, fino al {date}.', time: 'Eravate alleati, fino al {date}.', gone: 'Eravate alleati, fino al {date}.', worn: 'Eravate alleati: per un mercato conteso è finita il {date}.' },
  } satisfies Record<HouseTie['kind'], Record<string, string>>,
  are: { alliance: 'Siete alleati dal {date}, {why}.', feud: 'Siete in lite dal {date}, {why}.' } satisfies Record<HouseTie['kind'], string>,
  does: {
    alliance: 'Quando sono in dubbio su un voto, un prezzo o una persona da scegliere, è più facile che stiano dalla tua parte. Mai contro un loro interesse chiaro.',
    feud: 'Quando sono in dubbio su un voto, un prezzo o una persona da scegliere, è più facile che stiano contro di te. Mai contro un loro interesse chiaro.',
  } satisfies Record<HouseTie['kind'], string>,
  until: { alliance: 'Dura almeno fino al {date}: un matrimonio fra voi la tiene viva più a lungo.', feud: 'Se non succede altro, si spegne da sola il {date}.' } satisfies Record<HouseTie['kind'], string>,
  ally: { act: 'Proponi un’alleanza', title: 'Un’alleanza con i {name}', text: 'Da oggi le vostre famiglie sono alleate: quando sono in dubbio, i {name} stanno più volentieri dalla tua parte, e tu puoi conoscere chi conoscono loro. Non costa niente.', done: 'Tu e i {name} siete alleati.', can: 'Avete già qualcosa in comune: puoi proporre un’alleanza.' },
  peace: {
    /** While it cannot be offered; from when; or what to do first, with who decides for them. */
    plain: 'Offri la pace', from: 'Potrai offrirla dal {date}.', first: 'Prima bisogna che cambi idea: dalla scheda di {name} chiedi di fare pace, o di passare del tempo insieme. Può dire di no, e volerci qualche anno.', toCard: 'Vai alla scheda di {name}',
    act: 'Offri la pace: {cost}', title: 'Fare pace con i {name}', text: 'Paghi {cost} alla famiglia, e la lite finisce oggi.', done: 'Hai fatto pace con i {name}.', note: 'La pace costa {cost}: vanno alla famiglia. Con gli anni costa meno.', short: 'In cassa non ne hai abbastanza.',
  },

  people: 'Chi sono', ofHead: '{relation} di {name}', leftBy: { m: 'sposato in un’altra famiglia', f: 'sposata in un’altra famiglia' }, theHead: 'guida la famiglia', more: 'e altri {n}',
  companies: 'Le aziende dove contano di più', companiesMine: 'Le aziende dove conta di più',
  /** Why with less than half. */
  countsFrom: 'Per contare non serve più di metà dei voti: basta averne almeno {part}, se nessun altro ne ha di più. Gli altri, divisi, di rado votano tutti insieme.',
  holding: 'holding', noCompanies: 'Oggi nessuna.', moreCompanies: 'e altre {n}',
  others: 'Con le altre grandi famiglie', othersMine: 'Con le grandi famiglie', ally1: 'alleati dal {year}, {why}', feud1: 'in lite dal {year}, {why}',
  reasons: {
    wedding: 'dopo un matrimonio', partners: 'dopo anni da soci', asked: 'dopo un accordo', card: 'dopo un gesto', takeover: 'per un’azienda passata di mano contro il voto di una delle due', dismissal: 'per chi è stato mandato via da un’azienda',
    separation: 'dopo una separazione', slight: 'per come è stata divisa un’eredità', insult: 'per un’offesa',
  } satisfies Record<Exclude<HouseReason, 'market'> | 'insult', string>,
  /** Of an alliance that has lost some of its years. */
  worn: 'Si è incrinata {why}: altre sfide così e finisce.',
  see: 'Vedi chi sono', tree: 'Vedi il loro albero', treeShort: 'Albero', treeMine: 'Vedi il tuo albero', back: 'Torna alle grandi famiglie', treeOf: 'L’albero dei {name}',

  alone: {
    title: 'In questa partita c’è solo la tua famiglia',
    text: 'Hai cominciato questa partita prima che le grandi famiglie entrassero nel gioco. Il suo mondo resta quello che conosci: nessuno è stato aggiunto o cambiato.',
    next: 'Le incontrerai se cominci una partita nuova: lì le famiglie più importanti si sposano, hanno figli, si dividono e a volte litigano.',
  },
  noOthers: 'Oggi nessun’altra famiglia è abbastanza grande da stare qui.',
  failed: 'Non riesco a mostrare le grandi famiglie. Riprova fra un momento.', gone: 'Non è più una grande famiglia.',
  /** On the card of a person, and in the rankings. */
  card: 'I {name} sono una grande famiglia', rankings: 'Famiglie', rank: 'Posto', family: 'Famiglia',
} as const;
