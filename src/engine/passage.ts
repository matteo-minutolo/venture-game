/**
 * What becomes of every field there is on the day on which who is played becomes somebody else: the table by which succession.ts, estate.ts and all who close something on that day are built and reviewed.
 * Data for whoever writes them and for the tests, which hold it to types.ts field by field: whoever adds one has to say here what a death does to it. Nothing in the game reads it.
 *
 * Death cancels nothing that is owed, and no limit: what binds a founder binds who comes after. What dies is what helps: abilities, posts, losses still to be set against a gain.
 */
import type * as T from './types';

/**
 * `passes`: goes on with the heir who is played, as it is, and where it named the dead it names them. `divided`: shared out among all the heirs, to the cent and to the share. `ends`: closed that day, with a reason
 * if anybody waited for it. `begins`: the heir's own takes its place, or it starts anew. `remembered`: it goes on saying what was, of the dead, and binds nobody. `stays`: who is played has nothing to do with it.
 */
export type Fate = 'passes' | 'divided' | 'ends' | 'begins' | 'remembered' | 'stays';
export const FATES: readonly Fate[] = ['passes', 'divided', 'ends', 'begins', 'remembered', 'stays'];

/** `by`: who sees to it, as `module.function`; absent for what nobody has to touch. `alive`: what is otherwise where who leaves has retired, and lives on as anybody else. */
export interface Line { fate: Fate; how: string; by?: string; alive?: string }

const line = (fate: Fate, how: string, by?: string, alive?: string): Line => ({ fate, how, ...(by !== undefined && { by }), ...(alive !== undefined && { alive }) });
/** The same of several fields. */
function each<K extends string>(fields: readonly K[], fate: Fate, how: string, by?: string, alive?: string): Record<K, Line> {
  return Object.fromEntries(fields.map((field) => [field, line(fate, how, by, alive)])) as Record<K, Line>;
}

/** Every record a save is made of: a test finds them by itself in types.ts, and holds this list to them. */
interface Records {
  World: T.World; PlayerState: T.PlayerState; Person: T.Person; Wedding: T.Wedding; Kin: T.Kin; Upbringing: T.Upbringing; Ill: T.Ill; Study: T.Study; StudyDone: T.StudyDone; Schooling: T.Schooling;
  CharacterOrigin: T.CharacterOrigin; Past: T.Past; PastPost: T.PastPost; Family: T.Family; Role: T.Role; Bond: T.Bond; Dynasty: T.Dynasty; Head: T.Head;
  Company: T.Company; Holding: T.Holding; Books: T.Books; OwnDeal: T.OwnDeal; Buyout: T.Buyout; Exec: T.Exec; Board: T.Board; Seat: T.Seat; InvestorRight: T.InvestorRight; Challenge: T.Challenge; LastingEffect: T.LastingEffect;
  MonthPoint: T.MonthPoint; Tombstone: T.Tombstone; Motion: T.Motion; MotionResult: T.MotionResult; Lean: T.Lean; Round: T.Round; Fund: T.Fund; InvestorProfile: T.InvestorProfile;
  Listing: T.Listing; BuyOffer: T.BuyOffer; Bid: T.Bid; JobOffer: T.JobOffer; Application: T.Application; Delegation: T.Delegation; Setback: T.Setback; FoundedCompany: T.FoundedCompany;
  PublicLife: T.PublicLife; PublicYear: T.PublicYear; PublicFact: T.PublicFact; Talks: T.Talks; AskTerms: T.AskTerms; FaceDeal: T.FaceDeal; LifeCard: T.LifeCard; LifeLoan: T.LifeLoan; LifeBusy: T.LifeBusy; Courtship: T.Courtship; Will: T.Will; Gift: T.Gift; TaxDue: T.TaxDue; Pact: T.Pact; Passing: T.Passing; EstatePart: T.EstatePart; House: T.House; HouseTie: T.HouseTie; HouseMarket: T.HouseMarket;
  News: T.News; StoryEvent: T.StoryEvent; Rng: T.Rng; Macro: T.Macro; SectorMarket: T.SectorMarket; Settings: T.Settings; Attention: T.Attention; Identities: T.Identities;
}

const WORLD_GOES_ON = 'the world goes on, whoever is played';
const WITH_IT = 'with the record it is of';
const OF_THE_DEAD = 'said of the dead in their record, for as long as there is a reason to remember them';
const OWN = 'the heir has their own';

