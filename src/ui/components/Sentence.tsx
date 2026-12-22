import { Fragment } from 'react';
import type { ReactNode } from 'react';

/** A sentence with its words in {braces} filled in, some of them with links. */
export function Sentence({ template, words }: { template: string; words: Record<string, ReactNode> }) {
  // Splitting on a group keeps it: odd parts are the words in braces.
  return template.split(/\{(\w+)\}/).map((part, i) => (
    <Fragment key={i}>{i % 2 === 1 ? words[part] : part}</Fragment>
  ));
}
