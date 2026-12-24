// 6a4b8ec-equivalence is claimed; here: save/reopen mid ramp in a new game with a player, and the "careful" extremes of a sector.
import { smallWorld } from '../tests/engine/helpers';
import { addMonths, addPlayer, advanceDays, balance, checkInvariants, deserialize, ramp, serialize, totalCash } from '../src/engine';
import { stepSpendingYear } from '../src/engine/people';
const w = smallWorld(656, 0.1);
addPlayer(w, { firstName: 'A', lastName: 'B', sex: 'f', age: 30, start: 'large' });
advanceDays(w, addMonths(w.startDay, 12 * 44) + 17 - w.day);
let b = deserialize(serialize(w));
let same = true;
for (let i = 0; i < 24; i++) { const n = 13 + 37 * (i % 3); advanceDays(w, n); advanceDays(b, n); b = deserialize(serialize(b)); same &&= serialize(b) === serialize(w); }
console.log('mid ramp', ramp(w).toFixed(3), 'same', same, totalCash(w), checkInvariants(w));
// Reopened on the very day of a new month and of a new year.
for (const d of [addMonths(w.startDay, 12 * 48), addMonths(w.startDay, 12 * 48 + 3)]) { advanceDays(w, d - w.day); advanceDays(b, d - b.day); b = deserialize(serialize(b)); advanceDays(w, 40); advanceDays(b, 40); console.log('on the day', serialize(b) === serialize(w)); }
// Who pays.
const before = Object.fromEntries(Object.entries(w.cash));
const day = w.day; w.day = addMonths(w.startDay, 12 * 60);
stepSpendingYear(w);
const paid = Object.keys(before).filter((k) => before[k] !== w.cash[Number(k)] && Number(k) !== 0);
console.log('paid', paid.length, 'not people', paid.filter((k) => w.persons[Number(k)] === undefined).length, 'player', paid.includes(String(w.playerId)), 'dead', paid.filter((k) => w.persons[Number(k)]?.deathDay != null).length,
 'wrong amount', paid.filter((k) => before[k]! - balance(w, Number(k)) !== Math.floor(0.04 * (before[k]! - 1e8))).length, 'cash', totalCash(w)); w.day = day;
