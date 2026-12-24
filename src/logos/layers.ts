/** What a symbol is made of, and short names to write it with. */

export interface Layer {
  d: string;
  /** Drawn in the second, quieter tone. */
  soft?: boolean;
  /** Drawn as a line this thick instead of being filled. */
  line?: number;
  /** Lines end square instead of round. */
  square?: boolean;
}

export const fill = (...d: string[]): Layer => ({ d: d.join('') });
export const soft = (...d: string[]): Layer => ({ d: d.join(''), soft: true });
export const line = (d: string, width: number): Layer => ({ d, line: width });
export const softLine = (d: string, width: number): Layer => ({ d, line: width, soft: true });
export const square = (layer: Layer): Layer => ({ ...layer, square: true });
