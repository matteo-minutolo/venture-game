/**
 * How fast the engine is, against another commit on the same machine: machines differ, and one alone says little.
 *
 *   bench.ts <turn>     one of four machines: measures both commits, beginning from the reference (even) or from the commit (odd), so that a
 *                       machine that slows down along the way weighs once on each. The first two run scripts/bench.ts of each commit, the others
 *                       ten years of several worlds (decade.ts)
 *   bench.ts            puts together what they have measured, and says it
 *
 * Ten years are judged on all those worlds together: of one seed two engines may make a world with many more companies than the other, which takes
 * longer and says nothing of the engine. How many there were is said beside each.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { command, folderOf } from './check';
import type { Decade } from './decade';
import { printFiles } from './files';
import { readRequest } from './request';

/** Beyond this much more time than the reference, a commit is called slower. */
const SLOWER = 1.15;

/** The worlds whose ten years are timed, */
const SEEDS = [1, 2, 3, 4, 5, 6];
/** by each machine so many times each, */
const ROUNDS = 2;
/** and the one that scripts/bench.ts lives ten years of by itself, which is not judged. */
const ONE_WORLD = 'dieci anni';

/** What scripts/bench.ts says in words: seconds elapsed, and those the processor worked. */
export function readBench(printed: string): Record<string, { elapsed: number; processor: number }> {
  const [full = '', large = ''] = printed.split(/^Scale \d+:/m);
  const timesIn = (text: string, line: RegExp) => [...text.matchAll(new RegExp(`${line.source} ([\\d.]+) s \\(processor ([\\d.]+) s\\)`, 'g'))];
  const add = (found: RegExpMatchArray[]) => ({
    elapsed: found.reduce((sum, [, s]) => sum + Number(s), 0), processor: found.reduce((sum, [,, s]) => sum + Number(s), 0),
  });
  return {
    'creare il mondo': add(timesIn(full, /created in/)),
    [ONE_WORLD]: add(timesIn(full, /year \d+:/)),
    'creare il mondo grande 25 volte': add(timesIn(large, /created in/)),
    'un anno del mondo grande': add(timesIn(large, /first year:/)),
  };
}

export interface Bench { ok: boolean; times: ReturnType<typeof readBench>; notes: string[] }

/** What one machine has measured. */
export interface Speed { cpu: string; reference: Bench; commit: Bench }

/** The ten years of every world on one machine, as often as it has lived them. */
export interface Decades { cpu: string; reference: Decade[]; commit: Decade[] }

const sum = (xs: readonly number[]) => xs.reduce((all, x) => all + x, 0);
const mean = (xs: readonly number[]) => sum(xs) / xs.length;

/** What was timed on each machine, and how many of each kind there were to be. */
interface Measured { reference: string; speeds: readonly Speed[]; decades: readonly Decades[]; asked: { speeds: number; decades: number } }

