/** The player founds holdings, moves companies between them, joins and dissolves them; and does with one whatever may be done with any company. Now and then on terms that are not those. */
import { isTheirs } from '../../../src/engine/blocs';
import { balance } from '../../../src/engine/ledger';
import { companiesOf, holdersOf } from '../../../src/engine/captable';
import { leastCapital, termsOf } from '../../../src/engine/reshape';
import { PUBLIC } from '../../../src/engine/types';
import type { Command, Id, ProposableKind, World } from '../../../src/engine/types';

const KINDS: readonly ProposableKind[] = ['replaceCeo', 'dividend', 'seekSale', 'appointIndependent', 'liquidation'];

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if (u(901) >= 0.25) return;
  const pick = <T>(all: readonly T[], key: number): T | undefined => all[Math.floor(u(key) * all.length)];
  const some = (most: number, key: number) => Math.max(1, Math.floor(most * u(key)));
  const me = w.playerId!;
  const mine = companiesOf(w, me);
  // More often one for which they decide, where more can be done.
  const theirs = w.holdingIds.filter((id) => isTheirs(w, me, id));
  const holdingId = u(958) < 0.6 && theirs.length > 0 ? pick(theirs, 902) : pick(w.holdingIds, 902);
  if (u(903) < 0.1 && w.holdingIds.length < 25) {
    const shares = mine.filter((id) => u(id, 904) < 0.3).map((id): [Id, number] => [id, some(w.companies[id]!.shares[me]!, 905)]);
    run({ c: 'foundHolding', name: `Gruppo ${w.day}`, capital: u(954) < 0.2 ? some(Math.max(1, balance(w, me) / 20), 906) : leastCapital(w, shares.length), shares, logo: null });
  }
  if (holdingId === undefined) return;
  const c = w.companies[holdingId]!;
  const owned = companiesOf(w, holdingId);
  const via = u(907) < 0.5 ? { via: pick(u(959) < 0.7 && theirs.length > 0 ? theirs : w.holdingIds, 908)! } : {};
  const seller = pick(holdersOf(w, holdingId).filter((one) => one.holderId !== me && one.holderId !== PUBLIC), 924);
  const given = pick([...mine, ...owned], 909), under = pick(owned, 910);
  // As the screens do, on the terms of the day; and now and then on others.
  const terms = (companyId: Id, shares: number, key: number, giverId: Id) => (u(key) < 0.8 ? termsOf(w, holdingId, companyId, shares, giverId) : some(c.sharesOutstanding, key + 1));
  const bring = given === undefined ? 0 : some(w.companies[given]!.sharesOutstanding / 2, 911);
  if (given !== undefined) run({ c: 'contribute', holdingId, companyId: given, shares: bring, newShares: terms(given, bring, 955, via.via ?? me), ...via });
  if (under !== undefined && u(913) < 0.3) run({ c: 'handUp', holdingId, companyId: under, shares: some(w.companies[under]!.shares[holdingId]!, 914) });
  if (under !== undefined && u(915) < 0.2) run({ c: 'takeBranch', holdingId, subId: under, shares: some(c.sharesOutstanding / 3, 916) });
  if (u(917) < 0.1) run({ c: 'mergeHoldings', fromId: holdingId, intoId: pick(theirs.length > 1 ? theirs : w.holdingIds, 918)! });
  if (u(919) < 0.03) run({ c: 'dissolveHolding', holdingId, ...(u(960) < 0.5 && { topUp: 1_000_000_000_00 }) });
  if (u(920) < 0.3) run({ c: 'offerBuyout', holdingId, pricePerShare: some(200_00, 921) });
  if (given !== undefined && seller !== undefined && u(951) < 0.3) {
    const asked = pick(holdersOf(w, given).filter((one) => one.holderId !== me && one.holderId !== PUBLIC), 957);
    const shares = some(asked?.shares ?? 100, 952);
    if (w.companies[given] !== undefined && w.companies[holdingId] !== undefined) run({ c: 'askToJoin', holdingId, personId: asked?.holderId ?? seller.holderId, companyId: given, shares, newShares: terms(given, shares, 953, asked?.holderId ?? seller.holderId) });
  }
  if (u(922) < 0.5) run({ c: 'answerBuyout', holdingId, how: u(923) < 0.5 ? 'buy' : 'sell' });
  // What may be done with any company, with one of these: its shares, its votes, its posts.
  const held = c.shares[me] ?? 0;
  if (c.listed) run({ c: 'tradeListed', companyId: holdingId, side: u(925) < 0.6 || held === 0 ? 'buy' : 'sell', shares: some(c.sharesOutstanding / 200, 926), ...via });
  else if (seller !== undefined && u(927) < 0.3) run({ c: 'offerBuyPrivate', companyId: holdingId, sellerId: seller.holderId, shares: some(seller.shares, 928), pricePerShare: some(500_00, 929), ...via });
  if (held > 0 && u(930) < 0.2) run({ c: 'listForSale', companyId: holdingId, shares: some(held, 931), pricePerShare: some(100_00, 932), ...via });
  if (u(933) < 0.3) run({ c: 'proposeMotion', companyId: holdingId, kind: pick(KINDS, 934)!, ...via });
  if (u(935) < 0.2) run({ c: 'askDividend', companyId: holdingId, payout: u(936) });
  if (u(937) < 0.2) run({ c: 'askRound', companyId: holdingId, targetAmount: some(1_000_000_00, 938), pricePerShare: some(100_00, 939) });
  if (u(940) < 0.1) run({ c: 'setCourse', companyId: holdingId, course: 'growth' });
  if (u(949) < 0.1) run({ c: 'proposeCourse', companyId: holdingId, course: 'growth' });
  if (u(950) < 0.1) run({ c: 'hireExec', companyId: holdingId, area: 'finance', personId: c.ceoId });
  if (u(941) < 0.1) run({ c: 'applyFor', post: { companyId: holdingId, kind: 'ceo', area: null } });
  if (u(942) < 0.05) run({ c: 'resign', post: { companyId: holdingId, kind: 'ceo', area: null } });
  if (u(943) < 0.1) run({ c: 'standForChair', companyId: holdingId });
  if (u(944) < 0.1) run({ c: 'setLogo', companyId: holdingId, logo: null });
  if (u(945) < 0.1) run({ c: 'addOwnMoney', companyId: holdingId, amount: some(10_000_00, 946) });
  if (u(947) < 0.1) run({ c: 'closeCompany', companyId: holdingId });
  const at = c.lastRoundId === null ? undefined : w.rounds[c.lastRoundId];
  if (at !== undefined) run({ c: 'subscribeRound', roundId: at.id, amount: some(Math.max(1, balance(w, me) / 50), 948), ...via });
}
