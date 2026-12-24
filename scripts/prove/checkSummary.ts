/** The page read at the end of a check, in Italian: what failed comes first. */
import type { CheckReport, Failure, PieceReport } from './check';
import type { Check, Part } from './request';

export interface CheckResults { check: Check; reports: CheckReport[]; asked: number }

const all = ({ reports }: CheckResults): PieceReport[] => reports.flatMap(({ pieces }) => pieces);

export const isSound = (r: CheckResults): boolean => (
  r.reports.length === r.asked && all(r).every(({ ok, failures }) => ok && failures.length === 0) && testsRan(r)
);
/** A filter that finds nothing proves nothing. */
const testsRan = (r: CheckResults) => all(r).every(({ piece, passed, failures }) => (
  (piece.part !== 'unit' && piece.part !== 'e2e') || passed + failures.length > 0
));

const again = (where: string) => (where.startsWith('e2e') ? `npm run e2e -- ${where}` : `npm test -- ${where.replace(/:\d+$/, '')}`);
const quoted = (text: string) => ['```', text.trim(), '```'];

const failureLines = ({ where, test, message, page }: Failure): string[] => [
  '', `### ${where}${test === null ? '' : ` — ${test}`}`, '', ...quoted(message), '', `Per rifarla: \`${again(where)}\``,
  ...(page === undefined ? [] : ['', 'Che cosa c’era nella pagina:', '', ...quoted(page.replaceAll('```', "'''"))]),
];

export function checkSummaryOf(r: CheckResults): string {
  const { check, reports, asked } = r;
  const pieces = all(r);
  const byPart = new Map<Part, PieceReport[]>();
  for (const piece of pieces) byPart.set(piece.piece.part, [...(byPart.get(piece.piece.part) ?? []), piece]);
  const failures = pieces.flatMap((p) => p.failures);
  // Lint, types and build have no list of tests: what they print says it all. So it is for a command that broke by itself.
  const broken = pieces.filter((p) => !p.ok && p.failures.length === 0);
  const repeated = pieces.flatMap((p) => Object.entries(p.repeated ?? {}));
  const verdict = ({ passed, failed }: { passed: number; failed: number }) => (
    failed === 0 ? 'passa sempre' : passed === 0 ? 'ROTTA: non passa mai' : 'INSTABILE: a volte passa'
  );
  return [
    `# Verifica: ${isSound(r) ? 'tutto passa' : 'NON passa'}`, '',
    ...(reports.length === asked ? [] : [`**MANCANO i risultati di ${asked - reports.length} macchine su ${asked}.**`, '']),
    ...(testsRan(r) ? [] : ['**Nessuna prova trovata per una delle parti chieste.**', '']),
    '| parte | esito | passate | fallite | saltate | secondi, macchina per macchina |', '| --- | --- | --- | --- | --- | --- |',
    ...[...byPart].map(([part, list]) => {
      const sum = (what: (p: PieceReport) => number) => String(list.reduce((total, p) => total + what(p), 0));
      const isTest = part === 'unit' || part === 'e2e';
      return `| ${[
        part, list.every((p) => p.ok && p.failures.length === 0) ? 'sì' : 'NO',
        ...(isTest ? [sum((p) => p.passed), sum((p) => p.failures.length), sum((p) => p.skipped)] : ['', '', '']),
        list.map((p) => p.seconds.toFixed(0)).join(', '),
      ].join(' | ')} |`;
    }),
    ...(repeated.length === 0 ? [] : [
      '', `## Ripetute ${check.repeat} volte`, '',
      ...repeated.map(([test, n]) => `- ${verdict(n)} (${n.passed} su ${n.passed + n.failed}) — ${test}`),
    ]),
    ...(failures.length + broken.length === 0 ? [] : ['', `## Che cosa non passa: ${failures.length + broken.length}`]),
    ...broken.flatMap(({ piece, printed }) => ['', `### ${piece.part}`, '', ...quoted(printed)]),
    ...failures.flatMap(failureLines),
    '',
  ].join('\n');
}
