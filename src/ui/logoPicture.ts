/**
 * Turns the logos of a file into plain pictures without margins, once, when it is loaded.
 * An SVG may hold scripts, point elsewhere, or be small to read and endless to draw:
 * only known shapes with known attributes are copied into a new one, that one is drawn,
 * and what is kept and shown is the PNG. Whatever is refused goes without a logo.
 */
import type { DrawLogo, DrawnLogo } from '../storage/realPack';

const SVG = 'http://www.w3.org/2000/svg', XLINK = 'http://www.w3.org/1999/xlink';
/** The longest side of the picture. */
const SIDE = 256;
const MAX_NODES = 3000;
const MAX_DEPTH = 40;
/** Of the shapes there are, by the length of their outlines, each counted again for every time something is cut, masked or coloured with it. */
const MAX_WORK = 20_000;
/** Letters of an outline that count as one shape more: some twenty lines or curves. */
const OUTLINE = 100;
const DRAW_MS = 3000;

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);
const GRADIENTS = new Set(['linearGradient', 'radialGradient']);
/** What is drawn once for each use of it. */
const CUTTERS = new Set(['clipPath', 'mask']);
const ELEMENTS = new Set([...SHAPES, ...GRADIENTS, ...CUTTERS, 'g', 'defs', 'stop']);
/** Words about the picture. */
const IGNORED = new Set(['title', 'desc', 'metadata']);

/** Of the look of things, which may also be written in a `style`. */
const LOOK = new Set([
  'fill', 'fill-rule', 'fill-opacity', 'clip-rule', 'clip-path', 'mask', 'mask-type', 'stroke', 'stroke-width', 'stroke-opacity',
  'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'opacity', 'color', 'display', 'visibility', 'stop-color', 'stop-opacity',
]);
const GEOMETRY = new Set([
  'id', 'd', 'x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'fx', 'fy', 'fr', 'points', 'offset',
  'transform', 'gradientTransform', 'gradientUnits', 'spreadMethod', 'clipPathUnits', 'maskUnits', 'maskContentUnits',
]);
/** What changes the look and is not drawn here: better no logo than a wrong one. */
const NOT_DRAWN = /^(filter|stroke-dasharray|marker(-.*)?)$/;
const REFERRING = new Set(['fill', 'stroke', 'clip-path', 'mask']);

