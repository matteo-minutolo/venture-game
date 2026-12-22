import { useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { hrefOf, useStore } from '../store';
import type { Params, Screen } from '../store';

interface Props {
  to: Screen;
  params?: Params;
  className?: string;
  current?: boolean;
  /** What it is, where the content does not say it in words. */
  label?: string;
  /** Done just before going there. */
  onFollow?(): void;
  children: ReactNode;
}

/** A link to another screen of the game. */
export function Link({ to, params, className, current, label, onFollow, children }: Props) {
  const go = useStore((s) => s.go);
  /** While time runs a link may become another between press and release: the one pressed counts. */
  const pressed = useRef({ to, params });
  const onClick = (e: MouseEvent) => {
    // The row it may be in has its own click.
    e.stopPropagation();
    e.preventDefault();
    // A click from the keyboard has no press before it.
    const target = e.detail === 0 ? { to, params } : pressed.current;
    onFollow?.();
    go(target.to, target.params);
  };
  return (
    <a
      href={hrefOf(to, params)}
      className={className}
      aria-label={label}
      title={label}
      aria-current={current ? 'page' : undefined}
      onPointerDown={() => (pressed.current = { to, params })}
      onClick={onClick}
    >
      {children}
    </a>
  );
}
