/**
 * Small logos painted once, for lists. A browser opens every picture of a logo as a page of its own, each time a row
 * with it comes back: a long list dragged up and down would stand still. Here each is opened once and kept as it is on
 * the screen, dot by dot, which costs a browser next to nothing to show again.
 */

import { isMoving, whenStill } from '../../stillness';

/** Not in the pages the tests build without a browser, where the pictures are shown as they are. */
export const canPaint = typeof CanvasRenderingContext2D !== 'undefined';

/** By logo and number of dots, as PNG. A kilobyte or two each: enough for all the companies of a world. */
const painted = new Map<string, string>();
const PAINTED_MAX = 3000;

interface Job { picture: string; dots: number; tell: Set<() => void> }
/** Those not yet begun and those under way, in order. */
const jobs = new Map<string, Job>();
const begun = new Set<string>();
/** Pictures open at the same moment, and how long each leaves the page alone afterwards. */
const AT_ONCE = 2;
const REST_MS = 16;

export const paintedOf = (id: string): string | undefined => painted.get(id);

/** Paints a picture in a square of so many dots, then says so. Returns what takes it back, if nobody else wants it and it has not begun. */
export function paint(id: string, picture: string, dots: number, done: () => void): () => void {
  let job = jobs.get(id);
  if (job === undefined) jobs.set(id, job = { picture, dots, tell: new Set() });
  const { tell } = job;
  tell.add(done);
  next();
  return () => {
    tell.delete(done);
    if (tell.size === 0 && !begun.has(id)) jobs.delete(id);
  };
}

let isPaused = false;

function next(): void {
  if (isPaused) return;
  if (isMoving()) {
    isPaused = true;
    whenStill(() => { isPaused = false; next(); });
    return;
  }
  for (const [id, job] of jobs) {
    if (begun.size >= AT_ONCE) return;
    if (begun.has(id)) continue;
    begun.add(id);
    void open(job).then((png) => {
      if (painted.size >= PAINTED_MAX) painted.delete(painted.keys().next().value!);
      painted.set(id, png);
    }, () => { /* Its place stays empty: whoever shows it next tries again. */ }).then(() => {
      jobs.delete(id);
      for (const tell of job.tell) tell();
      setTimeout(() => { begun.delete(id); next(); }, REST_MS);
    });
  }
}

async function open({ picture, dots }: Job): Promise<string> {
  const image = new Image();
  image.src = picture;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = dots;
  // Whole and in the middle, whatever its shape.
  const scale = dots / Math.max(image.naturalWidth, image.naturalHeight);
  const [width, height] = [image.naturalWidth * scale, image.naturalHeight * scale];
  canvas.getContext('2d')!.drawImage(image, (dots - width) / 2, (dots - height) / 2, width, height);
  return canvas.toDataURL('image/png');
}
