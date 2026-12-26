/** Writes a small picture as a PNG in a data address, with no help from the browser. */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64(bytes: Uint8Array): string {
  let text = '';
  const n = bytes.length;
  for (let i = 0; i < n; i += 3) {
    const v = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    text += LETTERS[v >> 18]! + LETTERS[(v >> 12) & 63]! + (i + 1 < n ? LETTERS[(v >> 6) & 63]! : '=') + (i + 2 < n ? LETTERS[v & 63]! : '=');
  }
  return text;
}

/** `pixels` are red, green and blue, one byte each, row by row. Nothing is squeezed: the pictures are tiny. */
export function png(pixels: Uint8Array, width: number, height: number): string {
  const line = 3 * width + 1, raw = line * height, blocks = Math.ceil(raw / 65535);
  const data = 2 + raw + 5 * blocks + 4;
  const out = new Uint8Array(8 + 25 + 12 + data + 12);
  let at = 0;
  const byte = (x: number) => { out[at++] = x; };
  const four = (x: number) => { byte(x >>> 24); byte((x >>> 16) & 255); byte((x >>> 8) & 255); byte(x & 255); };
  const chunk = (name: string, length: number, body: () => void) => {
    four(length);
    const from = at;
    for (let i = 0; i < 4; i++) byte(name.charCodeAt(i));
    body();
    let c = 0xffffffff;
    for (let i = from; i < at; i++) c = CRC[(c ^ out[i]!) & 255]! ^ (c >>> 8);
    four((c ^ 0xffffffff) >>> 0);
  };
  [137, 80, 78, 71, 13, 10, 26, 10].forEach(byte);
  chunk('IHDR', 13, () => { four(width); four(height); [8, 2, 0, 0, 0].forEach(byte); });
  chunk('IDAT', data, () => {
    byte(0x78); byte(1);
    let a = 1, b = 0;
    for (let i = 0; i < raw; i++) {
      if (i % 65535 === 0) {
        const n = Math.min(65535, raw - i);
        byte(i + n === raw ? 1 : 0); byte(n & 255); byte(n >> 8); byte(~n & 255); byte((~n >> 8) & 255);
      }
      const col = i % line, v = col === 0 ? 0 : pixels[((i - col) / line) * 3 * width + col - 1]!;
      byte(v);
      a += v;
      if (a >= 65521) a -= 65521;
      b = (b + a) % 65521;
    }
    four(((b << 16) | a) >>> 0);
  });
  chunk('IEND', 0, () => {});
  return `data:image/png;base64,${base64(out)}`;
}
