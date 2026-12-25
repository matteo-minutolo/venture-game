import type { CompanyView } from '../../src/engine';

/** How well its CEO leads it, in stars as the observer sees them; null without one. */
export const ceoStars = ({ governance }: CompanyView) => governance?.ceo?.ability.range ?? null;
