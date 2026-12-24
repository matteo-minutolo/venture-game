import { useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';

const KEYS = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];

/** Many small buttons of which Tab reaches one, and arrows the others. */
export function Grid({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement | null>(null);
  const move = (e: KeyboardEvent) => {
    if (!KEYS.includes(e.key)) return;
    const all = [...root.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const now = all.indexOf(document.activeElement as HTMLButtonElement);
    if (now < 0) return;
    e.preventDefault();
    e.stopPropagation();
    let next = now;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = all.length - 1;
    else if (e.key === 'ArrowRight') next = now + 1;
    else if (e.key === 'ArrowLeft') next = now - 1;
    else {
      // The nearest one straight below or above, whatever the headings between.
      const here = all[now]!.getBoundingClientRect();
      const way = e.key === 'ArrowDown' ? 1 : -1;
      const beyond = all.filter((b) => (b.getBoundingClientRect().top - here.top) * way > 4);
      const row = beyond.length === 0 ? null : Math.min(...beyond.map((b) => (b.getBoundingClientRect().top - here.top) * way));
      const same = beyond.filter((b) => Math.abs((b.getBoundingClientRect().top - here.top) * way - (row ?? 0)) < 6);
      const target = same.sort((a, b) => Math.abs(a.getBoundingClientRect().left - here.left) - Math.abs(b.getBoundingClientRect().left - here.left))[0];
      if (target !== undefined) next = all.indexOf(target);
    }
    const target = all[Math.max(0, Math.min(all.length - 1, next))]!;
    all.forEach((b) => { b.tabIndex = -1; });
    target.tabIndex = 0;
    target.focus();
  };
  return (
    <div
      ref={(node) => {
        root.current = node;
        // One of them must be reachable, also after the list has changed.
        const all = [...(node?.querySelectorAll('button') ?? [])];
        if (all.length > 0 && !all.some((b) => b.tabIndex === 0)) all[0]!.tabIndex = 0;
      }}
      role="group"
      aria-label={label}
      className={className}
      onKeyDown={move}
    >
      {children}
    </div>
  );
}
