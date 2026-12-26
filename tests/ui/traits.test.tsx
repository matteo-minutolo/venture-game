// @vitest-environment jsdom
/** The character of people on the screens: only what is known, in words that say what it is worth to the player, and nothing that is not so. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import type { Lever } from '../../src/engine/characterPack';
import { bornLook } from '../../src/engine/looks';
import { pairsToChoose } from '../../src/engine/traits';
import { ABILITIES } from '../../src/engine/types';
import type { PersonView, RulesView } from '../../src/engine/viewTypes';
import { it as text } from '../../src/i18n/it';
import { myTraitText, traitForYou } from '../../src/i18n/myTraits';
import { traitText } from '../../src/i18n/traits';
import { App } from '../../src/ui/App';
import { NewsLine } from '../../src/ui/components/NewsLine';
import { Notices } from '../../src/ui/components/Notices';
import { PersonCard } from '../../src/ui/components/person/PersonCard';
import { useFaceDrawer } from '../../src/ui/components/person/Portrait';
import { TraitBadges } from '../../src/ui/components/person/Traits';
import { useChooser } from '../../src/ui/screens/Character';
import { useStore } from '../../src/ui/store';
import type { KnownFace, WorkNews } from '../../src/ui/store';
import { forgetRemembered } from '../../src/ui/useRemembered';
import { TRAITS } from '../../src/worker/starts';
import { withPlayer } from '../engine/helpers';
import { answerAll, character, fakeClient, news, RULES, settle } from './helpers';
import { CHARACTER_TO_CHOOSE, CHARACTER_WITH_CONTACTS, MYSELF_WITH_ORIGIN, PERSON_WITH_TRAITS } from './samples/traits';

const initial = useStore.getState();
const OLD: RulesView = { ...RULES, traits: 'player' };
const face = (sex: 'm' | 'f'): KnownFace => ({ look: bornLook(4, 5, 6), sex, birthDay: 0, deathDay: null });
beforeAll(async () => {
  await useFaceDrawer.load();
  await useChooser.load();
});
beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  forgetRemembered();
  localStorage.clear();
  useStore.setState(initial, true);
});

const plain = (of: Element) => of.textContent!.replaceAll('\u00a0', ' ');
const shown = (person: PersonView, reach?: 'world' | 'player') => {
  useStore.setState({ faces: new Map([[person.id, face('f')]]) });
  render(<PersonCard person={person} reach={reach} />);
  return within(screen.getByTestId('person-traits'));
};

describe('the words', () => {
  const abilitiesIn = (words: string) => ABILITIES.filter((ability) => words.includes(text.career.ability[ability])).sort();

  test('to the player name the same abilities as those for everybody, on the same side', () => {
    for (const { id } of TRAITS) {
      const [all, mine] = [traitText(id, 'f')!, myTraitText(id, 'f')!];
      expect([abilitiesIn(mine.good), abilitiesIn(mine.bad)], id).toEqual([abilitiesIn(all.good), abilitiesIn(all.bad)]);
      expect(mine.name).toBe(all.name);
      expect(`${mine.good} ${mine.bad}`, id).toMatch(/\b(tu\w*|sei|ti|te|[Pp]er ora|\w+i)\b/);
      expect(traitForYou(id), id).toMatch(/\.$/);
    }
  });

  test('of a game begun before traits say nothing of abilities', () => {
    for (const { id } of TRAITS.filter(({ levers }) => Object.keys(levers).length > 0)) {
      const { good, bad } = traitText(id, 'm', 'player')!;
      expect(abilitiesIn(`${good} ${bad}`), id).toEqual([]);
    }
    const old = withPlayer('medium');
    old.pack.params.traits.reach = 'player';
    const pairs = pairsToChoose(old);
    expect(pairs.length).toBeGreaterThan(5);
    for (const id of pairs.flat()) {
      const { good, bad } = myTraitText(id, 'm', 'player')!;
      expect(abilitiesIn(`${good} ${bad}`), id).toEqual([]);
    }
    // Nor is a choice shown here that the game would not offer.
    for (const pair of CHARACTER_TO_CHOOSE.choose!.pairs) expect(pairs).toContainEqual(pair);
  });

  /** What the words name for each thing that a trait of the player moves. */
  const NAMED: Partial<Record<Lever, RegExp>> = {
    risk: /imprevisto/, patience: /risposte|prezzo/, bargain: /prezzo/, learning: /[Ii]mpari/, fameUp: /fama/, fameDown: /fama/, youngGrowth: /aziende giovani/,
    costs: /spendono/, product: /prodotto/, team: /squadra|vuoti|manca/, attention: /incarichi/, loyalty: /squadra/, warmth: /pensa di te/, fade: /ricord|dimentic/,
  };

  test('to the player tell everything that the trait moves, in new games and in those begun before traits', () => {
    for (const { id, levers } of TRAITS) {
      for (const reach of ['world', 'player'] as const) {
        const { good, bad } = myTraitText(id, 'm', reach)!;
        for (const lever of Object.keys(levers) as Lever[]) {
          // How fast somebody learns is nothing where abilities stand still, as in most of those games.
          if (NAMED[lever] === undefined || (reach === 'player' && lever === 'learning')) continue;
          expect(`${good} ${bad}`, `${id} ${lever} ${reach}`).toMatch(NAMED[lever]);
        }
      }
    }
  });

  test('of others never speak of the player, but where they say what it means for them', () => {
    for (const { id } of TRAITS) {
      for (const reach of ['world', 'player'] as const) {
        const { good, bad } = traitText(id, 'm', reach)!;
        expect(`${good} ${bad}`, id).not.toMatch(/\b(tu|sei|ti|te)\b/);
      }
    }
  });
});

