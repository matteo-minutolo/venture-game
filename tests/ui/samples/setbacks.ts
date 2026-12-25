/** Samples of setbacks that wait for the player: see ../samples.test.ts. The ids are of the cards of the data pack. */
import type { SetbackView } from '../../../src/engine/viewTypes';
import type { TickNotice } from '../../../src/worker/protocol';

export const SETBACK: SetbackView = {
  id: 950, companyId: 20, companyName: 'Alfa', def: 'clienteInFuga', area: 'commercial', openedIso: '2030-02-01', deadlineIso: '2030-02-15',
  daysLeft: 14, options: [{ risk: 'likely' }, { risk: 'open' }, { risk: 'risky' }], prudent: 0,
};
/** Two choices, and hardly any time left. */
export const SETBACK_LATE: SetbackView = {
  ...SETBACK, id: 951, companyId: 50, companyName: 'Delta', def: 'ordineEnorme', area: 'operations', openedIso: '2030-01-20',
  deadlineIso: '2030-02-03', daysLeft: 2, options: [{ risk: 'likely' }, { risk: 'risky' }],
};

export const SETBACK_NOTICE: TickNotice = { kind: 'setback', setbacks: [{ setbackId: 950, companyId: 20, companyName: 'Alfa' }] };
