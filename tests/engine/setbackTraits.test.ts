/** The choices that something that happens opens only to a player with a certain trait: who sees them, who may take them, and whom they leave as they were. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { applyCommand } from '../../src/engine/commands';
import { loadDataPack } from '../../src/engine/datapack';
import type { SetbackDef } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { deserialize, serialize } from '../../src/engine/save';
import { chanceOf, shownOrder, tidySetbacks } from '../../src/engine/setbacks';
import { appointCeo } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { traitsOf } from '../../src/engine/traits';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, Setback, TraitId, World } from '../../src/engine/types';
import { decisionsView } from '../../src/engine/views';
import { newWorkId } from '../../src/engine/workIds';
import { asBeforeCharacters, LOOK, mkCompany, mkPerson, mkTeam, withPlayer } from './helpers';

/** Two choices for everybody, one for the visionary and one for the methodical, which would be the best for anybody. */
const DREAM: SetbackDef = {
  id: 'ideaDalBasso', area: 'product', stages: ['growth'], needs: [], weight: 1, prudent: 0,
  options: [
    { base: 0.7, always: [{ k: 'costs', factor: 1.01, months: 3 }], good: [], bad: [] },
    { base: 0.5, always: [], good: [], bad: [{ k: 'growth', monthly: -0.01, months: 3 }] },
    { trait: 'visionario', base: 0.9, always: [{ k: 'cash', monthsOfCosts: -0.5 }], good: [{ k: 'growth', monthly: 0.03, months: 12 }], bad: [] },
    { trait: 'metodico', base: 0.9, always: [], good: [{ k: 'growth', monthly: 0.03, months: 12 }], bad: [] },
  ],
};

/** A company the player leads, whose card waits for them; they have those traits, or have chosen none. */
function dealt(traits: TraitId[] | undefined): { w: World; c: Company; player: Id; card: Setback } {
  const w = withPlayer('large');
  w.pack.setbacks = [structuredClone(DREAM)];
  const player = w.playerId!;
  setExtra(w.persons[player]!, 'traits', traits);
  const c = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id, revenueM: 100_000_00, costsM: 80_000_00, employees: 10 });
  mkTeam(w, c);
  issueShares(w, c.id, player, 1_000);
  transfer(w, WORLD, c.id, 1_000_000_00, 'seed');
  appointCeo(w, c, player, 'founded');
  const card = { id: newWorkId(w), companyId: c.id, def: DREAM.id, openedDay: w.day, deadlineDay: w.day + 14 };
  w.setbacks[card.id] = card;
  return { w, c, player, card };
}
const shown = ({ w, player }: ReturnType<typeof dealt>) => decisionsView(w, player).setbacks[0]!.options;
const answer = (w: World, card: Setback, option: number) => applyCommand(w, { c: 'answerSetback', setbackId: card.id, option });
const settled = (w: World) => w.news.filter(({ kind }) => kind === 'setbackSettled').at(-1)!.data;

