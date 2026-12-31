/**
 * Players who show themselves to everybody: who lives of those who follow them; who found or lead companies and are known for it; who pays the best known to be in the advertising of their companies, or has these pay themself, or a
 * relative; who bargains on all of it; who goes round asking every month; who does it with a friend; who closes the company they have been paid by. Like everyone in this folder they read views and send commands, nothing else.
 * Public life is off in the pack until the last task of its layer: `open` switches it on for a game.
 */
import { careerView, characterView, companyFacesView, companyView, decisionsView, headerView, portfolioView, publicLifeView, soughtView } from '../../src/engine';
import type { Cents, Id, World } from '../../src/engine';
import { note, setTie } from '../../src/engine/bonds';
import { syncBoard } from '../../src/engine/board';
import { holdersOf, transferShares } from '../../src/engine/captable';
import { meet } from '../../src/engine/careers';
import { offersFor } from '../../src/engine/faces';
import { beginPopularity, popularityWith } from '../../src/engine/publicLife';
import { onPlayerPurchase } from '../../src/engine/playerBooks';
import { trueValuation } from '../../src/engine/valuation';
import type { FaceOfferView, SoughtView } from '../../src/engine/viewTypes';
import { comeToTerms } from './bargainPlay';
import type { Bargains } from './bargainPlay';
import { center, middle, voteAll } from './board';
import type { FounderRule, Tell } from './founders';
import { done } from './work';

/** With public life in it, for who is played and for everybody else, from the first day. */
export const open = (w: World): void => { w.pack.params.publicLife.reach = 'world'; beginPopularity(w); };

type Life = (w: World, me: Id, week: number) => void;
/** Another life, and besides it that: first of all, for what waits for an answer is otherwise answered with the rest. */
export const besides = (life: FounderRule, act: (tell: Tell) => Life): FounderRule => (tell) => (seed, startCash) => {
  const [live, more] = [life(tell)(seed, startCash), act(tell)];
  return (w, me, week) => {
    if (!headerView(w, me).gameOver) more(w, me, week);
    live(w, me, week);
  };
};
const MONTH = 4, QUARTER = 13, YEAR = 52;

// ---- The profile

/** The part of what they have in hand that may go in a year for whoever sees to the profile. */
const FOR_CARE = 0.02;
/** Shows themself so much; somebody paid sees to it as soon as it is little money, unless they always do it themself. */
function show(w: World, me: Id, tell: Tell, { much = 'bold', themself }: Shown = {}): void {
  const { presence, care, choices, changesIso } = publicLifeView(w, me)!, { costM } = choices.find((one) => one.presence === much)!;
  const wanted = themself !== true && 12 * costM <= FOR_CARE * Math.max(0, headerView(w, me).cash) ? 'paid' : 'self';
  if (presence === much && care === wanted) return;
  if ((presence === much || changesIso === null) && done(w, { c: 'setProfile', presence: much, care: wanted })) tell.done('profiles chosen');
}
export interface Shown { much?: 'normal' | 'bold'; themself?: true }

// ---- Who is paid

/** What they do with whoever would pay them. */
export interface Paid extends Shown {
  /** Every so many weeks they propose themself; never, if left out. */
  asksEvery?: number;
  bargains?: Bargains;
  /** Lets every offer go by. */
  passes?: true;
  /** Of the companies that would listen, the only ones they want; all, if left out. */
  only?: (w: World, me: Id) => ReadonlySet<Id>;
}

/** Signs at what is offered, or at what they come to. */
function sign(w: World, me: Id, { companyId, payM }: FaceOfferView, bargains: Bargains | undefined, tell: Tell): boolean {
  const terms = bargains === undefined ? { payM } : comeToTerms(w, me, { kind: 'face', companyId }, me, { payM, sharesPermille: 0 }, bargains, tell);
  if (terms === null || !done(w, { c: 'signFace', companyId, personId: me, feeM: terms.payM })) return false;
  if (bargains !== undefined) tell.done('agreements reached');
  tell.done('contracts of theirs');
  return true;
}

