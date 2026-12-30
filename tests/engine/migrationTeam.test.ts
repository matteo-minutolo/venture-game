/**
 * Games saved before companies had a team: real saves of every published version open
 * with boards, executives, a course and fame to come, and with the accounts they began with.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { addMonths, yearsBetween } from '../../src/engine/calendar';
import { loadDataPack } from '../../src/engine/datapack';
import { isFounder } from '../../src/engine/captable';
import { checkInvariants } from '../../src/engine/invariants';
import { totalCash } from '../../src/engine/ledger';
import { ABILITIES_FOR_OLD_GAMES, BOARD_FOR_OLD_GAMES, KNOWLEDGE_FOR_OLD_GAMES } from '../../src/engine/migrations/abilities';
import { CHARACTER_FOR_OLD_GAMES } from '../../src/engine/migrations/character';
import { FAMILY_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/family';
import { ESTATE_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { HOLDING_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/holding';
import { LIFE_EVENTS_FOR_OLD_GAMES, RELATIONS_FOR_OLD_GAMES } from '../../src/engine/migrations/relations';
import { FOUNDER_FOR_OLD_GAMES } from '../../src/engine/migrations/founding';
import { JOBS_FOR_OLD_GAMES, LEFT_EARLY_FOR_OLD_GAMES, SETBACK_RULES_FOR_OLD_GAMES } from '../../src/engine/migrations/jobs';
import {
  FAME_FOR_OLD_GAMES, MODEL_FOR_OLD_GAMES, TEAM_FOR_OLD_GAMES, toTeamShape,
} from '../../src/engine/migrations/team';
import { hash01 } from '../../src/engine/rng';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, migrations, SAVE_VERSION } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { withFamilies } from './helpers';
import { teamPayM } from '../../src/engine/valuation';
import { TEAM_VERSION } from '../../src/engine/upgrade';

const folder = new URL('../fixtures/', import.meta.url);
const published = readdirSync(folder).filter((name) => /^v\d+-[0-9a-f]{7}\.vgsave$/.test(name)).sort();
const read = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');
/** Those from before companies had a team; a save of a later version is in publishedSaves.test.ts. */
const fixtures = published.filter((name) => JSON.parse(read(name)).version < TEAM_VERSION);

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
/** The save as every migration before this one leaves it. */
function beforeTeams(name: string): any {
  let raw = JSON.parse(read(name));
  for (let v = raw.version; v < TEAM_VERSION - 1; v++) raw = migrations[v]!(raw);
  return raw;
}

it('has a real save of every published version', () => {
  expect(published.map((name) => JSON.parse(read(name)).version)).toEqual([1, 10, 11, 12, 13, 14, 15, 16, 2, 4, 5, 6, 7, 8, 9]);
  expect(SAVE_VERSION).toBe(17);
});

/** Companies of each real save whose CEO is not the one it was founded with. */
const LATER_CEOS: Record<string, number> = {
  'v1-eaf46b6.vgsave': 1, 'v2-7c29552.vgsave': 1, 'v4-5237c85.vgsave': 3, 'v5-f7bf1d2.vgsave': 2,
};

/**
 * OLD GAMES KEEP THEIR ECONOMY — what a year played from each real save comes to: of
 * every company its revenue, costs, price and the three slow beliefs behind prices,
 * with the state of the generator and the cash of the world. First taken at 9b3d60a,
 * before fame (Task 3) and the stars of a person (Task 4); see beside each value what
 * has changed it since, on purpose.
 *
 * Executives and the market of talent (Task 5) changed all four, as planned ("Scelte da
 * confermare" 1: who works where is a rule, not a number). What an old game now does
 * that it did not: on opening, people open to a post are made, about one for every two
 * companies (draws of the generator, ids); each month companies hire one of them for an
 * empty post, executives resign or are taken by other companies, and a CEO may resign
 * (2% a year); on 1 January whoever is 72 leaves their post (those already 72 at the opening: over the
 * twelve months that follow, see below); a CEO who dies, resigns or
 * retires is followed by a candidate of that pool, chosen by the largest shareholder,
 * instead of by somebody new to the world. A new CEO has another skill, which growth
 * reads as before, and other public stars, which the price of a name follows by its
 * monthly step in the games that have one (versions 4 and 5). What did not change: the
 * numbers. Pay is 0 and no shares are granted (`TEAM_FOR_OLD_GAMES`), so costs, profits
 * and cash are computed as before (asserted in 'goes on for two years'), and nothing
 * yet reads the skill of an executive. Every draw of the generator after the opening
 * differs, so the whole fingerprint does, in the first two games as well.
 *
 * A later task that changes one of these must say
 * here what it changed in old games and why: Tasks 7-9 change who decides in them
 * (boards, proposals of shareholders), which is a rule and not a number; from then on
 * this holds old games to the formulas only (plan, Tasks 9 and 14).
 */
