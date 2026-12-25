/** The logo editor alone, for one page to be tried without the game: `scripts/logos/buildTrial.ts` puts it in a single file. */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { it } from '../../src/i18n/it';
import type { LayeredLogo } from '../../src/logos/v2/model';
import { LayeredMark } from '../../src/ui/components/logos/LayeredMark';
import { LogoEditor } from '../../src/ui/components/logos/LogoEditor';
import '../../src/ui/styles.css';
import './trial.css';

const TRADES = ['industria', 'alimentare', 'turismo', 'moda', 'software', 'immobiliare', 'logistica', 'energia'];

interface Kept { company: string; logo: LayeredLogo }

function Trial() {
  const [company, setCompany] = useState('Alvella Officine');
  const [trade, setTrade] = useState('industria');
  const [open, setOpen] = useState<{ company: string; trade: string; initial?: LayeredLogo; turn: number }>({ company, trade, turn: 0 });
  const [kept, setKept] = useState<Kept[]>([]);
  return (
    <main className="trial">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setOpen({ company: company.trim() || 'Alvella Officine', trade, turn: open.turn + 1 });
        }}
      >
        <label>Azienda <input value={company} maxLength={60} onChange={(e) => setCompany(e.target.value)} /></label>
        <label>Settore <select value={trade} onChange={(e) => setTrade(e.target.value)}>{TRADES.map((s) => <option key={s} value={s}>{it.sector[s]}</option>)}</select></label>
        <button type="submit" className="control">Ricomincia</button>
        <ul aria-label="Loghi salvati in questa prova">
          {kept.map((k, i) => (
            <li key={i}>
              <button type="button" title={`Riapri il logo di ${k.company}`} onClick={() => setOpen({ company: k.company, trade: open.trade, initial: k.logo, turn: open.turn + 1 })}>
                <LayeredMark logo={k.logo} size={32} label={`Riapri il logo di ${k.company}`} />
              </button>
            </li>
          ))}
        </ul>
      </form>
      <LogoEditor
        key={open.turn}
        company={open.company}
        sector={open.trade}
        initial={open.initial}
        onSave={(logo) => setKept([{ company: open.company, logo }, ...kept].slice(0, 10))}
        onCancel={() => setOpen({ ...open, initial: undefined, turn: open.turn + 1 })}
      />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Trial /></StrictMode>);