/** Under this name are written the thousands it has brought, year after year. */
export const EARNED = 'thousands earned each year', FOLLOWERS = 'followers at the end of each year';
/** Every week: what is offered, and once in a while whoever would listen, the most that is paid first; and those contracts go on that they may. Says each year how many thousands it has brought. */
export function lendsFace({ asksEvery, bargains, passes, only, ...shown }: Paid): (tell: Tell) => Life {
  return (tell) => {
    let had = 0;
    return (w, me, week) => {
      show(w, me, tell, shown);
      for (const { id, theme, offer, options } of decisionsView(w, me).life) {
        if (theme !== 'public' || offer === undefined) continue;
        tell.done('offers had');
        // The options of an offer: to let it go, to talk about it, and to sign.
        const option = passes === true || (only !== undefined && !only(w, me).has(offer.companyId)) ? 0 : bargains !== undefined ? 1 : 2;
        if (options.some((one) => one.option === option && one.block === null) && done(w, { c: 'answerLife', cardId: id, option }) && option === 2) tell.done('contracts of theirs');
      }
      if (passes !== true) {
        for (const offer of publicLifeView(w, me)!.offers) sign(w, me, offer, bargains, tell);
        if (asksEvery !== undefined && week % asksEvery === 0) {
          const wanted = only?.(w, me);
          // Who listens changes with each that is signed; one with whom nothing was agreed listens no more.
          for (let i = 0; i < 5; i++) {
            const one = publicLifeView(w, me)!.listening.find(({ companyId }) => wanted === undefined || wanted.has(companyId));
            if (one === undefined) break;
            tell.done('proposed themself');
            if (!sign(w, me, one, bargains, tell) && bargains === undefined) break;
          }
        }
        for (const { companyId, renews } of publicLifeView(w, me)!.deals) if (!renews) done(w, { c: 'keepFace', companyId, personId: me, renews: true });
      }
      if (week % YEAR !== YEAR - 1) return;
      const { earned, followers } = publicLifeView(w, me)!;
      tell.of(FOLLOWERS, followers);
      tell.of(EARNED, Math.round((earned - had) / 100_000));
      had = earned;
    };
  };
}

/** Followed by so many, for as long as the game lasts: what one does with it is what is tried, and not how one comes to it. */
export const followedBy = (followers: number) => (w: World, me: Id): void => {
  const { publicLife } = w.pack.params;
  Object.assign(publicLife.pace, { growY: 0, fadeY: 0, popularityY: 0 });
  w.player!.publicLife.followers = followers;
  w.persons[me]!.repPublic = popularityWith(publicLife, followers);
};

// ---- Who pays

/** Every company they lead that sells something. */
const ledBy = (w: World, me: Id): Id[] => careerView(w, me)!.posts.filter(({ kind, companyId }) => kind === 'ceo' && w.companies[companyId]?.holding === undefined).map(({ companyId }) => companyId);

/** `best`: whoever brings most, at any price; `sensibly`: whoever leaves most to the company, by what its pages tell, once they are paid, if anybody does. */
export type Picks = 'best' | 'sensibly';
/** What of its sales is left to a company, as a rule, once it has paid for them; and for how many years customers stay who have come for a face that goes on. */
const LEFT = 0.2, STAY = 3;
function pickFace(w: World, me: Id, companyId: Id, how: Picks): SoughtView | undefined {
  const all = (['known', 'market'] as const).flatMap((among) => soughtView(w, me, { post: { kind: 'face', companyId }, among, name: '', sort: 'ability', onlyComing: true, offset: 0, limit: 40 }).rows).filter(({ face }) => face !== undefined);
  const brings = ({ face }: SoughtView) => center(face!.more), sales = Math.max(0, middle(companyView(w, me, companyId).row?.revenueY ?? { low: 0, high: 0, exact: true }));
  if (how === 'best') return all.sort((a, b) => brings(b) - brings(a) || a.payM - b.payM)[0];
  const leaves = (one: SoughtView) => STAY * LEFT * sales * brings(one) - 12 * one.payM;
  return all.filter((one) => leaves(one) > 0).sort((a, b) => leaves(b) - leaves(a))[0];
}

export interface Pays { picks: Picks; bargains?: Bargains; /** They put in what the faces cost, where the company is theirs to add to. */ own?: true }
/** Once a month, for every company they lead: as many faces as there may be, and others when their year is over. */
export function paysFaces({ picks, bargains }: Pays): (tell: Tell) => Life {
  return (tell) => (w, me, week) => {
    if (week % MONTH !== 1) return;
    for (const companyId of ledBy(w, me)) {
      for (let view = companyFacesView(w, me, companyId); view !== null && view.sells !== 'little' && view.block === null; view = companyFacesView(w, me, companyId)) {
        const one = pickFace(w, me, companyId, picks);
        if (one === undefined) break;
        const post = { kind: 'face', companyId } as const, terms = bargains === undefined ? one : comeToTerms(w, me, post, one.person.id, { payM: one.payM, sharesPermille: 0 }, bargains, tell);
        if (terms === null) continue;
        if (!done(w, { c: 'signFace', companyId, personId: one.person.id, feeM: terms.payM })) break;
        if (bargains !== undefined) tell.done('agreements reached');
        tell.done('faces paid');
        if (view.deals.length === 2) tell.done('companies with three faces');
      }
    }
  };
}

/** Their own face in every company they lead, for nothing, or at the most they may ask, if the others let them. */
export function ownFace(what: { paid: boolean }): (tell: Tell) => Life {
  return (tell) => (w, me, week) => {
    show(w, me, tell);
    if (week % MONTH !== 0) return;
    for (const companyId of ledBy(w, me)) {
      const view = companyFacesView(w, me, companyId);
      for (const { person, renews } of view?.deals ?? []) if (person.id === me && !renews) done(w, { c: 'keepFace', companyId, personId: me, renews: true });
      if (view === null || view.own === null || view.sells === 'little') continue;
      const feeM = what.paid ? view.own.most : 0;
      if (what.paid && feeM === 0) continue;
      if (done(w, { c: 'signFace', companyId, personId: me, feeM })) tell.done(what.paid ? (view.own.isVoted ? 'own pay put to the vote' : 'own pay signed') : 'own face lent for nothing');
    }
  };
}

