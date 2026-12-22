/** Starting the worker that runs a world. */
import type { Header } from '../engine/viewTypes';
import { SimClient } from '../worker/client';

export interface Simulation {
  client: SimClient;
  worker: Worker;
  /** What the last tick said. */
  header(): Header;
}

/** Starts a worker and has it open a world; if it cannot, nothing is left running. */
export async function startSimulation(open: (client: SimClient) => Promise<void>): Promise<Simulation> {
  const worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' });
  const client = new SimClient(worker);
  let header!: Header;
  // It comes just after the world is open, in a message of its own: without it there is no knowing what to save.
  const firstTick = new Promise<void>((resolve, reject) => {
    client.onTick((h) => {
      header = h;
      resolve();
    });
    worker.addEventListener('error', (e) => reject(new Error(e.message)));
  });
  // Told by `open` if it happens before the world is open.
  firstTick.catch(() => {});
  try {
    await open(client);
    await firstTick;
  } catch (error) {
    client.close();
    throw error;
  }
  return { client, worker, header: () => header };
}
