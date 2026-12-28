/** The page that is read at the end of a run, in Italian: it is for the owner too. */
import type { Check, Missing } from '../../tests/soak/games';
import { median } from '../../tests/soak/players';
import type { Done, MachineReport } from './machine';
import type { Request } from './request';
import type { Listed, Outcome } from './run';
import type { Item } from './share';

export interface TestResult {
  file: string; test: string; passed: boolean; error: string | null; checks: Check[];
  /** Of its games, those that nobody has played yet: until then it cannot be judged. */
  lacks: number;
}
export interface Results {
  request: Request;
  tests: TestResult[];
  /** Games that no machine gave back, played again at the end. */
  missing: string[];
  screens: Listed[];
  machines: MachineReport[];
  /** What the runs of before had done, when this one goes on from them; their games are among the others. */
  earlier: Done[];
  /** What nobody has played: there was no time, or a machine was lost. */
  left: Item[];
  branch: string;
  /** Seconds taken by each game of the suite, the longest first. */
  longest: [string, number][];
  /** Machines that were asked for. */
  asked: number;
}

/** Whether it is a number at all: what is not comes back as null from the file where it was written. */
const isNumber = (x: number | null): x is number => x !== null && Number.isFinite(x);
/** Part of the limit left before it is crossed; negative beyond it. Of what is no number, the worst there is. */
export function marginOf({ matcher, value, limit }: Check): number {
  if (!isNumber(value)) return -Infinity;
  const left = matcher.startsWith('toBeLess') ? limit - value : value - limit;
  return limit === 0 ? left : left / Math.abs(limit);
}

const SIGNS: Record<string, string> = { toBeLessThan: '<', toBeLessThanOrEqual: '≤', toBeGreaterThan: '>', toBeGreaterThanOrEqual: '≥' };
/** Within this part of its limit, a value is called near. */
const NEAR = 0.1;
const short = (x: number | null) => (!isNumber(x) ? 'nessun numero' : Number.isInteger(x) ? String(x) : Math.abs(x) >= 100 ? x.toFixed(1) : String(Number(x.toPrecision(4))));

function groupBy<T>(all: readonly T[], keyOf: (x: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const x of all) {
    const key = keyOf(x);
    groups.set(key, [...(groups.get(key) ?? []), x]);
  }
  return groups;
}

/** The same comparison made for many worlds is one line, with the value nearest to the limit, or furthest beyond it. */
export function worstOf(checks: readonly Check[]): { check: Check; times: number; failed: number }[] {
  const groups = groupBy(checks, ({ what, matcher }) => `${what} ${matcher}`);
  return [...groups.values()].map((group) => ({
    check: group.reduce((a, b) => (marginOf(b) < marginOf(a) || Number.isNaN(b.value) ? b : a)),
    times: group.length,
    failed: group.filter(({ pass }) => !pass).length,
  }));
}

const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll('\n', ' ');
const table = (head: string[], rows: string[][]) => [
  `| ${head.map(cell).join(' | ')} |`, `|${head.map(() => ' --- |').join('')}`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
];
const checkRow = ({ check, times, failed }: ReturnType<typeof worstOf>[number]) => [
  check.pass ? 'sì' : 'NO',
  check.what,
  short(check.value) + (times > 1 ? ` (il peggiore di ${times}${failed > 0 ? `, ${failed} fuori` : ''})` : ''),
  `${SIGNS[check.matcher]} ${short(check.limit)}`,
  isNumber(check.value) ? `${(100 * marginOf(check)).toFixed(0)}%` : '-',
];
const HEAD = ['passa', 'controllo', 'misurato', 'limite', 'margine'];

const doneOf = ({ machines, earlier }: Results): Done[] => [...earlier, ...machines.flatMap((m) => m.done)];