/** Only times of the same machine are compared; then the ratios of the machines are put together. */
export function benchSummaryOf({ reference, speeds, decades, asked }: Measured): { text: string; ok: boolean } {
  if (speeds.length === 0 || decades.length === 0) return { ok: false, text: '# Velocità: NON misurata\n\nNessuna macchina ha dato risultati per una delle due misure.\n' };
  const seeds = [...new Set(decades.flatMap((d) => d.reference.map(({ seed }) => seed)))].sort((a, b) => a - b);
  type Side = 'reference' | 'commit';
  type Which = 'elapsed' | 'processor';
  /** Before and after of something, on each machine. */
  const row = (what: string, on: readonly { before: Record<Which, number>; after: Record<Which, number> }[]) => {
    const ratios = (which: Which) => on.map(({ before, after }) => after[which] / before[which]);
    return {
      what, before: mean(on.map(({ before }) => before.elapsed)), after: mean(on.map(({ after }) => after.elapsed)),
      // How far apart two machines are says what a ratio is worth.
      ratio: mean(ratios('elapsed')), processor: mean(ratios('processor')), each: ratios('elapsed'),
    };
  };
  /** The time of those worlds, lived once. */
  const lived = (all: readonly Decade[], which: readonly number[]) => {
    const some = all.filter(({ seed }) => which.includes(seed)), times = some.length / which.length;
    return { elapsed: sum(some.map(({ elapsed }) => elapsed)) / times, processor: sum(some.map(({ processor }) => processor)) / times };
  };
  const decade = (what: string, which: readonly number[]) => row(what, decades.map((d) => ({ before: lived(d.reference, which), after: lived(d.commit, which) })));
  const rows = [
    ...Object.keys(speeds[0]!.commit.times).filter((what) => what !== ONE_WORLD).map((what) => row(what, speeds.map((s) => ({ before: s.reference.times[what]!, after: s.commit.times[what]! })))),
    decade(`${ONE_WORLD}, semi ${seeds.join(', ')}`, seeds),
  ];
  // The same on every machine: it is of the world, not of the time.
  const companiesIn = (seed: number, side: Side) => Math.round(decades[0]![side].find((one) => one.seed === seed)!.companies / 10);
  const bySeed = seeds.map((seed) => ({ seed, ...decade('', [seed]), before: companiesIn(seed, 'reference'), after: companiesIn(seed, 'commit') }));
  const slower = rows.filter(({ ratio, processor }) => !(ratio <= SLOWER) && !(processor <= SLOWER));
  // A world out of order is wrong on any machine; a time over its target may be the machine's fault.
  const unsound = speeds.flatMap(({ commit }) => commit.notes).filter((note) => /in order/.test(note));
  const ok = slower.length === 0 && unsound.length === 0;
  const all = asked.speeds + asked.decades, missing = all - speeds.length - decades.length, cpus = [...new Set([...speeds, ...decades].map(({ cpu }) => cpu))];
  const times = (x: number) => `${x.toFixed(2)}x`;
  return {
    ok,
    text: [
      `# Velocità: ${ok ? 'non più lento del riferimento' : slower.length > 0 ? `PIÙ LENTO in ${slower.map(({ what }) => what).join('; ')}` : 'mondo NON in ordine'}`, '',
      `Su ${speeds.length + decades.length} macchine (${cpus.join('; ')}), ognuna cominciando da uno diverso; riferimento ${reference.slice(0, 7)}. È più lento oltre ${SLOWER} volte, sia nel tempo passato sia in quello del processore.`,
      ...(missing > 0 ? ['', `**${missing === 1 ? 'Manca 1 macchina' : `Mancano ${missing} macchine`} su ${all}: la misura è meno sicura.**`] : []), '',
      '| misura | riferimento, s | questo commit, s | rapporto | rapporto del processore | macchina per macchina |', '| --- | --- | --- | --- | --- | --- |',
      ...rows.map((r) => `| ${[r.what, r.before.toFixed(2), r.after.toFixed(2), times(r.ratio), times(r.processor), r.each.map(times).join(', ')].join(' | ')} |`),
      '', 'Dieci anni, mondo per mondo: si giudica la somma, perché con lo stesso seme due motori fanno due mondi, e uno con più aziende chiede più tempo.', '',
      '| seme | rapporto | rapporto del processore | aziende, riferimento | aziende, questo commit |', '| --- | --- | --- | --- | --- |',
      ...bySeed.map((r) => `| ${[r.seed, times(r.ratio), times(r.processor), r.before, r.after].join(' | ')} |`),
      `| tutti | ${[times(rows.at(-1)!.ratio), times(rows.at(-1)!.processor), mean(bySeed.map(({ before }) => before)).toFixed(0), mean(bySeed.map(({ after }) => after)).toFixed(0)].join(' | ')} |`,
      '', 'Limiti in secondi di scripts/bench.ts non rispettati su queste macchine:',
      ...([['riferimento', 'reference'], ['questo commit', 'commit']] as const).map(([who, which]) => `- ${who}: ${[...new Set(speeds.flatMap((s) => s[which].notes))].join('; ') || 'nessuno'}`), '',
    ].join('\n'),
  };
}

