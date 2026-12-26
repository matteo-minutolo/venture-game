/** First job of a run: checks what is asked, finds out all there is to play, and shares it out among as many machines as it takes. */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { piecesOf } from './check';
import { readRequest, tasksOf } from './request';
import { checkVariants, listScreens } from './run';
import { EARLIER, gamesOfSuite, PLAN, planOf, reportsIn } from './share';
import times from './times.json';

const request = readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!);
const tell = (outputs: Record<string, string>) => appendFileSync(process.env.GITHUB_OUTPUT!, Object.entries(outputs).map(([key, value]) => `${key}=${value}\n`).join(''));
const numbers = (n: number) => JSON.stringify(Array.from({ length: n }, (_, i) => i));
/** Minutes a job may take beyond those in which it plays: to get ready, to stop, and to hand over. */
const AROUND = 20;
if (request.check !== undefined) {
  const { length } = piecesOf(request.check);
  tell({ machines: numbers(length), count: String(length), bench: String(request.check.parts.includes('bench')), long: 'false', limit: '60' });
  process.exit();
}
await checkVariants(request);
const tasks = tasksOf(request, (await listScreens(request)).map(({ names }) => names));
const games = request.soak === undefined ? [] : await gamesOfSuite(request);
const out = resolve('prove-out');
const plan = planOf(request, games, tasks, reportsIn(out, EARLIER).flatMap(({ done }) => done), out, times);
mkdirSync(dirname(PLAN), { recursive: true });
writeFileSync(PLAN, JSON.stringify(plan));
const { length } = plan.shares;
const minutes = plan.shares.map((share) => share.reduce((sum, { seconds }) => sum + seconds, 0) / 60 / 4);
console.log(`${games.length} games of the suite, ${plan.already} of them played before, and ${tasks.length} others, on ${length} machines: about ${Math.round(Math.min(...minutes))} to ${Math.round(Math.max(...minutes))} minutes each`);
tell({ machines: numbers(length), count: String(length), bench: 'false', long: 'true', limit: String(request.minutes + AROUND) });
