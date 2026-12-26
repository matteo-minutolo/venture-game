/** Relatives who vote as one: a pact on a company, or on a holding and so on all that is under it. Counted as one holder with the sum of the shares, in blocs.ts and nowhere else; of who leads it the others say the vote. */
import type { PactLeft } from './legacy';
import type { CommandResult, Company, Id, Pact, PactCommand, World } from './types';

/** The pact in which that holder is on the company; null if none. */
export function pactOf(w: World, { id }: Pick<Company, 'id'>, holderId: Id): Pact | null {
  for (const key in w.pacts) if (w.pacts[key]!.companyId === id && w.pacts[key]!.memberIds.includes(holderId)) return w.pacts[key]!;
  return null;
}

/** STUB of Task 17. */
export function carryOutPact(w: World, playerId: Id, cmd: PactCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** STUB of Task 17: who thinks too little of who leads it leaves; one whose years are over goes on for as many. */
export function stepPactsMonth(w: World): void {
  void w;
}

/** They are out of it. With one left it ends; one that they led is led by who has the most shares of the others. Task 17 tells it, by `why` (`pactLeft`, `pactLed`, `pactOver`), and has the boards follow. */
function leave(w: World, pact: Pact, personId: Id, why: PactLeft): void {
  void [why];
  pact.memberIds = pact.memberIds.filter((id) => id !== personId);
  if (pact.memberIds.length < 2) delete w.pacts[pact.id];
  else if (pact.leadId === personId) {
    const { shares } = w.companies[pact.companyId]!;
    pact.leadId = pact.memberIds.reduce((most, id) => ((shares[id] ?? 0) > (shares[most] ?? 0) ? id : most));
  }
}

/** They leave every pact they are in: they have died, or parted from who joined them to the family. */
export function leavePactsOf(w: World, personId: Id, why: PactLeft): void {
  for (const pact of Object.values(w.pacts)) if (pact.memberIds.includes(personId)) leave(w, pact, personId, why);
}

/** After each command and each day: who has no more shares of the company is in no pact on it. */
export function tidyPacts(w: World): void {
  for (const pact of Object.values(w.pacts)) {
    for (const personId of pact.memberIds) if ((w.companies[pact.companyId]?.shares[personId] ?? 0) === 0) leave(w, pact, personId, 'sold');
  }
}

/** The company is no more, and nor are the pacts on it. */
export function endPactsOn(w: World, companyId: Id): void {
  for (const key in w.pacts) if (w.pacts[key]!.companyId === companyId) delete w.pacts[key];
}
