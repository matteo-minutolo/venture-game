import { useEffect, useRef } from 'react';

/**
 * What was just done. The keyboard goes there: the button that did it may be gone, or no longer
 * be one that can be pressed.
 */
export function Said({ text, isRefusal = false }: { text: string; /** It was done, and the answer was no. */ isRefusal?: boolean }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => line.current?.focus(), [text]);
  return (
    <p ref={line} className={isRefusal ? 'done done-no' : 'done'} role="status" tabIndex={-1}>
      {text}
    </p>
  );
}
