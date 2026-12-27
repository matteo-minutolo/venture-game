/** What the interface needs to draw the mark of each company: nothing that a list does not already say, and the logo the player has given to those they founded. */
import { foundedOf } from '../founded';
import { isHoldingId } from '../holdingIds';
import { HOLDING_SECTOR } from '../types';
import type { Id, World } from '../types';
import type { MarksView } from '../viewTypes';

/** Of the companies that work with an id above `above`; 0 for all. Ids only grow, so later only the new ones need be asked for; not so those of holdings, which are few and come every time. */
export function marksView(w: World, above: Id): MarksView {
  const sectors = [...w.pack.sectors.map((s) => s.id), HOLDING_SECTOR];
  const places = new Map(sectors.map((id, place) => [id, place]));
  const companies = [...Object.values(w.companies), ...Object.values(w.tombstones)]
    .filter(({ id }) => id > above || isHoldingId(id))
    .sort((a, b) => a.id - b.id)
    .map(({ id, sectorId, name }): MarksView['companies'][number] => {
      const logo = foundedOf(w, id)?.logo ?? w.companies[id]?.holding?.logo;
      const sector = places.get(sectorId)!;
      return logo === undefined ? [id, sector, name] : [id, sector, name, logo];
    });
  return { seed: w.seed, sectors, companies };
}
