const [root, years, off] = [process.argv[2]!, Number(process.argv[3]), process.argv[4] ?? '']; const at = (m: string) => import(`${root}/${m}.ts`);
const { createWorld, loadDataPack, advanceDays, addMonths } = await at('src/engine/index'), { rawFittizioIt } = await at('src/datapacks/fittizio-it/index').catch(() => at('src/datapacks/fittizio-it'));
const pack = loadDataPack(rawFittizioIt); if (off.includes('houses')) pack.params.houses.reach = 'player'; if (off.includes('estate')) pack.params.estate.reach = off.includes('houses') ? 'player' : 'houses';
const cpu = () => { const { user, system } = process.cpuUsage(); return (user + system) / 1e6; };
let t = cpu(); const w = createWorld(pack, { seed: 1, scale: 1 }); const made = cpu() - t; const ys: string[] = []; t = cpu(); const t0 = t;
const slow = process.env.SLOW ? process.env.SLOW.split(',') : []; const spoil = () => { for (const k of slow) { w[k][1_049_999_999] = w[k][Object.keys(w[k])[0]!]; delete w[k][1_049_999_999]; } }; let days = 0; t = cpu(); const t1 = t;
for (let y = 0; y < years; y++) { spoil(); advanceDays(w, addMonths(w.day, 12) - w.day); const now = cpu(); days += w.companyIds.length; ys.push((now - t).toFixed(1)); t = now; }
console.log(root.split('/').at(-1), off || '-', process.env.SLOW ?? '', 'made', made.toFixed(1), 'ten', (t - t1).toFixed(1), ys.join(' '), 'ms/company-year', (1000 * (t - t1) / days).toFixed(2), 'companies', w.companyIds.length, 'persons', Object.keys(w.persons).length, 'houses', Object.keys(w.houses ?? {}).length, 'holdings', w.holdingIds?.length);