export const PASSAGE = {
  World: {
    ...each(['version', 'seed', 'scale', 'pack', 'day', 'startDay', 'rng', 'nextId', 'macro', 'markets', 'companies', 'companyIds', 'tombstones', 'funds', 'holdingIds', 'nextHoldingId', 'nextWorkId', 'stories', 'identities'], 'stays', WORLD_GOES_ON),
    tradedToday: line('passes', 'a limit of the day: what the one before had traded counts for the heir who is played too', 'succession.passOn'),
    cash: line('divided', 'what is left once loans are paid and promises are back; the tax from each part; what is below zero the heirs owe, as far as what they have had goes: beyond it is written off', 'estate.settleEstate', 'they keep what they live on for up to `retirement.keepYears`'),
    persons: line('begins', 'see `Person`: the dead stay among the living until it is said as whom to go on, then only their record', 'succession.passOn', 'they stay, as anybody else'),
    holdingCash: line('stays', 'of holdings: only their shares are divided'),
    families: line('stays', 'the dead leave the members of theirs; the heir may be of another', 'people.settleDeath', 'they stay in it'),
    past: line('remembered', 'the record of the dead, written before anything of theirs moves; of who has been played it says what they were like too', 'memory.rememberDeath', 'written the day they die'),
    careers: line('remembered', 'the posts of the dead go into their record; the heir has their own; what still keeps from trading binds the heir (`PlayerState.bound`)', 'succession.closeAffairs', 'they keep theirs, as many as anybody else may have, and none binds them'),
    roles: line('ends', 'every post of the dead is somebody else’s; the heir keeps theirs', 'team.leaveAllPosts', 'the same, told as retired'),
    talent: line('begins', 'the heir is offered posts, and is in no list of those who may be hired', 'succession.passOn', 'who has retired is in none either'),
    holdings: line('divided', 'with the shares', 'captable.transferShares'),
    playerId: line('passes', 'the heir: written here and nowhere else', 'succession.passOn'),
    player: line('passes', 'see `PlayerState`', 'succession.passOn'),
    motions: line('stays', 'see `Motion`'), motionIds: line('stays', 'see `Motion`'),
    investorProfiles: line('ends', 'an heir who went about investing by themself decides for themself now', 'succession.passOn', 'who has retired gets none'),
    rounds: line('stays', 'see `Round`'), roundIds: line('stays', 'see `Round`'),
    news: line('remembered', 'the log of the dynasty goes on; with an entry for each thing that passes', 'legacy.tellEstate'),
    playerNewsCount: line('passes', 'with the log'),
    heldSince: line('divided', 'of the shares received, from today; who founded a company was the dead, and their heirs have not', 'captable.transferShares'),
    settings: line('passes', 'how the game runs is of who plays, not of who is played'),
    attention: line('begins', 'worked out again: what the heir has shares of, and has not voted on', 'governance.refreshAttention'),
    setbacks: line('ends', 'those that waited for the dead are settled by who leads now', 'setbacks.closeSetbacksOf'),
    bonds: line('ends', 'of the dead and about them, once it is said as whom to go on; what those who thought well of them think of the heir begins with a note (`heirOf`)', 'bonds.closeBondsOf', 'they keep what they think, and are thought of; ties are of who is played alone, and end'),
    dynasty: line('passes', 'one head more', 'succession.passOn'),
    wills: line('ends', 'carried out; it stays until it is said as whom to go on, for it says who is offered first', 'succession.passOn', 'the same: it is what divides'),
    gifts: line('passes', 'they count in the estate that has just been taxed, and no more after it; those of the dead that still answer for debts are over with them', 'estateTax.taxParts', 'they go on counting: a second estate comes'),
    taxDue: line('divided', 'what the dead still owed is owed by their heirs, each for their part', 'estateTax.passDues'),
    pacts: line('passes', 'the dead are out of them; who has most of the others leads', 'legacy.closeLegacyOf', 'the same: they have no shares any more'),
    houses: line('passes', 'that of the dynasty goes on, led by the heir, and is no more if there is nobody left; those of the world stay', 'houses.passHouse'),
    houseTies: line('passes', 'they are between families, and not of who is played', undefined),
    houseNews: line('passes', 'as the log does'),
    nextHouseKinId: line('stays', WORLD_GOES_ON),
    passing: line('ends', 'there from the death to the choice', 'succession.passOn', 'never there: who retires has said as whom to go on'),
  },
  PlayerState: {
    worked: line('begins', 'the days the heir has worked, from their own career', 'succession.passOn'),
    lifestyle: line('passes', 'a house is not given up in a day; it may be changed at once'),
    salaryM: line('begins', 'that of a modest start; not paid before they are of age', 'succession.passOn'),
    costBasis: line('divided', 'in proportion to the shares received; besides, what those the heir already had had cost (`Person.basis`), or, bought with their own, what they are worth today', 'succession.passOn'),
    costDay: line('divided', 'with the cost', 'succession.passOn'),
    lossCarry: line('ends', 'a loss still to be set against a gain dies: it only helped', 'succession.passOn'),
    taxPaidTotal: line('passes', 'of the dynasty'),
    negativeMonths: line('begins', 'from none: the heir has no debt of the dead', 'succession.passOn'),
    gameOver: line('passes', 'as it is: a personal bankruptcy ends the game whoever the children are, and a dynasty with nobody left too', 'dynastyStory.endDynasty'),
    listings: line('ends', 'withdrawn, those through a holding too', 'succession.passOn'),
    offers: line('ends', 'the money set aside is back before anything is divided', 'succession.closeAffairs'),
    bids: line('ends', 'who had made them hears from nobody', 'succession.closeAffairs'),
    insiderSince: line('begins', 'from today, wherever the heir may see from within', 'succession.passOn'),
    met: line('begins', 'who the heir has bonds with, their relatives, who works where they do; and of who the dead knew, those who thought well of them', 'succession.passOn'),
    everHeld: line('passes', 'of the dynasty; with what the heir has shares of today', 'succession.passOn'),
    received: line('passes', 'of the companies the heir has shares of now; of the others it is no more', 'succession.passOn'),
    netWorthHistory: line('passes', 'the fall is the tax, and the parts of the others'), longWorth: line('passes', 'of the dynasty, for ever'),
    careerHistory: line('passes', 'each year says whom it is about', undefined),
    jobOffers: line('ends', 'taken back', 'jobs.closeJobsOf'), applications: line('ends', 'nobody waits for the answer', 'jobs.closeJobsOf'),
    delegated: line('begins', 'where the heir leads, a company goes on doing everything by itself until they say otherwise', 'succession.passOn'),
    inRed: line('begins', 'empty: they are told anew', 'succession.passOn'),
    founded: line('passes', 'see `FoundedCompany`: ideas are of the dynasty, with all their limits', 'succession.passOn'),
    earlyBuyers: line('passes', 'a limit of the year, whoever founds'),
    knownTraits: line('passes', 'of those the heir comes to know through the dead, what the dead knew; never their own', 'succession.passOn'),
    lifeCards: line('ends', 'taken back', 'succession.closeAffairs'),
    lifeSince: line('begins', 'today: nothing happens in the first weeks', 'succession.passOn'),
    lifeLast: line('begins', 'what happens once in a life may happen to them', 'succession.passOn'),
    favours: line('ends', 'they have asked nobody anything', 'succession.passOn'),
    lifeLoans: line('passes', 'money lent comes back to who is played; it counts in the estate for nothing, as in what one is worth; one lent to the heir themself is over', 'succession.passOn'),
    lifeBusy: line('ends', 'it was their time', 'succession.passOn'),
    traitYears: line('begins', 'what the traits of the heir will move', 'succession.passOn'),
    courtship: line('ends', 'told as ended', 'household.endCourtship'),
    wantsChild: line('ends', 'with the wedding, or with who wanted it', 'household.endWedding'),
    parted: line('ends', 'who the dead separated from is not who the heir did', 'succession.passOn'),
    pactsLeft: line('ends', 'the heir has left no pact', 'succession.passOn'),
    bound: line('passes', 'the posts of the one before that still keep from trading, with those that did already: each until its own rule lets go of it', 'succession.closeAffairs'),
    strain: line('ends', 'it was their health', 'succession.passOn'),
    publicLife: line('begins', 'see `PublicLife`', 'publicLife.passPublic'),
    talks: line('passes', 'what was agreed with who leads a company holds as long as they do; nobody waits for an answer', 'bargain.passTalksOn'),
    moments: line('begins', 'none: what the one before had lived with others goes into their story (`Head.moments`), and nothing of before that day is written of the children of the heir', 'succession.passOn'),
  },
  Person: {
    ...each(['id', 'firstName', 'lastName', 'sex', 'birthDay', 'familyId', 'country', 'currency'], 'begins', OWN),
    deathDay: line('remembered', OF_THE_DEAD, undefined, 'null: they live on, and what they die of is then for the draws of relatives'),
    repIndustry: line('begins', 'the heir’s own, or that and a part of what the dead had more, whichever is greater; up to so many stars', 'succession.passOn', 'they keep theirs'),
    repPublic: line('begins', 'the heir’s own: who is known for whom they come from is known as anybody is for what they are', undefined, 'they keep theirs'),
    isPlayer: line('passes', 'true of the heir and of nobody else; before it is, all that is worked out otherwise for who is played is written of them: schooling, gifts, traits, abilities', 'succession.passOn', 'false again, and the same is written of them first'),
    schooling: line('begins', 'written if it was not: what they studied by themself (`ownStudies`)', 'succession.passOn'),
    flat: line('begins', OWN),
    abilities: line('begins', 'written if they never had a post (`startCareer`), as those of anybody: nothing of the dead', 'succession.passOn'),
    raises: line('begins', OWN), look: line('begins', OWN),
    traits: line('begins', 'written if they were drawn: they count for more than their abilities from now on, and `countIn` asks for them', 'succession.passOn'),
    kin: line('begins', 'the heir’s own; the dead stay in it', undefined),
    origin: line('begins', 'none: they come from the dynasty', undefined),
    study: line('ends', 'the course of the dead; that of the heir goes on', 'study.closeStudyOf'),
    studied: line('begins', 'the heir’s own; those of the dead are in their record'), deeds: line('begins', 'the heir’s own; those of the dead are in their record', undefined, 'they keep theirs, and none of those told of who is played alone comes again'),
    gifts: line('begins', 'written if they were not, before `isPlayer` is: what one is born with is worked out otherwise for who is played', 'succession.passOn'),
    adopted: line('begins', OWN),
    wed: line('begins', 'that of the dead ends; the heir’s goes on, see `Wedding`', 'succession.passOn', 'theirs goes on, without what only who is played keeps of it'),
    upbringing: line('begins', 'a minor chooses for themself; brothers and sisters still brought up by the dead go to school on what they were left, or to that of everybody, and who is played may pay (R224)', 'schooling.takeInCharge'),
    ills: line('begins', 'what they have; from today their health goes by the draws of the household, and nobody who had no sign dies of the change', 'succession.passOn', 'as they are: care goes back to the ordinary one'),
    placed: line('begins', OWN),
    basis: line('ends', 'it becomes `costBasis`', 'succession.passOn', 'they get one, of the shares they keep: none'),
  },
  Wedding: {
    ...each(['to', 'day'], 'begins', 'the heir’s own'),
    ownWorth: line('begins', 'what they are worth today, once they have had their part and less the tax still due on it: what is inherited is no growth of the two', 'succession.passOn', 'gone: only who is played keeps it'),
    warmth: line('begins', 'that of a happy marriage, by what the other thinks of them: it was asked of nobody before', 'succession.passOn', 'gone'),
    lately: line('begins', 'none', 'succession.passOn', 'gone'), coldSince: line('begins', 'absent', 'succession.passOn', 'gone'),
  },
  Kin: each(['parents', 'partners', 'children', 'former', 'from'], 'remembered', 'who is whose does not change; `relationOf` answers for who asks, who is another'),
  Upbringing: {
    ...each(['since', 'named', 'years', 'studies'], 'begins', 'goes on as it was, for the heir and for their brothers and sisters', 'schooling.takeInCharge'),
    school: line('begins', 'the same as long as what they were left pays for it; or else that of everybody, or the one who is played chooses to pay for', 'schooling.stepSchoolingMonth'),
    helped: line('begins', 'absent: nobody has chosen to pay yet', 'schooling.takeInCharge'),
    mentorId: line('ends', 'if it was the dead who taught them', 'household.closeFamilyOf'),
    asks: line('passes', 'the same question, to who is played', 'schooling.takeInCharge'),
  },
  Ill: each(['id', 'since', 'until', 'care', 'cared', 'chosen'], 'begins', 'the heir’s own'),
  Study: each(['courseId', 'ability', 'sectorId', 'from', 'until'], 'ends', 'what it cost is lost; that of the heir goes on', 'study.closeStudyOf'),
  StudyDone: each(['courseId', 'ability', 'sectorId', 'day'], 'remembered', OF_THE_DEAD, 'memory.rememberDeath'),
  Schooling: each(['level', 'field'], 'begins', OWN),
  CharacterOrigin: each(['family', 'trade', 'place', 'points'], 'remembered', OF_THE_DEAD, 'memory.rememberDeath'),
  Past: each(['id', 'firstName', 'lastName', 'sex', 'birthDay', 'deathDay', 'familyId', 'parentIds', 'spouseIds', 'childIds', 'posts', 'wealth', 'fame', 'why', 'look', 'deeds', 'studied', 'formerIds', 'fromId', 'traits', 'origin'], 'remembered', OF_THE_DEAD, 'memory.rememberDeath', 'written the day they die; `why` says that they were played'),
  PastPost: {
    ...each(['companyId', 'companyName', 'kind', 'area', 'from', 'to', 'major', 'chairSince'], 'remembered', OF_THE_DEAD, 'memory.rememberDeath'),
    card: line('passes', 'with the post, into `PlayerState.bound`: the heir does not trade on what the dead knew', 'succession.closeAffairs', 'the same, and it is taken from theirs'),
  },
  Family: { ...each(['id', 'name'], 'stays', WORLD_GOES_ON), memberIds: line('stays', 'without the dead', 'people.settleDeath') },
  Role: each(['personId', 'companyId', 'kind', 'area', 'sinceDay'], 'ends', 'posts are not inherited; a seat by right is the heir’s, from today', 'team.leaveAllPosts'),
  Bond: {
    to: line('ends', 'about the dead, all of them; about the heir, those there are go on', 'bonds.closeBondsOf', 'they stay'),
    since: line('begins', 'of who comes to know the heir through the dead, today', 'succession.passOn'),
    ...each(['tie', 'tieSince', 'teaches', 'friendSince'], 'ends', 'friends, rivals, masters and pupils were of the dead; the heir has none until they make some', 'bonds.closeBondsOf', 'the same: only who is played has ties'),
    notes: line('begins', 'one, `heirOf`: a part of what they thought of the dead, for who thought well of them, and rivals', 'succession.passOn'),
  },
  Dynasty: {
    ...each(['familyId', 'founderId'], 'passes', 'of who began it, for ever: the luck of ideas and the eyes that judge companies are drawn from `founderId`'),
    nextKinId: line('passes', 'it goes on counting'),
    heads: line('passes', 'the last of them ends today, and another begins', 'succession.passOn'),
    ended: line('ends', 'written if there is nobody', 'dynastyStory.endDynasty'),
    alone: line('ends', 'whoever goes on is told anew', 'succession.passOn'),
    grace: line('ends', 'the years, and those who may be found, were of who was old when the game was opened', 'succession.passOn'),
  },
  Head: { ...each(['personId', 'from', 'why'], 'remembered', 'for the story of the dynasty'), to: line('remembered', 'today', 'succession.passOn'), heirs: line('begins', 'of who begins today: the others who had something', 'succession.passOn'), moments: line('remembered', 'what they had lived that counted most', 'moments.momentsOfALife') },
  Company: {
    ...each(['id', 'name', 'sectorId', 'country', 'currency', 'stage', 'foundedDay', 'employees', 'revenueM', 'costsM', 'debt', 'quality', 'polish', 'nameFactor', 'marketView', 'maturity', 'marketShare', 'course', 'courseSinceDay', 'sharesOutstanding', 'listed', 'price',
      'distressMonths', 'badYears', 'roundsClosed', 'lastFailedRoundDay', 'seekingSaleUntil', 'pendingMotionIds', 'lastRoundId', 'challenge', 'effects', 'drawn', 'history'], 'stays', 'a company does not die with who owns it'),
    holding: line('stays', 'see `Holding`'),
    ceoId: line('ends', 'if the dead led it: somebody comes the same day, for a company is never without; who has the majority may choose another at once, for this is no change they had made', 'team.leaveAllPosts'),
    ceoSinceDay: line('begins', 'of who comes', 'team.leaveAllPosts'), ceoPayM: line('begins', 'of who comes', 'team.leaveAllPosts'),
    ceoAsked: line('begins', 'gone with who led it, and nothing is promised to an heir who does: they are who is played now', 'succession.passOn'),
    grants: line('passes', '`to` the dead is taken away: they left by no choice of theirs, and nothing is to be given back; what was given to others goes on', 'succession.closeAffairs', 'as on resigning: what came with a post too little ago is given back first'),
    execs: line('ends', 'the post of the dead is free', 'team.leaveAllPosts'),
    faces: line('ends', 'that of the dead; the others go on, for the company pays them', 'publicLife.closePublicOf', 'they go on being the face of it'),
    board: line('stays', 'see `Board`'),
    shares: line('divided', 'in whole numbers, the remainder to who is offered first; for sale or promised to a round no more', 'estate.settleEstate'),
    lastRefusedRoundDay: line('passes', 'a limit'), savedByVote: line('passes', 'a limit: one vote alone, whoever is played'),
  },
  Holding: {
    ...each(['books', 'paidIn', 'taxPaid', 'earnedM', 'lastReceived', 'lastPaidOut', 'lastBuyout', 'listedOn', 'logo'], 'stays', 'what is under it does not move, and nor do its books: only its shares are divided'),
    blockedSince: line('stays', 'asked again each day: two halves may be left, and then nobody decides', 'partners.stepPartnersDay'),
    buyout: line('ends', 'if who is played had named the price, or was to answer; told with all that is closed', 'partners.closeBuyoutsOf'),
    deals: line('passes', 'see `OwnDeal`: who has lost by one says no to the heir too, if it is the heir who decides; gone if only the heir had lost by it', 'ownDeals.passDealsOn'),
    dealt: line('passes', 'a limit: what the dead had moved in or out lately, their heirs do not move back'),
    votedIn: line('ends', 'if it was the dead who had been voted in', 'team.leaveAllPosts'),
  },
  Books: each(['costBasis', 'costDay', 'lossCarry'], 'stays', 'of the holding, which goes on; those of who is played are in `PlayerState`'),
  OwnDeal: { ...each(['companyId', 'way', 'shares', 'value', 'day', 'felt'], 'stays', WITH_IT), withId: line('passes', 'the heir', 'ownDeals.passDealsOn'), who: line('passes', 'the heir in the place of the dead, and never against themself', 'ownDeals.passDealsOn') },
  Talks: each(['post', 'personId', 'first', 'theirs', 'mine', 'rounds', 'since', 'until', 'isPushed', 'how'], 'passes', 'what was agreed with who leads a company holds as long as they do; what was still being talked about is over', 'bargain.passTalksOn'),
  AskTerms: each(['payM', 'sharesPermille'], 'passes', 'see `Talks`'),
  Buyout: each(['byId', 'toId', 'pricePerShare', 'openedDay', 'until'], 'ends', 'with who named the price, or was to answer', 'partners.closeBuyoutsOf'),
  Exec: { ...each(['personId', 'sinceDay', 'salaryM'], 'ends', 'if it was the dead', 'team.leaveAllPosts'), chosen: line('remembered', 'who chose them is no more, and answers for nothing', 'succession.closeAffairs'), sought: line('ends', 'if it was who is played now, for nobody asks anything of themself; of anybody else what they ask is asked of whoever is played', 'founded.asksOfThemself') },
  Board: {
    size: line('stays', 'who counts the heads does not change while they vote'),
    seats: line('passes', 'those by right are of who has the shares now, the same day and during a vote too', 'board.syncBoard'),
    chairId: line('ends', 'if the dead chaired it: elected again', 'team.leaveAllPosts'), chairSinceDay: line('ends', 'the same', 'team.leaveAllPosts'),
    investorRights: line('passes', 'see `InvestorRight`'),
  },
  Seat: {
    personId: line('begins', 'the heir, or who is sent for them if they are not of age', 'board.syncBoard'), kind: line('stays', 'the right is the same'),
    holderId: line('passes', 'the heir with enough shares for it', 'board.syncBoard'), sinceDay: line('begins', 'today', 'board.syncBoard'),
  },
  InvestorRight: {
    holderId: line('passes', 'to who has had most of those shares, if it is half at least: death takes no right from who inherits what gave it', 'heirVotes.passSeats'),
    ...each(['roundId', 'shares', 'sinceDay'], 'stays', WITH_IT),
  },
  Challenge: each(['sinceDay', 'fallsOn', 'endsOn', 'keep', 'fallen', 'answer', 'seen', 'effort'], 'stays', 'of the company'),
  LastingEffect: each(['from', 'until', 'growthM', 'costs', 'saidOf'], 'stays', 'of the company'),
  MonthPoint: each(['day', 'revenue', 'profit', 'cash', 'valuation'], 'stays', 'of the company'),
  Tombstone: each(['id', 'name', 'sectorId', 'foundedDay', 'endedDay', 'fate', 'acquirerId', 'major'], 'stays', 'of a company that is no more'),
  Motion: {
    ...each(['id', 'companyId', 'kind', 'body', 'openedDay', 'votingFromDay', 'deadlineDay', 'deferredOnce', 'order', 'threshold', 'status', 'reported', 'result', 'voidWhy', 'waitsSince'], 'stays', 'a vote goes on: neither its days nor what it takes to pass change'),
    proposerId: line('remembered', 'who had asked for it; a deal of the dead with a holding, a change of a group they had asked for, or their candidacy, come to nothing (`termsChanged`, `candidateGone`)', 'governance.closeMotionsOf'),
    backers: line('ends', 'the dead among them', 'team.leaveAllPosts'),
    votes: line('passes', 'what the dead had said stands, said by each heir for the shares they have had, and by who sits in their seat; who had voted already has voted', 'heirVotes.sayAgain'),
    payload: line('remembered', '`askedBy`, `personId`, `successorId`, `fromId`, `toId` may name the dead: see `proposerId`; who is named for a post and is no more is found out when it is carried out; what who is played now had asked to come is asked no more (`asksOfThemself`)', 'governance.closeMotionsOf'),
    asked: line('ends', 'nobody waits for that answer', 'governance.closeMotionsOf'),
    playerKnows: line('passes', 'who plays has read it, whoever is played: until the item is closed and carried out'), playerSaw: line('passes', 'the same: with the seat, into `PlayerState.bound`', 'succession.closeAffairs'),
    swayed: line('remembered', 'what traits had moved'), leans: line('remembered', 'who had leant, and why'),
  },
  MotionResult: { ...each(['day', 'yes', 'no', 'outstanding'], 'stays', 'counted'), playerShares: line('remembered', 'those of who was played then') },
  Lean: each(['who', 'way', 'why', 'towards'], 'remembered', 'of a vote that has been'),
  Round: {
    ...each(['id', 'companyId', 'label', 'targetAmount', 'pricePerShare', 'minTicket', 'openedDay', 'closesDay', 'status', 'raised', 'seatOffered', 'over', 'unheard'], 'stays', 'it goes on without them'),
    commitments: line('ends', 'while it is open the money is back, before anything is divided; of a closed one it is a record', 'rounds.withdrawAll'),
    seatRequests: line('ends', 'with the money', 'rounds.withdrawAll'),
    askedBelow: line('passes', 'the heir who is played: who had asked for a low price does not come to buy at it by dying', 'succession.passOn'),
  },
  Fund: each(['id', 'name', 'kind', 'familyId', 'country', 'currency'], 'stays', WORLD_GOES_ON),
  InvestorProfile: each(['holderId', 'kind', 'stages', 'sectors', 'ticketMin', 'ticketMax'], 'ends', 'the heir’s own, if they had one', 'succession.passOn'),
  Listing: each(['id', 'companyId', 'via', 'shares', 'pricePerShare', 'openedDay'], 'ends', 'withdrawn', 'succession.closeAffairs'),
  BuyOffer: each(['id', 'companyId', 'sellerId', 'via', 'shares', 'pricePerShare', 'openedDay', 'decidesDay'], 'ends', 'the money is back, that of a holding to the holding', 'succession.closeAffairs'),
  Bid: each(['id', 'companyId', 'buyerId', 'via', 'shares', 'pricePerShare', 'openedDay', 'expiresDay'], 'ends', 'withdrawn', 'succession.closeAffairs'),
  JobOffer: each(['id', 'companyId', 'kind', 'area', 'payM', 'sharesPart', 'openedDay', 'expiresDay', 'why'], 'ends', 'taken back: the post is anybody’s again', 'jobs.closeJobsOf'),
  Application: each(['id', 'companyId', 'kind', 'area', 'sinceDay', 'answersDay', 'refused'], 'ends', 'nobody waits', 'jobs.closeJobsOf'),
  Delegation: each(['hiring', 'funding'], 'begins', 'everything is left to the companies the heir leads', 'succession.passOn'),
  Setback: each(['id', 'companyId', 'def', 'openedDay', 'deadlineDay'], 'ends', 'who leads now decides, the same day', 'setbacks.closeSetbacksOf'),
  FoundedCompany: {
    ...each(['id', 'day', 'sectorId', 'cost', 'logo', 'paidIn', 'worked', 'toldOfCash', 'roundPrice', 'grown'], 'passes', 'of the company, for who comes after the founder'),
    own: line('passes', 'with what the heir had paid for shares of it, if they had', 'succession.passOn'),
    taken: line('passes', 'a limit: what the founder has had from it, their heirs have had'),
    pool: line('passes', 'cut to the shares the heir has: who was promised is told', 'founded.trimPool'),
    lead: line('passes', 'the pay as promised; the shares due, as far as those of the heir go', 'founded.trimPool'),
    payers: line('passes', 'without the heir, who is on the founder’s side now; the other heirs have paid for nothing, and are not here', 'succession.passOn'),
    lean: line('ends', 'the dead led it, and it spent less for that', 'founded.endLean'),
  },
  LifeCard: each(['id', 'defId', 'personId', 'companyId', 'openedDay', 'deadlineDay', 'cash', 'theirM', 'feeM', 'fact'], 'ends', 'it was their life', 'succession.closeAffairs'),
  LifeLoan: each(['id', 'defId', 'option', 'personId', 'companyId', 'sum', 'openedDay', 'endDay'], 'passes', 'owed to who is played', 'succession.passOn'),
  LifeBusy: each(['points', 'until', 'defId', 'personId'], 'ends', 'it was their time', 'succession.passOn'),
  Courtship: each(['withId', 'since', 'warmth', 'lately', 'proposed'], 'ends', 'the other is free', 'household.endCourtship'),
  PublicLife: {
    ...each(['presence', 'care', 'credit', 'since', 'before'], 'begins', 'private, and believed as anybody, until they say otherwise', 'publicLife.passPublic'),
    followers: line('passes', 'a part of them (`PublicParams.heir`); none to who is under age', 'publicLife.passPublic'),
    earned: line('passes', 'of the dynasty', 'publicLife.passPublic'), years: line('passes', 'each says whom it is about', 'publicLife.passPublic'),
    told: line('ends', 'what was said was of the one before', 'publicLife.passPublic'),
  },
  PublicYear: each(['day', 'personId', 'popularity', 'followers'], 'remembered', WITH_IT),
  PublicFact: each(['kind', 'day', 'aboutId', 'name', 'company', 'isBeyond'], 'ends', 'with the card', 'succession.closeAffairs'),
  FaceDeal: each(['personId', 'feeM', 'since', 'until', 'paid', 'nowM', 'renews'], 'ends', 'of the dead; those of anybody else go on', 'publicLife.closePublicOf', 'it goes on, and pays who has retired'),
  Will: each(['day', 'heirId', 'shares', 'cash', 'rest'], 'ends', 'carried out; what cannot be goes as if there were none', 'estate.divide'),
  Gift: {
    ...each(['from', 'to'], 'remembered', 'who gave, and to whom'), ...each(['day', 'companyId', 'shares'], 'remembered', WITH_IT),
    value: line('ends', 'it has counted in the estate', 'estateTax.taxParts', 'it goes on counting'), tax: line('ends', 'it has been taken off the tax', 'estateTax.taxParts', 'it goes on counting'),
  },
  TaxDue: {
    personId: line('divided', 'their heirs, for as much as each has had', 'estateTax.passDues'), fromId: line('remembered', 'whose estate it was'),
    left: line('divided', 'to the cent', 'estateTax.passDues'), parts: line('passes', 'as many as there were'), nextDay: line('passes', 'the same'),
  },
  Pact: {
    ...each(['id', 'companyId', 'since', 'until'], 'stays', 'it goes on among the others'),
    leadId: line('passes', 'who has most of the others', 'pacts.leavePactsOf'), memberIds: line('ends', 'the dead; an heir is in none until they ask or are asked', 'pacts.leavePactsOf'),
  },
  House: {
    headId: line('passes', 'the heir, whatever their surname', 'houses.passHouse'),
    since: line('stays', 'from the first of those played'), prestige: line('passes', 'the name is of the family: what it gives the heir as fame is never added to what passes from the dead', 'prestige.fameOfName'),
    ...each(['fadingSince', 'great'], 'stays', 'whether it is a great one is of the family, not of who leads it'),
  },
  HouseMarket: each(['sectorId', 'companyId', 'lostId', 'isFirst'], 'passes', 'with the tie it is of', undefined),
  HouseTie: { ...each(['a', 'b', 'kind', 'since', 'until', 'why', 'market', 'worn'], 'passes', 'an alliance or a feud outlives who made it, until its end', undefined), personIds: line('remembered', 'who it began with', undefined) },
  Passing: each(['deadId', 'day', 'parts', 'playable'], 'ends', 'with the choice', 'succession.passOn'),
  EstatePart: each(['personId', 'cash', 'shares', 'value', 'tax', 'debt'], 'ends', 'with the choice: it only tells the page', 'succession.passOn'),
  News: { ...each(['id', 'day', 'kind', 'companyId', 'personId', 'data'], 'remembered', 'what has been'), concernsPlayer: line('remembered', 'of the dynasty: who was played then') },
  StoryEvent: each(['day', 'kind', 'ref', 'label'], 'remembered', 'what everybody saw'),
  Rng: each(['a', 'b', 'c', 'd'], 'stays', 'nothing of a passage is drawn from it but who comes to lead what the dead led'),
  Macro: each(['sentiment', 'growth', 'rate'], 'stays', WORLD_GOES_ON),
  SectorMarket: each(['size', 'growth', 'phase', 'phaseSince', 'heat', 'mood', 'sold', 'index'], 'stays', WORLD_GOES_ON),
  Settings: each(['autoPauseOnDecision', 'pauseThreshold', 'pauseOnOffers', 'pauseOnLife'], 'passes', 'of who plays'),
  Attention: each(['motionIds', 'bidIds'], 'begins', 'worked out again', 'governance.refreshAttention'),
  Identities: each(['packId', 'title', 'companies', 'personIds', 'hired', 'familyIds', 'drawnNames', 'taken'], 'stays', WORLD_GOES_ON),
} satisfies { [K in keyof Records]: Record<keyof Records[K], Line> };
