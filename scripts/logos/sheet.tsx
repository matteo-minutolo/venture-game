/**
 * A page to look at the logos while working on them: 200 generated ones across all sectors, or the editor.
 * Only with `npm run dev`, at /scripts/logos/index.html and /scripts/logos/index.html?vista=editor:
 * the build starts from the index.html of the game, which knows nothing of this folder.
 */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import names from '../../src/datapacks/fittizio-it/names.json';
import sectors from '../../src/datapacks/fittizio-it/sectors.json';
import { hash01 } from '../../src/engine/rng';
import { generateLogo } from '../../src/logos/generate';
import { proposeLogos, understand } from '../../src/logos/describe';
import type { LayeredLogo } from '../../src/logos/v2/model';
import { HELD_OUT, SAMPLES } from '../../tests/logos/descriptions';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';
import { LogoMark } from '../../src/ui/components/logos/LogoMark';
import '../../src/ui/styles.css';

const COUNT = 200;
const query = new URLSearchParams(location.search);
const seed = Number(query.get('seme') ?? 1);
const only = query.get('settore');

const from = (list: string[], ...at: number[]) => list[Math.floor(hash01(...at) * list.length)]!;
const nameOf = (id: number) => `${from(names.companyPrefix, seed, id, 1)} ${from(names.companySuffix, seed, id, 2)}`;

function Sheet() {
  const shown = sectors.filter((s) => only === null || s.id === only);
  return (
    <main style={{ padding: 16 }}>
      {shown.map((sector, k) => {
        const start = Math.round((k * COUNT) / shown.length);
        const end = Math.round(((k + 1) * COUNT) / shown.length);
        return (
          <section key={sector.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', gap: '12px 8px', marginBottom: 18 }}>
            <h2 style={{ gridColumn: '1 / -1' }}>{sector.name}</h2>
            {Array.from({ length: end - start }, (_, i) => {
              const id = (only === null ? 0 : 5000) + start + i;
              const logo = generateLogo(seed, id, nameOf(id), sector.id);
              return (
                <div key={id} style={{ background: 'var(--panel)', padding: 8, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'end', gap: 8 }}>
                    <LogoMark logo={logo} size={64} label={nameOf(id)} />
                    <LogoMark logo={logo} size={32} />
                    <LogoMark logo={logo} size={20} />
                  </div>
                  <div className="quiet" style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden' }}>{nameOf(id)}</div>
                </div>
              );
            })}
          </section>
        );
      })}
    </main>
  );
}

/** A few of them as large as they are ever shown. */
function Large() {
  return (
    <main style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(5, 256px)', gap: 16 }}>
      {Array.from({ length: 25 }, (_, i) => {
        const sector = sectors[i % sectors.length]!.id;
        return <LogoMark key={i} logo={generateLogo(seed, 900 + i, nameOf(900 + i), sector)} size={256} label={nameOf(900 + i)} />;
      })}
    </main>
  );
}

function Editor() {
  const [saved, setSaved] = useState<LayeredLogo | null>(null);
  return (
    <>
      <LogoEditor startWith={query.get('vista') === 'descrivi' ? 'describe' : 'draw'} company="Alvella Officine" sector="industria" initial={saved ?? undefined} onSave={setSaved} onCancel={() => setSaved(null)} />
      <pre hidden data-testid="saved">{JSON.stringify(saved)}</pre>
    </>
  );
}

/** What comes out of the sample descriptions, one a row. */
function Descriptions() {
  const from = Number(query.get('da') ?? 0);
  const samples = (query.get('prova') === 'riservata' ? HELD_OUT : SAMPLES).slice(from, from + Number(query.get('quante') ?? 100));
  return (
    <main style={{ padding: 12 }}>
      {samples.map((s) => {
        const { wishes, brands } = understand(s.text, s.name);
        const { logos } = proposeLogos({ name: s.name, sector: s.sector, wishes, avoid: brands.flatMap((b) => b.symbols), pictureColours: [] }, Number(query.get('pagina') ?? 0));
        return (
          <section key={s.name} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 6, marginBottom: 6, background: 'var(--panel)' }}>
            <p style={{ width: 230, fontSize: 11 }}><strong>{s.name}</strong> {s.text}</p>
            {logos.map((logo, i) => <span key={i}><LogoMark logo={logo} size={82} /> <LogoMark logo={logo} size={20} /></span>)}
          </section>
        );
      })}
    </main>
  );
}

const VIEWS: Record<string, () => React.JSX.Element> = { editor: Editor, descrivi: Editor, grandi: Large, descrizioni: Descriptions };
const View = VIEWS[query.get('vista') ?? ''] ?? Sheet;
createRoot(document.getElementById('root')!).render(<StrictMode><View /></StrictMode>);
