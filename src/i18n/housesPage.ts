/** The words of the page of the great families: who counts and why, how they stand with that of the player, what may be asked. Nobody has to know a rule to read them: beside each fact is its reason. */
import type { HouseSort } from '../engine/viewTypes';
import type { HouseReason, HouseTie } from '../engine/types';

export const housesPage = {
  tab: 'Grandi famiglie', title: 'Le grandi famiglie', list: 'Le grandi famiglie, dalla prima',
  lead: 'Le famiglie che contano di più nelle aziende più importanti, o che possiedono di più. Come stanno con la tua può far pendere un voto o un prezzo.',
  sortBy: 'Metti in ordine per', sorts: { name: 'Famiglia', prestige: 'Prestigio', worth: 'Quanto possiedono', companies: 'Aziende' } satisfies Record<HouseSort, string>,
  withYou: 'Con la tua famiglia', mine: 'La tua', head: '{name}, {age} anni',
  /** Of the row, in a few words. */
  tie: { alliance: 'Alleati dal {year}', feud: 'In lite dal {year}' } satisfies Record<HouseTie['kind'], string>, noTie: '–', noTieSaid: 'né alleati né in lite',
  prestigeHelp: 'Quanto vale il nome della famiglia, da una a cinque stelle. Sale con gli anni in cui le sue aziende sono guidate bene, scende con i fallimenti e i litigi.',
  worthHelp: 'Quello che possiedono tutti insieme, per quanto se ne può dire da fuori.',

  /** The page of one. */
  of: 'I {name}', ofMine: 'La tua famiglia, i {name}', since: 'Una grande famiglia dal {year}.', guide: 'La guida {name}, {age} anni.', guideMine: 'La guidi tu.',
  /** Of one led by somebody under age. */
  speaker: 'Per ora risponde {name}, al posto suo.',
  why: { them: 'Contano perché {reasons}.', one: 'hanno la parte più grande dei voti in un’azienda', many: 'hanno la parte più grande dei voti in {n} aziende', worth: 'possiedono circa {worth}', name: 'il loro nome vale {stars} stelle su 5' },
  whyMine: { them: 'La tua famiglia {reasons}.', one: 'ha la parte più grande dei voti in un’azienda', many: 'ha la parte più grande dei voti in {n} aziende', worth: 'possiede circa {worth}' },
  whyNone: 'Oggi in nessuna azienda contano più degli altri, e di loro resta soprattutto il nome: {stars} su 5.',
  fading: 'Il loro nome si sta spegnendo: se niente cambia, fra qualche anno non saranno più fra le grandi famiglie.',
  name: 'Il nome della tua famiglia', nameWorth: 'Vale {stars} stelle su 5. Sale negli anni in cui le tue aziende vanno bene. Scende con i fallimenti, con i litigi in famiglia e se per anni nessuno combina niente.', nameWorthOne: 'Vale una stella su 5. Sale negli anni in cui le tue aziende vanno bene. Scende con i fallimenti, con i litigi in famiglia e se per anni nessuno combina niente.',

  between: 'Fra voi', none: 'Fra le vostre famiglie non c’è né un’alleanza né una lite.',
  how: 'Un’alleanza nasce da un matrimonio fra le due famiglie, o da anni da soci nella stessa azienda.',
  are: { alliance: 'Siete alleati dal {date}, {why}.', feud: 'Siete in lite dal {date}, {why}.' } satisfies Record<HouseTie['kind'], string>,
  does: {
    alliance: 'Quando sono in dubbio su un voto, un prezzo o una persona da scegliere, è più facile che stiano dalla tua parte. Mai contro un loro interesse chiaro.',
    feud: 'Quando sono in dubbio su un voto, un prezzo o una persona da scegliere, è più facile che stiano contro di te. Mai contro un loro interesse chiaro.',
  } satisfies Record<HouseTie['kind'], string>,
  until: { alliance: 'Dura almeno fino al {date}: un matrimonio fra voi la tiene viva più a lungo.', feud: 'Se non succede altro, si spegne da sola il {date}.' } satisfies Record<HouseTie['kind'], string>,
  ally: { act: 'Proponi un’alleanza', title: 'Un’alleanza con i {name}', text: 'Da oggi le vostre famiglie sono alleate: quando sono in dubbio, i {name} stanno più volentieri dalla tua parte, e tu puoi conoscere chi conoscono loro. Non costa niente.', done: 'Tu e i {name} siete alleati.', can: 'Avete già qualcosa in comune: puoi proporre un’alleanza.' },
  peace: { act: 'Offri la pace: {cost}', title: 'Fare pace con i {name}', text: 'Paghi {cost} a chi guida la famiglia, e la lite finisce oggi.', done: 'Hai fatto pace con i {name}.', note: 'La pace costa {cost}: li riceve chi guida la famiglia.', short: 'In cassa non ne hai abbastanza.' },

  people: 'Chi sono', ofHead: '{relation} di {name}', theHead: 'guida la famiglia', years: '{n} anni', one: 'un anno', more: 'e altri {n}',
  companies: 'Le aziende dove contano di più', companiesMine: 'Le aziende dove conta di più',
  /** Why with less than half. */
  countsFrom: 'Per contare non serve più di metà dei voti: basta averne almeno {part}, se nessun altro ne ha di più. Gli altri, divisi, di rado votano tutti insieme.',
  holding: 'holding', noCompanies: 'Oggi nessuna.', moreCompanies: 'e altre {n}',
  others: 'Con le altre grandi famiglie', ally1: 'alleati dal {year}, {why}', feud1: 'in lite dal {year}, {why}',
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
