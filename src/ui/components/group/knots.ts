/** What is said of each company of a group, on the map, in the list and beside them. */
import type { Cents, Estimate, Id } from '../../../engine/types';
import type { GroupNode, GroupView } from '../../../engine/viewTypes';
import { fmtDate, fmtPct, fmtShortMoney } from '../../../i18n/format';
import { groupPage as t } from '../../../i18n/groupPage';
import { fill, it } from '../../../i18n/it';

export type Lens = keyof typeof t.head;
export const LENSES = Object.keys(t.head) as Lens[];

export const middleOf = ({ low, high }: Estimate): Cents => Math.round((low + high) / 2);
/** A part in whole hundredths where that says it, and never a whole that is not one. */
export const partText = (part: number): string => {
  const n = part * 100;
  if (n > 0 && n < 1) return fmtPct(part);
  return `${n > 99 && n < 99.9999 ? 99 : Math.round(n)}%`;
};
/** An amount that is only about right, in a sentence. */
export const aboutMoney = (c: Cents): string => `${it.format.currency}\u00a0${fmtShortMoney(c)}`;
/** One figure for a range: «≈ 4,3 mln». Its ends are on the page of the company. */
export const shortOf = (e: Estimate | null): string => (e === null ? t.unknown : `${e.exact ? '' : '≈ '}${fmtShortMoney(middleOf(e))}`);

export const figureOf = (node: GroupNode, lens: Lens): string => {
  switch (lens) {
    case 'mine': return node.mine === 0 ? t.unknown : partText(node.mine);
    case 'value': return shortOf(node.value);
    case 'cash': return shortOf(node.cash);
    case 'dividend': return node.dividendY === null ? t.unknown : fmtShortMoney(node.dividendY);
  }
};

/** Who decides: the look of its seal, and in words. `stuck`: it, or whoever has it, has holders that disagree. */
export type Rule = 'mine' | 'other' | 'nobody' | 'stuck';
export const ruleOf = (node: GroupNode, stuck: ReadonlySet<Id>): Rule => (node.isMine ? 'mine' : stuck.has(node.id) ? 'stuck' : node.decides !== null ? 'other' : 'nobody');
export const ruleText = (node: GroupNode, rule: Rule): string => fill(t.decides[rule], { name: node.decides?.name ?? '' });

/** The ones on which nobody decides because holders disagree, there or above. */
export function stuckIn({ nodes, links }: Pick<GroupView, 'nodes' | 'links'>): Set<Id> {
  const stuck = new Set(nodes.filter(({ blockedSinceIso }) => blockedSinceIso !== null).map(({ id }) => id));
  const free = new Set(nodes.filter(({ decides }) => decides !== null).map(({ id }) => id));
  for (const one of stuck) for (const { ownerId, companyId } of links) if (ownerId === one && !free.has(companyId)) stuck.add(companyId);
  return stuck;
}

/** Who decides and with how many votes, for whoever looks at one. */
export function rulerText(node: GroupNode, rule: Rule): string {
  const k = t.knot, votes = partText(node.votes), all = node.votes > 0.9999;
  if (rule === 'mine') return all ? k.votesAll : fill(k.votesOf, { votes });
  if (rule === 'other') return fill(all ? k.otherAll : k.other, { name: node.decides!.name, votes });
  if (node.blockedSinceIso !== null) return fill(k.stuck, { date: fmtDate(node.blockedSinceIso) });
  return rule === 'stuck' ? k.stuckAbove : k.nobody;
}

/** Everything in one sentence, for who does not see the map. */
export const spokenOf = (node: GroupNode, rule: Rule): string => [
  node.isHolding ? `${node.name}, ${t.holdingMark}` : node.name, ruleText(node, rule), node.mine === 0 ? t.noneOfYours : fill(t.yours, { part: partText(node.mine) }), `${t.head.value} ${shortOf(node.value)}`,
  ...(node.cash === null ? [] : [`${t.head.cash} ${shortOf(node.cash)}`]),
].join(', ');

/** The ways by which a company is somebody's, from who is at the top down: the longest first are those one forgets. */
export function waysTo({ nodes, links }: Pick<GroupView, 'nodes' | 'links'>, id: Id, most = 4): { node: GroupNode; part: number }[][] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const up = (one: Id, below: { node: GroupNode; part: number }[], seen: readonly Id[]): { node: GroupNode; part: number }[][] => {
    const over = links.filter(({ companyId }) => companyId === one && !seen.includes(one));
    if (over.length === 0) return [[{ node: byId.get(one)!, part: 1 }, ...below]];
    return over.flatMap(({ ownerId, part }) => up(ownerId, [{ node: byId.get(one)!, part }, ...below], [...seen, one]));
  };
  return byId.has(id) ? up(id, [], []).slice(0, most) : [];
}
