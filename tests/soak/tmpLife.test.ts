/** Temporary: what a public life is, year by year, with everything on. */
import { expect, it } from 'vitest';
import type { World } from '../../src/engine';
import { famous, headOfThreeShops, playFounders } from './foundlife';
import type { FounderRule } from './founders';
import { median, soakSeeds } from './players';
import { besides, EARNED, FOLLOWERS, lendsFace, open } from './publicPlay';
import { sensible } from './relations';
import { hears } from './talkPlay';
import { leader } from './characters';

const counts = (tell: { of(what: string, n: number): void }) => {
  const seen = new Set<string>(); let first = 0;
  return (w: World, _me: number, week: number) => {
    for (const { id, defId } of Object.values(w.player!.lifeCards)) {
      const def = w.pack.lifeEvents.find((one) => one.id === defId)!;
      if (seen.has(String(id))) continue;
      seen.add(String(id));
      tell.of('all cards', week);
      if (def.theme !== 'public') continue;
      const kind = def.needs.includes('offerWaits') ? 'offer' : def.needs.includes('talkedAbout') ? 'said' : 'invitation';
      tell.of(kind, week);
      if (kind === 'offer' && first === 0) { first = week; tell.of('first offer', week); }
    }
  };
};
const VARIANTS = ['as it is', 'no invitations', 'offers=60', 'offers=120', 'invitations=2'];
const adjusted = (V: string) => (w: World): void => {
  open(w);
  for (const part of V.split('+')) {
    const [what, x] = part.split('=') as [string, string | undefined];
    for (const def of w.pack.lifeEvents) {
      if (def.theme !== 'public' || def.facts !== undefined) continue;
      const isOffer = def.needs.includes('offerWaits');
      if (what === 'no invitations' && !isOffer) def.weight = 1e-9;
      if (what === 'invitations' && !isOffer) def.weight = Number(x);
      if (what === 'offers' && isOffer) def.weight = Number(x);
    }
  }
};
const lives: [string, FounderRule, object][] = [
  ['nobody', sensible, {}], ['nobody, now and then', sensible, {}], ['famous', sensible, { arrange: famous }], ['leads three shops', leader(), { arrange: headOfThreeShops(), start: 'large' }],
];
it.each(VARIANTS.flatMap((V) => lives.map(([name, life, options]) => [V, name, life, options] as const)))('life, %s, of %s', (V, name, life, options) => {
  const adjust = adjusted(V);
  const years = 15, much = name.includes('now and then') ? 'normal' as const : 'bold' as const;
  const rule = besides(besides(besides(life, lendsFace({ themself: true, much })), hears), counts as never);
  const games = playFounders(`LIFE ${V}: ${name}`, rule, soakSeeds(10), { start: 'medium', years, adjust, ...options });
  if (games.length === 0) return;
  const at = (what: string, y: number) => median(games.map(({ of }) => of[what]?.[y - 1] ?? 0)), n = (what: string, from = 0, to = 999) => games.reduce((s, { of }) => s + (of[what] ?? []).filter((week) => week / 52 >= from && week / 52 < to).length, 0) / games.length;
  console.log(`RESULT ${V} | ${name} | followers k 3,5,10,15: ${[3, 5, 10, 15].map((y) => (at(FOLLOWERS, y) / 1e3).toFixed(0)).join(' ')} | money k: ${[3, 5, 10, 15].map((y) => at(EARNED, y)).join(' ')} | money mean of years 10-15 ${median(games.map(({ of }) => of[EARNED]!.slice(9).reduce((a, b) => a + b, 0) / 6)).toFixed(1)} | offers a year from year 3 ${(n('offer', 3) / 12).toFixed(2)} | invitations ${(n('invitation', 3) / 12).toFixed(2)} | said ${(n('said', 3) / 12).toFixed(2)} | all cards ${(n('all cards', 3) / 12).toFixed(2)} | first offer, years: ${games.map(({ of }) => ((of['first offer']?.[0] ?? NaN) / 52).toFixed(1)).join(' ')} | contracts ${games.map(({ did }) => did['contracts of theirs'] ?? 0).join(' ')}`);
  expect(games.length).toBeGreaterThan(0);
}, 6_000_000);
