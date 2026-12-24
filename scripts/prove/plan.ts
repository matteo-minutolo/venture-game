/** First job of a run: checks what is asked, and says how many machines it takes. */
import { appendFileSync, readFileSync } from 'node:fs';
import { machinesFor, readRequest, tasksOf } from './request';
import { checkVariants, listScreens } from './run';

const request = readRequest(readFileSync('prove.json', 'utf8'), process.env.GITHUB_REF_NAME!);
await checkVariants(request);
const tasks = tasksOf(request, (await listScreens(request)).map(({ names }) => names));
const machines = machinesFor(request, tasks);
console.log(`${machines} machines, ${tasks.length} games and worlds besides the soak suite`);
appendFileSync(process.env.GITHUB_OUTPUT!, `machines=${JSON.stringify(Array.from({ length: machines }, (_, i) => i))}\ncount=${machines}\n`);
