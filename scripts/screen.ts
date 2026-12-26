/**
 * A quick look at what a change does to the scripted players, in a minute or two:
 * enough to see the direction, not to prove anything (that is the soak suite's job).
 * Every number is how many times the start a player has at the end; X is bankrupt.
 *
 *   npx tsx scripts/screen.ts prices                 ways to exploit a price
 *   npx tsx scripts/screen.ts choice                 ways to choose companies
 *   npx tsx scripts/screen.ts career                 posts held for gain, and what they show
 *   npx tsx scripts/screen.ts founder                who founds companies: money in hand for the tricks, all they have for the honest
 *   npx tsx scripts/screen.ts careful,outsider --seeds 1,2,3,4 --years 20
 *   ... --set model.reputation.perQualityStar=0.8 --set knowledge.holderStarsHalfWidth=1
 *
 * Only on tuning seeds, never on those of tests/soak (see `soakSeeds`).
 */
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import type { PlayerSetup } from '../src/engine';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { growthFollower, lagTrader, newsTrader, passageTrader, signsBuyer, valueTrader, youngGiants } from '../tests/soak/market';
import { doublings } from '../tests/soak/doublings';
import { boardRaider, courseController, fameFollower, managementFollower, saleFollower, seatBuyer, seatToggler } from '../tests/soak/board';
import { chairPlayer, insider, insiderBlind, insiderTrader, potentialFarmer } from '../tests/soak/career';
import { eventRaider } from '../tests/soak/events';
import { playFlipper, TACTICS } from '../tests/soak/flipper';
import {
  buyBackAndClose, flipFounder, founder, founderInvestor, handsOff, hastyFounder, ideaSeller, ideaShopper, ownMoneyAdder, ownPayer, poolPlayer, raiseAndClose, relativesSeller, resumeFounder, selfBuyer, serialFounder,
} from '../tests/soak/founders';
import type { FounderRule } from '../tests/soak/founders';
import { famous, playFounder, wellConnected } from '../tests/soak/foundlife';
import { careful, CAREFUL, median, playGame, STRATEGIES } from '../tests/soak/players';
import type { StrategyName } from '../tests/soak/players';
import { prelisting } from '../tests/soak/prelisting';
import { gateWaiter } from '../tests/soak/stages';
import {
  buyer, cardNews, cardSeller, cheapRound, giantSaver, jobHopper, offerTrader, oneJob, payAndFail, postCollector, seatSwitcher, selfDealer, together,
} from '../tests/soak/work';

/** Times the start after each of `YEARS` played, and at the end. */
type Outcome = { times: number[]; bankrupt: boolean };
type Play = (seed: number, years: number) => Outcome;

const YEARS = [2, 5, 10, 20, 30];
const shownYears = (years: number) => YEARS.filter((y) => y < years).concat(years);

/** With the start asked for, unless the play only makes sense with one of its own. */
const game = (rule: Parameters<typeof playGame>[0], own?: PlayerSetup['start'], endowment = 0, enters = 0): Play => (seed, years) => {
  const start = own ?? (values.start as PlayerSetup['start']);
  const { world, ends } = playGame(rule, { seed, start, years, enters, endowment });
  const cash = world.pack.params.starts[start].cash + endowment;
  return { times: shownYears(years).map((y) => ends[y - 1]!.worth / cash), bankrupt: ends.at(-1)!.bankrupt };
};
const flipper = (tactics: Partial<typeof TACTICS>): Play => (seed, years) => (
  {
    times: shownYears(years).map((y) => playFlipper(seed, y, { ...TACTICS, ...tactics }).worth / 500_000_00),
    bankrupt: false,
  });

/** Who founds companies: the money in hand, which is what a trick is judged on, or with `all` what their shares look worth as well. */
const founding = (rule: FounderRule, options: Omit<Parameters<typeof playFounder>[1], 'seed'> = {}, all = false): Play => (seed, years) => {
  const { years: ends, start, bankrupt } = playFounder(rule, { seed, start: 'modest', ...options, years });
  return { times: shownYears(years).map((y) => ends[y - 1]!).map(({ inHand, onPaper, grown }) => (inHand + (all ? onPaper + grown : 0)) / start), bankrupt };
};
const SERIAL = { chooses: true, waits: true }, SERIAL_ALL = { ...SERIAL, adds: true, raises: true, leads: true };

