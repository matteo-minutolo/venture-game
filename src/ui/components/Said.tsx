import { useEffect, useRef } from 'react';

/**
 * What was just done. The keyboard goes there: the button that did it may be gone, or no longer
 * be one that can be pressed.
 */
export function Said({ text }: { text: string }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => line.current?.focus(), [text]);
  return (
    <p ref={line} className="done" role="status" tabIndex={-1}>
      {text}
    </p>
  );
}