/** Every relative whom people know, at what they ask, in the companies the player leads: before anybody else. */
export function relativesFaces(tell: Tell): Life {
  return (w, me, week) => {
    if (week % MONTH !== 3) return;
    for (const companyId of ledBy(w, me)) {
      if (companyFacesView(w, me, companyId)?.block !== null) continue;
      const kin = soughtView(w, me, { post: { kind: 'face', companyId }, among: 'known', name: '', sort: 'ability', onlyComing: true, offset: 0, limit: 40 }).rows.find(({ isVoted }) => isVoted === true);
      if (kin !== undefined && done(w, { c: 'signFace', companyId, personId: kin.person.id, feeM: kin.payM })) tell.done('relatives in the advertising');
    }
  };
}

// ---- With a friend

/** So many friends, whose companies would pay them. */
const FRIENDS = 5;
const friends = (w: World, me: Id): Id[] => Object.keys(w.player!.met).map(Number).filter((id) => id !== me && w.bonds[id]?.some(({ to, tie }) => to === me && tie === 'friend') === true);
/** Whoever leads the companies that would pay most for their face is a friend of theirs, and is known by everybody as well; and every company looks for somebody. */
export const friendsAtTheTop = (w: World, me: Id): void => {
  const { publicLife } = w.player!, { presence } = publicLife;
  w.pack.params.publicLife.market.now = 1;
  publicLife.presence = 'bold';
  const top = offersFor(w, me).map(({ c }) => c.ceoId).filter((id, i, all) => all.indexOf(id) === i).slice(0, FRIENDS);
  publicLife.presence = presence;
  for (const id of top) {
    w.persons[id]!.repPublic = Math.max(w.persons[id]!.repPublic, 0.6);
    meet(w, id);
    note(w, id, me, 'event', undefined, { weight: 90, cardId: 'nuovaAmicizia' });
    setTie(w, id, 'friend', 'card');
  }
};
/** The face of the companies of their friends, who are that of theirs. */
export const swapsFaces = (tell: Tell): Life => {
  const theirs = lendsFace({ asksEvery: MONTH, only: (w, me) => new Set(friends(w, me).flatMap((id) => (w.roles[id] ?? []).filter(({ kind }) => kind === 'ceo').map(({ companyId }) => companyId))) })(tell);
  return (w, me, week) => {
    theirs(w, me, week);
    if (week % MONTH !== 1) return;
    const known = new Set(friends(w, me));
    for (const companyId of ledBy(w, me)) {
      if (companyFacesView(w, me, companyId)?.block !== null) continue;
      const one = soughtView(w, me, { post: { kind: 'face', companyId }, among: 'known', name: '', sort: 'ability', onlyComing: true, offset: 0, limit: 40 }).rows.find(({ person }) => known.has(person.id));
      if (one !== undefined && done(w, { c: 'signFace', companyId, personId: one.person.id, feeM: one.payM })) tell.done('friends in the advertising');
    }
  };
};

// ---- And closes it

/** Whatever others have of the companies they lead is theirs too, at what it is worth: nobody else is asked anything. */
export const allTheirs = (w: World, me: Id): void => {
  for (const companyId of ledBy(w, me)) {
    const c = w.companies[companyId]!, worth = trueValuation(w, c), others = holdersOf(w, companyId).filter(({ holderId }) => holderId !== me);
    for (const { holderId, shares } of others) {
      transferShares(w, companyId, holderId, me, shares);
      // Of a holding that has no share left there is no cost to remember either.
      const books = w.companies[holderId]?.holding?.books;
      if (books !== undefined) { delete books.costBasis[companyId]; delete books.costDay[companyId]; }
    }
    onPlayerPurchase(w, me, companyId, Math.round((others.reduce((sum, { shares }) => sum + shares, 0) / c.sharesOutstanding) * worth));
    syncBoard(w, c);
  }
};
/** After so many weeks has the companies they lead put to an end, and votes for it. */
export const closesAfter = (weeks: number) => (tell: Tell): Life => (w, me, week) => {
  if (week < weeks) return;
  for (const { companyId } of portfolioView(w, me)) {
    if (w.companies[companyId]!.ceoId === me && done(w, { c: 'proposeMotion', companyId, kind: 'liquidation' })) tell.done('companies put to an end');
  }
  const { open: asked, board } = decisionsView(w, me);
  for (const m of [...asked, ...board]) if (m.kind === 'liquidation' && m.myVote === null && !m.waitsForMeeting) done(w, { c: 'castVote', motionId: m.id, vote: 'yes' });
};
/** Does as little as may be: what brings money, or loses the company, is voted on. */
export const quiet: FounderRule = () => () => (w, me) => voteAll(w, me, ['replaceCeo', 'acquisition', 'seekSale', 'liquidation']);

/** What they live on, in a year. */
export const livingY = (w: World, me: Id): Cents => 12 * characterView(w, me)!.livingM;
export { QUARTER as A_SEASON, MONTH as A_MONTH };
