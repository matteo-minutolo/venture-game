/** Where traits count in the game being played (`RulesView.traits`), for the small marks beside many names: asked for once in each game. */
import { useEffect } from 'react';
import type { CharacterView, PublicLifeView, RulesView } from '../engine/viewTypes';
import type { SimClient } from '../worker/client';
import { useStore } from './store';
import { useSimQuery } from './useSimQuery';
import { useWaiting } from './whole';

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
  useWaiting(client !== null && reach === null);
  useEffect(() => {
    if (client !== null && reach === null) void ask(client);
  }, [client, reach]);
  return reach;
}

/** Whether people keep in mind what the player does: not in a game begun before characters, until they have chosen one (R160). */
export const useRelationsCount = (): boolean => useSimQuery<CharacterView | null>('character').answer?.value?.choose === null;
const askedWho = new WeakSet<SimClient>();

async function askWho(client: SimClient): Promise<void> {
  if (askedWho.has(client)) return;
  askedWho.add(client);
  const me = await client.query<CharacterView | null | undefined>('character').catch(() => null);
  if (me && useStore.getState().client === client) useStore.setState({ mySex: me.sex });
  else askedWho.delete(client);
}

/** Of the player, for the words that change with it: asked for once in each game, by the first that says any. Null until it is known. */
export function useMySex(): 'm' | 'f' | null {
  const client = useStore((s) => s.client);
  const sex = useStore((s) => s.mySex);
  useWaiting(client !== null && sex === null);
  useEffect(() => {
    if (client !== null && sex === null) void askWho(client);
  }, [client, sex]);
  return sex;
}

const askedPublic = new WeakSet<SimClient>();
async function askPublic(client: SimClient): Promise<void> {
  if (askedPublic.has(client)) return;
  askedPublic.add(client);
  // Null for who is not played, where there is nothing to show either.
  const life = await client.query<PublicLifeView | null | undefined>('publicLife').catch(() => undefined);
  if (life !== undefined && useStore.getState().client === client) useStore.setState({ hasPublicLife: life?.isOpen === true });
  else askedPublic.delete(client);
}

/** Whether this game has a public life (`PublicParams.reach`), which never changes in a game: asked for once, by the first that would show any of it. False until it is known. */
export function useHasPublicLife(): boolean {
  const client = useStore((s) => s.client), has = useStore((s) => s.hasPublicLife);
  useWaiting(client !== null && has === null);
  useEffect(() => {
    if (client !== null && has === null) void askPublic(client);
  }, [client, has]);
  return has === true;
}
