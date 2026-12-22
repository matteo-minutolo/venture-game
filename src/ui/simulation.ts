/** Starting the worker that runs a world. */
import type { Header } from '../engine/viewTypes';
import { SimClient } from '../worker/client';

export interface Simulation {
  client: SimClient;
  worker: Worker;
  /** What the last tick said. */
  header(): Header | null;
}

/** Starts a worker and has it open a world; if it cannot, nothing is left running. */
export async function startSimulation(open: (client: SimClient) => Promise<void>): Promise<Simulation> {
  const worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' });
  const client = new SimClient(worker);
  let header: Header | null = null;
  // The first tick comes before anybody else can listen.
  client.onTick((h) => void (header = h));
  try {
    await open(client);
  } catch (error) {
    client.close();
    throw error;
  }
  return { client, worker, header: () => header };
}