describe('on the card of a person', () => {
  test('each trait known opens on what it gives, what it costs and what it means for the player; and that there is more is said', () => {
    const panel = shown(PERSON_WITH_TRAITS);
    fireEvent.click(panel.getByText('Analitica'));
    const words = traitText('analitico', 'f')!;
    for (const part of [words.good, words.bad, traitForYou('analitico')!, 'C’è altro da scoprire']) expect(plain(screen.getByTestId('person-traits'))).toContain(part);
    expect(screen.getByText('Conoscente di famiglia')).toBeTruthy();
  });

  test('of whom nothing is known, that they are not known enough and how one comes to know somebody', () => {
    shown({ ...PERSON_WITH_TRAITS, traits: [], moreTraits: true });
    expect(plain(screen.getByTestId('person-traits'))).toContain('Non lo conosci ancora abbastanza');
    expect(screen.queryByText('C’è altro', { exact: false })).toBeNull();
  });

  test('to the player it is said as «tu», with no «per te», and where they come from', () => {
    const panel = shown(MYSELF_WITH_ORIGIN);
    expect(panel.getByRole('heading').textContent).toBe('Il tuo carattere');
    expect(plain(screen.getByTestId('person-traits'))).toContain('sei più forte in Finanza.');
    expect(panel.queryByText('Per te', { exact: false })).toBeNull();
    expect(screen.getByTestId('person-origin').textContent).toBe('Vieni da: Emilia-Romagna. Famiglia: imprenditori locali. Mestiere imparato in casa: Finanza.');
  });

  test('of who has the name of a real person nothing is said, nor that there is something to discover', () => {
    render(<PersonCard person={{ ...PERSON_WITH_TRAITS, traits: [], moreTraits: false, realName: 'whole' }} />);
    expect(screen.queryByTestId('person-traits')).toBeNull();
  });

  test('of the dead nothing is said', () => {
    render(<PersonCard person={{ ...PERSON_WITH_TRAITS, traits: [], moreTraits: false, alive: false, diedIso: '2027-01-01' }} />);
    expect(screen.queryByTestId('person-traits')).toBeNull();
  });

  test('in a game begun before traits neither abilities nor promises about the world', () => {
    shown(PERSON_WITH_TRAITS, 'player');
    const said = plain(screen.getByTestId('person-traits'));
    expect(said).not.toContain('Per te');
    expect(said).toContain('In questa partita il carattere conta solo in ciò che riguarda te');
    for (const ability of ABILITIES) expect(said).not.toContain(text.career.ability[ability]);
  });
});

describe('beside a name in a list', () => {
  test('the traits known, in the gender of who has them; where nothing is known there is nothing', async () => {
    const { asked } = fakeClient();
    useStore.setState({ faces: new Map([[7, face('f')], [8, face('m')]]) });
    render(<><TraitBadges id={7} traits={['ambizioso']} /><TraitBadges id={8} traits={['ambizioso']} /><TraitBadges id={9} traits={undefined} /><TraitBadges id={9} traits={[]} /></>);
    await settle();
    // Where traits count is asked once for all of them.
    expect(asked.map(({ q }) => q)).toEqual(['rules']);
    asked[0]!.answer(OLD);
    await settle();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent!.trim())).toEqual(['Ambiziosa', 'Ambizioso']);
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.getAllByRole('listitem')[0]!.title).toContain(traitText('ambizioso', 'f', 'player')!.good);
  });
});

describe('whom the family knows', () => {
  test('is on the page of the player with a face, a post and the trait that is known, and nothing is promised of them', async () => {
    const { asked } = fakeClient();
    useStore.setState({ screen: 'character', hasPlayer: true });
    render(<App />);
    await answerAll(asked, { character: CHARACTER_WITH_CONTACTS, rules: RULES });
    const box = screen.getByTestId('family-contacts');
    expect(within(box).getAllByRole('listitem').length).toBeGreaterThanOrEqual(CHARACTER_WITH_CONTACTS.contacts.length);
    for (const { person } of CHARACTER_WITH_CONTACTS.contacts) expect(within(box).getByRole('link', { name: person.name }).getAttribute('href')).toBe(`#/persona/${person.id}`);
    expect(plain(box)).not.toMatch(/aiut|porta|favor/);
  });

  test('without anybody there is no empty box', async () => {
    const { asked } = fakeClient();
    useStore.setState({ screen: 'character', hasPlayer: true });
    render(<App />);
    await answerAll(asked, { character: character(), rules: RULES });
    expect(screen.queryByTestId('family-contacts')).toBeNull();
    expect(screen.queryByTestId('choose-character')).toBeNull();
  });
});

