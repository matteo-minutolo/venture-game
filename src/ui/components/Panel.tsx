import type { ReactNode } from 'react';

/** A titled box of a page. */
export function Panel({
  title, side, className, testId, children,
}: {
  title: string;
  side?: ReactNode;
  className?: string;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <section className={className === undefined ? 'panel' : `panel ${className}`} data-testid={testId}>
      <header>
        <h2>{title}</h2>
        {side}
      </header>
      {children}
    </section>
  );
}

/** A figure with its name, inside a list of them. */
export function Fact({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <div className="fact">
      <dt title={help} className={help === undefined ? undefined : 'helped'}>
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
