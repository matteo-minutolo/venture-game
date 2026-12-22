import { useEffect, useRef, useState } from 'react';
import { it } from '../../i18n/it';

interface Props<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  /** Empty when everything is shown. */
  chosen: T[];
  onChange(chosen: T[]): void;
}

/** A button that opens a list of choices, any number of which can be on. */
export function FilterMenu<T extends string>({ label, options, chosen, onChange }: Props<T>) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeIfOutside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeIfOutside);
    document.addEventListener('focusin', closeIfOutside);
    return () => {
      document.removeEventListener('pointerdown', closeIfOutside);
      document.removeEventListener('focusin', closeIfOutside);
    };
  }, [open]);

  const toggle = (value: T) =>
    onChange(chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value]);

  return (
    <div
      className="menu"
      ref={box}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        className="control"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {label}
        {chosen.length > 0 && <span className="badge num">{chosen.length}</span>}
        <svg width="8" height="6" viewBox="0 0 8 6" aria-hidden="true">
          <path d="M0 0h8L4 6z" />
        </svg>
      </button>
      {open && (
        <div className="menu-list" role="group" aria-label={label}>
          {options.map((o) => (
            <label key={o.value}>
              <input
                type="checkbox"
                checked={chosen.includes(o.value)}
                onChange={() => toggle(o.value)}
              />
              {o.label}
            </label>
          ))}
          <button type="button" disabled={chosen.length === 0} onClick={() => onChange([])}>
            {it.market.clearChoice}
          </button>
        </div>
      )}
    </div>
  );
}
