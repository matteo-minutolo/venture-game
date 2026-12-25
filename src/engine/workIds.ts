/**
 * Ids and news of what comes to the player for their work: posts offered and asked for, setbacks.
 * None of it may move the world while the player does nothing: the price of a round and the tickets of
 * its investors are drawn from the id of the round, so that one id taken, or one number drawn, would
 * change every company. Hence ids of their own here, and `hash01` for whatever is drawn; never
 * `newId`, `rand` or a person made for it.
 */
import { addNews } from './news';
import type { Id, News, World } from './types';

/** The id of an offer, of an application or of a setback: above zero, ascending, and apart from the ids of the world. */
export function newWorkId(w: World): Id {
  return w.nextWorkId++;
}

/** Keeps the ids of these news apart from the others that take none of the world's (see news.ts and team.ts). */
const WORK_NEWS = 2 ** 52 + 2 ** 51 + 2 ** 50;

/** Appends to the log news of an offer, an application, a post lost, a setback or a company of the player's short of cash: as `addNews`, with an id of its own. */
export function addWorkNews(w: World, entry: Omit<News, 'id' | 'day' | 'concernsPlayer'>, aboutPlayer?: boolean): void {
  addNews(w, entry, aboutPlayer, -(WORK_NEWS + newWorkId(w)));
}
