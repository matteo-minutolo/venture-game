/** Samples of setbacks that wait for the player: see ../samples.test.ts. The ids are of the cards of the data pack. */
import type { ChallengeView, SetbackView } from '../../../src/engine/viewTypes';
import type { TickNotice } from '../../../src/worker/protocol';

export const SETBACK: SetbackView = {
  id: 950, companyId: 20, companyName: 'Alfa', def: 'clienteInFuga', area: 'commercial', openedIso: '2030-02-01', deadlineIso: '2030-02-15',
  daysLeft: 14, executive: null, prudent: 0,
  options: [
    { option: 1, risk: 'open', cost: { once: 20_000_00, monthly: [] } },
    { option: 0, risk: 'likely', cost: { once: 0, monthly: [{ amount: 3_000_00, months: 6 }] } },
    { option: 2, risk: 'risky', cost: { once: 0, monthly: [] } },
  ],
};
/** Two choices, and hardly any time left. */
export const SETBACK_LATE: SetbackView = {
  ...SETBACK, id: 951, companyId: 50, companyName: 'Delta', def: 'ordineEnorme', area: 'operations', openedIso: '2030-01-20',
  deadlineIso: '2030-02-03', daysLeft: 2, executive: { id: 301, name: 'Lia Sala', fameStars: 2.5 },
  options: [
    { option: 0, risk: 'likely', cost: { once: 0, monthly: [{ amount: 900_00, months: null }] } },
    { option: 1, risk: 'risky', cost: { once: 0, monthly: [] } },
  ],
};

/** A company they lead that somebody may overtake, and that does little about it. */
export const CHALLENGE: ChallengeView = { companyId: 20, companyName: 'Alfa', effort: 1, outlook: 'poor' };

export const SETBACK_NOTICE: TickNotice = { kind: 'setback', setbacks: [{ setbackId: 950, companyId: 20, companyName: 'Alfa' }] };
