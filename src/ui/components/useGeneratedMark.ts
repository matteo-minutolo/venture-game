/** What draws the logos of the game, automatic or made by the player: a part of the game of its own. Without a network the names are there all the same. */
import { late } from './late';

export const useGeneratedMark = late(async () => (await import('./logos/CompanyDrawing')).CompanyDrawing);
