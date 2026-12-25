/** Just enough Italian to look words up: accents, plurals, small mistakes, and the words that say nothing of a logo. */

/** Lower case, without accents; apostrophes separate words. */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['`’‘]/g, ' ');
}

const ARTICLES = new Set('il lo la i gli le un uno una l'.split(' '));

export interface Word {
  /** Plain. */
  text: string;
  /** As it was written. */
  written: string;
  /** Something separates it from the word before: a comma, or more. */
  after: '' | ',' | '.';
  /** Said with "un", "uno" or "una": a thing, not a colour or a quality. */
  isThing: boolean;
  /** The article it was said with, or nothing. */
  article: string;
}

/** Words that mostly say nothing, but with these articles are things: "il sole", "la porta", "l'ancora". */
const THING_WITH: Record<string, string[]> = { porta: ['la'], mondo: ['il'], ancora: ['l'] };
/** After these "sole" is said of women, or of somebody alone. */
const ALONE_AFTER = new Set('da le delle alle loro noi due tre quattro cinque poche tante donne madri queste quelle siamo sono sei'.split(' '));
/** "In tutto il mondo", "il mondo delle api": no globe is meant. */
const WORLDWIDE = new Set('tutto per in intorno del nel dal'.split(' '));

function isMeant(words: Word[], at: number): boolean {
  const word = words[at]!;
  const before = word.after === '' ? words[at - 1]?.text : undefined;
  const next = words[at + 1]?.after === '' ? words[at + 1]!.text : undefined;
  if (word.text === 'sole') return word.article !== 'le' && !(before !== undefined && ALONE_AFTER.has(before)) && !['donne', 'persone', 'signore', 'mamme', 'cose'].includes(next ?? '');
  if (word.text === 'mondo' && ((before !== undefined && WORLDWIDE.has(before)) || /^(?:di|del|dell|dello|della|dei|degli|delle)$/.test(next ?? ''))) return false;
  return THING_WITH[word.text]?.includes(word.article) ?? false;
}

/** The words of a text, without articles. */
export function wordsOf(text: string): Word[] {
  const words: Word[] = [];
  let after: Word['after'] = '';
  let article = '';
  /** "delle rose" are things as much as "una rosa". */
  const isSome = () => ['dei', 'degli', 'delle'].includes(words.at(-1)?.text ?? '');
  const written = text.normalize('NFC').replace(/['`’‘]/g, ' ');
  for (const [, word, sign] of written.matchAll(/([\p{L}\d]+(?:-[\p{L}\d]+)*)|([.,;:!?()\n\-–—/])/gu)) {
    if (word === undefined) {
      if (sign === ',' || sign === '/') after = after === '.' ? '.' : ',';
      else if (sign !== '-') after = '.';
      article = '';
      continue;
    }
    const known = plain(word);
    if (ARTICLES.has(known)) {
      article = known;
      continue;
    }
    words.push({ text: known, written: word, after, isThing: ['un', 'uno', 'una'].includes(article) || (after === '' && isSome()), article });
    after = '';
    article = '';
  }
  words.forEach((word, i) => { word.isThing ||= isMeant(words, i); });
  return words;
}

const IRREGULAR: Record<string, string[]> = { uovo: ['uova'], bue: ['buoi'], uomo: ['uomini'], mano: ['mani'], dito: ['dita'], braccio: ['braccia'] };
/** Endings of adjectives, which also have a feminine. */
const ADJECTIVE = /(?:ano|ico|oso|ivo|ato|ito|ario|orio|eno|esco|ntino|idico|urno|erno|ardo|ido|aneo|olico)$/;

/** The other forms of a word: its plural and, for an adjective, its feminine. */
export function formsOf(word: string): string[] {
  const stem = word.slice(0, -1);
  if (IRREGULAR[word] !== undefined) return IRREGULAR[word];
  if (/(?:ca|ga)$/.test(word)) return [`${stem}he`];
  if (/(?:cia|gia)$/.test(word)) return [`${stem.slice(0, -1)}e`, `${stem}e`];
  const feminine = ADJECTIVE.test(word) ? [`${stem}a`, /[cg]$/.test(stem) ? `${stem}he` : `${stem}e`] : [];
  if (/(?:co|go)$/.test(word)) return [`${stem}hi`, `${stem}i`, ...feminine];
  if (word.endsWith('io')) return [stem, `${stem}i`, ...feminine];
  if (word.endsWith('o')) return [`${stem}i`, ...feminine];
  if (word.endsWith('ista')) return [`${stem}i`, `${stem}e`];
  if (/(?:amma|emma|ema|oma)$/.test(word)) return [`${stem}i`, `${stem}e`];
  if (word.endsWith('a')) return [`${stem}e`];
  if (word.endsWith('e')) return [`${stem}i`];
  return [];
}

/** How many letters are missing, too many, wrong or swapped, counted only up to `most`. */
export function mistakes(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let [before, last] = [[] as number[], Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, before[j - 2]! + 1);
    }
    if (Math.min(...row) > most) return most + 1;
    [before, last] = [last, row];
  }
  return last[b.length]!;
}

const once = (word: string) => word.replace(/(.)\1/g, '$1');
const letters = (word: string) => [...word].sort().join('');

