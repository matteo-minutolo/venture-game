/**
 * What a company is worth between people who are not strangers to one another: a holding, who decides for it, those who are in it with them. One measure and one rule for every
 * deal among them (R211), whoever carries it out: nobody of them may gain by choosing the price, or the day.
 */
import { isHolding, throughValue } from './holdings';
import { estimate, middle } from './knowledge';
import { WORLD } from './types';
import type { Cents, Company, World } from './types';

/** What all of the company is worth, in the middle of what anybody can tell: a holding what there is under it, for who has it could have that. */
export function publicWorth(w: World, c: Company): Cents {
  return Math.round(isHolding(c) ? throughValue(w, c.id, (one) => publicWorth(w, one)) : middle(estimate(w, WORLD, c, 'valuation')));
}

/** How far from the middle a price may be, either way: from one end to the other of what anybody can tell it would pay to go and come back. */
export const FAIR_WITHIN = 0.03;

/** Whether that is a fair price for a share of the company between them, to the cent. */
export function isEvenPrice(w: World, c: Company, pricePerShare: Cents): boolean {
  const middleOne = publicWorth(w, c) / c.sharesOutstanding;
  return Math.abs(pricePerShare - middleOne) <= Math.max(1, FAIR_WITHIN * middleOne);
}

/** The least and the most that a share of it may go for between them, in whole cents: what `isEvenPrice` lets through. */
export function evenBetween(w: World, c: Company): [low: Cents, high: Cents] {
  const middleOne = publicWorth(w, c) / Math.max(1, c.sharesOutstanding), off = Math.max(1, FAIR_WITHIN * middleOne);
  return [Math.max(1, Math.ceil(middleOne - off)), Math.max(1, Math.floor(middleOne + off))];
}

/** The most that is still a fair price for a share of it: what who commands pays for new shares of a holding of theirs, so that nobody else in it has less. */
export const dearestEven = (w: World, c: Company): Cents => Math.max(1, Math.floor(((1 + FAIR_WITHIN) * publicWorth(w, c)) / Math.max(1, c.sharesOutstanding)));
