/** The faces of the people on show: asked for many at a time the first time their names appear, and kept until the game is closed. */
import { useEffect } from 'react';
import { yearsBetween } from '../engine/calendar';
import type { Day, Id } from '../engine/types';
import type { FacesView } from '../engine/viewTypes';
import type { SimClient } from '../worker/client';
import type { FaceFacts } from './components/person/Portrait';
import { useStore } from './store';
import type { KnownFace } from './store';
import { useWaiting } from './whole';

/** As many as the game answers for at once. */
const AT_ONCE = 200;
/** Of nobody the world knows: no face is made up for them. */
const NOBODY: KnownFace = { look: null, sex: 'f', birthDay: 0, deathDay: null };

/** What has been asked of each game and has not come yet; `next` is about to be asked. */
const asking = new WeakMap<SimClient, { under: Set<Id>; next: Id[] }>();

/** All those asked for while a page is being drawn go in one question. */
function askFace(client: SimClient, id: Id): void {
  const { under, next } = asking.get(client) ?? { under: new Set<Id>(), next: [] };
  asking.set(client, { under, next });
  if (under.has(id)) return;
  under.add(id);
  next.push(id);
  if (next.length > 1) return;
  queueMicrotask(() => {
    const ids = next.splice(0);
    for (let i = 0; i < ids.length; i += AT_ONCE) void ask(client, ids.slice(i, i + AT_ONCE), under);
  });
}

async function ask(client: SimClient, ids: Id[], under: Set<Id>): Promise<void> {
  const told = await client.query<FacesView | null | undefined>('faces', ids).catch(() => undefined);
  for (const id of ids) under.delete(id);
  // Without an answer their place stays empty; whoever shows them next asks again.
  if (!told || useStore.getState().client !== client) return;
  const faces = new Map(useStore.getState().faces);
  for (const id of ids) faces.set(id, NOBODY);
  for (const [id, look, sex, birthDay, deathDay] of told) faces.set(id, { look, sex, birthDay, deathDay });
  useStore.setState({ faces });
}

const ageOf = ({ birthDay, deathDay }: KnownFace, today: Day | undefined) => yearsBetween(birthDay, deathDay ?? today ?? birthDay);

/** Someone may have died since their face was told: of the dead it is asked for again. */
const isMissing = (known: KnownFace | undefined, isDead: boolean) => known === undefined || (isDead && known.deathDay === null && known !== NOBODY);

/** What is known of all of them, for who asks more than their face, as the day they were born; those not known yet are asked for. */
export function useKnownFaces(ids: readonly Id[]): ReadonlyMap<Id, KnownFace> {
  const client = useStore((s) => s.client);
  const faces = useStore((s) => s.faces);
  const missing = ids.filter((id) => !faces.has(id)).join();
  // Not for the face, whose place is kept: words change with who it is.
  useWaiting(client !== null && missing !== '');
  useEffect(() => {
    if (client !== null && missing !== '') for (const id of missing.split(',')) askFace(client, Number(id));
  }, [client, missing]);
  return faces;
}

/** Undefined until it is known: the place of the face is kept. */
export function useFace(id: Id, isDead = false): FaceFacts | undefined {
  const client = useStore((s) => s.client);
  const known = useStore((s) => s.faces.get(id));
  // By the year, not by the day: a list is not drawn again each time a day passes.
  const age = useStore((s) => (known === undefined ? 0 : ageOf(known, s.header?.day)));
  useWaiting(client !== null && known === undefined);
  useEffect(() => {
    if (client !== null && isMissing(known, isDead)) askFace(client, id);
  }, [client, known, isDead, id]);
  return known && { look: known.look, sex: known.sex, age };
}
