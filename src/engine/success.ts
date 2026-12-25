/** When a result counts as a success of whoever obtained it, and raises what they may become. */
import type { Cents, Id, World } from './types';

/** Each 1 January: growth that lasted. */
// STUB Task 5
export const stepSuccessYear: (w: World) => void = () => {};

/** `heldDays` is null when nobody remembers the day of the purchase. */
// STUB Task 5
export const onRealisedGain: (w: World, sale: {
  personId: Id; companyId: Id; buyerId: Id; cost: Cents; proceeds: Cents; heldDays: number | null;
}) => void = () => {};
