/** First job of a run: checks what is asked, and says how many machines it takes. */
import { appendFileSync, readFileSync } from 'node:fs';
import { piecesOf } from './check';
import { machinesFor, readRequest, tasksOf } from './request';
import { checkVariants, listScreens } from './run';

const request = readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!);
const tell = (outputs: Record<string, string>) => appendFileSync(process.env.GITHUB_OUTPUT!, Object.entries(outputs).map(([key, value]) => `${key}=${value}\n`).join(''));
const numbers = (n: number) => JSON.stringify(Array.from({ length: n }, (_, i) => i));
if (request.check !== undefined) {
  const { length } = piecesOf(request.check);
  tell({ machines: numbers(length), count: String(length), bench: String(request.check.parts.includes('bench')) });
  process.exit();
}
await checkVariants(request);
const tasks = tasksOf(request, (await listScreens(request)).map(({ names }) => names));
const machines = machinesFor(request, tasks);
console.log(`${machines} machines, ${tasks.length} games and worlds besides the soak suite`);
tell({ machines: numbers(machines), count: String(machines), bench: 'false' });
