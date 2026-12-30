/** What the player asks for, and which function answers each command. */
import { acceptBid, refuseBid } from './bids';
import { syncBoard } from './board';
import { putInOrder, putItemOff, runForChair, stepDown } from './chair';
import { carryOutGesture } from './gestures';
import { chooseCharacter } from './creation';
import { discoverAtOnce } from './discovery';
import { carryOutFamily, tidyFamily } from './household';
import { carryOutHouse } from './greatHouses';
import { carryOutEstate, isChoosing, mayWhileChoosing, tidyLegacy } from './legacy';
import { answerLife, tidyLife } from './lifeEvents';
import { carryOutPartner, tidyPartners } from './partners';
import { carryOutReshape } from './reshape';
import { carryOutThrough, isThrough } from './through';
import { carryOutFounding } from './founding';
import { carryOutBargain, tidyTalks } from './bargain';
import { companiesWithAVote, isBoardVoting, refreshAttention } from './governance';
import { carryOutJob, retakeSeat, tidyJobs } from './jobs';
import { carryOutMandate, tidyMandates } from './mandate';
import { isTooYoungFor } from './minors';
import { refundOffer } from './pending';
import { cancelSubscriptionTo, listForSale, offerBuyPrivate, subscribeRound, themself, tradeOnMarket } from './player';
import { playerOf } from './playerBooks';
import { carryOutPublic } from './publicLife';
import { proposeCourse, proposeMotion, voteOnMotion } from './proposals';
import { proposeSought } from './sought';
import { carryOutSetback, tidySetbacks } from './setbacks';
import { carryOutStudy } from './study';
import type { Command, CommandResult, ErrorCode, Id, World } from './types';

const OK: CommandResult = { ok: true };
const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });
const isPart = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;

/** Closes what waited for the player, or was left to a company, for a post that is no longer theirs or no longer free. */
export function tidyWork(w: World): void {
  tidyJobs(w);
  tidyMandates(w);
  tidySetbacks(w);
  tidyLife(w);
  tidyFamily(w);
  tidyPartners(w);
  tidyLegacy(w);
  tidyTalks(w);
}

/**
 * The boards that are voting on an item now, among those of the companies the player holds or sits in; ascending. Where somebody else is about to be played, all there are: the heirs who are not vote there on that
 * day (heirVotes.ts), in companies of which the dead has nothing any more.
 */
function boardsVotingNear(w: World, player: Id, cmd: Command): Id[] {
  const near = cmd.c === 'chooseHeir' || cmd.c === 'retire' ? [...w.companyIds, ...w.holdingIds] : companiesWithAVote(w, player);
  return near.filter((id) => isBoardVoting(w, w.companies[id]!));
}

/**
 * Does what the player asks, or says why not and changes nothing. A board that was
 * voting had kept its seats as they were; if what the player did ended the vote (their
 * own vote settled it, or their sale took away what it was about), the board follows
 * the shares again here, and not only when the next day comes: the world is whole
 * after every command, and can be saved.
 */
export function applyCommand(w: World, cmd: Command): CommandResult {
  const player = playerOf(w);
  const voting = player === null ? [] : boardsVotingNear(w, player.id, cmd);
  const result = carryOut(w, cmd);
  if (!result.ok) return result;
  for (const id of voting) {
    const company = w.companies[id];
    if (company !== undefined && !isBoardVoting(w, company)) syncBoard(w, company);
  }
  tidyWork(w);
  // A vote, or a sale of all the shares, leaves nothing to decide.
  refreshAttention(w);
  discoverAtOnce(w);
  return result;
}

