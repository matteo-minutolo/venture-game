import { it } from 'vitest';
import * as F from './founders';
import { playFounders } from './foundlife';
import { soakSeeds } from './players';
import { oneJob } from './work';
import { ledAgainstOthers, playWork } from './worklife';
it.each([['day', false, true], ['stays', true, true], ['none', false, false]] as const)('resume %s', (how, stays, founds) => {
  playFounders(`x resume ${how}`, F.resumeFounder({ stays, founds }), soakSeeds(30));
}, 3e6);
it('one job', () => {
  const careers = playWork('x one job', (n) => oneJob({ onExec: () => n('executive'), onLead: () => n('leads') }), soakSeeds(12), { years: 20 });
  console.log('JOB', JSON.stringify(careers.map((g) => [g.execYear, g.leadYear])), JSON.stringify(ledAgainstOthers('x one job', careers)));
}, 3e6);