const OUT = 'prove-out';
/** Of each kind; the workflow starts as many as both together (prove.yml). */
const MACHINES = 2;
const referenceAsked = () => readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!).check!.reference!;

type Folders = { reference: string; commit: string };
type Order = readonly (keyof Folders)[];

/** All that scripts/bench.ts of each commit does. */
async function benchOf(folders: Folders, order: Order): Promise<Omit<Speed, 'cpu'>> {
  const once = async (which: keyof Folders): Promise<Bench> => {
    const { printed } = await command(folders[which], 'npx', ['tsx', 'scripts/bench.ts']);
    console.log(printed);
    const times = readBench(printed);
    if (Object.values(times).some(({ elapsed }) => elapsed === 0)) throw new Error('the bench did not say its times');
    return { ok: !/FAIL/.test(printed), times, notes: [...printed.matchAll(/^ *FAIL +(.*)$/gm)].map(([, note]) => note!) };
  };
  const [first, second] = [await once(order[0]!), await once(order[1]!)];
  return order[0] === 'reference' ? { reference: first, commit: second } : { reference: second, commit: first };
}

/** Ten years of each world with both engines, by the script of this side alone, for the other may not have it. */
async function decadesOf(folders: Folders, order: Order): Promise<Omit<Decades, 'cpu'>> {
  const lived: Record<keyof Folders, Decade[]> = { reference: [], commit: [] };
  // One world after the other, and of each both commits, the first of them another each time: a machine is not as fast all along.
  for (let round = 0; round < ROUNDS; round++) for (const seed of SEEDS) for (const which of (round + seed) % 2 === 0 ? order : [...order].reverse()) {
    const { ok, printed } = await command('.', 'npx', ['tsx', 'scripts/prove/decade.ts', folders[which], String(seed)]);
    if (!ok) throw new Error(printed);
    console.log(which, printed.trim());
    lived[which].push(JSON.parse(printed.trim().split('\n')[0]!) as Decade);
  }
  return lived;
}

async function measure(turn: number): Promise<void> {
  const reference = referenceAsked();
  const fetched = await command('.', 'git', ['fetch', '--depth', '1', 'origin', reference]);
  if (!fetched.ok) throw new Error(fetched.printed);
  const folders = { reference: await folderOf(reference, 'reference'), commit: await folderOf('HEAD^', 'commit') };
  const order: Order = turn % 2 === 0 ? ['reference', 'commit'] : ['commit', 'reference'];
  const measured = await (turn < MACHINES ? benchOf : decadesOf)(folders, order);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `speed-${turn}.json`), JSON.stringify({ cpu: cpus()[0]!.model, ...measured }));
}

function putTogether(): void {
  const reference = referenceAsked();
  const files = existsSync(OUT) ? readdirSync(OUT).filter((name) => /^speed-\d+\.json$/.test(name)).sort() : [];
  const measured = files.map((name) => JSON.parse(readFileSync(join(OUT, name), 'utf8')) as Speed | Decades);
  const decades = measured.filter((one): one is Decades => Array.isArray(one.commit)), speeds = measured.filter((one): one is Speed => !Array.isArray(one.commit));
  const { text, ok } = benchSummaryOf({ reference, speeds, decades, asked: { speeds: MACHINES, decades: MACHINES } });
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  printFiles({ 'bench.md': text, 'bench.json': JSON.stringify({ reference, speeds, decades }, null, 1) });
  if (!ok) process.exitCode = 1;
}

if (process.env.GITHUB_ACTIONS === 'true' && process.argv[1]?.endsWith('bench.ts')) {
  if (process.argv[2] === undefined) putTogether();
  else await measure(Number(process.argv[2]));
}
