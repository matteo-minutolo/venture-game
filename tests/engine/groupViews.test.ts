/** What the pages of a group are told: the same as the engine says, of every company, and no more than anybody may read. */
import { describe, expect, it } from 'vitest';
import { blocOf, decidedBy, voiceOf } from '../../src/engine/blocs';
import { companiesOf, issueShares } from '../../src/engine/captable';
import { isHoldingId } from '../../src/engine/holdingIds';
import { moneyPart } from '../../src/engine/holdings';
import { estimate } from '../../src/engine/knowledge';
import { payDividend } from '../../src/engine/lifecycle';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { WORLD } from '../../src/engine/types';
import type { Command, Id } from '../../src/engine/types';
import { actingView, companyView, dealsView, groupPreviewView, groupsView, groupView, holdingTermsView, viaView } from '../../src/engine/views';
import type { GroupView } from '../../src/engine/viewTypes';
import { addGroups, mkCompany, mkEarning, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const grouped = () => {
  const w = withPlayer('medium', { world: smallWorld(5, 0.1) });
  return { w, me: w.playerId!, groups: addGroups(w) };
};
/** What there is of a group but for the figures: who has how much of whom. */
const shapeOf = (views: readonly GroupView[]) => views.flatMap(({ nodes, links }) => [...nodes.map(({ id, level, isMine }) => `${id} ${level} ${isMine}`), ...links.map(({ ownerId, companyId, shares }) => `${ownerId}>${companyId} ${shares}`)]).sort();

describe('the groups', () => {
  it('say of each company the votes, the money and who decides, as the engine does', () => {
    const { w, me, groups } = grouped();
    const views = groupsView(w, me);
    expect(views.map(({ voice }) => voice?.id === me)).toEqual([...views.map(({ voice }) => voice?.id === me)].sort((a, b) => Number(b) - Number(a)));
    expect(views[0]).toMatchObject({ rootId: groups.line[0], meId: me });
    expect(Math.max(...views[0]!.nodes.map(({ level }) => level))).toBe(5);
    let seen = 0;
    for (const holdingId of w.holdingIds) {
      const view = groupView(w, me, holdingId)!;
      expect(view.nodes[0]!.id).toBe(view.rootId);
      for (const node of view.nodes) {
        const c = w.companies[node.id]!;
        seen += 1;
        expect(node.mine).toBeCloseTo(moneyPart(w, me, node.id), 12);
        if (view.voice !== null) expect([node.votes, node.money]).toEqual([decidedBy(w, c, view.voice.id) / c.sharesOutstanding, moneyPart(w, view.voice.id, node.id)]);
        const [most] = Object.entries(blocOf(w, c)).filter(([id, n]) => Number(id) !== 0 && 2 * n > c.sharesOutstanding);
        const decides = isHoldingId(node.id) ? voiceOf(w, node.id) : most === undefined || isHoldingId(Number(most[0])) ? null : Number(most[0]);
        expect([node.decides?.id ?? null, node.isMine]).toEqual([decides, decides === me]);
        // Everybody who has shares of it is there: in the group, or beside it.
        const inside = view.links.filter(({ companyId }) => companyId === node.id).reduce((sum, { shares }) => sum + shares, 0);
        expect(inside + Math.round(node.others.reduce((sum, { part }) => sum + part, 0) * c.sharesOutstanding)).toBe(c.sharesOutstanding);
      }
      for (const { ownerId, companyId, shares, part } of view.links) expect([shares, part]).toEqual([w.companies[companyId]!.shares[ownerId], shares / w.companies[companyId]!.sharesOutstanding]);
    }
    expect(seen).toBeGreaterThan(60);
  });

  it('are none for who has no holding, and for who only watches', () => {
    const { w, me } = grouped();
    const alone = withPlayer('medium', { world: smallWorld(5, 0.05) });
    expect([groupsView(alone, alone.playerId!), viaView(alone, alone.playerId!), groupView(alone, alone.playerId!, alone.companyIds[0]!)]).toEqual([[], [], null]);
    expect([groupsView(w, WORLD), viaView(w, WORLD), holdingTermsView(w, WORLD), groupPreviewView(w, WORLD, { c: 'dissolveHolding', holdingId: w.holdingIds[0]! })]).toEqual([[], [], null, null]);
    // Whoever leads a holding with no share left has it among theirs only if its holders have voted them in: what one has says nothing of what one decides.
    const h = mkHolding(w, { ceoId: me, holders: [1, 2, 3].map((): [Id, number] => [mkPerson(w).id, 100]) });
    expect([groupsView(w, me).some(({ rootId }) => rootId === h.id), companyView(w, me, h.id).holding!.isHeadless]).toEqual([false, true]);
    h.holding.votedIn = me;
    expect(groupsView(w, me).find(({ rootId }) => rootId === h.id)).toMatchObject({ voice: { id: me }, nodes: [{ mine: 0, isMine: true, votes: 0 }] });
  });

  it('say how much of a euro paid out comes to the player, to the cent of what is really paid', () => {
    const w = withPlayer('large'), me = w.playerId!;
    const { id } = mkCompany(w, { stage: 'mature' });
    issueShares(w, id, mkPerson(w).id, 1_000_000);
    const low = mkHolding(w, { ceoId: me, holders: [[me, 300_000], [mkPerson(w).id, 200_000]], owns: [[id, 0.7]] });
    const top = mkHolding(w, { ceoId: me, holders: [[me, 1_000_000]] });
    w.companies[low.id]!.shares = { [top.id]: 300_000, ...Object.fromEntries(Object.entries(low.shares).filter(([key]) => Number(key) !== me)) };
    w.holdings[top.id] = [low.id];
    w.holdings[me] = w.holdings[me]!.filter((one) => one !== low.id);
    const said = groupView(w, me, id)!.nodes.find((node) => node.id === id)!.arrives;
    transfer(w, WORLD, id, 1_000_000_000_00, 'seed');
    const before = balance(w, me);
    payDividend(w, id, 1_000_000_000_00);
    for (const one of [low.id, top.id]) payDividend(w, one, balance(w, one));
    expect((balance(w, me) - before) / 1_000_000_000_00).toBeCloseTo(said, 4);
    expect(said).toBeCloseTo(0.7 * 0.6 * 0.988 ** 2 * 0.74, 12);
    expect(groupView(w, me, id)!.nodes.find((node) => node.id === id)!.dividendY).toBe(1_000_000_000_00);
  });

  it('tell of others what anybody can tell: the public range, and nothing of their accounts', () => {
    const { w, me, groups } = grouped();
    const view = groupView(w, me, groups.all.find((id) => voiceOf(w, id) !== me && moneyPart(w, me, id) === 0)!)!;
    const outside = view.nodes.filter(({ id, isHolding }) => !isHolding && !w.companies[id]!.listed && (w.companies[id]!.shares[me] ?? 0) === 0);
    expect(outside.length).toBeGreaterThan(0);
    for (const { id, value, cash, dividendY } of outside) {
      expect([value, cash, dividendY]).toEqual([estimate(w, WORLD, w.companies[id]!, 'valuation'), estimate(w, WORLD, w.companies[id]!, 'cash'), null]);
    }
    const page = companyView(w, me, view.rootId).holding!;
    expect([page.costY, page.paidIn, page.taxPaid, page.lastPaidOutIso, page.buyout, page.worthToMe]).toEqual([null, null, null, null, null, null]);
    expect(page.owned.every(({ cost }) => cost === null)).toBe(true);
    expect(new Set(Object.values(page.deeds))).toContain('notInCharge');
  });
});

describe('the page of a company', () => {
  it('says who has it, up to who is at the top', () => {
    const { w, me } = grouped();
    let through = 0;
    for (const id of [...w.companyIds, ...w.holdingIds]) {
      const { owners = [] } = companyView(w, me, id), under = Object.keys(w.companies[id]!.shares).map(Number).some(isHoldingId);
      expect(owners.length > 0, String(id)).toBe(under);
      for (const { path, part } of owners) {
        expect(path[0]!.kind).not.toBe('company');
        expect(path.slice(1).every(({ kind }) => kind === 'company') && path.length > 1).toBe(true);
        expect(part).toBeGreaterThan(0);
        through += 1;
      }
      // The ways of the player, and what they have themself, are all that is theirs.
      const mine = owners.filter(({ path }) => path[0]!.id === me).reduce((sum, { part }) => sum + part, 0);
      expect(mine + (w.companies[id]!.shares[me] ?? 0) / w.companies[id]!.sharesOutstanding).toBeCloseTo(moneyPart(w, me, id), 9);
    }
    expect(through).toBeGreaterThan(30);
  });

  it('gives a holding its own page, and none to a company that works', () => {
    const { w, me, groups } = grouped();
    const top = companyView(w, me, groups.line[0]!);
    expect(top.holding).toMatchObject({ isMine: true, isAlone: true, blockedSinceIso: null, deeds: { contribute: null, dissolve: null, branch: 'nobodyElse' } });
    expect(top.holding!.owned.map(({ companyId }) => companyId).sort()).toEqual([...companiesOf(w, groups.line[0]!)].sort());
    expect(companyView(w, me, groups.line[1]!).holding).toMatchObject({ isMine: true, isAlone: false });
    expect(companyView(w, me, w.companyIds[0]!).holding).toBeUndefined();
  });
});

describe('acting through a holding', () => {
  it('offers those the player decides for, the highest first, and says from how much the others must agree', () => {
    const { w, me, groups } = grouped();
    const via = viaView(w, me);
    expect(via.slice(0, 1)).toEqual([{ holdingId: groups.line[0], name: w.companies[groups.line[0]!]!.name, cash: balance(w, groups.line[0]!), boardFrom: null }]);
    expect(new Set(via.map(({ holdingId }) => holdingId))).toEqual(new Set(w.holdingIds.filter((id) => voiceOf(w, id) === me)));
    expect(via.find(({ holdingId }) => holdingId === groups.line[4])!.boardFrom).toBeGreaterThan(0);
  });

  it('gives the cash, the shares and what they cost of the holding, and keeps apart what is under way for each', () => {
    const { w, me, groups } = grouped();
    const [top] = groups.line as [Id];
    const c = mkEarning(w, 1_000_000_00), seller = mkPerson(w).id;
    issueShares(w, c.id, seller, 10_000);
    const before = actingView(w, me, c.id, top)!;
    expect(before).toMatchObject({ via: { holdingId: top }, block: null, position: { cash: balance(w, top), shares: 0, cost: 0, offers: [], sellers: [{ holderId: seller }] } });
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 10, pricePerShare: 100, via: top })).toEqual({ ok: true });
    expect([actingView(w, me, c.id, top)!.position.offers.length, companyView(w, me, c.id).position!.offers.length]).toEqual([1, 0]);
    expect(dealsView(w, me).myOffers.at(-1)).toMatchObject({ companyId: c.id, via: { id: top } });
    expect(actingView(w, me, c.id, groups.halved)).toBeNull();
  });
});