function carryOut(w: World, cmd: Command): CommandResult {
  const player = playerOf(w);
  if (player === null) return refuse('notAllowed');
  const { id, state } = player;
  if (state.gameOver) return refuse('gameOver');
  if (isChoosing(w) && !mayWhileChoosing(cmd)) return refuse('mustChoose');
  if (isTooYoungFor(w, id, cmd)) return refuse('notOfAge');
  // Whoever asks for somebody by name does it as themself, whatever they have it through.
  if (cmd.c === 'proposeMotion' && cmd.payM !== undefined && cmd.personId !== undefined && cmd.kind === 'replaceCeo') return proposeSought(w, id, cmd.companyId, cmd.personId, cmd.payM, cmd.sharesPermille ?? 0);
  if (isThrough(cmd)) return carryOutThrough(w, id, cmd);
  switch (cmd.c) {
    case 'subscribeRound':
      return subscribeRound(w, themself(player), cmd.roundId, cmd.amount, cmd.wantsSeat === true);
    case 'cancelSubscription':
      return cancelSubscriptionTo(w, themself(player), cmd.roundId);
    case 'tradeListed':
      return tradeOnMarket(w, themself(player), cmd.companyId, cmd.side, cmd.shares);
    case 'offerBuyPrivate':
      return offerBuyPrivate(w, themself(player), cmd);
    case 'cancelOffer': {
      const offer = state.offers[cmd.offerId];
      if (offer === undefined) return refuse('notFound');
      refundOffer(w, offer);
      return OK;
    }
    case 'listForSale':
      return listForSale(w, themself(player), cmd);
    case 'cancelListing':
      if (state.listings[cmd.listingId] === undefined) return refuse('notFound');
      delete state.listings[cmd.listingId];
      return OK;
    case 'acceptBid': {
      const error = acceptBid(w, themself(player), cmd.bidId, cmd.shares);
      return error === null ? OK : refuse(error);
    }
    case 'refuseBid': {
      const error = refuseBid(w, cmd.bidId);
      return error === null ? OK : refuse(error);
    }
    case 'setLifestyle':
      if (![0, 1, 2].includes(cmd.level)) return refuse('invalidAmount');
      state.lifestyle = cmd.level;
      return OK;
    case 'castVote':
      return voteOnMotion(w, id, cmd.motionId, cmd.vote);
    case 'proposeMotion':
      return proposeMotion(w, id, cmd.companyId, cmd.kind, cmd.personId);
    case 'proposeCourse':
      return proposeCourse(w, id, cmd.companyId, cmd.course);
    case 'standForChair':
      return runForChair(w, id, cmd.companyId);
    case 'leaveSeat':
      return stepDown(w, id, cmd.companyId, cmd.what);
    case 'retakeSeat':
      return retakeSeat(w, id, cmd.companyId);
    case 'answerJobOffer':
    case 'applyFor':
    case 'withdrawApplication':
    case 'resign':
      return carryOutJob(w, id, cmd);
    case 'hireExec':
    case 'dismissExec':
    case 'setCourse':
    case 'askRound':
    case 'askDividend':
    case 'askPurchase':
    case 'askShareholders':
    case 'askOwnPay':
    case 'setDelegation':
      return carryOutMandate(w, id, cmd);
    case 'answerSetback':
    case 'answerChallenge':
      return carryOutSetback(w, id, cmd);
    case 'foundCompany':
    case 'closeCompany':
    case 'setLogo':
    case 'addOwnMoney':
      return carryOutFounding(w, id, cmd);
    case 'startCourse':
    case 'leaveCourse':
      return carryOutStudy(w, id, cmd);
    case 'chooseCharacter':
      return chooseCharacter(w, id, cmd);
    case 'answerLife':
      return answerLife(w, id, cmd);
    case 'approach':
      return carryOutGesture(w, id, cmd);
    case 'meetSomebody':
    case 'court':
    case 'endCourtship':
    case 'marry':
    case 'separate':
    case 'tryForChild':
    case 'adopt':
    case 'nameChild':
    case 'chooseSchool':
    case 'chooseStudies':
    case 'chooseMentor':
    case 'putToWork':
    case 'chooseCare':
      return carryOutFamily(w, id, cmd);
    case 'foundHolding':
    case 'contribute':
    case 'handUp':
    case 'mergeHoldings':
    case 'dissolveHolding':
    case 'takeBranch':
      return carryOutReshape(w, id, cmd);
    case 'askToJoin':
    case 'offerBuyout':
    case 'answerBuyout':
      return carryOutPartner(w, id, cmd);
    case 'writeWill':
    case 'give':
    case 'payTaxDue':
    case 'offerPact':
    case 'leavePact':
    case 'retire':
    case 'chooseHeir':
    case 'recogniseHeirs':
      return carryOutEstate(w, id, cmd);
    case 'proposeAlliance':
    case 'offerPeace':
      return carryOutHouse(w, id, cmd);
    case 'setProfile':
    case 'signFace':
    case 'keepFace':
    case 'leaveFace':
      return carryOutPublic(w, id, cmd);
    case 'nameTerms':
    case 'leaveTalks':
      return carryOutBargain(w, id, cmd);
    case 'setLifePause':
      if (typeof cmd.on !== 'boolean') return refuse('notAllowed');
      w.settings.pauseOnLife = cmd.on;
      return OK;
    case 'deferItem':
      return putItemOff(w, id, cmd.motionId);
    case 'orderItems':
      return putInOrder(w, id, cmd.companyId, cmd.motionIds);
    case 'setAutoPause':
      if (typeof cmd.on !== 'boolean') return refuse('notAllowed');
      w.settings.autoPauseOnDecision = cmd.on;
      return OK;
    case 'setOfferPause':
      if (typeof cmd.on !== 'boolean') return refuse('notAllowed');
      w.settings.pauseOnOffers = cmd.on;
      return OK;
    case 'setPauseThreshold':
      if (!isPart(cmd.stake)) return refuse('invalidAmount');
      w.settings.pauseThreshold = cmd.stake;
      return OK;
    default:
      // A message the types do not allow.
      return refuse('notAllowed');
  }
}
