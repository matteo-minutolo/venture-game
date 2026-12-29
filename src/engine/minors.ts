/** What who is played may ask before they are of age: what they own is theirs, to keep, sell and vote with; nobody that young works, founds, marries, studies as a grown person or gives anything away. */
import { isMinor } from './kin';
import type { Command, Id, World } from './types';

/** Of every command, for whoever adds one to say. */
export const MAY_A_MINOR: Record<Command['c'], boolean> = {
  subscribeRound: true, cancelSubscription: true, tradeListed: true, offerBuyPrivate: true, cancelOffer: true, listForSale: true, cancelListing: true, acceptBid: true, refuseBid: true,
  setLifestyle: true, castVote: true, proposeMotion: true, proposeCourse: true,
  // Somebody sent for them sits in their right (`sitsThemself`, board.ts).
  standForChair: false, leaveSeat: true, retakeSeat: false, deferItem: false, orderItems: false,
  answerJobOffer: false, applyFor: false, withdrawApplication: true, resign: true,
  hireExec: false, dismissExec: false, setCourse: false, askRound: false, askDividend: false, askPurchase: false, askShareholders: false, askOwnPay: false, setDelegation: false,
  answerSetback: false, answerChallenge: false,
  foundCompany: false, closeCompany: true, setLogo: true, addOwnMoney: true,
  startCourse: false, leaveCourse: true, chooseCharacter: true, answerLife: true, approach: false,
  meetSomebody: false, court: false, endCourtship: true, marry: false, separate: false, tryForChild: false, adopt: false, nameChild: false,
  // Their own: who had them brought up is no more.
  chooseSchool: true, chooseStudies: true, chooseMentor: true, putToWork: false, chooseCare: true,
  foundHolding: false, contribute: true, handUp: true, mergeHoldings: true, dissolveHolding: true, takeBranch: true, askToJoin: true, offerBuyout: true, answerBuyout: true,
  writeWill: false, give: false, payTaxDue: true, offerPact: false, leavePact: true, retire: false, chooseHeir: true, recogniseHeirs: true,
  // The head of a family speaks for it once they are of age.
  proposeAlliance: false, offerPeace: false,
  nameTerms: false, leaveTalks: true,
  // Nobody under age is anything for the public.
  setProfile: false, signFace: false, keepFace: false, leaveFace: false,
  setLifePause: true, setAutoPause: true, setOfferPause: true, setPauseThreshold: true,
};

/** Whether they are too young for that; of a message the types do not allow somebody else says. */
export const isTooYoungFor = (w: World, playerId: Id, cmd: Command): boolean => Object.hasOwn(MAY_A_MINOR, cmd.c) && !MAY_A_MINOR[cmd.c] && isMinor(w, playerId);
