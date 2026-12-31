/**
 * Makes a save with the engine of another checkout, for the fixtures of the published
 * versions: `npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.vgsave> [names | work | founder | character | family | holding | estate | search | known | <older.vgsave>]`.
 * A year and a bit of a small world, with a player who holds listed shares; the file
 * has the format of `src/storage/file.ts`. With `names`, some of the world is called as in a file
 * of the player's: names made up here, for no real one may be in a fixture. With `work` (from version 9 on), it goes on
 * until something waits for the player's choice in the company where they work, after they have worked in another and left it. With `founder` (from version 10
 * on), the player has founded three companies: one they lead, with a logo and shares kept for its executives, one led by somebody else, and one
 * they have closed. With `character` (from version 11 on), the player has made their own character, has finished a course and follows another, leads a
 * company of theirs, has sold all they had of one, and has been changed by a failure. With `family` (from version 13 on), that player goes on
 * until they are married, have a child they have adopted and wait for one of their own. With `holding` (from version 14 on), that player has
 * founded a holding, another above it and a company that is still an idea. With `estate` (from version 15 on), that player has written a will, given money and
 * shares to who they are married to, and votes with them by a pact. With `search` (from version 15 on, but not of the first), some of the world is called as with `names`, and the
 * player has found by name who leads a company of theirs and an executive of another, and sees somebody often. With `known` (from version 17 on), the player shows themself, is paid by a company for their face, has an offer of another on the
 * table, and has hired somebody known for the advertising of a company of theirs. With an older save, it is that game,
 * opened by the engine of the checkout and played for a month more, whose player has come to chair a listed company
 * and may not trade its shares. Fixtures are made this way, never by hand.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const [checkout, out, more] = process.argv.slice(2);
if (checkout === undefined || out === undefined) {
  console.error('usage: npx tsx scripts/make-old-save.ts <path-to-a-checkout> <out.vgsave> [names | work | founder | character | family | holding | estate | search | known | <older.vgsave>]');
  process.exit(1);
}

const from = (path: string) => import(pathToFileURL(resolve(checkout, path)).href);
/* eslint-disable @typescript-eslint/no-explicit-any -- the engine of another version has no type here */
const engine: any = await from('src/engine/index.ts');
const { rawFittizioIt }: any = await from('src/datapacks/fittizio-it/index.ts');

/** Some of the world called by names made up here; of who leads those companies every other one is, as the file says, their `owner` too. */
function named(w: any, also?: string): any {
  const numbers = Array.from({ length: 12 }, (_, n) => n);
  engine.overlayIdentities(w, {
    packId: 'mondo-di-prova', title: 'Mondo di prova',
    companies: numbers.map((n) => ({
      id: `zorb-${n}`, name: `Zorblax ${n} S.p.A.`, shortName: `Zorblax ${n}`, sectorId: null, city: 'Vattelapesca',
      logo: n % 2 === 0 ? `logos/zorb-${n}.png` : null,
    })),
    people: numbers.map((n) => ({
      id: `quix-${n}`, firstName: `Quixo${n}`, lastName: `Brambazza${n}`, sex: null, roles: [{ companyId: `zorb-${n}`, kind: 'ceo' }, ...(also !== undefined && n % 2 === 0 ? [{ companyId: `zorb-${n}`, kind: also }] : [])],
    })),
  });
  return w;
}

