/**
 * The answers to the interface's queries. The interface never reads `World`:
 * what it gets is built in `views/` and `teamViews.ts`, and every figure about a company goes
 * through knowledge.ts, so that hidden truths cannot reach the screen. What a company is worth
 * is always what it would go for, its name included (see `trueValuation`). Views are copies
 * and looking changes nothing. This file only lists them.
 */
export { eyesOn } from './knowledge';
export { personName } from './people';
// Who governs a company, persons and their fame: views of their own.
export { boardPreviewView, fameRankingView, governanceView } from './teamViews';

export { companiesView, purchaseTargetsView } from './views/companies';
export { acquirerOf, REMINDER_DAYS, roundsAwaiting, setbacksAwaiting } from './views/common';
export { actingView, companyView } from './views/company';
export { dealsView } from './views/deals';
export { foundedView, foundingView, leadersView } from './views/founding';
export { marksView } from './views/marks';
export { decisionsView } from './views/motions';
export { foundersOf, newsView } from './views/news';
export { facesView, personView } from './views/person';
export { characterView, headerView, overviewView, portfolioView } from './views/player';
export { identitiesView, rankingsView, rulesView, sectorsView } from './views/rankings';
export { lifeAwaiting, peopleView } from './views/life';
export { soughtView } from './views/sought';
export { bargainView, talksShutView, talksView } from './views/bargain';
export { buyoutsAwaiting, groupPreviewView, groupsView, groupView, holdingTermsView, joinersView, payOutView, saleTaxView, viaView } from './views/group';
export { housesView, houseView } from './views/houses';
export { companyFacesView, popularView, publicLifeView } from './views/publicLife';
export { estateNowView, estateView, giftView, heirDayView, pactView, passingView, retirementView, storyView } from './views/estate';
export { adoptionView, familyAskViews, familyView, greatDayViews, partnersView, placesView, treeView } from './views/family';
