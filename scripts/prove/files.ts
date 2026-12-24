/**
 * Files carried by the log of a job: the only thing that can be read back everywhere without
 * giving the runs leave to write to the repository.
 */
import { gunzipSync, gzipSync } from 'node:zlib';

export function printFiles(files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    console.log(`@@file ${name}`);
    for (const [part] of gzipSync(text).toString('base64').matchAll(/.{1,4000}/g)) console.log(`@@part ${part}`);
  }
  console.log('@@end');
}

export function readFiles(log: string): Record<string, string> {
  if (!/@@end\s*$/m.test(log)) throw new Error('the log of the job has no results');
  const files: Record<string, string> = {};
  let file = '';
  for (const [, mark, rest] of log.matchAll(/@@(file|part) (\S+)/g)) {
    if (mark === 'file') files[file = rest!] = '';
    else files[file] += rest!;
  }
  return Object.fromEntries(Object.entries(files).map(([name, text]) => [name, gunzipSync(Buffer.from(text, 'base64')).toString()]));
}