function newGame(): any {
  const w = engine.createWorld(engine.loadDataPack(rawFittizioIt), { seed: 77, scale: 0.05 });
  if (more === 'names') named(w);
  engine.addPlayer(w, { firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large' });
  const companyId = w.companyIds.find((id: number) => w.companies[id].listed);
  if (companyId === undefined) throw new Error('no listed company to buy shares of');
  const bought = engine.applyCommand(w, { c: 'tradeListed', companyId, side: 'buy', shares: 100 });
  if (!bought.ok) throw new Error(`the player could not buy: ${bought.error}`);
  engine.advanceDays(w, 400);
  return w;
}

/** That game, played on by the commands alone until the day to save it: they work in a company, have to choose there, and have worked in another. */
async function atWork(): Promise<any> {
  const { openCardOf }: any = await from('src/engine/setbacks.ts');
  const w = newGame();
  const me = w.playerId;
  const run = (command: any) => engine.applyCommand(w, command);
  const isJob = ({ kind }: any) => kind === 'ceo' || kind === 'cLevel';
  for (let day = 0; day < 20 * 365 && !w.player.gameOver; day++) {
    const jobs = (w.roles[me] ?? []).filter(isJob);
    const hasPast = (w.careers[me] ?? []).some((post: any) => isJob(post) && jobs.every(({ companyId }: any) => companyId !== post.companyId));
    const cards = jobs.flatMap(({ companyId }: any) => openCardOf(w, me, w.companies[companyId]) ?? []);
    if (hasPast && cards.length > 0) return w;
    for (const { id } of cards) run({ c: 'answerSetback', setbackId: id, option: 0 });
    // Two years in a company, and then on to the next.
    for (const { companyId, kind, area, sinceDay } of jobs) if (w.day - sinceDay >= 730) run({ c: 'resign', post: { companyId, kind, area } });
    for (const offer of Object.values<any>(w.player.jobOffers)) run({ c: 'answerJobOffer', offerId: offer.id, accept: isJob(offer) && jobs.length === 0 });
    if (day % 30 === 0 && jobs.length === 0) {
      for (const { companyId, kind, area } of engine.openPostsView(w, me, 'cLevel')) run({ c: 'applyFor', post: { companyId, kind, area } });
    }
    engine.advanceDays(w, 1);
  }
  throw new Error('nothing ever came to be chosen by a player who had worked elsewhere before');
}

/** That game, played on by the commands alone for a year, by a player who founds a company, has another led for them and closes a third. */
async function founder(): Promise<any> {
  const { leadersFor, minCapital }: any = await from('src/engine/founding.ts');
  const w = newGame();
  const me = w.playerId;
  const found = (name: string, sectorId: string, times: number, others: object): number => {
    const result = engine.applyCommand(w, {
      c: 'foundCompany', sectorId, name, capital: times * minCapital(w, sectorId), lead: null, poolPermille: 0, logo: null, ...others,
    });
    if (!result.ok) throw new Error(`the player could not found ${name}: ${result.error}`);
    return result.companyId;
  };
  const [first, second] = w.pack.sectors.map(({ id }: any) => id);
  const own = found('Bottega Prima', first, 6, { poolPermille: 100, logo: [2, 'linea', 90, '1d4ed8', [['c', 50, 50, [1, 2]]]] });
  engine.advanceDays(w, 60);
  const lead = w.pack.sectors.map(({ id }: any) => ({ id, leader: leadersFor(w, me, id)[0] })).find(({ leader }: any) => leader !== undefined);
  if (lead === undefined) throw new Error('nobody would lead a company');
  const led = found('Bottega Seconda', lead.id, 12, { lead: lead.leader });
  const closed = found('Bottega Terza', second, 1, {});
  engine.advanceDays(w, 60);
  const end = engine.applyCommand(w, { c: 'closeCompany', companyId: closed });
  if (!end.ok) throw new Error(`the player could not close a company: ${end.error}`);
  for (let day = 0; day < 240; day++) {
    for (const motionId of [...w.attention.motionIds]) engine.applyCommand(w, { c: 'castVote', motionId, vote: 'yes' });
    engine.advanceDays(w, 1);
  }
  if ([own, led].some((id) => w.companies[id] === undefined) || w.tombstones[closed] === undefined) throw new Error('not the companies that were to be there');
  return w;
}

/** Another game, whose player has made their own character and uses what comes with it. */
async function character(family = 'business'): Promise<any> {
  const { bornLook }: any = await from('src/engine/looks.ts');
  const { minCapital }: any = await from('src/engine/founding.ts');
  const w = engine.createWorld(engine.loadDataPack(rawFittizioIt), { seed: 78, scale: 0.05 });
  const me = engine.addPlayer(w, {
    firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 31, start: 'medium',
    character: {
      place: 4, look: bornLook(78, 1, 2), family, trade: family === 'business' ? 'finance' : null, schooling: { level: 'degree', field: 'lead' }, traits: ['prudente', 'leale', 'diplomatico'],
    },
  });
  const run = (command: any) => {
    const result = engine.applyCommand(w, command);
    if (!result.ok) throw new Error(`${command.c}: ${result.error}`);
    return result;
  };
  const study = (courseId: string, about: string) => {
    const offer = engine.courseOffers(w, me).find((one: any) => one.courseId === courseId && one.ability === about);
    run({ c: 'startCourse', courseId, ability: about, sectorId: null, cost: offer.cost, part: offer.part, raises: offer.raises });
  };
  engine.advanceDays(w, 10);
  study('breve', 'commercial');
  const listed = w.companyIds.find((id: number) => w.companies[id].listed);
  run({ c: 'tradeListed', companyId: listed, side: 'buy', shares: 20 });
  engine.advanceDays(w, 100);
  run({ c: 'tradeListed', companyId: listed, side: 'sell', shares: 20 });
  study('master', 'finance');
  const sectorId = w.pack.sectors[0].id;
  const { companyId } = run({ c: 'foundCompany', sectorId, name: 'Bottega Prima', capital: 3 * minCapital(w, sectorId), lead: null, poolPermille: 0, logo: null });
  if (!engine.gainTrait(w, me, 'temprato', 'failure')) throw new Error('no trait gained');
  engine.advanceDays(w, 200);
  const p = w.persons[me];
  const isWhole = p.look && p.kin.parents.length === 2 && p.origin && p.study && p.studied.length === 1 && p.deeds.length > 0 && p.traits.length === 4
    && Object.keys(w.bonds).length > 0 && Object.keys(w.player.knownTraits).length > 0 && w.companies[companyId]?.ceoId === me;
  if (!isWhole) throw new Error(`not all that was to be there: ${JSON.stringify(p)}`);
  return w;
}

/** That game, played on by the commands alone until its player has a family of their own. */
async function family(): Promise<any> {
  const { partnersFor, weddingTerms }: any = await from('src/engine/marriage.ts');
  const { adoptable }: any = await from('src/engine/children.ts');
  const { quarterStart, ymd }: any = await from('src/engine/calendar.ts');
  const w = await character('famous');
  const me = w.persons[w.playerId];
  const run = (command: any) => engine.applyCommand(w, command);
  const { gestures } = w.pack.params.marriage;
  for (let day = 0; day < 6 * 365 && !w.player.gameOver; day++) {
    if (me.wed === undefined && w.player.courtship === null) {
      const [offer] = partnersFor(w, 'friends', 'm');
      if (offer !== undefined) run({ c: 'meetSomebody', place: 'friends', sex: 'm', quarter: quarterStart(w.day), index: offer.index, cost: offer.cost });
    }
    if (day % 10 === 0) for (const gesture of ['evening', 'relatives']) run({ c: 'court', gesture, cost: gestures[gesture].cost[w.player.lifestyle] });
    if (me.wed === undefined) run({ c: 'marry', cost: weddingTerms(w)?.cost ?? 0 });
    else {
      const [child] = me.kin.children.length === 0 ? adoptable(w) : [];
      if (child !== undefined) run({ c: 'adopt', year: ymd(w.day).y, index: child.index, cost: child.cost });
      if (me.kin.children.length > 0 && w.player.wantsChild === undefined) run({ c: 'tryForChild', on: true });
      if (me.kin.children.length > 0 && w.player.wantsChild !== undefined) return w;
    }
    engine.advanceDays(w, 1);
  }
  throw new Error('no family after six years');
}

/** That game, whose player has then put shares they have bought in a holding, and that holding under another. */
async function holding(): Promise<any> {
  const { termsOf }: any = await from('src/engine/reshape.ts');
  const { minCapital }: any = await from('src/engine/founding.ts');
  const w = await family();
  const me = w.playerId;
  const run = (command: any) => {
    const result = engine.applyCommand(w, command);
    if (!result.ok) throw new Error(`${command.c}: ${result.error}`);
    return result;
  };
  // What a player of six years has not earned yet: a group costs money.
  engine.transfer(w, 0, me, 2_000_000_00, 'seed');
  const listed = w.companyIds.filter((id: number) => w.companies[id].listed).slice(0, 2);
  for (const companyId of listed) run({ c: 'tradeListed', companyId, side: 'buy', shares: 50 });
  engine.advanceDays(w, 400);
  const low = run({ c: 'foundHolding', name: 'Bruni Partecipazioni', capital: 200_000_00, shares: [[listed[0], 50]], logo: null }).companyId;
  run({ c: 'contribute', holdingId: low, companyId: listed[1], shares: 30, newShares: termsOf(w, low, listed[1], 30, w.playerId) });
  const top = run({ c: 'foundHolding', name: 'Bruni e Figli', capital: 150_000_00, shares: [[low, 900_000]], logo: null }).companyId;
  engine.advanceDays(w, 100);
  const sectorId = w.pack.sectors[1].id;
  run({ c: 'foundCompany', sectorId, name: 'Bottega Seconda', capital: 3 * minCapital(w, sectorId), lead: null, poolPermille: 0, logo: null });
  engine.advanceDays(w, 40);
  // The world may have holdings of its own.
  const isWhole = [low, top].every((id) => w.holdingIds.includes(id)) && w.companies[low].shares[top] === 900_000 && w.persons[me].wed && w.persons[me].kin.children.length > 0;
  if (!isWhole) throw new Error('not the group that was to be there');
  return w;
}

/** That game, whose player has then seen to what they leave: a will, two gifts, and a pact with who has been given shares. */
async function estate(): Promise<any> {
  const { giftTerms }: any = await from('src/engine/gifts.ts');
  const w = await holding();
  const me = w.playerId, { wed, kin } = w.persons[me];
  const run = (command: any) => {
    const result = engine.applyCommand(w, command);
    if (!result.ok) throw new Error(`${command.c}: ${result.error}`);
  };
  const [child] = kin.children, companyId = w.companyIds.find((id: number) => w.companies[id].listed && (w.companies[id].shares[me] ?? 0) >= 20);
  if (companyId === undefined) throw new Error('no listed shares left to give');
  run({ c: 'writeWill', will: { heirId: child, shares: { [companyId]: [[child, 700], [wed.to, 300]] }, cash: [[wed.to, 1000]], rest: [] } });
  for (const [id, amount] of [[null, 5_000_00], [companyId, 5]]) run({ c: 'give', to: wed.to, companyId: id, amount, tax: giftTerms(w, me, wed.to, id, amount).tax });
  run({ c: 'offerPact', companyId, memberIds: [wed.to] });
  engine.advanceDays(w, 60);
  if (w.wills[me] === undefined || w.gifts.length !== 2 || Object.keys(w.pacts).length !== 1 || w.persons[wed.to].basis === undefined) throw new Error('not all that was to be left');
  return w;
}

/** Another game, whose player looks for people by name among everybody. */
async function search(): Promise<any> {
  const { minCapital }: any = await from('src/engine/founding.ts');
  const { gesturesFor }: any = await from('src/engine/gestures.ts');
  const { soughtView }: any = await from('src/engine/views/sought.ts');
  const { candidatesView }: any = await from('src/engine/views/career.ts');
  const w = named(engine.createWorld(engine.loadDataPack(rawFittizioIt), { seed: 77, scale: 0.05 }), 'owner');
  const { bornLook }: any = await from('src/engine/looks.ts');
  const me = engine.addPlayer(w, {
    firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large',
    character: { place: 4, look: bornLook(78, 1, 2), family: 'business', trade: 'finance', schooling: { level: 'degree', field: 'lead' }, traits: ['prudente', 'leale', 'diplomatico'] },
  });
  engine.transfer(w, 0, me, 20_000_000_00, 'seed');
  const run = (command: any) => {
    const result = engine.applyCommand(w, command);
    if (!result.ok) throw new Error(`${command.c}: ${result.error}`);
    return result;
  };
  const find = (post: object) => soughtView(w, me, { post, among: 'market', name: '', sort: 'pay', onlyComing: true, offset: 0, limit: 100 }).rows;
  const [first, second] = w.pack.sectors.map(({ id }: any) => id), found = (name: string, sectorId: string): number => run({ c: 'foundCompany', sectorId, name, capital: 12 * minCapital(w, sectorId), lead: null, poolPermille: 0, logo: null }).companyId;
  engine.advanceDays(w, 40);
  const lead = found('Bottega Prima', first), own = found('Bottega Seconda', second);
  engine.advanceDays(w, 20);
  const leader = find({ kind: 'ceo', companyId: lead }).at(-1);
  run({ c: 'proposeMotion', companyId: lead, kind: 'replaceCeo', personId: leader.person.id, payM: leader.payM, sharesPermille: leader.sharesPermille });
  const few = new Set(candidatesView(w, me, own, 'finance').map(({ person }: any) => person.id));
  const exec = find({ kind: 'cLevel', companyId: own, area: 'finance' }).find(({ person }: any) => !few.has(person.id));
  run({ c: 'hireExec', companyId: own, area: 'finance', personId: exec.person.id, payM: exec.payM });
  const { cost } = gesturesFor(w, leader.person.id).find(({ how }: any) => how === 'time');
  run({ c: 'approach', personId: leader.person.id, how: 'time', ability: null, via: null, cost });
  engine.advanceDays(w, 100);
  const isWhole = w.companies[lead]?.ceoAsked !== undefined && w.companies[own]?.execs.finance?.sought === true && w.identities.hired.length > 0 && w.pack.params.search !== undefined && w.pack.params.bonds.ties.byTime !== undefined;
  if (!isWhole) throw new Error(`not all that was to be found: ${JSON.stringify([w.companies[lead]?.ceoAsked, w.companies[own]?.execs, w.identities])}`);
  return w;
}

/** That game, played on by a player who has come to have a company that sells to the public, and is known. */
async function known(): Promise<any> {
  const { onPlayerPurchase }: any = await from('src/engine/playerBooks.ts');
  const { faceAnswer, facedBy, facesOf }: any = await from('src/engine/faces.ts');
  const { bornLook }: any = await from('src/engine/looks.ts');
  const w = engine.createWorld(engine.loadDataPack(rawFittizioIt), { seed: 77, scale: 0.05 });
  const me = engine.addPlayer(w, {
    firstName: 'Anna', lastName: 'Bruni', sex: 'f', age: 35, start: 'large',
    character: { place: 4, look: bornLook(78, 1, 2), family: 'business', trade: 'finance', schooling: { level: 'degree', field: 'lead' }, traits: ['prudente', 'leale', 'diplomatico'] },
  });
  const run = (command: any) => engine.applyCommand(w, command);
  engine.advanceDays(w, 400);
  engine.transfer(w, 0, me, 50_000_000_00, 'seed');
  const sells = ['alimentare', 'moda', 'media', 'distribuzione', 'turismo'];
  const own = w.companyIds.map((id: number) => w.companies[id]).filter((c: any) => c.listed && c.board !== null && sells.includes(c.sectorId)).sort((a: any, b: any) => b.history.at(-1).revenue - a.history.at(-1).revenue)[0];
  if (own === undefined) throw new Error('no listed company that sells to the public');
  for (const { holderId, shares } of engine.holdersOf(w, own.id)) if (holderId !== me) engine.transferShares(w, own.id, holderId, me, Math.floor(shares * 0.8));
  engine.syncBoard(w, own);
  onPlayerPurchase(w, me, own.id, 1_000_000_00);
  const leads = run({ c: 'proposeMotion', companyId: own.id, kind: 'replaceCeo', personId: me });
  if (!leads.ok) throw new Error(`the player could not ask to lead: ${leads.error}`);
  const shows = run({ c: 'setProfile', presence: 'bold', care: 'paid' });
  if (!shows.ok) throw new Error(`the player could not show themself: ${shows.error}`);
  for (let day = 0; day < 15 * 365 && !w.player.gameOver; day++) {
    const isPaid = facedBy(w, me).length > 0, hasHired = facesOf(own).some(({ personId }: any) => personId !== me);
    for (const motionId of [...w.attention.motionIds]) run({ c: 'castVote', motionId, vote: 'yes' });
    for (const card of Object.values<any>(w.player.lifeCards)) {
      const isOffer = card.feeM !== undefined;
      if (isOffer && isPaid && hasHired) return w;
      // Signed as it is; of whatever else happens, what comes first.
      for (const option of isOffer ? [2] : [0, 1, 2, 3]) if (run({ c: 'answerLife', cardId: card.id, option }).ok) break;
    }
    if (day % 30 === 0 && !hasHired && own.ceoId === me && own.pendingMotionIds.length === 0) {
      const offers = Object.values<any>(w.persons).filter(({ id, repPublic }) => id !== me && repPublic >= 0.2).map(({ id }) => ({ id, ...faceAnswer(w, own, id) })).filter(({ payM }) => payM > 0).sort((a, b) => a.payM - b.payM);
      for (const { id, payM } of offers) if (run({ c: 'signFace', companyId: own.id, personId: id, feeM: payM }).ok) break;
    }
    engine.advanceDays(w, 1);
  }
  throw new Error(`not all of public life in fifteen years: ${JSON.stringify([own.ceoId === me, w.player.publicLife, facedBy(w, me).length, own.faces])}`);
}

/** That game, a month on, with its player in the chair of the first listed company with a board they can come to have. */
async function chaired(older: string): Promise<any> {
  const { onPlayerPurchase }: any = await from('src/engine/playerBooks.ts');
  const { mayTrade }: any = await from('src/engine/inside.ts');
  const w = engine.deserialize(gunzipSync(readFileSync(older)).toString('utf8'));
  const c = w.companyIds.map((id: number) => w.companies[id]).find((x: any) => x.listed && x.board !== null && x.pendingMotionIds.length === 0);
  if (c === undefined) throw new Error('no listed company with a board to chair');
  let missing = Math.ceil(c.sharesOutstanding * 0.6) - (c.shares[w.playerId] ?? 0);
  for (const { holderId, shares } of engine.holdersOf(w, c.id)) {
    if (holderId === w.playerId || missing <= 0) continue;
    engine.transferShares(w, c.id, holderId, w.playerId, Math.min(missing, shares));
    missing -= shares;
  }
  engine.syncBoard(w, c);
  onPlayerPurchase(w, w.playerId, c.id, 100_000_00);
  if (!engine.setChair(w, c, w.playerId)) throw new Error('the player could not take the chair');
  engine.advanceDays(w, 30);
  if (c.board.chairId !== w.playerId || mayTrade(w, w.playerId, c).ok) throw new Error('no Chair, or one free to trade');
  return w;
}

const w = more === undefined || more === 'names' ? newGame() : more === 'work' ? await atWork() : more === 'founder' ? await founder() : more === 'character' ? await character() : more === 'search' ? await search() : more === 'family' ? await family() : more === 'holding' ? await holding() : more === 'estate' ? await estate() : more === 'known' ? await known() : await chaired(more);
/* eslint-enable @typescript-eslint/no-explicit-any */

const text: string = engine.serialize(w);
writeFileSync(out, gzipSync(text));
console.log(`version ${JSON.parse(text).version}, day ${w.day}, ${w.companyIds.length} companies -> ${out}`);
