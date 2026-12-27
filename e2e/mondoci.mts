import { writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
import * as H from '../tests/engine/helpers'; import { deserialize, serialize } from '../src/engine/save'; import { advanceDay } from '../src/engine/tick'; import { transfer } from '../src/engine/ledger'; import { WORLD } from '../src/engine/types';
const [,, years = '5', path = ''] = process.argv; const world = H.smallWorld(5, 1); for (let i = 0; i < Number(years) * 365; i++) advanceDay(world);
const w = H.withPlayer('medium', { world }), f = H.addLegacy(w), me = w.playerId!;
w.persons[me]!.birthDay = w.day - 62 * 366; for (const id of [f.son, f.daughter]) w.persons[id]!.birthDay = w.day - 30 * 366; w.persons[f.spouse]!.birthDay = w.day - 60 * 366;
transfer(w, WORLD, me, 6_000_000_00, 'seed'); const mine = w.companyIds.filter((id) => w.companies[id]!.stage !== 'idea' && w.companies[id]!.ceoId !== me && id !== f.companyId && !Object.keys(w.companies[id]!.shares).some((one) => Number(one) >= 900_000_000 && Number(one) < 950_000_000)).slice(0, 3);
H.mkHolding(w, { ceoId: me, holders: [[me, 1000]], owns: mine.map((id) => [id, 0.6]), cash: 900_000_00 });
Object.assign(w.settings, { autoPauseOnDecision: false, pauseOnOffers: false, pauseOnLife: false }); for (let i = 0; i < 35; i++) advanceDay(w); deserialize(serialize(w)); writeFileSync(path, gzipSync(serialize(w)));
