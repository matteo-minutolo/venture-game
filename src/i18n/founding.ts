/** What the player reads when they found a company, and of one they have founded. */
export const founding = {
  born: 'Un’idea nasce tutta tua. Quanto è buona lo capirai lavorandoci.',
  /** Only where `lockMonths` is not 0. */
  noSelling: 'Chi fonda non vende le sue quote finché l’azienda è un’idea o muove i primi passi, al massimo per {time}.',
  worth: 'Fino al primo investitore vale quanto ci hai messo.',
  closing: 'Per chiudere serve anche il sì della maggioranza degli altri soci.',
  /** On the shares of a company the player has founded, where they would sell them. */
  locked: '{shares} non si possono ancora vendere: l’azienda l’hai fondata tu ed è appena nata. Potrai farlo quando sarà cresciuta, al più tardi dal {date}.',
} as const;