const PLAIN = /^[\w\s.,+\-()%#]*$/;
const LOCAL = /^url\(\s*(['"]?)#([\w.:-]+)\1\s*\)$/;

class Refused extends Error {}
const refuse = (why: string): never => {
  throw new Refused(why);
};

/** Width and height of what is drawn, and where it begins. */
function frameOf(root: Element): number[] {
  const box = root.getAttribute('viewBox');
  const numbers = box === null
    ? [0, 0, ...['width', 'height'].map((side) => Number(root.getAttribute(side)?.trim().replace(/px$/, '') || NaN))]
    : box.trim().split(/[\s,]+/).map(Number);
  const [, , width, height] = numbers;
  if (numbers.length !== 4 || !numbers.every((n) => Math.abs(n) < 1e7) || !(width! > 0) || !(height! > 0)) refuse('size');
  return numbers;
}

/** The attributes worth copying, by name, those of the `style` included. */
function attributesOf(from: Element): Map<string, string> {
  const found = new Map<string, string>();
  const add = (name: string, value: string) => {
    if (NOT_DRAWN.test(name) && value !== 'none') refuse(name);
    if (LOOK.has(name)) found.set(name, value);
  };
  for (const { name, localName, namespaceURI, value } of from.attributes) {
    if (/^on/i.test(localName)) refuse(name);
    if (localName === 'href' && (namespaceURI === null || namespaceURI === XLINK)) found.set('href', value.trim());
    else if (namespaceURI !== null) continue;
    else if (GEOMETRY.has(name)) found.set(name, value);
    else if (name !== 'style') add(name, value.trim());
  }
  // What is in the style wins over an attribute.
  for (const rule of (from.getAttribute('style') ?? '').split(';')) {
    const colon = rule.indexOf(':');
    if (colon > 0) add(rule.slice(0, colon).trim(), rule.slice(colon + 1).trim());
  }
  return found;
}

/** The same picture made of what is known only, as large as it is to be drawn; null if there is anything else in it. */
export function safeSvg(text: string): string | null {
  // Before anything reads it: entities may unfold without end.
  if (/<!ENTITY/i.test(text)) return null;
  try {
    const parsed = new DOMParser().parseFromString(text, 'image/svg+xml');
    const root = parsed.documentElement;
    if (root.namespaceURI !== SVG || root.localName !== 'svg' || parsed.getElementsByTagName('parsererror').length > 0) return null;
    return new XMLSerializer().serializeToString(rebuilt(root));
  } catch (error) {
    if (error instanceof Refused) return null;
    throw error;
  }
}

function rebuilt(root: Element): Document {
  const frame = frameOf(root);
  const out = document.implementation.createDocument(SVG, 'svg');
  /** The work it takes to draw each element that can be referred to, what is inside it included. */
  const sizes = new Map<string, number>();
  const references: string[] = [];
  /** Gradients that take their colours from another. */
  const heirs = new Map<string, string>();
  let nodes = 0;
  let shapes = 0;
  let work = 0;

  const copyAttributes = (from: Element, to: Element, isCutting: boolean) => {
    for (const [name, value] of attributesOf(from)) {
      if (name === 'href') {
        if (!GRADIENTS.has(from.localName) || !/^#[\w.:-]+$/.test(value)) refuse('href');
        heirs.set(from.getAttribute('id') ?? '', value.slice(1));
        references.push(value.slice(1));
        to.setAttribute('href', value);
      } else if (name === 'id') {
        // Programs write anything there: nothing can refer to the others.
        if (/^[\w.:-]+$/.test(value)) to.setAttribute(name, value);
      } else if (/url/i.test(value)) {
        const target = REFERRING.has(name) ? LOCAL.exec(value)?.[2] : undefined;
        if (target === undefined || (isCutting && (name === 'mask' || name === 'clip-path'))) return refuse(name);
        references.push(target);
        to.setAttribute(name, `url(#${target})`);
      } else if (PLAIN.test(value)) to.setAttribute(name, value);
      else refuse(name);
    }
  };

  /** Copies what is inside; returns the work it takes to draw it. */
  const copyInside = (from: Element, to: Element, depth: number, isCutting: boolean): number => {
    if (depth > MAX_DEPTH) refuse('depth');
    let sum = 0;
    for (const child of from.children) {
      const { localName } = child;
      if (/^(script|foreignobject)$/i.test(localName)) refuse(localName);
      // Notes of the program it was drawn with.
      if (child.namespaceURI !== SVG || IGNORED.has(localName)) continue;
      if (!ELEMENTS.has(localName)) refuse(localName);
      nodes += 1;
      if (nodes > MAX_NODES) refuse('nodes');
      if (SHAPES.has(localName)) shapes += 1;
      const copy = out.createElementNS(SVG, localName);
      const cuts = isCutting || CUTTERS.has(localName);
      copyAttributes(child, copy, cuts);
      const outline = (copy.getAttribute('d') ?? copy.getAttribute('points') ?? '').length;
      const own = 1 + Math.floor(outline / OUTLINE);
      work += own;
      const size = own + copyInside(child, copy, depth + 1, cuts);
      const id = copy.getAttribute('id');
      // Of two with the same name, the one that costs more.
      if (id !== null) sizes.set(id, Math.max(size, sizes.get(id) ?? 0));
      to.appendChild(copy);
      sum += size;
    }
    return sum;
  };

  const target = out.documentElement;
  // What the whole picture has, such as a colour for all of it.
  for (const [name, value] of attributesOf(root)) {
    if (!LOOK.has(name)) continue;
    if (!PLAIN.test(value) || /url/i.test(value)) refuse(name);
    target.setAttribute(name, value);
  }
  copyInside(root, target, 0, false);
  if (shapes === 0) refuse('nothing to draw');
  if ([...heirs.values()].some((id) => heirs.has(id))) refuse('gradients of gradients');
  if (references.reduce((sum, id) => sum + (sizes.get(id) ?? 0), work) > MAX_WORK) refuse('work');
  const [, , width, height] = frame as [number, number, number, number];
  const scale = SIDE / Math.max(width, height);
  target.setAttribute('viewBox', frame.join(' '));
  target.setAttribute('width', String(Math.max(1, Math.round(width * scale))));
  target.setAttribute('height', String(Math.max(1, Math.round(height * scale))));
  return out;
}

const within = <T,>(work: Promise<T>, ms: number): Promise<T | null> => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};

/** Where the logo is within its margins, and whether it needs a dark tile behind it. */
export interface LogoLook {
  x: number;
  y: number;
  width: number;
  height: number;
  dark: boolean;
}

/** From how much of each colour a pixel is nearly white. */
const NEARLY_WHITE = 215;
/** The part of a logo that is so before it would be lost on a light tile. */
const ALL_WHITE = 0.9;

/** Reads the pixels of a picture; null if it shows nothing. */
export function lookOf(data: Uint8ClampedArray, width: number, height: number): LogoLook | null {
  const alphaAt = (i: number) => data[i * 4 + 3]!;
  const isWhite = (i: number) => Math.min(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!) >= NEARLY_WHITE;
  // Drawn on a white sheet: the sheet is margin too, and it goes well with a light tile.
  const onSheet = [0, width - 1, width * (height - 1), width * height - 1].every((i) => alphaAt(i) > 250 && isWhite(i));
  let [left, top, right, bottom] = [width, height, -1, -1];
  let [seen, white] = [0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (alphaAt(i) <= 8 || (onSheet && isWhite(i))) continue;
      seen += alphaAt(i);
      if (isWhite(i)) white += alphaAt(i);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (seen === 0) return null;
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1, dark: white / seen >= ALL_WHITE };
}

const canvasOf = (width: number, height: number) => {
  // Not a canvas of the page: that one waits for idle moments to give its picture, and there may be thousands.
  const canvas = new OffscreenCanvas(width, height);
  return { canvas, brush: canvas.getContext('2d', { willReadFrequently: true })! };
};

async function picture(file: Blob): Promise<DrawnLogo | null> {
  const address = URL.createObjectURL(file);
  try {
    const image = new Image();
    // Not `decode`, which waits for the page to be on show: the player may look elsewhere meanwhile.
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = address;
    });
    const scale = Math.min(1, SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const [width, height] = [image.naturalWidth, image.naturalHeight].map((n) => Math.max(1, Math.round(n * scale))) as [number, number];
    const whole = canvasOf(width, height);
    whole.brush.drawImage(image, 0, 0, width, height);
    const look = lookOf(whole.brush.getImageData(0, 0, width, height).data, width, height);
    // One that shows nothing is worse than the initials.
    if (look === null) return null;
    // Without its margins, which in a small tile would leave the logo no room.
    const cut = canvasOf(look.width, look.height);
    cut.brush.drawImage(whole.canvas, -look.x, -look.y);
    const png = await cut.canvas.convertToBlob({ type: 'image/png' });
    return { png: new Uint8Array(await png.arrayBuffer()), dark: look.dark };
  } finally {
    URL.revokeObjectURL(address);
  }
}

/** The logo as a PNG as large as itself; null if it is refused, cannot be drawn or takes too long. */
export const drawLogo: DrawLogo = async (data, type) => {
  try {
    if (type === 'image/png') return await within(picture(new Blob([data], { type })), DRAW_MS);
    const safe = safeSvg(new TextDecoder().decode(data));
    return safe === null ? null : await within(picture(new Blob([safe], { type })), DRAW_MS);
  } catch {
    return null;
  }
};
