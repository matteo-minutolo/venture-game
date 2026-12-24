/** Reads a file of the real world and keeps it, away from the page, which goes on meanwhile. */
import { createPackHandler } from './packHandler';
import type { ToPackWorker } from './packHandler';

const handle = createPackHandler((m) => self.postMessage(m));
self.onmessage = (e: MessageEvent<ToPackWorker>) => handle(e.data);
