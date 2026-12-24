/** A short name for a text, the same everywhere: names in a page must differ between logos and not between copies. */
export function hashText(text: string): string {
  let h = 5381;
  let k = 52711;
  for (let i = 0; i < text.length; i++) {
    h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
    k = (Math.imul(k, 31) + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(36) + k.toString(36);
}