describe('in a game begun before characters', () => {
  const openCharacter = async () => {
    const client = fakeClient();
    useStore.setState({ screen: 'character', hasPlayer: true, faces: new Map([[CHARACTER_TO_CHOOSE.id, face('f')]]) });
    render(<App />);
    await answerAll(client.asked, { character: CHARACTER_TO_CHOOSE, rules: OLD });
    return client;
  };
  const box = (n: number) => screen.getAllByRole<HTMLInputElement>('checkbox')[n]!;
  const act1 = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Conferma volto e carattere' });

  test('a face and some traits are chosen once, among the pairs of that game; the face they have had is the first', async () => {
    const { commands } = await openCharacter();
    expect(plain(screen.getByTestId('choose-character'))).toContain('Quello che sai fare e il mondo restano come sono');
    fireEvent.click(screen.getByRole('button', { name: 'Scegli volto e carattere' }));
    expect(screen.getAllByRole('checkbox')).toHaveLength(CHARACTER_TO_CHOOSE.choose!.pairs.length * 2);
    expect(document.querySelector('.trait-ability')).toBeNull();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Volto 1' }).checked).toBe(true);
    expect(act1().disabled).toBe(true);
    fireEvent.click(box(0));
    expect(act1().disabled).toBe(true);
    fireEvent.click(box(5));
    fireEvent.click(act1());
    expect(screen.getByRole('dialog').textContent).toContain('Si sceglie una volta sola');
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Conferma' })));
    const [{ pairs }] = [CHARACTER_TO_CHOOSE.choose!];
    expect(commands).toEqual([{ c: 'chooseCharacter', look: bornLook(4, 5, 6), traits: expect.arrayContaining([pairs[0]![0], pairs[2]![1]]) as string[] }]);
    // The faces known are asked for again: theirs is another now.
    expect(useStore.getState().faces.size).toBe(0);
  });

  test('it can wait for ever: it closes, and in the overview it is said until the player hides it', async () => {
    await openCharacter();
    fireEvent.click(screen.getByRole('button', { name: 'Scegli volto e carattere' }));
    fireEvent.click(screen.getByRole('button', { name: 'Non adesso' }));
    expect(screen.queryByTestId('chooser')).toBeNull();
    cleanup();
    const overview = async () => {
      const { asked } = fakeClient();
      useStore.setState({ screen: 'overview', hasPlayer: true });
      render(<App />);
      await answerAll(asked, {
        character: CHARACTER_TO_CHOOSE, portfolio: [], rules: OLD, overview: { pending: [], pendingRounds: [], news: [], netWorthSeries: [], warnings: [] },
        deals: { openRounds: [], mySubscriptions: [], myOffers: [], myListings: [], bids: [] },
      });
    };
    await overview();
    fireEvent.click(within(screen.getByTestId('can-choose')).getByRole('button', { name: 'Non mostrarlo più' }));
    expect(screen.queryByTestId('can-choose')).toBeNull();
    cleanup();
    await overview();
    expect(screen.queryByTestId('can-choose')).toBeNull();
  });
});

describe('what life does', () => {
  const told = (one: Record<string, unknown>) => useStore.setState({ workNews: [{ key: 'x', at: 0, stopped: false, ...one } as WorkNews] });

  test('a trait given is told with its reason, what it brings and where to read of it', async () => {
    const { asked } = fakeClient();
    told({ kind: 'trait', trait: 'temprato', why: 'failure' });
    render(<Notices />);
    await answerAll(asked, { character: character({ sex: 'f' }), rules: RULES });
    const notice = screen.getByTestId('work-notice');
    expect(plain(notice)).toContain('Il tuo carattere è cambiato dopo il fallimento di un’azienda: ora sei anche Temprata.');
    expect(within(notice).getByRole('link', { name: 'La tua scheda' }).getAttribute('href')).toBe('#/persona/1');
  });

  test('the same in the news, and one that is not known is said plainly', () => {
    useStore.setState({ faces: new Map([[1, face('f')]]) });
    const line = (data: Record<string, string>) => {
      const { container } = render(<NewsLine news={news('traitGained', { companyId: null, companyName: null, personId: 1, personName: 'Anna Bruni', data })} />);
      const said = container.textContent;
      cleanup();
      return said;
    };
    expect(line({ trait: 'ispirato', why: 'teacher' })).toBe('Il tuo carattere è cambiato grazie a chi ti ha insegnato: ora sei anche Ispirata.');
    expect(line({ trait: 'di domani', why: 'teacher' })).toBe('Quello che hai vissuto ti ha cambiato il carattere.');
  });
});
