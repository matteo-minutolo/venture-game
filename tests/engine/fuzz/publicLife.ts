/** The player shows themself or does not, sells their face and buys those of others, for more or less than is asked, for themself and for theirs; and now and then asks for what there is not. Nothing where there is no public life. */
import { facedBy, facesOf, offersFor } from '../../../src/engine/faces';
import { isPublic } from '../../../src/engine/publicLife';
import type { Command, Id, World } from '../../../src/engine/types';
import { companyFacesView, soughtView } from '../../../src/engine/views';

export function moves(w: World, run: (cmd: Command) => void, u: (...key: number[]) => number): void {
  if (w.passing !== null || !isPublic(w)) return;
  const me = w.playerId!, one = <T>(all: readonly T[], key: number): T | undefined => all[Math.floor(u(key) * all.length)];
  if (u(1121) < 0.02 || w.player!.publicLife.presence === 'reserved') run({ c: 'setProfile', presence: one(['reserved', 'normal', 'bold', 'bold'] as const, 1122)!, care: u(1123) < 0.5 ? 'self' : 'paid' });
  if (u(1124) < 0.1) {
    const offer = one(offersFor(w, me), 1125), companyId = u(1126) < 0.1 ? one(w.companyIds, 1127)! : offer?.c.id;
    if (companyId !== undefined) {
      const payM = offer?.payM ?? 50_00, post = { kind: 'face' as const, companyId };
      if (u(1128) < 0.5) run({ c: 'nameTerms', post, personId: me, payM: Math.round(payM * (1 + u(1129))), sharesPermille: 0 });
      const says = w.player!.talks?.find((talks) => talks.post.kind === 'face' && talks.post.companyId === companyId && talks.how === undefined)?.theirs.payM ?? payM;
      run(u(1130) < 0.1 ? { c: 'leaveTalks', post, personId: me } : { c: 'signFace', companyId, personId: me, feeM: says });
    }
  }
  const own = one(w.companyIds.filter((id) => w.companies[id]!.ceoId === me), 1131);
  if (own !== undefined && u(1132) < 0.2) {
    const own_ = companyFacesView(w, me, own)?.own ?? null;
    if (own_ !== null && u(1133) < 0.3) run({ c: 'signFace', companyId: own, personId: me, feeM: u(1134) < 0.2 ? own_.most + 1 : own_.most });
    const post = { kind: 'face' as const, companyId: own }, row = one(soughtView(w, me, { post, among: u(1135) < 0.4 ? 'known' : 'market', name: '', sort: 'ability', onlyComing: u(1136) < 0.8, offset: 0, limit: 20 }).rows, 1137);
    if (row !== undefined) {
      if (u(1138) < 0.5) run({ c: 'nameTerms', post, personId: row.person.id, payM: Math.floor(row.payM * (0.6 + 0.4 * u(1139))), sharesPermille: 0 });
      run({ c: 'signFace', companyId: own, personId: row.person.id, feeM: row.payM });
    }
  }
  const deals: [Id, Id][] = [...facedBy(w, me), ...(own === undefined ? [] : [w.companies[own]!])].flatMap((c) => facesOf(c).map(({ personId }): [Id, Id] => [c.id, personId]));
  const deal = one(deals, 1140);
  if (deal !== undefined && u(1141) < 0.03) run({ c: 'keepFace', companyId: deal[0], personId: deal[1], renews: u(1142) < 0.8 });
  if (deal !== undefined && u(1143) < 0.003) run({ c: 'leaveFace', companyId: deal[0], personId: deal[1] });
}
