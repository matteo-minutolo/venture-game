/** Place, measure and words of the selected element, in numbers and by keyboard. */
import { useEffect, useId, useState } from 'react';
import { logoEditorIt } from '../../../../i18n/logoEditor.it';
import { facesFor, type StyleId } from '../../../../logos/v2/catalogue';
import { laceOf } from '../../../../logos/v2/lace';
import type { Element, TextElement } from '../../../../logos/v2/model';
import { TEXT_MAX } from '../../../../logos/v2/save';
import { round } from './geometry';

const t = logoEditorIt.fields;

/** A number that is applied while it is typed, as long as it is one. */
function Num({ label, value, low, high, step = 1, onChange }: { label: string; value: number; low: number; high: number; step?: number; onChange(v: number): void }) {
  const [typed, setTyped] = useState(String(round(value)));
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!busy) setTyped(String(round(value))); }, [value, busy]);
  return (
    <label className="num-field">
      <span>{label}</span>
      <input
        type="number"
        min={low}
        max={high}
        step={step}
        value={typed}
        onFocus={() => setBusy(true)}
        onBlur={() => setBusy(false)}
        onChange={(e) => {
          setTyped(e.target.value);
          const v = Number(e.target.value.replace(',', '.'));
          if (e.target.value.trim() !== '' && Number.isFinite(v) && v >= low && v <= high) onChange(v);
        }}
      />
    </label>
  );
}

interface Props {
  element: Element;
  style: StyleId;
  width: number;
  onChange(part: Partial<Element>, tag: string): void;
  onDuplicate(): void;
  canDuplicate: boolean;
}

export function ElementFields({ element: e, style, width, onChange, onDuplicate, canDuplicate }: Props) {
  return (
    <div className="element-fields">
      <div className="field-row">
        <Num label={t.x} value={e.x} low={-40} high={width + 40} onChange={(x) => onChange({ x }, 'x')} />
        <Num label={t.y} value={e.y} low={-40} high={140} onChange={(y) => onChange({ y }, 'y')} />
        <Num label={t.size} value={e.size} low={2} high={200} onChange={(size) => onChange({ size }, 'size')} />
        <Num label={t.turn} value={e.turn ?? 0} low={-180} high={180} step={5} onChange={(turn) => onChange({ turn }, 'turn')} />
        {e.kind !== 'text' && <Num label={t.stretch} value={(e.stretch ?? 1) * 100} low={25} high={400} step={5} onChange={(v) => onChange({ stretch: v === 100 ? undefined : v / 100 }, 'stretch')} />}
      </div>
      {e.kind === 'text' && <TextFields e={e} style={style} onChange={onChange} />}
      <div className="field-row">
        <button type="button" className="small-button" aria-pressed={e.mirror === true} onClick={() => onChange({ mirror: e.mirror === true ? undefined : true }, 'mirror')}>{logoEditorIt.layers.mirror}</button>
        <button type="button" className="small-button" onClick={() => onChange({ x: width / 2 }, 'centre')}>{logoEditorIt.layers.centre}</button>
        <button type="button" className="small-button" disabled={!canDuplicate} onClick={onDuplicate}>{logoEditorIt.layers.duplicate}</button>
      </div>
    </div>
  );
}

function TextFields({ e, style, onChange }: { e: TextElement; style: StyleId; onChange(part: Partial<TextElement>, tag: string): void }) {
  const id = useId();
  /** The field may be emptied to write something else; the logo keeps the last text meanwhile. */
  const [isEmpty, setEmpty] = useState(false);
  const line = e.arc === undefined ? 'straight' : e.arc > 0 ? 'up' : 'down';
  /** Two letters that cross have to be set again when one of them, or the face, is another. */
  const relaced = (part: Partial<TextElement>) => (e.laced === true ? { ...part, ...laceOf(part.text ?? e.text, part.face ?? e.face) } : part);
  return (
    <>
      <div className="field-row">
        <label className="num-field wide">
          <span>{t.text}</span>
          <input value={isEmpty ? '' : e.text} maxLength={TEXT_MAX} autoComplete="off" spellCheck={false} aria-describedby={`${id}-help`} onBlur={() => setEmpty(false)} onChange={(x) => { setEmpty(x.target.value === ''); if (x.target.value !== '') onChange(relaced({ text: x.target.value }), 'text'); }} />
        </label>
        <label className="num-field wide">
          <span>{t.face}</span>
          <select value={e.face} onChange={(x) => onChange(relaced({ face: x.target.value }), 'face')}>
            {facesFor(style).map((f) => <option key={f} value={f}>{logoEditorIt.face[f]}</option>)}
          </select>
        </label>
        <span id={`${id}-help`} className="logo-hidden">{t.textHelp}</span>
      </div>
      <div className="field-row">
        <Num label={t.spacing} value={e.spacing ?? 0} low={-100} high={100} step={2} onChange={(v) => onChange({ spacing: v === 0 ? undefined : v }, 'spacing')} />
        <label className="num-field">
          <span>{t.line}</span>
          <select
            value={line}
            onChange={(x) => {
              const way = x.target.value;
              const radius = Math.abs(e.arc ?? 45);
              onChange({ arc: way === 'straight' ? undefined : way === 'up' ? radius : -radius, ...(way === 'straight' ? {} : { drop: undefined, laced: undefined }) }, 'line');
            }}
          >
            <option value="straight">{t.straight}</option>
            <option value="up">{t.up}</option>
            <option value="down">{t.down}</option>
          </select>
        </label>
        {e.arc !== undefined && <Num label={t.radius} value={Math.abs(e.arc)} low={8} high={400} step={2} onChange={(v) => onChange({ arc: e.arc! > 0 ? v : -v }, 'arc')} />}
        {e.arc === undefined && (
          <label className="check-field">
            <input
              type="checkbox"
              checked={e.laced === true}
              onChange={(x) => onChange(x.target.checked ? { laced: true, ...laceOf(e.text, e.face) } : { laced: undefined, spacing: undefined, drop: undefined }, 'laced')}
            />
            {t.laced}
          </label>
        )}
      </div>
    </>
  );
}