describe('before a change', () => {
  it('shows just what then happens', () => {
    const { w, me } = grouped();
    const pick = <T>(all: readonly T[], n: number, salt: number): T => all[Math.floor(hash01(9, n, salt) * all.length)]!;
    transfer(w, WORLD, me, 100_000_000_00, 'seed');
    for (const name of ['Uno', 'Due', 'Tre']) expect(applyCommand(w, { c: 'foundHolding', name, capital: 40_000_00, shares: [], logo: null }).ok).toBe(true);
    let done = 0, refused = 0;
    for (let n = 0; n < 160 && done < 40; n++) {
      const mine = viaView(w, me).filter(({ boardFrom }) => boardFrom === null).map(({ holdingId }) => holdingId);
      if (mine.length === 0) break;
      const holdingId = pick(mine, n, 1), inside = companiesOf(w, holdingId), own = companiesOf(w, me);
      const cmd: Command = [
        (): Command => ({ c: 'handUp', holdingId, companyId: pick(inside.length > 0 ? inside : own, n, 2), shares: 1 + Math.floor(hash01(9, n, 3) * 500) }),
        (): Command => { const companyId = pick(own, n, 2); return { c: 'contribute', holdingId, companyId, shares: Math.max(1, Math.floor(w.companies[companyId]!.shares[me]! * hash01(9, n, 3))), newShares: 0 }; },
        (): Command => ({ c: 'mergeHoldings', fromId: pick(mine, n, 2), intoId: holdingId }),
        (): Command => ({ c: 'foundHolding', name: `Prova ${n}`, capital: 40_000_00, shares: [], logo: null }),
        (): Command => ({ c: 'dissolveHolding', holdingId }),
      ][Math.min(4, Math.floor(hash01(9, n, 4) * 4.3))]!();
      const before = shapeOf(groupsView(w, me)), preview = groupPreviewView(w, me, cmd)!;
      expect(shapeOf(groupsView(w, me))).toEqual(before);
      const result = applyCommand(w, cmd.c === 'contribute' ? { ...cmd, newShares: preview.newShares ?? 0 } : cmd);
      expect(result.ok ? null : result.error, JSON.stringify(cmd)).toBe(preview.refusal);
      if (!result.ok) { refused += 1; expect(preview.after).toBeNull(); continue; }
      if (preview.asks.length > 0) continue;
      done += 1;
      expect(shapeOf(groupsView(w, me)), JSON.stringify(cmd)).toEqual(shapeOf(preview.after!));
    }
    expect([done >= 20, refused > 0]).toEqual([true, true]);
  }, 60_000);

  it('says of each company what may go in a holding, and of the others why not', () => {
    const { w, me } = grouped();
    const terms = holdingTermsView(w, me)!;
    expect(terms.companies.map(({ companyId }) => companyId).sort()).toEqual([...companiesOf(w, me)].sort());
    const may = terms.companies.filter(({ block }) => block === null);
    expect(may.length).toBeGreaterThan(0);
    for (const { companyId, shares } of terms.companies.slice(0, 12)) {
      const preview = groupPreviewView(w, me, { c: 'foundHolding', name: `Una ${companyId}`, capital: terms.leastCapital + terms.perCompanyY, shares: [[companyId, shares]], logo: null })!;
      expect(preview.refusal).toBe(terms.cash < terms.cost + terms.leastCapital + terms.perCompanyY ? 'insufficientCash' : terms.companies.find((one) => one.companyId === companyId)!.block);
    }
  });
});
