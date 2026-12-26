/**
 * What the player can do about what holds a company back, and when going on is no longer worth it. Every sentence says no more
 * than the rules bear out: `tests/engine/advice.test.ts` follows each of them for two years or more.
 */
export const advice = {
  title: 'Che cosa puoi fare',
  whyTitle: 'Perché le vendite non crescono',
  /** Who sells, or looks after the product: brings sales, and costs more than it brings while the company is small. */
  commercial: {
    empty: 'Nessuno segue le vendite. Un responsabile commerciale spesso le fa crescere. All’inizio però costa più di quanto porta: conviene solo se i soldi bastano.',
    held: 'Un responsabile commerciale più bravo di solito fa crescere le vendite.',
  },
  product: {
    empty: 'Nessuno segue il prodotto. Un responsabile bravo lo migliora piano, in un paio d’anni, e di solito le vendite crescono. All’inizio però costa più di quanto porta: conviene solo se i soldi bastano.',
    held: 'Un responsabile del prodotto più bravo lo migliorerebbe, ma piano: ci vuole un paio d’anni.',
  },
  idea: {
    empty: 'Il prodotto convince poco, e nessuno lo segue. Un responsabile bravo lo migliora piano, in un paio d’anni, e spesso le vendite crescono. All’inizio però costa più di quanto porta: conviene solo se i soldi bastano.',
    held: 'Il prodotto convince poco. Chi lo segue può migliorarlo, ma solo un po’ e in un paio d’anni.',
  },
  /** Who saves on the costs: `{area}` is what they look after. */
  costs: {
    small: 'Nessuno segue {area}, e si spende un po’ più del necessario. Finché l’azienda è piccola, però, un dirigente costa più di quanto fa risparmiare: conviene aspettare.',
    empty: 'Nessuno segue {area}, e si spende un po’ più del necessario. Un dirigente conviene solo se fa risparmiare più di quanto costa.',
    held: 'Chi segue {area} potrebbe far spendere meno: uno più bravo aiuterebbe.',
  },
  /** After any `held`, to who leads the company. */
  replace: 'Per cambiarlo devi prima mandare via chi c’è.',
  lead: {
    me: 'Contano le capacità di chi guida, e qui guidi tu. Se hai troppi incarichi, lasciane uno: oltre il limite di attenzione rendi meno. Oppure affida la guida a una persona più capace: spesso le vendite crescono.',
    other: 'Un amministratore delegato più capace spesso fa crescere le vendite.',
  },
  fame: 'I clienti si fidano di più di chi è famoso. La fama di chi guida cresce piano, con i buoni risultati. Conta un po’ anche quella del Presidente.',
  cash: {
    lead: 'Senza altri soldi non si va avanti.',
    own: 'Puoi metterne altri tu.',
    round: 'Puoi chiedere capitale agli investitori.',
    both: 'Puoi metterne altri tu, o chiedere capitale agli investitori.',
    course: 'La rotta «{course}» fa spendere un po’ meno, ma anche vendere meno.',
  },
  /** Why sales do not grow, whatever holds the company back. */
  why: {
    idea: 'È ancora un’idea, e non vende. Le vendite cominciano dopo i primi mesi, quando l’azienda si avvia.',
    market: 'Il settore va male e toglie vendite a quasi tutti. Passa da solo, ma può volerci più di un anno: servono i soldi per aspettare.',
    average: 'A questo punto un’azienda nella media perde vendite: cresce solo chi ha un prodotto, una guida o vendite migliori delle altre.',
  },
  /** It spends far more than it sells, and is not expected to grow. */
  stop: {
    title: 'Conviene andare avanti?',
    now: 'Nell’ultimo anno ha venduto per {sales} e speso {costs}. Se resta così non arriva a pareggiare: per andare avanti servono circa {need} all’anno da chi investe.',
    back: 'Chiuderla adesso ti ridarebbe circa {back}, prima delle tasse.',
    backWithOthers: 'Chiuderla adesso, se gli altri soci sono d’accordo, ti ridarebbe circa {back}, prima delle tasse.',
    nothing: 'Chiuderla adesso non ti ridarebbe niente.',
  },
  go: {
    hire: 'Scegli chi assumere',
    team: 'Vai alla squadra',
    ceo: 'Cambia chi la guida',
    own: 'Metti altri soldi tuoi',
    round: 'Chiedi capitale',
    course: 'Cambia rotta',
    close: 'Vedi come chiuderla',
  },
} as const;
