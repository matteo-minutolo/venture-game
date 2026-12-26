/** The logo of a company: described in words, or put together out of layers. */
import { useEffect, useId, useRef, useState } from 'react';
import { it } from '../../../i18n/it';
import { logoEditorIt } from '../../../i18n/logoEditor.it';
import { logosIt as t } from '../../../i18n/logos.it';
import type { LayeredLogo } from '../../../logos/v2/model';
import { generateLogo } from '../../../logos/v2/generate';
import { Segmented } from '../Segmented';
import { DescribeLogo } from './DescribeLogo';
import { LayerEditor } from './layers/LayerEditor';
import { useHistory } from './layers/useHistory';
import './logos.css';

interface Props {
  company: string;
  sector: string;
  /** The logo to start from; without one, one made for its name and sector. */
  initial?: LayeredLogo;
  /** What is seen first: the drawing, unless said otherwise. */
  startWith?: 'draw' | 'describe';
  /** From 0 to 1, for the first proposal. */
  random?(): number;
  /** Given only logos that `readSavedLogo` accepts. */
  onSave(logo: LayeredLogo): void;
  onCancel(): void;
}

export function LogoEditor({ company, sector, initial, startWith = 'draw', random = Math.random, onSave, onCancel }: Props) {
  const trade = it.sector[sector] ?? sector;
  const history = useHistory<LayeredLogo>(() => initial ?? generateLogo(Math.floor(random() * 2 ** 32), 0, company, sector));
  const [mode, setMode] = useState(startWith);
  const [chosen, setChosen] = useState(0);
  const drawing = useRef<HTMLDivElement>(null);
  // The proposal that was pressed is no longer there to keep the focus.
  useEffect(() => {
    if (chosen > 0) drawing.current?.focus();
  }, [chosen]);
  // Listened to from the page: a button that goes away, or can no longer be pressed, leaves the focus to nobody.
  const { undo, redo } = history;
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (mode !== 'draw') return undefined;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as Element;
      if (e.defaultPrevented || !(e.ctrlKey || e.metaKey) || (target !== document.body && section.current?.contains(target) !== true)) return;
      // In a field, these undo what was typed in it.
      if (target.matches('input:not([type=color], [type=range], [type=checkbox]), textarea')) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) undo();
      else if (key === 'y' || (key === 'z' && e.shiftKey)) redo();
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mode, undo, redo]);
  const id = useId();
  return (
    <section ref={section} className="logo-editor" aria-labelledby={`${id}-title`}>
      <header className="logo-head">
        <h2 id={`${id}-title`}>{t.title}</h2>
        <Segmented<'describe' | 'draw'>
          label={t.describe.tabs}
          value={mode}
          onChange={setMode}
          options={[{ value: 'draw', label: logoEditorIt.drawTab }, { value: 'describe', label: t.describe.tab }]}
        />
        <p className="logo-name-note">{logoEditorIt.onlyLogo.replace('{company}', () => company)}</p>
        {mode === 'describe' && <button type="button" className="control" onClick={onCancel}>{t.cancel}</button>}
      </header>
      {/* Kept while the other is seen, so that going back finds the same proposals. */}
      <div hidden={mode !== 'describe'}>
        <DescribeLogo
          company={company}
          sector={sector}
          onChoose={(proposal) => {
            history.change(proposal);
            setMode('draw');
            setChosen(chosen + 1);
          }}
        />
      </div>
      <div hidden={mode !== 'draw'} ref={drawing} tabIndex={-1} className="logo-draw">
        <LayerEditor company={company} trade={trade} sector={sector} history={history} onSave={onSave} onCancel={onCancel} />
      </div>
    </section>
  );
}
