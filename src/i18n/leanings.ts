/**
 * What is said to the player when what somebody thinks of them, or their fame, has really counted (`PersonMark`, `LeanView`): who, what they
 * did, and why, in one line. Said only where there is a mark, so it says for sure what happened; and before a vote, only what may be.
 * `{gli|le}` by who it is about.
 */
import type { NoteKind } from '../engine/types';
import type { LeanView, MarkView } from '../engine/viewTypes';

type Way = LeanView['way'];
type Why = NoteKind | 'character' | 'fame' | 'kin';

/** Why, after what they did: only what pulls that way has words that way. */
const because: Record<Way, Partial<Record<Why, readonly string[]>>> = {
  helped: {
    familyFriend: ['conosce la tua famiglia da anni', 'per la tua famiglia ha un occhio di riguardo'],
    votedWith: ['ricorda quando hai votato dalla sua parte'],
    savedCompany: ['non dimentica i soldi che hai messo nella sua azienda quando servivano', 'sa chi c’era quando la sua azienda aveva bisogno'],
    hired: ['non dimentica l’incarico che {gli|le} hai dato', 'sa a chi deve il suo incarico'],
    gaveShares: ['non dimentica le quote che {gli|le} hai dato'],
    fairDeal: ['ricorda il prezzo generoso che {gli|le} hai offerto'],
    madeRich: ['con te ha guadagnato molto, e se lo ricorda'],
    keptWord: ['sa che mantieni la parola'],
    timeTogether: ['ricorda il tempo passato insieme'],
    madePeace: ['ricorda che avete fatto pace'],
    event: ['ricorda quello che avete vissuto insieme', 'fra voi c’è più del lavoro'],
    marriedIn: ['ora siete parenti'],
    wishHelped: ['ricorda che hai favorito quello che voleva per sé'],
    kin: ['siete della stessa famiglia', 'in famiglia ci si dà una mano'],
    heirOf: ['voleva bene a chi c’era prima di te'],
    character: ['per carattere vi prendete', 'fra voi ci si capisce al volo'],
  },
  hurt: {
    votedAgainst: ['non dimentica quando hai votato contro'],
    dismissed: ['non dimentica l’incarico che ha perso per causa tua'],
    hardDeal: ['non {gli|le} è piaciuto come hai tirato sul prezzo'],
    pushedOut: ['non ti perdona l’azienda che ha perso', 'ricorda bene chi {gli|le} ha tolto l’azienda'],
    lostMoney: ['con te ha perso soldi, e se lo ricorda'],
    brokeWord: ['ricorda che non hai mantenuto la parola'],
    event: ['non dimentica quello che è successo fra voi', 'fra voi c’è un conto aperto'],
    left: ['non dimentica la vostra separazione'],
    wishDenied: ['ricorda che hai deciso contro quello che voleva per sé'],
    passedOver: ['ricorda il posto che hai dato a un tuo parente'],
    ownDeal: ['non dimentica l’affare che hai fatto con la vostra holding'],
    slighted: ['non dimentica com’è stata divisa l’eredità'],
    heirOf: ['non era in buoni rapporti con chi c’era prima di te'],
    character: ['per carattere non vi prendete', 'fra voi non c’è mai stata simpatia'],
  },
};
/** Without a reason that can be told any more. */
const plain: Record<Way, string> = { helped: 'ha una buona opinione di te', hurt: 'non ha una buona opinione di te' };
const awe = ['la tua fama conta', 'a un nome come il tuo si dà ascolto'];

/** What it is about, beside the mark: a bid for shares of the player; an offer of theirs turned down. */
export interface Setting { isBid?: boolean; isRefusal?: boolean }

/** What they did. Of a price agreed, whether it is that they said yes or that it is better the mark does not tell: the words hold for both. */
function did({ what, way, towards }: Extract<MarkView, { who: unknown }>, { isBid = false, isRefusal = false }: Setting): string {
  const isFor = way === 'helped';
  // Of two others only their votes are told.
  if (towards !== undefined) return isFor ? `ha votato come chiedeva ${towards.name}` : `ha votato contro quello che chiedeva ${towards.name}`;
  switch (what) {
    case 'vote': return isFor ? 'ha votato a tuo favore' : 'ha votato contro di te';
    case 'price':
      if (isBid) return isFor ? 'ti offre di più' : 'ti offre di meno';
      if (isRefusal) return 'a te avrebbe chiesto più che ad altri';
      return isFor ? 'ti è {venuto|venuta} incontro' : 'non ti è {venuto|venuta} incontro';
    case 'team': return isFor ? 'ha scelto di lavorare con te' : 'non ha voluto restare con te';
    case 'post': return isFor ? 'ti ha voluto lì' : 'ha preferito altri a te';
  }
}
/** Of their families and that of the player, or those of two others: since when, or that it was so then and is no more. */
const ofHouses = { helped: { now: 'famiglie sono alleate dal {year}', then: 'famiglie erano alleate' }, hurt: { now: 'famiglie sono in lite dal {year}', then: 'famiglie erano in lite' } } satisfies Record<Way, unknown>;
const houseWhy = ({ way, sinceIso, towards }: LeanView): string => `${towards === undefined ? 'le vostre' : 'le loro'} ${sinceIso === undefined ? ofHouses[way].then : ofHouses[way].now.replace('{year}', sinceIso.slice(0, 4))}`;
const MAY: Record<Way, string> = { helped: 'potrebbe votare a tuo favore', hurt: 'potrebbe votare contro di te' };

const inWords = (text: string, sex: 'm' | 'f' | undefined) => text.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, him: string, her: string) => (sex === 'f' ? her : him));

function whyOf(lean: LeanView, which: number): string {
  const { way, why, reason } = lean;
  if (why === 'house') return houseWhy(lean);
  const lines = why === 'awe' ? awe : (reason === undefined ? undefined : because[way][reason]) ?? [plain[way]];
  return lines[Math.abs(which) % lines.length]!;
}

/** All that comes after the name, which may be a link; `which` as in `markText`, so that the same is not always said in the same words. */
export const leanText = (mark: Extract<MarkView, { who: unknown }>, which = 0, setting: Setting = {}): string =>
  inWords(` ${did(mark, setting)}: ${whyOf(mark, which)}.`, mark.who.sex);
/** The same of who has not voted yet. */
export const mayText = (lean: LeanView, which = 0): string => inWords(` ${MAY[lean.way]}: ${whyOf(lean, which)}.`, lean.who.sex);

export const leanings = {
  title: 'Chi potrebbe decidere anche pensando a te',
  /** Whatever they think, their own interest comes first. */
  note: 'Non è una promessa: nessuno vota contro un proprio interesse chiaro.',
};
