/** The page that is read at the end of a run, in Italian: it is for the owner too. */
import type { Check } from '../../tests/soak/games';
import { median } from '../../tests/soak/players';
import type { Done, MachineReport } from './machine';
import type { Request } from './request';
import type { Listed, Outcome } from './run';

export interface TestResult { file: string; test: string; passed: boolean; error: string | null; checks: Check[] }
export interface Results {
  request: Request;
  tests: TestResult[];
  /** Games that no machine gave back, played again at the end. */
  missing: string[];
  screens: Listed[];
  machines: MachineReport[];
  /** Seconds taken by each game of the suite, the longest first. */
  longest: [string, number][];
  /** Machines that were asked for. */
  asked: number;
}

/** Part of the limit left before it is crossed; negative beyond it. */
export function marginOf({ matcher, value, limit }: Check): number {
  const left = matcher.startsWith('toBeLess') ? limit - value : value - limit;
  return limit === 0 ? left : left / Math.abs(limit);
}

const SIGNS: Record<string, string> = { toBeLessThan: '<', toBeLessThanOrEqual: '≤', toBeGreaterThan: '>', toBeGreaterThanOrEqual: '≥' };
/** Within this part of its limit, a value is called near. */
const NEAR = 0.1;
const short = (x: number) => (Number.isInteger(x) ? String(x) : Math.abs(x) >= 100 ? x.toFixed(1) : String(Number(x.toPrecision(4))));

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
  `${(100 * marginOf(check)).toFixed(0)}%`,
];
const HEAD = ['passa', 'controllo', 'misurato', 'limite', 'margine'];

function soakLines({ tests, missing }: Results): string[] {
  const bad = tests.filter(({ passed }) => !passed);
  const near = tests.flatMap(({ file, test, checks }) => (
    worstOf(checks).filter(({ check }) => check.pass && marginOf(check) < NEAR).map((worst) => ({ where: `${file}: ${test}`, worst }))
  )).sort((a, b) => marginOf(a.worst.check) - marginOf(b.worst.check));
  return [
    `## Prova lunga: ${bad.length === 0 ? 'passa tutta' : `${bad.length} prove NON passano`} (${tests.length - bad.length} su ${tests.length})`, '',
    ...bad.flatMap(({ file, test, error, checks }) => [
      `- **NO** ${file}: ${test}`,
      ...worstOf(checks).filter(({ failed }) => failed > 0).map((worst) => `  - ${checkRow(worst).slice(1).join(' | ')}`),
      ...(checks.some(({ pass }) => !pass) ? [] : [`  - ${(error ?? 'senza messaggio').split('\n')[0]}`]),
    ]),
    ...(missing.length === 0 ? [] : ['', `${missing.length} partite non sono tornate dalle macchine e sono state rigiocate alla fine: ${missing.join('; ')}`]),
    '', `### Passano, ma a meno di ${100 * NEAR}% dal limite: ${near.length}`, '',
    ...(near.length === 0 ? [] : table(['prova', ...HEAD.slice(1)], near.map(({ where, worst }) => [where, ...checkRow(worst).slice(1)]))),
    '', '### Tutti i controlli', '',
    ...tests.flatMap(({ file, test, passed, checks }) => [
      `**${passed ? 'sì' : 'NO'}** — ${file}: ${test}`, '',
      ...(checks.length === 0 ? ['(nessun numero confrontato con un limite)'] : table(HEAD, worstOf(checks).map(checkRow))), '',
    ]),
  ];
}

const spread = (xs: number[]) => (
  xs.length === 0 ? 'manca' : xs.length === 1 ? short(xs[0]!) : `${short(median(xs))} (${short(Math.min(...xs))} – ${short(Math.max(...xs))})`
);

function screenLines({ request, screens, machines }: Results): string[] {
  const variants = Object.keys(request.variants);
  const done = machines.flatMap((m) => m.done);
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

function worldLines({ request, machines }: Results): string[] {
  if (request.worlds === undefined) return [];
  const variants = Object.keys(request.variants);
  const { seeds, years } = request.worlds;
  const worlds = machines.flatMap((m) => m.done).filter(({ task, result }) => task.kind === 'world' && result !== undefined);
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

const failedTasks = ({ machines }: Results): Done[] => machines.flatMap((m) => m.done).filter(({ error }) => error !== undefined);

export const isGood = (r: Results): boolean => (
  r.tests.every(({ passed }) => passed) && failedTasks(r).length === 0 && r.machines.length === r.asked
);

export function summaryOf(r: Results): string {
  const { request, tests, machines, asked, longest } = r;
  const errors = failedTasks(r);
  const cores = machines.reduce((sum, m) => sum + m.seconds * m.cores, 0);
  return [
    `# Prove in parallelo${request.finale ? ' — PROVA FINALE' : ''}`, '',
    ...(request.soak === undefined ? [] : [`Prova lunga dal mondo ${request.soak.firstSeed}${request.soak.files ? `, solo ${request.soak.files.join(', ')}` : ''}.`]),
    `Macchine: ${machines.length} di ${asked}, la più lunga ${Math.round(Math.max(0, ...machines.map((m) => m.seconds)))} s, in tutto ${(cores / 3600).toFixed(1)} ore di un processore; Node ${[...new Set(machines.map((m) => m.node))].join(', ')}.`,
    ...(machines.length === asked ? [] : ['', `**MANCANO i risultati di ${asked - machines.length} macchine.**`]),
    ...(errors.length === 0 ? [] : ['', `**${errors.length} partite o mondi non sono riusciti:**`, ...errors.map(({ task, error }) => `- ${JSON.stringify(task)}: ${error!.trim().split('\n').reverse().find((line) => /Error/.test(line)) ?? error!.slice(0, 200)}`)]),
    ...(longest.length === 0 ? [] : [`Le partite più lunghe: ${longest.slice(0, 5).map(([key, seconds]) => `${key} (${Math.round(seconds)} s)`).join('; ')}.`]),
    '',
    ...(request.soak === undefined ? [] : [...(tests.length === 0 ? ['**La prova lunga non ha dato risultati.**'] : soakLines(r))]),
    ...screenLines(r),
    ...worldLines(r),
    '',
  ].join('\n');
}
