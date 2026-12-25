/** What the interface needs to draw the mark of each company: nothing that a list does not already say. */
import type { Id, World } from '../types';
import type { MarksView } from '../viewTypes';

/** Of the companies with an id above `above`; 0 for all. Ids only grow, so later only the new ones need be asked for. */
export function marksView(w: World, above: Id): MarksView {
  const sectors = w.pack.sectors.map((s) => s.id);
  const places = new Map(sectors.map((id, place) => [id, place]));
  const companies = [...Object.values(w.companies), ...Object.values(w.tombstones)]
    .filter(({ id }) => id > above)
    .sort((a, b) => a.id - b.id)
    .map(({ id, sectorId, name }): MarksView['companies'][number] => [id, places.get(sectorId)!, name]);
  return { seed: w.seed, sectors, companies };
}