const PLAYS: Record<string, Play> = {
  ...Object.fromEntries((Object.keys(STRATEGIES) as StrategyName[]).map((name) => [name, game(name)])),
  careful: game(() => careful({ ...CAREFUL, ...(JSON.parse(values.careful) as Partial<typeof CAREFUL>) })),
  doublings: game(doublings),
  prelisting: game(prelisting),
  replaceCeo: game(eventRaider({ kinds: ['replaceCeo'], patience: 0 })),
  // Whole companies are out of reach of the medium start.
  dividend: game(eventRaider({ kinds: ['dividend'], patience: 0 }), 'large'),
  seekSale: game(eventRaider({ kinds: ['seekSale'], patience: 0 }), 'large'),
  liquidation: game(eventRaider({ kinds: ['liquidation'], patience: 0 }), 'large'),
  boardCeo: game(boardRaider({ kinds: ['replaceCeo'], patience: 0 }), 'large'),
  boardDividend: game(boardRaider({ kinds: ['dividend'], patience: 0 }), 'large'),
  boardCourse: game(boardRaider({ kinds: ['course'], patience: 180 }), 'large'),
  followCeo: game(managementFollower({ signal: 'ceo', hold: 180 })),
  followChair: game(managementFollower({ signal: 'chair', hold: 180 })),
  followCourse: game(managementFollower({ signal: 'course', hold: 180 })),
  famousPrivate: game(fameFollower({ hold: 400, listed: false }), 'large'),
  famousListed: game(fameFollower({ hold: 400, listed: true })),
  saleFollower: game(saleFollower),
  // Owning a mature company takes tens of millions: somebody already rich.
  courseControl: game(courseController({ hold: 900 }), 'large', 150_000_000_00),
  controlStrip: game(courseController({ hold: 400, strip: true }), 'large', 150_000_000_00),
  seatBuyer: game(seatBuyer({ hold: 365 })),
  seatToggler: game(seatToggler({ fifths: 1 }), 'large'),
  chair180: game(chairPlayer({ hold: 180 }), 'large'),
  chair730: game(chairPlayer({ hold: 730 }), 'large'),
  farmer: game(potentialFarmer(), 'large'),
  insider: game(insider(), 'large'),
  // The same posts and the same rule, on what everybody sees: only the ratio of the two says something.
  insiderBlind: game(insiderBlind(), 'large'),
  insiderTrader: game(insiderTrader(), 'large', 150_000_000_00),
  payAndFail: game(payAndFail({}), 'large'),
  payAndLeave: game(payAndFail({ leaves: 366 }), 'large'),
  postCollector: game(postCollector({}), 'large'),
  cheapRound: game(cheapRound({ price: 'least' }), 'large'),
  fairRound: game(cheapRound({ price: 'estimate' }), 'large'),
  cheapResigner: game(cheapRound({ price: 'least', resigns: true }), 'large'),
  selfDealer: game(selfDealer({}), 'large', 150_000_000_00),
  cardSeller: game(cardSeller({}), 'large'),
  cardResigner: game(cardSeller({ resigns: true }), 'large'),
  cardListed: game(cardSeller({ listed: true }), 'large', 300_000_000_00),
  cardNews: game(cardNews({})),
  // Giants are old. Here they only go after those of others: in the soak they are put at the head of some.
  giantSaver: game(giantSaver({}), 'large', 1_500_000_000_00, 35),
  offerTrader: game(offerTrader({})),
  jobHopper: game(jobHopper({ stay: 0 }), 'large'),
  jobYear: game(jobHopper({ stay: 366 }), 'large'),
  seatSwitcher: game(seatSwitcher({}), 'large', 150_000_000_00),
  farmerAtWork: game(together(potentialFarmer(), jobHopper({ stay: 400 }), buyer({})), 'large', 150_000_000_00),
  // No tricks: who works, and who does nothing at all. With the medium start a salary counts.
  oneJob: game(oneJob({})),
  valueWeekly: game(valueTrader(1)),
  valueQuarterly: game(valueTrader(13)),
  newsTrader: game(newsTrader),
  passageBefore: game(passageTrader('before')),
  passageAfter: game(passageTrader('after')),
  passageSettled: game(passageTrader('settled')),
  lagPricesPhase: game(lagTrader({ signal: 'prices', phases: true })),
  lagPrices: game(lagTrader({ signal: 'prices', phases: false, every: 4 })),
  lagProfitsPhase: game(lagTrader({ signal: 'profits', phases: true })),
  // In a world old enough for the rules that keep it within bounds.
  signs40: game(signsBuyer(26), undefined, 0, 40),
  signs62: game(signsBuyer(52), undefined, 0, 62),
  growth38: game(growthFollower, undefined, 0, 38),
  growth62: game(growthFollower, undefined, 0, 62),
  young30: game(youngGiants, undefined, 0, 30),
  young38: game(youngGiants, undefined, 0, 38),
  young62: game(youngGiants, undefined, 0, 62),
  index62: game('index', undefined, 0, 62),
  index38: game('index', undefined, 0, 38),
  stages: game(gateWaiter()),
  flipper: flipper({}),
  bigRounds: flipper({ part: 0.5, size: 0.5, cheap: 1.02 }),
  flipFounder: founding(flipFounder({ weeks: 5 })),
  flipFounderBig: founding(flipFounder({ weeks: 9, part: 0.5 }), { start: 'medium' }),
  serialFounder: founding(serialFounder({})),
  serialChooses: founding(serialFounder(SERIAL)),
  serialRaises: founding(serialFounder(SERIAL_ALL)),
  serialFamous: founding(serialFounder(SERIAL_ALL), { arrange: famous }),
  ideaSeller: founding(ideaSeller),
  relatives: founding(relativesSeller, { start: 'medium', arrange: wellConnected }),
  ideaShopper: founding(ideaShopper, { start: 'medium' }),
  raiseAndClose: founding(raiseAndClose),
  buyBackAndClose: founding(buyBackAndClose, { start: 'medium', arrange: famous }),
  ownMoneyAdder: founding(ownMoneyAdder, { start: 'medium', arrange: famous }),
  ownPayer: founding(ownPayer),
  selfBuyer: founding(selfBuyer({}), { start: 'medium' }),
  poolPlayer: founding(poolPlayer, { start: 'medium' }),
  resumeDay: founding(resumeFounder({ stays: false })),
  resumeStays: founding(resumeFounder({ stays: true })),
  resumeNone: founding(resumeFounder({ stays: false, founds: false })),
  founderLeast: founding(founder({ capital: 'least' }), {}, true),
  founderMost: founding(founder({ capital: 'most' }), { start: 'medium' }, true),
  handsOff: founding(handsOff({ capital: 'least' }), {}, true),
  hastyFounder: founding(hastyFounder({ capital: 'least' }), {}, true),
  founderInvestor: founding(founderInvestor, { start: 'medium' }, true),
};
const SETS: Record<string, string> = {
  prices: 'replaceCeo,dividend,seekSale,liquidation,boardCeo,boardDividend,boardCourse,followCeo,followChair,followCourse,famousPrivate,famousListed,saleFollower,courseControl,controlStrip,seatBuyer,seatToggler,flipper,bigRounds,prelisting,stages,valueWeekly,valueQuarterly,newsTrader,lagPricesPhase,lagPrices,lagProfitsPhase,passageBefore,passageAfter,passageSettled',
  old: 'signs40,signs62,growth38,growth62,young30,young38,young62,index38,index62',
  board: 'replaceCeo,dividend,boardCeo,boardDividend,boardCourse,followCeo,followChair,followCourse,famousPrivate,famousListed,saleFollower,courseControl,controlStrip,seatBuyer,seatToggler',
  listed: 'passageBefore,passageAfter,passageSettled,valueWeekly,valueQuarterly,newsTrader,lagPricesPhase,lagPrices,lagProfitsPhase,index',
  career: 'chair180,chair730,farmer,insiderTrader,insider,insiderBlind,boardCeo,payAndFail,payAndLeave,postCollector,cheapRound,fairRound,cheapResigner,selfDealer,cardSeller,cardResigner,cardListed,cardNews,giantSaver,jobHopper,jobYear,offerTrader,seatSwitcher,farmerAtWork,oneJob',
  founder: 'flipFounder,flipFounderBig,serialFounder,serialChooses,serialRaises,serialFamous,ideaSeller,relatives,ideaShopper,raiseAndClose,buyBackAndClose,ownMoneyAdder,ownPayer,selfBuyer,poolPlayer,resumeDay,resumeStays,resumeNone,founderLeast,founderMost,handsOff,hastyFounder,founderInvestor',
  choice: 'careful,outsider,momentum,sectorReader,contrarian,stars,random',
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    seeds: { type: 'string', default: '1,2,3,4' },
    years: { type: 'string', default: '5' },
    start: { type: 'string', default: 'medium' },
    /** Rules of the careful player to change, as JSON. */
    careful: { type: 'string', default: '{}' },
    set: { type: 'string', multiple: true, default: [] },
    /** One game, played by a process of its own. */
    one: { type: 'boolean', default: false },
    /** Plays nothing: says which plays are asked for and after how many years they are looked at. */
    list: { type: 'boolean', default: false },
  },
});
const years = Number(values.years);
const seeds = values.seeds.split(',').map(Number);
const names = positionals.flatMap((name) => name.split(',')).flatMap((name) => (SETS[name] ?? name).split(','));
const unknown = names.filter((name) => !(name in PLAYS));
if (names.length === 0 || unknown.length > 0) {
  throw new Error(`unknown: ${unknown.join() || 'nothing asked'}; choose from ${[...Object.keys(SETS), ...Object.keys(PLAYS)].join()}`);
}

