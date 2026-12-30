import type { AskTerms, Command, Id, SoughtPost } from '../../../src/engine/types';
import type { BargainView, TalksShutView } from '../../../src/engine/viewTypes';

export type Says = 'yes' | 'halfway' | 'stays' | 'left';
export const NOTHING_SAID: BargainView = {
  first: { payM: 6_000_00, sharesPermille: 300 }, theirs: { payM: 6_000_00, sharesPermille: 300 }, mine: null, least: { payM: 4_800_00, sharesPermille: 240 }, most: { payM: 6_720_00, sharesPermille: 336 },
  likely: null, roundsLeft: 2, untilIso: null, block: null, why: { helps: ['others'], hinders: ['skill'] },
};
export const LEFT: TalksShutView = { post: { kind: 'ceo', companyId: 20 }, companyName: 'Alfa', person: { id: 602, name: 'Aldo Pini', fameStars: 1 }, untilIso: '2027-01-31' };

/** What the engine would answer about somebody who first asks `first`, and says `says` to what is named, in turn: read from the commands that have been given. */
export function tableIn(commands: readonly Command[], first: AskTerms, says: readonly Says[] = [], change: Partial<BargainView> = {}, payer: 'us' | 'them' = 'us') {
  const room = (part: number, round: (x: number) => number): AskTerms => ({ payM: round(first.payM * part), sharesPermille: round(first.sharesPermille * part) });
  const now = (personId?: Id): BargainView => {
    let theirs = first, mine: AskTerms | null = null, rounds = 0, isOver = false, isPushed = false;
    for (const cmd of commands) {
      if (cmd.c !== 'nameTerms' || (personId !== undefined && cmd.personId !== personId)) continue;
      mine = { payM: cmd.payM, sharesPermille: cmd.sharesPermille };
      const said = says[rounds++];
      if (said === 'yes') theirs = mine;
      if (said === 'halfway') theirs = { payM: (theirs.payM + mine.payM) / 2, sharesPermille: Math.ceil((theirs.sharesPermille + mine.sharesPermille) / 2) };
      isOver = said === 'left';
      isPushed ||= said === 'halfway' || said === 'stays';
    }
    return {
      ...NOTHING_SAID, first, theirs, mine, least: room(0.8, Math.ceil), most: room(1.12, Math.floor), roundsLeft: isOver ? 0 : 2 - rounds, untilIso: mine === null ? null : '2027-01-31',
      block: isOver ? 'talksShut' : rounds >= 2 ? 'talksSpent' : null, ...(isPushed && !isOver && { isPushed: true as const }), ...change,
    };
  };
  return {
    now,
    bargain: ([, personId, terms]: unknown[]): BargainView => {
      const view = now(personId as Id), named = terms as AskTerms | null;
      const isLess = named !== null && (payer === 'them' ? named.payM > view.theirs.payM : named.payM < view.theirs.payM || named.sharesPermille < view.theirs.sharesPermille);
      const part = named === null ? 1 : (named.payM / (first.payM || 1) + named.sharesPermille / (first.sharesPermille || 1)) / (first.sharesPermille === 0 ? 1 : 2);
      return { ...view, likely: view.block !== null || !isLess || (payer === 'us' && part > 1) ? null : part > 0.96 ? 'likely' : part > 0.84 ? 'open' : 'risky' };
    },
    talksShut: (): TalksShutView[] => {
      const out = commands.find((cmd) => cmd.c === 'nameTerms');
      return out?.c === 'nameTerms' && now().block === 'talksShut' ? [{ ...LEFT, post: out.post as SoughtPost, companyName: out.post.kind === 'founding' ? null : 'Alfa', person: { ...LEFT.person, id: out.personId } }] : [];
    },
  };
}
