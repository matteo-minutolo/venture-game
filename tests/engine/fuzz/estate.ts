/** The player writes a will and tears it up, gives to relatives, makes pacts and leaves them, and tries to retire; and, when somebody has died, says as whom to go on. Now and then on terms that are not those. */
import { companiesOf } from '../../../src/engine/captable';
import { giftTerms } from '../../../src/engine/gifts';
import { relativesOf } from '../../../src/engine/kin';
import { balance } from '../../../src/engine/ledger';
import { retirementTerms } from '../../../src/engine/succession';
import type { Bequest, Command, Id, World } from '../../../src/engine/types';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  const pick = <T>(all: readonly T[], key: number): T | undefined => all[Math.floor(u(key) * all.length)];
  if (w.passing !== null) {
    // Sometimes nobody says, and the next day begins with the first.
    if (u(961) < 0.6) run({ c: 'chooseHeir', personId: u(962) < 0.1 ? w.passing.deadId : pick(w.passing.playable, 963)! });
    return;
  }
  if (u(964) >= 0.08) return;
  const me = w.playerId!;
  const some = (most: number, key: number) => Math.max(1, Math.floor(most * u(key)));
  const near = relativesOf(w, me, 3).filter((id) => w.persons[id]?.deathDay === null);
  const mine = companiesOf(w, me);
  /** To two of them at most, one of whom may be nobody's relative; and at times it does not come to the whole. */
  const parts = (key: number): Bequest[] => {
    const [a, b] = [pick(near, key), u(key + 1) < 0.1 ? w.companies[w.companyIds[0]!]!.ceoId : pick(near, key + 2)];
    if (a === undefined) return [];
    const first = b === undefined || b === a ? 1000 : some(999, key + 3);
    return [[a, first], ...(b === undefined || b === a ? [] : [[b, u(key + 4) < 0.05 ? 1 : 1000 - first] as Bequest])];
  };
  const [given, agreed] = [pick(mine, 965), pick(mine, 966)];
  if (u(967) < 0.4) run({ c: 'writeWill', will: { heirId: pick(near, 968) ?? null, shares: given === undefined ? {} : { [given]: parts(970) }, cash: parts(980), rest: u(990) < 0.5 ? [] : parts(991) } });
  if (u(998) < 0.05) run({ c: 'writeWill', will: null });
  const to = pick(near, 999);
  const give = (companyId: Id | null, amount: number) => run({ c: 'give', to: to!, companyId, amount, tax: u(1008) < 0.1 ? 0 : giftTerms(w, me, to!, companyId, amount).tax });
  if (to !== undefined && u(1000) < 0.4) give(null, some(Math.max(1, balance(w, me) / 20), 1001));
  if (to !== undefined && given !== undefined && u(1002) < 0.4) give(given, some(w.companies[given]!.shares[me]! / 4, 1003));
  const due = w.taxDue.find(({ personId }) => personId === me);
  if (due !== undefined && u(1009) < 0.2) run({ c: 'payTaxDue', fromId: due.fromId });
  if (agreed !== undefined && u(1004) < 0.5) run({ c: 'offerPact', companyId: agreed, memberIds: near.filter((id: Id) => (w.companies[agreed]!.shares[id] ?? 0) > 0) });
  for (const key in w.pacts) if (u(1005, Number(key)) < 0.05) run({ c: 'leavePact', pactId: Number(key) });
  if (to !== undefined && u(1006) < 0.05) {
    const terms = retirementTerms(w);
    run({ c: 'retire', heirId: u(1008) < 0.7 ? terms?.heirs[0] ?? to : to, tax: u(1009) < 0.9 ? terms?.tax ?? 0 : 1 });
  }
  if (u(1007) < 0.05) run({ c: 'recogniseHeirs', names: [{ firstName: 'Ada', sex: 'f' }, { firstName: 'Elio', sex: 'm' }] });
}
