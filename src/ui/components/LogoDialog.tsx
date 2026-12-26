/** The logo editor in a window as large as the page, loaded when it is opened. Time waits meanwhile. */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { founding } from '../../i18n/founding';
import { fill } from '../../i18n/it';
import type { LayeredLogo } from '../../logos/v2/model';
import { useStore } from '../store';
import './founding/logoDialog.css';
import type { LogoEditor } from './logos/LogoEditor';

const t = founding.dialog;
type Editor = typeof LogoEditor;
const loadEditor = async (): Promise<Editor> => (await import('./logos/LogoEditor')).LogoEditor;

const STOPS = 'a[href], button, input, select, textarea, [tabindex]';
const stopsIn = (box: HTMLElement) => [...box.querySelectorAll<HTMLElement>(STOPS)].filter((stop) =>
  stop.tabIndex >= 0 && !stop.matches(':disabled') && stop.closest('[hidden]') === null);

function keepTabInside(e: KeyboardEvent<HTMLElement>): void {
  const stops = stopsIn(e.currentTarget);
  const [first, last] = [stops[0], stops.at(-1)];
  const at = document.activeElement;
  if (first === undefined || last === undefined) {
    e.preventDefault();
  } else if (e.shiftKey ? at === first || at === e.currentTarget : at === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

/** Asked of Escape alone, which is easily pressed by mistake: the button that leaves says so itself. */
function LeaveQuestion({ onStay, onLeave }: { onStay(): void; onLeave(): void }) {
  const id = useId();
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement;
    stay.current?.focus();
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  return (
    <div className="logo-leave" role="alertdialog" aria-labelledby={id}>
      <p id={id}>{t.leave}</p>
      <button ref={stay} type="button" className="control" onClick={onStay}>{t.stay}</button>
      <button type="button" className="control" onClick={onLeave}>{t.leaveNow}</button>
    </div>
  );
}

interface Props {
  company: string;
  sector: string;
  /** The logo on show, from which to start. */
  initial: LayeredLogo;
  startWith?: 'draw' | 'describe';
  /** For tests. */
  load?(): Promise<Editor>;
  onSave(logo: LayeredLogo): void;
  onCancel(): void;
}

export function LogoDialog({ company, sector, initial, startWith, load = loadEditor, onSave, onCancel }: Props) {
  // In an object: a component is a function, which would be called.
  const [loaded, setLoaded] = useState<{ Editor: Editor } | 'loading' | 'failed'>('loading');
  const [isLeaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const isGone = useRef(false);
  const id = useId();
  const attempt = useCallback(() => {
    setLoaded('loading');
    load().then(
      (Editor) => !isGone.current && setLoaded({ Editor }),
      () => !isGone.current && setLoaded('failed'),
    );
  }, [load]);

  useEffect(() => {
    isGone.current = false;
    const before = document.activeElement;
    box.current?.focus();
    attempt();
    const release = useStore.getState().holdTime();
    return () => {
      isGone.current = true;
      release();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
    // Once: another way to load would not be another dialog.
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Tab') keepTabInside(e);
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (typeof loaded === 'object') setLeaving(!isLeaving);
    else onCancel();
  };
  return createPortal(
    // What happens in here is no business of the page the dialog comes from.
    <div className="veil logo-veil" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <div ref={box} className="logo-dialog" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} onKeyDown={onKeyDown}>
        <h1 id={id} className="found-unseen">{fill(t.title, { name: company })}</h1>
        {typeof loaded === 'object' ? (
          <loaded.Editor company={company} sector={sector} initial={initial} startWith={startWith} onSave={onSave} onCancel={onCancel} />
        ) : (
          <div className="logo-dialog-wait">
            {loaded === 'loading' ? <p role="status">{t.loading}</p> : <p role="alert">{t.failed}</p>}
            <div>
              {loaded === 'failed' && <button type="button" className="primary" onClick={attempt}>{t.retry}</button>}
              <button type="button" className="control" onClick={onCancel}>{t.close}</button>
            </div>
          </div>
        )}
        {isLeaving && <LeaveQuestion onStay={() => setLeaving(false)} onLeave={onCancel} />}
      </div>
    </div>,
    document.body,
  );
}
