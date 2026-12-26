/**
 * How fast the engine is, against another commit on the same machine: machines differ, and one alone says little.
 *
 *   bench.ts <turn>     one of two machines: measures both commits, beginning from the reference (0) or from the commit (1), so that a
 *                       machine that slows down along the way weighs once on each
 *   bench.ts            puts together what the two have measured, and says it
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { command, folderOf } from './check';
import { printFiles } from './files';
import { readRequest } from './request';

/** Beyond this much more time than the reference, a commit is called slower. */
const SLOWER = 1.15;

/** What scripts/bench.ts says in words: seconds elapsed, and those the processor worked. */
export function readBench(printed: string): Record<string, { elapsed: number; processor: number }> {
  const [full = '', large = ''] = printed.split(/^Scale \d+:/m);
  const timesIn = (text: string, line: RegExp) => [...text.matchAll(new RegExp(`${line.source} ([\\d.]+) s \\(processor ([\\d.]+) s\\)`, 'g'))];
  const add = (found: RegExpMatchArray[]) => ({
    elapsed: found.reduce((sum, [, s]) => sum + Number(s), 0), processor: found.reduce((sum, [,, s]) => sum + Number(s), 0),
  });
  return {
    'creare il mondo': add(timesIn(full, /created in/)),
    'dieci anni': add(timesIn(full, /year \d+:/)),
    'creare il mondo grande 25 volte': add(timesIn(large, /created in/)),
    'un anno del mondo grande': add(timesIn(large, /first year:/)),
  };
}

export interface Bench { ok: boolean; times: ReturnType<typeof readBench>; notes: string[] }

/** What one machine has measured. */
export interface Speed { cpu: string; reference: Bench; commit: Bench }

const mean = (xs: readonly number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;

/** Only times of the same machine are compared; then the ratios of the machines are put together. `asked`: how many there were to be. */
export function benchSummaryOf(reference: string, speeds: readonly Speed[], asked = speeds.length): { text: string; ok: boolean } {
  if (speeds.length === 0) return { ok: false, text: '# Velocità: NON misurata\n\nNessuna macchina ha dato risultati.\n' };
  const rows = Object.keys(speeds[0]!.commit.times).map((what) => {
    const ratios = (which: 'elapsed' | 'processor') => speeds.map((s) => s.commit.times[what]![which] / s.reference.times[what]![which]);
    return {
      what, before: mean(speeds.map((s) => s.reference.times[what]!.elapsed)), after: mean(speeds.map((s) => s.commit.times[what]!.elapsed)),
      // How far apart two machines are says what a ratio is worth.
      ratio: mean(ratios('elapsed')), processor: mean(ratios('processor')), each: ratios('elapsed'),
    };
  });
  const slower = rows.filter(({ ratio, processor }) => !(ratio <= SLOWER) && !(processor <= SLOWER));
  // A world out of order is wrong on any machine; a time over its target may be the machine's fault.
  const unsound = speeds.flatMap(({ commit }) => commit.notes).filter((note) => /in order/.test(note));
  const ok = slower.length === 0 && unsound.length === 0;
  return {
    ok,
    text: [
      `# Velocità: ${ok ? 'non più lento del riferimento' : slower.length > 0 ? `PIÙ LENTO in ${slower.map(({ what }) => what).join(', ')}` : 'mondo NON in ordine'}`, '',
      `Una volta ciascuno su ${speeds.length === 1 ? 'una macchina' : `${speeds.length} macchine`} (${[...new Set(speeds.map(({ cpu }) => cpu))].join('; ')}), ognuna cominciando da uno diverso; riferimento ${reference.slice(0, 7)}. È più lento oltre ${SLOWER} volte, sia nel tempo passato sia in quello del processore.`,
      ...(speeds.length < asked ? ['', `**Manca ${asked - speeds.length} macchina su ${asked}: la misura è meno sicura.**`] : []), '',
      '| misura | riferimento, s | questo commit, s | rapporto | rapporto del processore | macchina per macchina |', '| --- | --- | --- | --- | --- | --- |',
      ...rows.map((r) => `| ${[r.what, r.before.toFixed(2), r.after.toFixed(2), `${r.ratio.toFixed(2)}x`, `${r.processor.toFixed(2)}x`, r.each.map((x) => `${x.toFixed(2)}x`).join(', ')].join(' | ')} |`),
      '', 'Limiti in secondi di scripts/bench.ts non rispettati su queste macchine:',
      ...([['riferimento', 'reference'], ['questo commit', 'commit']] as const).map(([who, which]) => `- ${who}: ${[...new Set(speeds.flatMap((s) => s[which].notes))].join('; ') || 'nessuno'}`), '',
    ].join('\n'),
  };
}

const OUT = 'prove-out';
const MACHINES = 2;
const referenceAsked = () => readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!).check!.reference!;

async function measure(turn: number): Promise<void> {
  const reference = referenceAsked();
  const fetched = await command('.', 'git', ['fetch', '--depth', '1', 'origin', reference]);
  if (!fetched.ok) throw new Error(fetched.printed);
  const folders = { reference: await folderOf(reference, 'reference'), commit: await folderOf('HEAD^', 'commit') };
  const once = async (which: keyof typeof folders): Promise<Bench> => {
    // What a world of a century takes is not compared: for the reference, that knows it can be left out, it is only time lost.
    const { printed } = await command(folders[which], 'npx', ['tsx', 'scripts/bench.ts', ...(which === 'reference' ? ['--without-aged'] : [])]);
    console.log(printed);
    const times = readBench(printed);
    if (Object.values(times).some(({ elapsed }) => elapsed === 0)) throw new Error('the bench did not say its times');
    return { ok: !/FAIL/.test(printed), times, notes: [...printed.matchAll(/^ *FAIL +(.*)$/gm)].map(([, note]) => note!) };
  };
  const measured: Partial<Speed> = {};
  for (const which of turn === 0 ? ['reference', 'commit'] as const : ['commit', 'reference'] as const) measured[which] = await once(which);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `speed-${turn}.json`), JSON.stringify({ cpu: cpus()[0]!.model, ...measured }));
}

function putTogether(): void {
  const reference = referenceAsked();
  const files = existsSync(OUT) ? readdirSync(OUT).filter((name) => /^speed-\d+\.json$/.test(name)).sort() : [];
  const speeds = files.map((name) => JSON.parse(readFileSync(join(OUT, name), 'utf8')) as Speed);
  const { text, ok } = benchSummaryOf(reference, speeds, MACHINES);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  printFiles({ 'bench.md': text, 'bench.json': JSON.stringify({ reference, speeds }, null, 1) });
  if (!ok) process.exitCode = 1;
}

if (process.env.GITHUB_ACTIONS === 'true' && process.argv[1]?.endsWith('bench.ts')) {
  if (process.argv[2] === undefined) putTogether();
  else await measure(Number(process.argv[2]));
}
