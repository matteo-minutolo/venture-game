/** Where traits count in the game being played (`RulesView.traits`), for the small marks beside many names: asked for once in each game. */
import { useEffect } from 'react';
import type { CharacterView, RulesView } from '../engine/viewTypes';
import type { SimClient } from '../worker/client';
import { useStore } from './store';
import { useSimQuery } from './useSimQuery';

const asked = new WeakSet<SimClient>();

async function ask(client: SimClient): Promise<void> {
  if (asked.has(client)) return;
  asked.add(client);
  const rules = await client.query<RulesView | null | undefined>('rules').catch(() => null);
  if (rules && useStore.getState().client === client) useStore.setState({ traitsReach: rules.traits });
  // Whoever shows a trait next asks again.
  else asked.delete(client);
}

/** Null until it is known. */
export function useTraitsReach(): RulesView['traits'] | null {
  const client = useStore((s) => s.client);
  const reach = useStore((s) => s.traitsReach);
  useEffect(() => {
    if (client !== null && reach === null) void ask(client);
  }, [client, reach]);
  return reach;
}

/** Whether people keep in mind what the player does: not in a game begun before characters, until they have chosen one (R160). */
export const useRelationsCount = (): boolean => useSimQuery<CharacterView | null>('character').answer?.value?.choose === null;