const A_YEAR_ON: Record<string, string> = {
  // The same game saved by two versions. Fame and the new stars had moved nothing.
  // From 9b3d60a to Task 4: 6f6f77c0d6b78b8508429582e578b528731d9f0d9769164ff86330c7694b6d15
  // After Task 5, and unmoved by Task 6 (team, fame and course in the formulas: all neutral
  // here) and by the reserve of a dividend (six months here as before):
  // 86180c5463eeb5c6f733572cb1c44dfb6a239191807fbbcdbe449cd53decf1fd
  // Then, on purpose (ruling R66), a rule and not a number: those already past the age of
  // retirement when the game is opened no longer leave all together on the first 1 January
  // but each in a month of their own of the twelve that follow. Other CEOs on other days,
  // so every draw after the first of them differs. This moved all four:
  // f8a0fe57df9507c907eafd597fc65a8919e3f1b34aff4e0731420dd9efcbab13
  //
  // Then boards (Task 7) moved all four, as the note above says they would: who decides is a
  // rule, not a number. What an old game now does that it did not: on opening, every company
  // with a shareholder who is not a founder gets a board, its seats filled at once; each
  // director who is not a holder in person is the most famous of five people drawn from those
  // open to a post (draws of the generator), or somebody new (more draws, an id); the player
  // is told of the seats their stakes give (news, ids). Each month and after every change of
  // the shares the board follows the cap table, drawing again when a holder needs a delegate.
  // A seat costs attention, so who can be hired or made CEO differs; a new CEO is chosen
  // through the eyes of the Chair where there is one; whoever founds a company gives up
  // seats. The state of the generator is part of this fingerprint, so one draw is enough to
  // move it. What did not change: the formulas. With `syncBoard` switched off and everything
  // else of Task 7 in place, all four values above were reproduced exactly (checked before
  // re-pinning); pay is still 0, costs and profits are still those of before ('goes on for
  // two years'), and no price moves on the day of opening (below).
  // After Task 7: 3275c4c97c80f8ba9e3499320c9f056e541e0730f4bbf0752b263a9db6d6b2e0
  //
  // Board votes (Task 8) moved none of the four by themselves: capital increases and dividends
  // of companies with a board are now decided there by heads, each seat voting as its holder
  // would, and in a year of these games every one of them passes as it did among shareholders,
  // on the same day (checked: all four values held with everything of Task 8 in place but the
  // rule below). What moved this game, saved by two versions, is a rule of the same task and
  // not a number: a board that is voting keeps its seats as they are (so that buying and
  // selling a few shares cannot change who counts the heads), and follows the shares again
  // the day after the vote closes. A company proposes a capital increase at the start of a
  // month, just before its board would follow the cap table: that month the board now does
  // so a day later, and where a holder then needs a delegate the draw falls elsewhere in the
  // sequence of the generator, whose state is part of this fingerprint. The two later games
  // kept their values.
  // After Task 8: f5e4ad64abd4ef19996715431d306f41829cfd21663fabdc4cb5c572b8621bd2
  //
  // Who decides what (Task 9) moved all four, as the note at the top says it would: these are
  // rules about who decides, not numbers, and old games get them like new ones ("Scelte da
  // confermare" 1). What an old game now does that it did not, with what a year of these four
  // games counts of each (v1 and v2 / v4 / v5):
  //  - the largest shareholder run by the game with a tenth asks, once a quarter, to change a CEO
  //    who looks poor to them, to look for a buyer, or to close a company in decline that loses
  //    money (ruling R43, deferred from layer 1): 62 / 118 / 117 votes on a CEO, 2 / 17 / 8 on
  //    a sale, 2 / 0 / 0 on a liquidation; 52 / 63 / 88 CEOs are dismissed in the year, where
  //    none was before unless the player asked. A new CEO has another skill, which growth reads,
  //    and other stars, which the price of a name follows month by month where it has one;
  //  - directors vote by rules of their own (whoever leads never votes their own removal, an
  //    independent judges by what they see), and a board whose company is in trouble asks
  //    whether a poor CEO should go (2 / 19 / 8 items);
  //  - each quarter a board fixes its course (23 / 136 / 25 items; a course multiplies nothing
  //    in these games), elects a Chair if it has none (2 / 50 / 1) and puts a director to the
  //    shareholders for a vacant seat (2 / 12 / 1: a draw of the generator each); no item on the
  //    pay of a CEO, which is 0 here and stays 0;
  //  - a course changes at most once every two quarters, without a board too (ruling R67);
  //  - a company with a board decides to buy another a day before the shareholders of the target
  //    are asked, at the price of that day (0 / 6 / 0);
  //  - a board with nobody on it leaves its matters to the shareholders.
  // What did not change: the formulas and the numbers. Pay is still 0, team effects are 0 and a
  // course multiplies nothing (`TEAM_FOR_OLD_GAMES`, 'opens a real save'); costs are still
  // revenue less profit for every company ('goes on for two years'); no price moves on the day
  // of opening. The review of Task 9 switched its rules off again and all four values of Task 8
  // came back exactly: nothing else had moved. A later task that changes who decides must say
  // so here; the formulas are held by the tests named above.
  // After Task 9: 8924fe58956f07bc4e28caa777145a4b16b60c24a3aba1c78cb7f3df678528e4
  //
  // Then, on purpose (ruling R70), a rule about seats and not a number: while a board votes its
  // seats are frozen altogether (before, whoever lost a right left at once and a new right took a
  // vacant seat), and it follows the shares the day its vote ends, however it ends. Where a
  // holder run by the game crossed a fifth during a vote, a delegate is now drawn a few days
  // later, elsewhere in the sequence of the generator. This moved this game and the next; the
  // latest kept its value (no such crossing in its year).
  // After R70: 1a99c5e6f062933236fe034bd95cd4f121c4f22d7d1a630abf0d61e4fda6fe28
  //
  // Then, on purpose (ruling R71), a rule of old games only and not a number: for two years
  // after such a game is opened, directors and shareholders run by the game do not ask for a
  // CEO to go, for a buyer or for a closure (`isSettlingIn` in meetings.ts; the day of opening
  // is the one noted for retirements). The CEOs of these games had never been judged by
  // anybody, and a quarter to a third of them were voted out in the first year (52 / 63 / 88).
  // Now a year of these games has none of those votes and no CEO dismissed ('goes on for two
  // years' holds that for both years); the other items of boards (course, Chair, directors
  // for vacant seats) go on as above. This moved all four; the limit on shares given to
  // executives (`team.grantYearlyCap`) had moved none, since these games give none.
  // After R71: b61a4dc311cc8c08f807249f3af0c53cce437ca4c321f14566a8697645669b29
  //
  // Then the calibration of delivery 2A (Task 14) moved all four, once, by rules and by numbers of
  // who sits and who works where; none of them is a formula of the accounts, and pay, team effects
  // and courses are still nothing in these games (`TEAM_FOR_OLD_GAMES`, 'opens a real save'):
  //  - executives leave for another company more often (`team.quitYearly` 6% -> 14% a year): other
  //    people in other posts, other draws, and since the CEO covers an empty post in full here,
  //    no change to any account by itself;
  //  - funds ask for the seat a round offers when they would come out of it with a quarter of the
  //    company (`fundsAskSeat`, `fundSeatMinStake`): other delegates are drawn;
  //  - among the delegates of a holder who loses a right, whoever chairs the board is the last to go;
  //  - those who have waited longest for a post give up when the companies are fewer than they were,
  //    and the richest who gain fame each year are five for every hundred live companies;
  //  - a CEO who looks poor goes only if the company is in trouble, below 2.25 stars and not 2.5, the
  //    same question rests about a year after a no, and funds ask for a buyer after ten years and not
  //    six: none of this acts in the year pinned here, which is one of the two quiet years (R71).
  // What a year of these games counts after it: no CEO dismissed by a vote and nothing asked by
  // shareholders in the first two years; from the third, 0.02 to 0.11 dismissals for each
  // company-year in these games — because they are miniature worlds (a twentieth of the usual
  // size), where many more companies are short of cash: a new game of that size counts 0.03 to
  // 0.07 too. A game of the usual size saved by the code of version 4 or 5 counts about 0.01, like a
  // new one; by that of version 1, 0.026 in the third year and then about 0.012
  // (docs/calibrazione-strato-2a.md, "Le partite già iniziate").
  // Then the rules for games that last for centuries, four of them and no number: an estate with nothing in it finds no heir (no
  // person made, so no draw and no id), people with no part in anything beyond what new companies may need leave the
  // scene, on opening and each 1 January (who founds a company is drawn from a shorter list), a new company never takes
  // the name of an ended one still remembered, and listed shares beyond € 1,000 are split. With the four switched off
  // and everything else in place, all four games came to what the engine of before gave, to the last digit.
  // Before it: b293e9f4416293ec8c555fe87c3ad1180610629932433e6efcd398266e3b4eaa
  'v1-eaf46b6.vgsave': '3cf7caee01b7ae4f614d8693dccd233b7a78f93f8410004268b6a28c69b7d94f',
  'v2-7c29552.vgsave': '3cf7caee01b7ae4f614d8693dccd233b7a78f93f8410004268b6a28c69b7d94f',
  // Fame (Task 3) moved neither. The stars of a person (Task 4) moved both, as planned
  // ("Scelte da confermare" 3): the opinion of every CEO was drawn again, once, so in games
  // where a name has a price the beliefs of the market head elsewhere month by month, and
  // investors and voters who read those stars choose otherwise. No price moved on the day
  // of opening (tested above and in peopleStars.test.ts).
  // At 9b3d60a and after Task 3: 44ab70bc31a659fc3730e06c62eb1bc63bd3f3c7153bd49dc0604e68e6e0a6b5
  // After Task 4 (and the fix to how people see themselves, which moved nothing here):
  // d2df9ba6d17cd1438ce27349329eb2909e030ae3435eedfb8ae67ed896f4aced
  // After Task 5, unmoved by Task 6: 57b6978001d607110040e051b63e972d10d61e0e0bab4c1c1f0ea00d9914b886
  // After R66: 9ff7e93fc691ae737ae08e9f9dcc96884808b6df8ad306d1bd7093fc3f64a1d0. Then boards (see above):
  // 0fb19be745ae02f4f6058ad1cb4d6de1b6a15d606c14f06343ac67a613752e26, unmoved by the votes of boards (Task 8).
  // Then, on purpose (rulings R68 and R69), a rule about who sits and not a number of the
  // accounts: nobody run by the game is sent to more than five boards (`team.board.maxSeats`,
  // which an old game gets too), where attention alone allowed twenty. In this game, the
  // largest of the four, the boards formed on opening would have sent the most famous people
  // to a sixth: somebody else of those drawn goes instead, or somebody new, so other people
  // sit, other ids are taken and the generator stands elsewhere. With `maxSeats` at 20 and
  // the rest of the change in place the value above was reproduced (checked before
  // re-pinning); the other three games never reached a sixth seat within the year and kept theirs.
  // After the cap: 9d529b7fd2c0943eb7ac23c2fc966b57dbc5230845c785e93b7f0e28cabb5606. Then who decides
  // what (Task 9, see above): 3c1f22eeddc26e95811c0f27e4d5e46a5246605784704fee118e197b200ba5b5.
  // Then the seats frozen during a vote (ruling R70, see above):
  // c9d8a5882b39237e87ec042825b62fb0254567127e58aa1293a91775c5a2d147. Then two quiet years (ruling R71, see above):
  // 6cee9c4d3742d8e1e46d2d14b64cd747662ef20c407f62b12198fee08a6f7106. Then the calibration of delivery 2A (see above).
  // After it: bebb7545eb76e95627afa4a4d37c587b618da55c18572028772c27fc3768042c.
  // Then, on purpose (the owner's ruling R81), a rule about who sits and not a number: whoever has more
  // than half of the shares has the majority of the board, from the day the game is opened. Other people
  // sit and are drawn, here and in the next game; the first two games have the same year as before, for
  // nobody new is drawn in them. With that rule alone switched off all four values above came back
  // (checked before re-pinning): the head of the product and the table of fame, which came with it, move
  // nothing in these games, where both are worth nothing.
  // Then the rules for games that last for centuries (see above). Before them:
  // bff3e076eae4e1b6fbce9ebeb2ae08a2be938072e88b62134734a24668dffaad
  'v4-5237c85.vgsave': '7c5d4a48d50929adfd7fba3277dc3a521d0dcf90bf3ace18f77846353f297a26',
  // At 9b3d60a and after Task 3: 00f5d53c6de07f3a9325e91c6c5628fa5aa7f7be60db2b1d43a615388c4ce494
  // After Task 4: f6d6cc0eb38f679b6cfd6407657bab8665a0e03bef27609a59b1cbe8c182acdb
  // After Task 5, unmoved by Task 6: 239e661e495303b53fb1f45903958f95f644c658b932b15d0c27b078d7ad53ac
  // After R66: 52c72ce77ee6efedce955c8ccf32f72de8a7f69d8879cc34c7843ff582682bb8. Then boards (see above).
  // After boards, unmoved by Task 8: f7af3de7ffdf70763a428daa3507d005c640aa00c1816bb8fd8335c26eaa7c2e.
  // Then who decides what (Task 9, see above): 7f5c92c14c045a8cd17eaa5eba47b17df00e01e2d09717c5f6403f46c06476e1.
  // Then two quiet years (ruling R71, see above): 523ed28c12165765abab459e910bb91a45d22825c94c5aab53a5ee4726a6b881.
  // Then the calibration of delivery 2A (see above).
  // After it: 5dbaeaa7d05d3b207e7e37bec90a91abfff9aa7fe370e92459f3fbf0a1704537. Then the majority of the boards (R81, see above).
  // Then the rules for games that last for centuries (see above). Before them:
  // eaa4ef3e6b4ca19195839038c2b993b5307e90d82dbc18958ebf02d08e966ac2
  'v5-f7bf1d2.vgsave': '59f696bdbdde1d0a4a82bd173e5ac53e5108f51821ceeb399e4c1a493c7288d2',
};

