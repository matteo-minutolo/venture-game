/**
 * What groups cost: of the time a year takes, the part that goes into holdings, in worlds with the groups they make by themselves, if they do, and one of the player's of so many
 * companies on five levels.
 *
 *   npx tsx scripts/groups.ts [scale] [worlds] [companies]
 *
 * It is never the same world with and without them: from the first day on they are two worlds, in which other things happen, and of one seed the one takes from 0.8 to 1.5 times
 * the other whatever holdings cost. Here a year is played once, and looked at every half a millisecond: whose work is it? What it does not see is what the rest does slower for
 * there being holdings (memory to tidy, tables slower to read). Each world is in a process of its own.
 */
import { execFileSync } from 'node:child_process';
import { Session } from 'node:inspector';
import { pathToFileURL } from 'node:url';
import { rawFittizioIt } from '../src/datapacks/fittizio-it';
import { addPlayer, advanceDay, createWorld, loadDataPack } from '../src/engine';
import { givePlayerGroup } from '../tests/soak/groups';

export interface Share { seed: number; companies: number; holdings: number; seconds: number; times: number; most: [string, number][] }

/** The files that are of holdings alone; and, of the others, the functions that would do nothing, or not be, without them. */
const FILES = new Set([
  'dealDay.ts', 'fairPrice.ts', 'groupPreview.ts', 'groups.ts', 'holdingIds.ts', 'holdingMoney.ts', 'holdingMonth.ts', 'holdings.ts', 'partners.ts', 'reshape.ts', 'through.ts', 'voices.ts',
]);
const WORK = new Set([
  'askForHead', 'cancelPendingOf', 'climb', 'closeAccount', 'followBeneath', 'gathered', 'holdingsDecidedBy', 'isHeadless', 'letIn', 'mayDecide', 'offerForHoldings', 'openHoldingItems',
  'ownersAtTop', 'recruitForHolding', 'sectorsUnder', 'setBalance', 'staysFounder', 'stepBidsOfGroups', 'throughEstimate', 'voiceOf', 'waysOf',
]);

interface Profile { nodes: { id: number; children?: number[]; callFrame: { functionName: string; url: string } }[]; samples: number[]; timeDeltas: number[] }

/** All the time, and by the first function of holdings on the way to it what is theirs. */
function sharesOf({ nodes, samples, timeDeltas }: Profile): { all: number; theirs: Map<string, number> } {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const over = new Map(nodes.flatMap(({ id, children = [] }) => children.map((child) => [child, id] as const)));
  const known = new Map<number, string | null>();
  const whose = (id: number): string | null => {
    const before = known.get(id);
    if (before !== undefined) return before;
    const above = over.get(id), { functionName, url } = byId.get(id)!.callFrame, file = url.split('/').at(-1)!;
    const isTheirs = url.includes('/src/engine/') && (FILES.has(file) || WORK.has(functionName));
    const first = (above === undefined ? null : whose(above)) ?? (isTheirs ? `${functionName || 'nameless'} (${file})` : null);
    known.set(id, first);
    return first;
  };
  const theirs = new Map<string, number>();
  let all = 0;
  samples.forEach((id, i) => {
    if (byId.get(id)!.callFrame.functionName === '(idle)') return;
    all += timeDeltas[i]!;
    const first = whose(id);
    if (first !== null) theirs.set(first, (theirs.get(first) ?? 0) + timeDeltas[i]!);
  });
  return { all, theirs };
}

async function measureOne(seed: number, scale: number, companies: number): Promise<Share> {
  const w = createWorld(loadDataPack(rawFittizioIt), { seed, scale });
  addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
  givePlayerGroup(w, companies, 5);
  for (let day = 0; day < 20; day++) advanceDay(w);
  const session = new Session();
  session.connect();
  const ask = <T>(method: string, params: object = {}) => new Promise<T>((done, failed) => {
    session.post(method, params, (error, answer) => (error === null ? done(answer as T) : failed(error)));
  });
  await ask('Profiler.enable');
  await ask('Profiler.setSamplingInterval', { interval: 500 });
  await ask('Profiler.start');
  for (let day = 0; day < 365; day++) advanceDay(w);
  const { all, theirs } = sharesOf((await ask<{ profile: Profile }>('Profiler.stop')).profile);
  const sum = [...theirs.values()].reduce((a, b) => a + b, 0);
  const most = [...theirs].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, time]): [string, number] => [name, time / all]);
  return { seed, companies: w.companyIds.length, holdings: w.holdingIds.length, seconds: all / 1e6, times: all / (all - sum), most };
}

const ONE = 'one', FIRST_SEED = 21;

export function measureGroups(scale: number, worlds: number, companies = 30): Share[] {
  return Array.from({ length: worlds }, (_, i) => {
    const args = [ONE, FIRST_SEED + i, scale, companies].map(String);
    return JSON.parse(execFileSync(process.execPath, [...process.execArgv, 'scripts/groups.ts', ...args], { encoding: 'utf8' })) as Share;
  });
}

export const meanOf = (all: readonly Share[]): number => all.reduce((sum, { times }) => sum + times, 0) / all.length;

export const tell = (all: readonly Share[]): string => [
  '  seed  companies  holdings   year s   times  most of it',
  ...all.map(({ seed, companies, holdings, seconds, times, most }) => [
    String(seed).padStart(6), String(companies).padStart(11), String(holdings).padStart(10), seconds.toFixed(1).padStart(9), times.toFixed(3).padStart(8),
    `  ${most.map(([name, part]) => `${name} ${(100 * part).toFixed(1)}%`).join(', ')}`,
  ].join('')),
  `  mean ${meanOf(all).toFixed(3)}, most ${Math.max(...all.map(({ times }) => times)).toFixed(3)}`,
].join('\n');

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const [first, ...rest] = process.argv.slice(2);
  if (first === ONE) console.log(JSON.stringify(await measureOne(Number(rest[0]), Number(rest[1]), Number(rest[2]))));
  else {
    const [worlds = 12, companies = 30] = rest.map(Number), scale = Number(first ?? 8);
    console.log(`scale ${scale}\n${tell(measureGroups(scale, worlds, companies))}`);
  }
}