function soakLines({ tests, missing }: Results): string[] {
  // A number already over its limit says no, whatever is still missing.
  const isBad = ({ passed, lacks, checks }: TestResult) => !passed && (lacks === 0 || checks.some(({ pass }) => !pass));
  const bad = tests.filter(isBad);
  const unjudged = tests.filter((test) => test.lacks > 0 && !isBad(test));
  const good = tests.length - bad.length - unjudged.length;
  const near = tests.flatMap(({ file, test, checks }) => (
    worstOf(checks).filter(({ check }) => check.pass && marginOf(check) < NEAR).map((worst) => ({ where: `${file}: ${test}`, worst }))
  )).sort((a, b) => marginOf(a.worst.check) - marginOf(b.worst.check));
  return [
    `## Prova lunga: ${bad.length > 0 ? `${bad.length} prove NON passano` : unjudged.length > 0 ? 'passa quello che si è potuto giudicare' : 'passa tutta'} (${good} su ${tests.length}${unjudged.length > 0 ? `, ${unjudged.length} non giudicate` : ''})`, '',
    ...bad.flatMap(({ file, test, error, checks }) => [
      `- **NO** ${file}: ${test}`,
      ...worstOf(checks).filter(({ failed }) => failed > 0).map((worst) => `  - ${checkRow(worst).slice(1).join(' | ')}`),
      ...(checks.some(({ pass }) => !pass) ? [] : [`  - ${(error ?? 'senza messaggio').split('\n')[0]}`]),
    ]),
    ...unjudged.map(({ file, test }) => `- **non giudicata** ${file}: ${test}: le mancano partite`),
    ...(missing.length === 0 ? [] : ['', `${missing.length} partite non sono tornate dalle macchine e sono state rigiocate alla fine: ${missing.join('; ')}`]),
    '', `### Passano, ma a meno di ${100 * NEAR}% dal limite: ${near.length}`, '',
    ...(near.length === 0 ? [] : table(['prova', ...HEAD.slice(1)], near.map(({ where, worst }) => [where, ...checkRow(worst).slice(1)]))),
    '', '### Tutti i controlli', '',
    ...tests.flatMap(({ file, test, passed, checks, lacks }) => [
      `**${passed ? 'sì' : lacks > 0 && checks.every(({ pass }) => pass) ? 'non giudicata' : 'NO'}** — ${file}: ${test}`, '',
      ...(checks.length === 0 ? ['(nessun numero confrontato con un limite)'] : table(HEAD, worstOf(checks).map(checkRow))), '',
    ]),
  ];
}

const spread = (xs: number[]) => (
  xs.length === 0 ? 'manca' : xs.length === 1 ? short(xs[0]!) : `${short(median(xs))} (${short(Math.min(...xs))} – ${short(Math.max(...xs))})`
);

function screenLines(r: Results): string[] {
  const { request, screens } = r;
  const variants = Object.keys(request.variants);
  const done = doneOf(r);
  const outcome = (screen: number, variant: string, play: string, seed: number) => done.find(({ task }) => (
    task.kind === 'screen' && task.screen === screen && task.variant === variant && task.play === play && task.seed === seed
  ))?.result as Outcome | undefined;
  return screens.flatMap(({ names, years }, i) => {
    const { seeds, start } = request.screens[i]!;
    const all = (play: string, variant: string) => seeds.map((seed) => outcome(i, variant, play, seed));
    return [
      '', `## Partite: ${years.at(-1)} anni, partenza ${start}, mondi ${seeds.join(', ')}`, '',
      'Quante volte la partenza: valore di mezzo dei mondi, tra parentesi il più basso e il più alto; X è una bancarotta.', '',
      ...table(['chi gioca', 'anni', ...variants], names.flatMap((play) => years.map((year, y) => [
        play, String(year), ...variants.map((variant) => {
          const got = all(play, variant).filter((o) => o !== undefined);
          return spread(got.map((o) => o.times[y]!)) + (y === years.length - 1 ? ' X'.repeat(got.filter((o) => o.bankrupt).length) : '');
        }),
      ]))),
      '', 'Mondo per mondo:', '', '```',
      ...variants.flatMap((variant) => [variant, ...names.flatMap((play) => years.map((year, y) => (
        `  ${play.padEnd(13)} ${year}y | ${all(play, variant).map((o) => (o === undefined ? '-' : `${o.times[y]!.toFixed(2)}${o.bankrupt && y === years.length - 1 ? 'X' : ''}`)).join(' ')}`
      )))]),
      '```',
    ];
  });
}

/** Every number of a tree, by its path. */
function numbersIn(tree: unknown, path = ''): [string, number][] {
  if (typeof tree === 'number') return [[path, tree]];
  if (typeof tree !== 'object' || tree === null) return [];
  return Object.entries(tree).flatMap(([key, value]) => numbersIn(value, path === '' ? key : `${path}.${key}`));
}

