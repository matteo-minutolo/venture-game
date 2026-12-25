import { useState } from 'react';
import { useStore } from './store';

/** What was just done, said on that day only: "at the next meeting" is no longer true once it has been held. */
export function useSaidToday(): [said: string | null, say: (text: string | null) => void] {
  const day = useStore((s) => s.header?.day);
  const [said, setSaid] = useState<{ text: string | null; day: typeof day } | null>(null);
  return [said !== null && said.day === day ? said.text : null, (text) => setSaid({ text, day })];
}