describe('a choice for who has a certain trait', () => {
  it('is shown to a player who has it, with the trait beside it, and to nobody else', () => {
    expect(new Map(shown(dealt(['visionario', 'schivo'])).map(({ option, trait }) => [option, trait]))).toEqual(new Map([[0, undefined], [1, undefined], [2, 'visionario']]));
    expect(shown(dealt(['schivo', 'metodico'])).map(({ option }) => option).sort()).toEqual([0, 1, 3]);
    for (const traits of [['schivo', 'avido'], undefined]) expect(shown(dealt(traits)).map(({ option }) => option).sort()).toEqual([0, 1]);
  });

  it('is one alone, the first of those they could take, and the others are refused as if there were none', () => {
    const game = dealt(['schivo', 'visionario', 'avido']);
    const { w, card } = game;
    // The definition goes from the choice that says most of who takes it.
    w.pack.setbacks[0]!.options.push({ trait: 'schivo', base: 0.9, always: [], good: [], bad: [] }, { trait: 'avido', base: 0.9, always: [], good: [], bad: [] });
    expect(shown(game).map(({ option }) => option).sort()).toEqual([0, 1, 2]);
    for (const option of [4, 5]) expect(answer(w, card, option)).toEqual({ ok: false, error: 'notAllowed' });
    expect(answer(w, card, 2)).toEqual({ ok: true });
  });

  it('leaves the others in the order in which they would be without it', () => {
    for (let day = 0; day < 30; day++) {
      const [some, none] = [dealt(['visionario', 'schivo']), dealt(['schivo', 'avido'])].map(({ w, card }) => shownOrder(w, { ...card, openedDay: card.openedDay + day }));
      expect(some!.filter((option) => option !== 2)).toEqual(none);
    }
  });

  it('may be taken by who has it, does what it says and is told by its number', () => {
    const { w, c, card, player } = dealt(['visionario', 'schivo']);
    const [def] = w.pack.setbacks;
    def!.options[2]!.base = 1;
    w.pack.params.setbacks.range = [0, 1];
    w.pack.params.setbacks.byAbility = w.pack.params.setbacks.byArea = 0;
    expect(chanceOf(w, c, def!, 2, player)).toBe(1);
    expect(answer(w, card, 2)).toEqual({ ok: true });
    expect(settled(w)).toMatchObject({ def: DREAM.id, option: 2, result: 'good', by: 'player' });
    expect(c.effects).toEqual([expect.objectContaining({ growthM: 0.03 })]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is refused to who has it not, and the card goes on waiting', () => {
    for (const [traits, option] of [[['schivo', 'avido'], 2], [undefined, 3], [['visionario', 'schivo'], 3]] as const) {
      const { w, card } = dealt(traits as TraitId[] | undefined);
      expect(answer(w, card, option)).toEqual({ ok: false, error: 'notAllowed' });
      expect(w.setbacks[card.id]).toEqual(card);
      expect(answer(w, card, 1)).toEqual({ ok: true });
    }
  });

  it('is never what silence chooses', () => {
    const { w, card } = dealt(['visionario', 'schivo']);
    w.day = card.deadlineDay - 1;
    advanceDay(w);
    expect(settled(w)).toMatchObject({ option: 0, by: 'silence' });
  });

  it('is never taken by a CEO run by the game, even one who has the trait', () => {
    const { w, c, card } = dealt(['visionario', 'schivo']);
    const other = mkPerson(w, { skill: 0.9 });
    setExtra(other, 'traits', ['visionario', 'schivo']);
    expect(traitsOf(w, other.id)).toContain('visionario');
    c.ceoId = other.id;
    for (const area of ['finance', 'operations', 'commercial', 'product'] as const) c.execs[area] = null;
    tidySetbacks(w);
    expect(w.setbacks[card.id]).toBeUndefined();
    expect([0, 1]).toContain(settled(w).option);
    expect(settled(w).by).toBe('ceo');
  });

  it('waits, in a game begun before characters, until the player has chosen theirs', () => {
    const game = dealt(undefined);
    asBeforeCharacters(game.w);
    expect(shown(game)).toHaveLength(2);
    expect(applyCommand(game.w, { c: 'chooseCharacter', look: LOOK, traits: ['visionario', 'prudente'] })).toEqual({ ok: true });
    expect(shown(game).map(({ option }) => option).sort()).toEqual([0, 1, 2]);
    const again = deserialize(serialize(game.w));
    expect(decisionsView(again, game.player)).toEqual(decisionsView(game.w, game.player));
    expect(answer(again, game.card, 2)).toEqual({ ok: true });
  });
});

it('every trait that a player may choose opens a choice in some setback of the pack', () => {
  const { traits, setbacks } = loadDataPack(rawFittizioIt);
  const open = new Set(setbacks.flatMap(({ options }) => options.map(({ trait }) => trait)));
  expect(traits.filter(({ id }) => !open.has(id))).toEqual([]);
});
