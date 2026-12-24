/**
 * How fast the engine is, against another commit on the same machine: machines differ, and one
 * alone says little. The two take turns, reference, commit, commit, reference, so that a machine
 * that slows down along the way weighs on both.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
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

export function benchSummaryOf(reference: string, before: Bench[], after: Bench[], cpu: string): { text: string; ok: boolean } {
  const total = (runs: Bench[], what: string, which: 'elapsed' | 'processor') => runs.reduce((sum, r) => sum + r.times[what]![which], 0) / runs.length;
  const names = Object.keys(after[0]!.times);
  const rows = names.map((what) => ({
    what, before: total(before, what, 'elapsed'), after: total(after, what, 'elapsed'),
    ratio: total(after, what, 'elapsed') / total(before, what, 'elapsed'), processor: total(after, what, 'processor') / total(before, what, 'processor'),
    // How much two runs of the same commit differ says what a ratio is worth.
    noise: Math.max(...[before, after].map((runs) => Math.max(...runs.map((r) => r.times[what]!.elapsed)) / Math.min(...runs.map((r) => r.times[what]!.elapsed)))),
  }));
  const slower = rows.filter(({ ratio, processor }) => !(ratio <= SLOWER) && !(processor <= SLOWER));
  // A world out of order is wrong on any machine; a time over its target may be the machine's fault.
  const unsound = after.flatMap(({ notes }) => notes).filter((note) => /in order/.test(note));
  const ok = slower.length === 0 && unsound.length === 0;
  return {
    ok,
    text: [
      `# Velocità: ${ok ? 'non più lento del riferimento' : slower.length > 0 ? `PIÙ LENTO in ${slower.map(({ what }) => what).join(', ')}` : 'mondo NON in ordine'}`, '',
      `Stessa macchina (${cpu}), due volte ciascuno, a turno; riferimento ${reference.slice(0, 7)}. È più lento oltre ${SLOWER} volte, sia nel tempo passato sia in quello del processore.`, '',
      '| misura | riferimento, s | questo commit, s | rapporto | rapporto del processore | tra due giri uguali, fino a |', '| --- | --- | --- | --- | --- | --- |',
      ...rows.map((r) => `| ${[r.what, r.before.toFixed(2), r.after.toFixed(2), `${r.ratio.toFixed(2)}x`, `${r.processor.toFixed(2)}x`, `${r.noise.toFixed(2)}x`].join(' | ')} |`),
      '', 'Limiti in secondi di scripts/bench.ts non rispettati su questa macchina:',
      ...[['riferimento', before], ['questo commit', after]].map(([who, runs]) => `- ${who as string}: ${[...new Set((runs as Bench[]).flatMap(({ notes }) => notes))].join('; ') || 'nessuno'}`), '',
    ].join('\n'),
  };
}

async function main(): Promise<void> {
  const { reference } = readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!).check!;
  const fetched = await command('.', 'git', ['fetch', '--depth', '1', 'origin', reference!]);
  if (!fetched.ok) throw new Error(fetched.printed);
  const [before, after] = [await folderOf(reference!, 'reference'), await folderOf('HEAD^', 'commit')];
  const once = async (folder: string): Promise<Bench> => {
    const { printed } = await command(folder, 'npx', ['tsx', 'scripts/bench.ts']);
    console.log(printed);
    const times = readBench(printed);
    if (Object.values(times).some(({ elapsed }) => elapsed === 0)) throw new Error('the bench did not say its times');
    return { ok: !/FAIL/.test(printed), times, notes: [...printed.matchAll(/^ *FAIL +(.*)$/gm)].map(([, note]) => note!) };
  };
  const [first, second, third, fourth] = [await once(before), await once(after), await once(after), await once(before)];
  const { text, ok } = benchSummaryOf(reference!, [first, fourth], [second, third], cpus()[0]!.model);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  printFiles({ 'bench.md': text, 'bench.json': JSON.stringify({ reference, before: [first, fourth], after: [second, third] }, null, 1) });
  if (!ok) process.exitCode = 1;
}

if (process.env.GITHUB_ACTIONS === 'true' && process.argv[1]?.endsWith('bench.ts')) await main();