function worldLines(r: Results): string[] {
  const { request } = r;
  if (request.worlds === undefined) return [];
  const variants = Object.keys(request.variants);
  const { seeds, years } = request.worlds;
  const worlds = doneOf(r).filter(({ task, result }) => task.kind === 'world' && result !== undefined);
  const figures = variants.map((variant) => groupBy(
    worlds.filter(({ task }) => task.variant === variant).flatMap(({ result }) => numbersIn(result)), ([path]) => path,
  ));
  return [
    '', `## Mondi lasciati soli per ${years} anni, mondi ${seeds.join(', ')}`, '',
    'Valore di mezzo dei mondi, tra parentesi il più basso e il più alto.', '',
    ...table(['misura', ...variants], [...new Set(figures.flatMap((f) => [...f.keys()]))].map((path) => [
      path, ...figures.map((f) => spread((f.get(path) ?? []).map(([, x]) => x))),
    ])),
  ];
}

const failedTasks = (r: Results): Done[] => doneOf(r).filter(({ error }) => error !== undefined);

export const isGood = (r: Results): boolean => (
  r.tests.every(({ passed }) => passed) && failedTasks(r).length === 0 && r.left.length === 0
);

/** How many of its games a test still waits for. Those asked for before all the tests of a file are of every one of them. */
export const lacksOf = (missing: readonly Missing[], file: string, test: string): number => (
  missing.filter((one) => one.file === file && (!one.test || one.test.replaceAll(' > ', ' ') === test)).length
);

/** Plainly, before anything else, when it is not all there. */
function leftLines({ left, branch }: Results): string[] {
  if (left.length === 0) return [];
  const hours = left.reduce((sum, { seconds }) => sum + seconds, 0) / 3600;
  const names = left.map((item) => ('key' in item ? item.key : JSON.stringify(item.task)));
  return [
    '', `**RISULTATI PARZIALI: ${left.length} partite o mondi non sono stati giocati (circa ${hours.toFixed(1)} ore di un processore).** Non vuol dire che vadano male: non c'è stato il tempo, o si è persa una macchina. Quello che segue vale per il resto.`,
    `Per giocare solo quelli: \`npx tsx scripts/prove.ts ${branch.replace(/^prove\//, '')} --riprendi\``,
    ...names.slice(0, 10).map((name) => `- manca ${name}`), ...(names.length > 10 ? [`- e altri ${names.length - 10}`] : []), '',
  ];
}

export function summaryOf(r: Results): string {
  const { request, tests, machines, asked, longest } = r;
  const errors = failedTasks(r);
  const cores = machines.reduce((sum, m) => sum + m.seconds * m.cores, 0);
  return [
    `# Prove in parallelo${request.finale ? ' — PROVA FINALE' : ''}`, '',
    ...(request.soak === undefined ? [] : [`Prova lunga dal mondo ${request.soak.firstSeed}${request.soak.files ? `, solo ${request.soak.files.join(', ')}` : ''}.`]),
    `Macchine: ${machines.length} di ${asked}, la più lunga ${Math.round(Math.max(0, ...machines.map((m) => m.seconds)))} s, in tutto ${(cores / 3600).toFixed(1)} ore di un processore; Node ${[...new Set(machines.map((m) => m.node))].join(', ')}.`,
    ...(machines.length === asked ? [] : ['', `**${asked - machines.length} macchine si sono perse per strada.**`]),
    ...(request.resume.length === 0 ? [] : [`Riprende da: ${request.resume.join(', ')}.`]),
    ...leftLines(r),
    ...(errors.length === 0 ? [] : ['', `**${errors.length} partite o mondi non sono riusciti:**`, ...errors.map(({ task, error }) => `- ${JSON.stringify(task)}: ${error!.trim().split('\n').reverse().find((line) => /Error/.test(line)) ?? error!.slice(0, 200)}`)]),
    ...(longest.length === 0 ? [] : [`Le partite più lunghe: ${longest.slice(0, 5).map(([key, seconds]) => `${key} (${Math.round(seconds)} s)`).join('; ')}.`]),
    '',
    ...(request.soak === undefined ? [] : [...(tests.length === 0 ? ['**La prova lunga non ha dato risultati.**'] : soakLines(r))]),
    ...screenLines(r),
    ...worldLines(r),
    '',
  ].join('\n');
}