function economyOf(w: World): string {
  const companies = w.companyIds.map((id) => {
    const { revenueM, costsM, price, nameFactor, marketView, maturity } = w.companies[id]!;
    return [id, revenueM, costsM, price, nameFactor, marketView, maturity];
  });
  return createHash('sha256')
    .update(JSON.stringify({ companies, rng: w.rng, cash: totalCash(w), day: w.day }))
    .digest('hex');
}

describe.each(fixtures)('%s', (name) => {
  it('is, a year on, where it was pinned: its formulas have not moved', () => {
    const w = deserialize(read(name));
    advanceDays(w, 365);
    expect(w.companyIds.length).toBeGreaterThan(0);
    expect(economyOf(w)).toBe(A_YEAR_ON[name]);
  }, 120_000);

  it('dates each CEO from the post the save recorded, or from the foundation', () => {
    const before = beforeTeams(name);
    const w = deserialize(read(name));
    let later = 0;
    for (const c of Object.values<any>(before.companies)) {
      const post = before.roles.find((r: any) => r.kind === 'ceo' && r.companyId === c.id && r.personId === c.ceoId);
      const since = post === undefined ? c.foundedDay : post.sinceDay;
      expect(w.companies[c.id]!.ceoSinceDay, `company ${c.id}`).toBe(since);
      if (since !== c.foundedDay) later += 1;
    }
    expect(later).toBe(LATER_CEOS[name]);
  });

  it(`opens a real save of ${name}`, () => {
    const w = deserialize(read(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect(checkInvariants(w)).toEqual([]);
    const { team, fame, abilities, jobs, setbacks, founder, traits, creation, study, bonds, lifeEvents, dynasty, marriage, children, upbringing, placing, health, holding, estate, houses, publicLife, bargain, ...before } = w.pack.params;
    expect(abilities).toEqual(ABILITIES_FOR_OLD_GAMES);
    // The day of opening is noted, for those already past the age of retirement (see below).
    expect(team).toEqual({
      ...TEAM_FOR_OLD_GAMES, retireSpreadFromDay: w.day, board: { ...TEAM_FOR_OLD_GAMES.board, ...BOARD_FOR_OLD_GAMES },
    });
    expect(fame).toEqual({ ...FAME_FOR_OLD_GAMES, events: { ...FAME_FOR_OLD_GAMES.events, leftEarly: LEFT_EARLY_FOR_OLD_GAMES } });
    expect([jobs, setbacks, founder]).toEqual([JOBS_FOR_OLD_GAMES, SETBACK_RULES_FOR_OLD_GAMES, FOUNDER_FOR_OLD_GAMES]);
    expect({ traits, creation, study, catalogue: w.pack.traits }).toEqual(CHARACTER_FOR_OLD_GAMES);
    expect({ bonds, lifeEvents, dynasty, marriage, children, upbringing, placing, health, holding, estate, houses, publicLife, bargain }).toEqual(withFamilies(RELATIONS_FOR_OLD_GAMES));
    expect(w.pack.lifeEvents).toEqual([...LIFE_EVENTS_FOR_OLD_GAMES, ...FAMILY_CARDS_FOR_OLD_GAMES, ...HOLDING_CARDS_FOR_OLD_GAMES, ...ESTATE_CARDS_FOR_OLD_GAMES, ...PUBLIC_CARDS_FOR_OLD_GAMES]);
    // Model, knowledge and every other number it had: none has moved. One is written down
    // that was a rule of the engine until now: the reserve a dividend leaves (tested below).
    const had = beforeTeams(name).pack.params;
    // What keeps a world within bounds leaves a young game alone until its thirtieth year, like a new one.
    const { long } = before.model;
    expect(long).toMatchObject({ fromDay: addMonths(w.startDay, 360), ramp: [0, 30], marketsFade: [20, 70] });
    expect(before).toEqual({ ...had, knowledge: { ...had.knowledge, ...KNOWLEDGE_FOR_OLD_GAMES }, model: { ...had.model, ...MODEL_FOR_OLD_GAMES, long } });
  });

  it('keeps the player\'s money and shares', () => {
    const raw = JSON.parse(read(name));
    const w = deserialize(read(name));
    const player = w.playerId!;
    expect(player).toBe(raw.playerId);
    expect(w.cash[player]).toBe(raw.cash[player]);
    const held = (companies: Record<string, any>) => Object.values(companies)
      .flatMap((c) => (c.shares[player] === undefined ? [] : [[c.id, c.shares[player]]]));
    expect(held(raw.companies).length).toBeGreaterThan(0);
    expect(held(w.companies)).toEqual(held(raw.companies));
  });

  it('moves no price on the day it is opened', () => {
    const before = beforeTeams(name);
    const w = deserialize(read(name));
    const beliefs = (companies: Record<string, any>) => Object.values(companies)
      .map((c) => [c.id, c.nameFactor, c.marketView, c.maturity, c.price]);
    expect(beliefs(w.companies)).toEqual(beliefs(before.companies));
    expect(Object.values(w.companies).map((c) => c.history)).toEqual(Object.values<any>(before.companies).map((c) => c.history));
    expect(w.markets).toEqual(before.markets);
    if (JSON.parse(read(name)).version <= 2) {
      // Games where the name of a company and the opinion of the stock market cost nothing.
      for (const c of Object.values(w.companies)) {
        expect([c.nameFactor, c.marketView]).toEqual([1, 1]);
        expect([0, 1]).toContain(c.maturity);
      }
    }
  });

  it('keeps the reserve of six months of costs that its dividends always left', () => {
    expect(beforeTeams(name).pack.params.model.dividendReserveMonths).toBeUndefined();
    const w = deserialize(read(name));
    expect(w.pack.params.model.dividendReserveMonths).toBe(6);
    expect(MODEL_FOR_OLD_GAMES).toEqual({ dividendReserveMonths: 6 });
    // A game of today leaves less: the rule changed for new games only.
    expect(loadDataPack(rawFittizioIt).params.model.dividendReserveMonths).toBe(2);
  });

  it('gives everybody a fame and every company a course', () => {
    const w = deserialize(read(name));
    const living = Object.values(w.persons).filter((p) => p.deathDay === null);
    for (const p of living) {
      expect(p.repIndustry).toBeGreaterThanOrEqual(0);
      expect(p.repIndustry).toBeLessThanOrEqual(1);
    }
    expect(new Set(living.map((p) => p.repIndustry)).size).toBeGreaterThan(living.length / 2);
    expect(w.persons[w.playerId!]!.repIndustry).toBe(FAME_FOR_OLD_GAMES.initial[0]);
    // Whoever leads a company with a past is better known than a newcomer can be.
    const [, most] = FAME_FOR_OLD_GAMES.initial;
    expect(Object.values(w.companies).some((c) => w.persons[c.ceoId]!.repIndustry > most)).toBe(true);
    const leaders = new Set(Object.values(w.companies).map((c) => c.ceoId));
    for (const p of living) if (!leaders.has(p.id)) expect(p.repIndustry).toBeLessThanOrEqual(most);
    for (const c of Object.values(w.companies)) {
      expect(c.course).toBe('balance');
      expect(c.ceoSinceDay).toBeLessThanOrEqual(w.day);
      expect(c.ceoSinceDay).toBeGreaterThanOrEqual(c.foundedDay);
      expect(c.ceoPayM).toBe(0);
      expect(c.execs).toEqual({ finance: null, operations: null, commercial: null, product: null });
    }
    // People open to a post come with the opening, for the companies to hire from month by month.
    expect(w.talent).toHaveLength(Math.ceil(TEAM_FOR_OLD_GAMES.talentPerCompany * w.companyIds.length));
    const before = JSON.parse(read(name));
    for (const id of w.talent) {
      expect(before.persons[id]).toBeUndefined();
      expect(w.persons[id]).toMatchObject({ deathDay: null, isPlayer: false });
      // They work nowhere yet; some already sit on a board.
      for (const role of w.roles[id] ?? []) expect(['director', 'chair']).toContain(role.kind);
    }
    expect(w.player!.careerHistory).toEqual([]);
  });

  it('keeps every post there was, by person', () => {
    const raw = JSON.parse(read(name));
    const w = deserialize(read(name));
    const order = (a: any, b: any) => a.personId - b.personId || a.companyId - b.companyId;
    const before = raw.roles.map((r: any) => ({ ...r, area: null })).sort(order);
    // Seats on the boards formed at the opening are posts too: new ones.
    const sits = (role: { kind: string }) => role.kind === 'director' || role.kind === 'chair';
    expect(Object.values(w.roles).flat().filter((role) => !sits(role))).toEqual(before);
    for (const m of Object.values(w.motions)) {
      expect(m).toMatchObject({ body: 'assembly', votingFromDay: m.openedDay, deferredOnce: false, backers: [], order: 0 });
    }
    for (const r of Object.values(w.rounds)) expect(r).toMatchObject({ seatOffered: false, seatRequests: [] });
  });

  it('has a whole board for every company with a shareholder who is not a founder', () => {
    const w = deserialize(read(name));
    const { maxSize } = w.pack.params.team.board;
    let boards = 0;
    for (const c of Object.values(w.companies)) {
      const outside = Object.keys(c.shares).some((id) => !isFounder(w, c, Number(id)));
      expect(c.board !== null, `company ${c.id}`).toBe(outside);
      if (c.board === null) continue;
      boards += 1;
      const { size, seats, chairId, investorRights } = c.board;
      expect(size, `company ${c.id}`).toBeGreaterThanOrEqual(3);
      expect(size, `company ${c.id}`).toBeLessThanOrEqual(maxSize);
      expect(seats, `company ${c.id}`).toHaveLength(size);
      expect(seats.map((seat) => seat.personId), `company ${c.id}`).toContain(chairId);
      // No round of before gave a protected seat.
      expect(investorRights).toEqual([]);
      for (const seat of seats) expect(seat.sinceDay).toBe(w.day);
    }
    expect(boards).toBeGreaterThan(0);
    // Nobody run by the game has more to do than the attention there is.
    const { attentionLimit } = w.pack.params.team;
    for (const id of Object.keys(w.roles).map(Number)) {
      if (id !== w.playerId) expect(attentionOf(w, id), `person ${id}`).toBeLessThanOrEqual(attentionLimit);
    }
    expect(checkInvariants(w)).toEqual([]);
  });

  it('opens the same way twice', () => {
    expect(JSON.stringify(deserialize(read(name)))).toBe(JSON.stringify(deserialize(read(name))));
  });

  it('goes on for two years', () => {
    const w = deserialize(read(name));
    const params = structuredClone(w.pack.params);
    const opened = w.day;
    const asked = new Set<number>();
    for (let month = 0; month < 24; month++) {
      advanceDays(w, 30);
      expect(checkInvariants(w), `month ${month}`).toEqual([]);
      for (const m of Object.values(w.motions)) {
        if (m.openedDay > opened && ['replaceCeo', 'seekSale', 'liquidation'].includes(m.kind)) asked.add(m.id);
      }
    }
    // Ruling R71: for two years nobody run by the game asks for a CEO to go, for a sale or for a
    // closure (the player of these saves asks for nothing), so no CEO is voted out. Before, 52 / 63 / 88
    // of them were in the first year of these games (v1 and v2 / v4 / v5).
    expect([...asked]).toEqual([]);
    const dismissed = w.news.filter((n) => n.day > opened && n.kind === 'ceoChanged' && n.data.how === 'dismissed');
    expect(dismissed).toEqual([]);
    expect(totalCash(w)).toBe(0);
    expect(w.pack.params).toEqual(params);
    // Companies have hired meanwhile, and it has cost them nothing: the accounts are those of before.
    const companies = Object.values(w.companies);
    const hired = companies.flatMap((c) => Object.values(c.execs).filter((exec) => exec !== null));
    expect(hired.length).toBeGreaterThan(0);
    for (const c of companies) {
      expect(teamPayM(w, c), `company ${c.id}`).toBe(0);
      // Whoever has bought another company since its last month carries that one's costs too.
      const last = c.history.at(-1);
      const bought = Object.values(w.tombstones).some((t) => t.acquirerId === c.id && t.endedDay >= (last?.day ?? 0));
      if (last !== undefined && !bought) expect(c.costsM, `company ${c.id}`).toBe(c.revenueM - last.profit);
    }
  }, 120_000);
});
/* eslint-enable @typescript-eslint/no-explicit-any */

describe('those already past the age of retirement when an old game is opened', () => {
  /** Days on which somebody retired from the head of a company, in the days that follow the opening. */
  function retirements(name: string, days: number) {
    const w = deserialize(read(name));
    const from = w.day;
    const byDay: Record<number, number> = {};
    let seen = new Set(w.news.map((n) => n.id));
    for (let i = 0; i < days; i++) {
      advanceDays(w, 1);
      for (const n of w.news) {
        if (seen.has(n.id) || n.kind !== 'ceoChanged' || n.data.how !== 'retired') continue;
        byDay[w.day - from] = (byDay[w.day - from] ?? 0) + 1;
      }
      seen = new Set(w.news.map((n) => n.id));
    }
    return { w, from, byDay };
  }

  it('leave over the twelve months that follow, not all on the first 1 January', () => {
    const { w, from, byDay } = retirements('v4-5237c85.vgsave', 400);
    const { team } = w.pack.params;
    expect(team.retireSpreadFromDay).toBe(from);
    const counts = Object.values(byDay);
    const total = counts.reduce((a, b) => a + b, 0);
    // A dozen CEOs were past the age: they used to go together. (Eleven retire since shareholders run
    // by the game ask for votes on a CEO, Task 9: one of the old is voted out before their month.)
    expect(total).toBeGreaterThanOrEqual(10);
    // The most on one day is the 1 January inside these 400 days, when those who came of age meanwhile go
    // with whoever of the old had that month: fewer than half of them all, where they used to be all.
    expect(Math.max(...counts)).toBeLessThan(total / 2);
    // Fifteen CEOs past the age: who of them resigns or dies before their month is up to the draws
    // (twelve retire, in seven different months, since boards draw their directors at the opening).
    expect(counts.length).toBeGreaterThanOrEqual(6);
    // A year on, nobody who was of that age at the opening still leads a company or works in one.
    const old = (id: number) => id !== w.playerId && w.persons[id] !== undefined
      && yearsBetween(w.persons[id]!.birthDay, from) >= team.retireAge;
    for (const id of w.companyIds) {
      const c = w.companies[id]!;
      // Not a company one of them has founded since: whoever founds leads, at any age, until the next 1 January.
      if (c.foundedDay > from) continue;
      expect(old(c.ceoId), `CEO of ${id}`).toBe(false);
      for (const exec of Object.values(c.execs)) expect(exec !== null && old(exec.personId)).toBe(false);
    }
    expect(checkInvariants(w)).toEqual([]);
  }, 120_000);

  it('is a rule of old games only: a game of today has no such year', () => {
    expect(loadDataPack(rawFittizioIt).params.team.retireSpreadFromDay).toBeNull();
    expect(TEAM_FOR_OLD_GAMES.retireSpreadFromDay).toBeNull();
  });
});

describe('a small save made by hand', () => {
  const [FOUNDER, LEADER, GONE, NEWCOMER] = [11, 12, 13, 14];
  const person = (id: number) => ({ id, deathDay: null, isPlayer: false, repIndustry: 0 });
  const company = (id: number, ceoId: number, stage: string, listed: boolean) => ({ id, ceoId, stage, listed, foundedDay: 100 + id });
  const post = (personId: number, companyId: number, sinceDay: number) => ({ personId, companyId, kind: 'ceo', sinceDay });
  const save = () => ({
    version: 5,
    seed: 77,
    persons: Object.fromEntries([FOUNDER, LEADER, GONE, NEWCOMER].map((id) => [id, person(id)])),
    companies: {
      // Led by who founded it; by who came later; by somebody the posts do not know.
      20: company(20, FOUNDER, 'seed', false),
      21: company(21, LEADER, 'early', false),
      22: company(22, NEWCOMER, 'growth', false),
      // The same leader again, three times: one listed and mature, two of less account.
      23: company(23, LEADER, 'mature', true),
      24: company(24, LEADER, 'decline', false),
      25: company(25, LEADER, 'growth', false),
    },
    roles: [
      post(FOUNDER, 20, 120), post(LEADER, 21, 500),
      // The post of who led the company once, never taken away: it does not date the one who leads it now.
      post(GONE, 22, 300),
      post(LEADER, 23, 123), post(LEADER, 24, 700), post(LEADER, 25, 125),
    ],
    motions: {},
    rounds: {},
    player: null,
    pack: { params: {} },
  });

  it('dates a CEO from the foundation when the post recorded is somebody else\'s', () => {
    const { companies } = toTeamShape(save());
    expect(Object.values(companies as Record<string, { ceoSinceDay: number }>).map((c) => c.ceoSinceDay)).toEqual([120, 500, 122, 123, 700, 125]);
  });

  it('makes a vote on the CEO still awaiting its outcome name who leads the company now', () => {
    const motion = (companyId: number, kind: string, status: string, reported: boolean) =>
      ({ companyId, kind, status, reported, openedDay: 900, payload: {} });
    const raw = {
      ...save(),
      motions: {
        30: motion(20, 'replaceCeo', 'open', false),
        31: motion(21, 'replaceCeo', 'passed', false),
        // Carried out, cancelled, about something else, or of a company that is gone: left as they are.
        32: motion(22, 'replaceCeo', 'passed', true),
        33: motion(23, 'replaceCeo', 'void', false),
        34: motion(24, 'dividend', 'open', false),
        35: motion(99, 'replaceCeo', 'open', false),
      },
    };
    const { motions } = toTeamShape(raw);
    const payloads = Object.values(motions as Record<string, { payload: object }>).map((m) => m.payload);
    expect(payloads).toEqual([{ ceoId: FOUNDER }, { ceoId: LEADER }, {}, {}, {}, {}]);
    expect(raw.motions[30].payload).toEqual({});
  });

  it('makes whoever leads several companies known for the largest of them, once', () => {
    const { persons } = toTeamShape(save());
    const { initial: [lo, hi], worldgenByStage: byStage, worldgenListed } = FAME_FOR_OLD_GAMES;
    const born = (id: number) => lo + (hi - lo) * hash01(77, id, 8);
    expect(persons[FOUNDER].repIndustry).toBe(born(FOUNDER) + byStage.seed);
    expect(persons[NEWCOMER].repIndustry).toBe(born(NEWCOMER) + byStage.growth);
    expect(persons[GONE].repIndustry).toBe(born(GONE));
    // Mature and listed: more than early, decline and growth, and not all of them added up.
    expect(byStage.mature + worldgenListed).toBeGreaterThan(Math.max(byStage.early, byStage.decline, byStage.growth));
    const largest = byStage.mature + worldgenListed;
    expect(persons[LEADER].repIndustry).toBe(born(LEADER) + largest);
    expect(born(LEADER) + largest).toBeLessThan(1);
  });
});

it('the neutral defaults have the shape of the pack of today', () => {
  const raw = structuredClone(rawFittizioIt);
  const board = { ...TEAM_FOR_OLD_GAMES.board, ...BOARD_FOR_OLD_GAMES };
  const fame = { ...FAME_FOR_OLD_GAMES, events: { ...FAME_FOR_OLD_GAMES.events, leftEarly: LEFT_EARLY_FOR_OLD_GAMES } };
  Object.assign(raw.params, { team: { ...TEAM_FOR_OLD_GAMES, board }, fame, abilities: ABILITIES_FOR_OLD_GAMES });
  expect(() => loadDataPack(raw)).not.toThrow();

  const still = { idea: 0, seed: 0, early: 0, growth: 0, mature: 0, decline: 0 };
  const plain = { growthM: 0, costs: 1, noise: 1 };
  const neutral = {
    execSalaryM: still,
    ceoPayM: still,
    salaryPerStar: 0,
    grantProbability: 0,
    vacantEffect: 1,
    effects: {
      commercialGrowth: 0, fameSalesY: [0, 0, 0, 0, 0], operationsCosts: 0, financeOverhead: 0, financeRoundPrice: 0,
      productDriftM: 0, productFadeM: 0, fameConviction: 0, chairFameWeight: 0.3,
    },
    course: { growth: plain, balance: plain, profit: plain },
  };
  expect(TEAM_FOR_OLD_GAMES).toMatchObject(neutral);
  // Who sits where was copied from the pack as calibrated at the end of delivery 2A (Task 14), and is
  // frozen from then on: the pack of later versions may change, an old game keeps these.
  expect(TEAM_FOR_OLD_GAMES.board).toMatchObject({ fundsAskSeat: true, fundSeatMinStake: 0.25, poorCeoStars: 2.25, askCooldownDays: 360, fundExitYears: 10 });
  expect(TEAM_FOR_OLD_GAMES.quitYearly).toBe(0.14);
  expect(FAME_FOR_OLD_GAMES.richListPerCompany).toBe(0.05);
});

it('does not share its numbers between the games it opens', () => {
  const [a, b] = [deserialize(read(fixtures[0]!)), deserialize(read(fixtures[0]!))];
  a.pack.params.team.attentionLimit = 1;
  a.pack.params.fame.initial[0] = 1;
  expect(b.pack.params.team.attentionLimit).toBe(100);
  expect(TEAM_FOR_OLD_GAMES.attentionLimit).toBe(100);
  expect(FAME_FOR_OLD_GAMES.initial[0]).toBe(0.1);
});
