/** What a change of a group would come to, worked out by the very functions that do it, on a copy: nothing moves in the world by asking. */
import { dealDay } from './dealDay';
import type { DealDay } from './dealDay';
import { isWithWhoDecides } from './governance';
import { balance } from './ledger';
import { changeOfJoin, joinTerms } from './partners';
import { taxOn } from './playerBooks';
import { publicWorth } from './fairPrice';
import { barOfChange, changeAtOnce, changeOf, changeTerms, holdingsAsked, topUpOf } from './reshape';
import type { Cents, Company, ErrorCode, Id, PartnerCommand, ReshapeCommand, World } from './types';
import { mulDiv } from './util';

/** The changes of which something can be shown beforehand. */
export type GroupChange = ReshapeCommand | Extract<PartnerCommand, { c: 'askToJoin' }>;

export interface ChangePreview {
  /** Why it cannot be done today; null if it can. Of somebody asked to join it is not said whether they would: they say it themself. */
  block: ErrorCode | null;
  /** The terms to be sent with the command: new shares of the holding, or of the branch. */
  newShares: number;
  /** What comes to the player in cash, or goes if below zero, before tax and what it costs. */
  cash: Cents;
  fees: Cents;
  /** What the player puts first in the holding right above, to close one below zero that they have through it: to be sent with the command. Null if they need not. It is part of `cash`. */
  topUp: { holdingId: Id; amount: Cents } | null;
  /** From when it could be carried out, if not on every day until the vote is over; null if there is nothing to say. Also where `block` says that it may not be asked for today. */
  dealDay: DealDay | null;
  /** Due now, from the player and from their holdings. */
  tax: Cents;
  /** What the player would owe if they sold today, for what everybody finds fair, the shares they come to have: it stays on them. */
  taxPutOff: Cents;
  /** The holdings whose others must agree, in the order in which they are asked: two thirds of all, and, `both`, also more than half of those that are not who decides. */
  asks: { holdingId: Id; rule: 'twoThirds' | 'both' }[];
  /** The world as it would be, to be looked at and thrown away; null if it cannot be done. */
  after: World | null;
}

/** A copy of the world on which a change can be made: the accounts of the past, which no change touches, are those of the world itself. */
export function copyOf(w: World): World {
  const { pack, past, news, companies, ...rest } = w;
  const light = (c: Company): Company => {
    const { history, ...others } = c;
    return { ...structuredClone(others), history: [...history] };
  };
  return { ...structuredClone(rest), pack, past, news: [...news], companies: Object.fromEntries(Object.entries(companies).map(([id, c]) => [id, light(c)])) } as World;
}

/** The same for a world in which somebody is to die: who is remembered, which any other look leaves as it is, is of its own too. */
export function copyToDieIn(w: World): World {
  return Object.assign(copyOf(w), { past: Object.fromEntries(Object.entries(w.past).map(([id, past]) => [id, { ...past }])) });
}

/** What the player would owe on the shares they have come to have, by what everybody finds them worth. */
function putOff(before: World, after: World, playerId: Id): Cents {
  return (after.holdings[playerId] ?? []).reduce((sum, id) => {
    const c = after.companies[id]!, more = c.shares[playerId]! - (before.companies[id]?.shares[playerId] ?? 0);
    if (more <= 0) return sum;
    const cost = (after.player!.costBasis[id] ?? 0) - (before.player!.costBasis[id] ?? 0);
    return sum + taxOn(after, Math.max(0, mulDiv(publicWorth(after, c), more, c.sharesOutstanding).quotient - cost));
  }, 0);
}

/** All the tax that the player and those holdings have paid so far. */
const taxPaid = (w: World, ids: readonly Id[]): Cents => w.player!.taxPaidTotal + ids.reduce((sum, id) => sum + (w.companies[id]?.holding?.taxPaid ?? 0), 0);

/** What that change would come to today, for the player, once whoever must agree has. */
export function previewOf(w: World, playerId: Id, cmd: GroupChange): ChangePreview {
  const terms = cmd.c === 'askToJoin' ? joinTerms(w, playerId, cmd) : changeTerms(w, playerId, cmd);
  const asked = cmd.c === 'askToJoin' ? changeOfJoin(cmd) : cmd.c === 'foundHolding' ? null : changeOf(playerId, cmd);
  const day = asked === null ? null : dealDay(w, barOfChange(w, asked), w.day + w.pack.params.motionDays);
  if (terms.block !== null) return { block: terms.block, newShares: 0, cash: 0, fees: 0, topUp: null, dealDay: day, tax: 0, taxPutOff: 0, asks: [], after: null };
  const { change, newShares, cash } = terms;
  const after = copyOf(w);
  changeAtOnce(after, playerId, cmd.c === 'foundHolding' ? cmd : change!, newShares, cash);
  // Of those that go on: what a holding that ends has paid goes with it.
  const lasting = w.holdingIds.filter((id) => after.companies[id] !== undefined);
  const fees = cmd.c === 'foundHolding' ? w.pack.params.holding.foundingCost : 0, mine = after.player!.taxPaidTotal - w.player!.taxPaidTotal;
  return {
    block: null, newShares, fees, after, dealDay: day,
    topUp: cmd.c === 'dissolveHolding' && cash > 0 ? topUpOf(w, playerId, w.companies[cmd.holdingId]!) : null,
    cash: balance(after, playerId) - balance(w, playerId) + fees + mine,
    tax: taxPaid(after, lasting) - taxPaid(w, lasting),
    taxPutOff: putOff(w, after, playerId),
    asks: change === null ? [] : holdingsAsked(w, playerId, change).map((holdingId) => ({
      holdingId, rule: isWithWhoDecides(w, { companyId: holdingId, kind: 'reshape', proposerId: playerId, payload: { ...change, newShares, cash } }) ? 'both' : 'twoThirds',
    })),
  };
}
