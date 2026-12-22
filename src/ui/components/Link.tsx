import type { MouseEvent, ReactNode } from 'react';
import { hrefOf, useStore } from '../store';
import type { Params, Screen } from '../store';

interface Props {
  to: Screen;
  params?: Params;
  className?: string;
  current?: boolean;
  children: ReactNode;
}

/** A link to another screen of the game. */
export function Link({ to, params, className, current, children }: Props) {
  const go = useStore((s) => s.go);
  const onClick = (e: MouseEvent) => {
    // The row it may be in has its own click.
    e.stopPropagation();
    e.preventDefault();
    go(to, params);
  };
  return (
    <a
      href={hrefOf(to, params)}
      className={className}
      aria-current={current ? 'page' : undefined}
      onClick={onClick}
    >
      {children}
    </a>
  );
}