/** Changes a parameter that exists, by its path in params.json. */
function override(setting: string): void {
  const [path, value] = setting.split('=') as [string, string];
  const keys = path.split('.');
  const last = keys.pop()!;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a path given by hand
  const parent = keys.reduce((o: any, key) => o?.[key], rawFittizioIt.params as any);
  if (parent?.[last] === undefined) throw new Error(`no parameter ${path}`);
  parent[last] = JSON.parse(value);
}

if (values.list) {
  values.set.forEach(override);
  console.log(JSON.stringify({ names, years: shownYears(years) }));
} else if (values.one) {
  values.set.forEach(override);
  console.log(JSON.stringify(PLAYS[names[0]!]!(seeds[0]!, years)));
} else {
  const self = fileURLToPath(import.meta.url);
  const settings = values.set.flatMap((s) => ['--set', s]);
  const tasks = names.flatMap((name) => seeds.map((seed) => ({ name, seed })));
  const outcomes = new Map<string, Outcome>();
  const work = async () => {
    for (let task = tasks.shift(); task !== undefined; task = tasks.shift()) {
      const { name, seed } = task;
      const { stdout } = await promisify(execFile)('npx', [
        'tsx', self, name, '--one', '--seeds', String(seed), '--years', String(years),
        '--start', values.start, '--careful', values.careful, ...settings,
      ]);
      outcomes.set(`${name} ${seed}`, JSON.parse(stdout.trim().split('\n').at(-1)!) as Outcome);
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, work));
  for (const name of names) {
    const all = seeds.map((seed) => outcomes.get(`${name} ${seed}`)!);
    shownYears(years).forEach((year, i) => console.log(
      name.padEnd(13), `${year}y median ${median(all.map((o) => o.times[i]!)).toFixed(2)} |`,
      all.map((o) => `${o.times[i]!.toFixed(2)}${o.bankrupt && year === years ? 'X' : ''}`).join(' '),
    ));
  }
}