/** The nearest of the known words to one that was probably mistyped, or null. */
export function corrected(word: string, known: Iterable<string>): string | null {
  if (word.length < 4) return null;
  const most = word.length >= 10 ? 2 : 1;
  let best: string | null = null;
  let least = most + 1;
  for (const candidate of known) {
    if (candidate.length < 5 || candidate[0] !== word[0] || candidate.includes(' ')) continue;
    // Another ending is another word, not a mistake: "posti" is not "posta".
    if (candidate.length === word.length && candidate.slice(0, -1) === word.slice(0, -1)) continue;
    // Short words are too near one another: only double letters, and from six on letters that changed places.
    if (word.length < 7 && once(word) !== once(candidate) && !(word.length === 6 && letters(word) === letters(candidate))) continue;
    const count = mistakes(word, candidate, most);
    if (count < least) [best, least] = [candidate, count];
  }
  return best;
}

/** Words that say nothing a logo could show. They are passed over without a remark. */
export const FILLERS = new Set(`
  a ad al allo alla ai agli alle all da dal dallo dalla dai dagli dalle dall di del dello della dei degli delle dell d in nel nello nella nei negli
  nelle nell su sul sullo sulla sui sugli sulle sull con col coi per tra fra e ed o od ne se che chi cui come dove quando quanto perche anche ancora
  piu meno molto molta molti molte tanto tanta tanti tante po poco poca pochi poche troppo troppa tutto tutta tutti tutte ogni qualche alcuni alcune
  altro altra altri altre stesso stessa questo questa questi queste quello quella quelli quelle quel quei suo sua suoi sue nostro nostra nostri nostre
  loro mio mia miei mie tuo tua ci si mi ti vi lui lei noi voi io tu c s t n m
  e sono sia siano siamo sei essere stato era ha hanno ho hai abbiamo avere avra fa fanno faccio facciamo fare fatto fatta fatti fatte
  vuole vogliono voglio vogliamo vorrei vorremmo volere puo possono possiamo potrebbe potere deve devono dobbiamo dovrebbe dovere
  mi piace piacciono piacerebbe piacere immagino immaginiamo immagini immaginato penso pensiamo pensavo pensare vedo vedere vediamo
  sapere direi dire detto diciamo dare dia diamo mettere metti metterei messo usare usi usa stare sta stanno venga viene vengono andare va vanno
  cerco cerchiamo cercare serve servono preferisco preferirei preferibilmente magari forse oppure ovvero cioe esempio tipo tipi genere
  qualcosa qualcuno nulla cosa cose modo modi maniera parte parti insomma quindi allora poi gia sempre spesso subito ora oggi domani ieri
  bene bello bella belli belle bel buono buona buoni buone brutto grande grandi piccolo piccola piccoli piccole nuovo nuova nuovi nuove
  vecchio vecchia vecchi vecchie lungo lunga lunghi corto certo certa vero vera proprio propria propri solo sola soli sole soltanto solamente
  possibile facile diverso diversa diversi diverse vario varia vari varie particolare speciale specie unico unica semplicemente davvero
  logo loghi simbolo simboli marchio marchi disegno disegni immagine immagini icona icone figura stile stili colore colori tono toni tinta tinte
  sfondo stilizzato stilizzata stilizzati forma forme aspetto idea idee atmosfera effetto richiamo richiami richiama ricorda ricordi ricordare
  richiamare evocare rappresenti rappresentare rappresenta riconoscibile
  azienda aziende impresa imprese societa ditta ditte attivita srl spa sas snc cooperativa gruppo marca settore mercati clienti clientela cliente
  prodotto prodotti servizio servizi offriamo offre offrono offrire vendiamo vende vendono vendere produciamo produce producono produrre prodotto
  realizziamo realizza realizzare lavoriamo lavora lavorano lavorare occupiamo occupa occuparsi gestiamo gestisce gestire creiamo crea creare
  organizziamo organizza organizzare forniamo fornisce fornire proponiamo propone aiutiamo aiuta seguiamo segue nato nata nati nasce fondata fondato
  apriamo aperta aperto aperti apre porta portiamo portano portare ricavati ricavato ottenere trattiamo tratta specializzati specializzata specializzato
  anni anno mese giorno giorni volta volte nome chiama chiamiamo chiamata zona paese citta locale locali territorio qui li la intera intero
  primo prima primi seconda secondo due tre quattro cinque dieci cento mille uno dopo durante verso senza contro oltre circa quasi sotto sopra dentro
  fuori vicino vicina lontano insieme prego grazie ciao salve buongiorno gente mondo tuttavia comunque inoltre mentre entrambi entrambe
  ma pero invece bensi non no niente nessun nessuno nessuna mai evita evitare evitate tranne eccetto ne
  alta alto alti alte media medio medie piena pieno pieni eccetera ecc misura misure fine finire inizia tenere tiene tenga prendere prende
  far farne farci farlo farle farli scriviamo scrive canta cantano salta elaboriamo pronto pronta pronti italia italiano italiana italiani studio studi
  personale raro rara rari rare intervento rapporto offerta forte leggero leggera leggeri visita visite centrale pesante pesanti
  mettiamo self service h24 aperti aperta rimini milano roma torino napoli firenze bologna genova generazioni generazione base provocatorio
  sede sedi fuori centrale centro principale tema elemento elementi dettaglio dettagli linea linee tratto tratti
`.split(/\s+/).filter(Boolean));

/** After these, what follows is not wanted. */
export const REFUSALS = new Set('non no senza niente nessun nessuno nessuna ne evita evitare evitate evitiamo mai tranne eccetto basta'.split(' '));
/** And from these on it is again. */
export const TURNS = new Set('ma pero invece bensi piuttosto preferisco preferirei vorrei solo con'.split(' '));
/** What follows is what the logo should show. */
export const CUES = new Set(`logo simbolo disegno immagine icona vorrei vorremmo voglio vogliamo immagino immaginiamo penso pensavo piacerebbe mettere
  stilizzato stilizzata figura marchio qualcosa`.split(/\s+/));
