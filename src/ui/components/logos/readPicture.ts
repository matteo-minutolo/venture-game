/** Finds the main colours of a picture chosen by the player. The file is read here, in the browser, and then forgotten. */
import { mainColours, pictureSize } from '../../../logos/pictureColours';

export const PICTURE_MB = 5;
const MOST_PIXELS = 40_000_000;
/** Enough for the measures, which a JPEG may write after a preview of itself. */
const HEAD = 256 * 1024;
/** Side of the small copy the colours are counted on. */
const SIDE = 96;

export type PictureError = 'kind' | 'size' | 'unreadable' | 'empty';

export async function readPicture(file: File): Promise<{ colours: string[] } | { error: PictureError }> {
  if (file.size > PICTURE_MB * 1024 * 1024) return { error: 'size' };
  try {
    const head = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error ?? new Error('unreadable'));
      reader.readAsArrayBuffer(file.slice(0, HEAD));
    });
    const size = pictureSize(new Uint8Array(head));
    if (size === null) return { error: 'kind' };
    if (size.width * size.height > MOST_PIXELS) return { error: 'size' };
    const picture = await createImageBitmap(file, { resizeWidth: SIDE, resizeHeight: SIDE, resizeQuality: 'medium' });
    const canvas = document.createElement('canvas');
    canvas.width = SIDE;
    canvas.height = SIDE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context === null) return { error: 'unreadable' };
    context.drawImage(picture, 0, 0);
    picture.close();
    const colours = mainColours(context.getImageData(0, 0, SIDE, SIDE).data);
    return colours.length === 0 ? { error: 'empty' } : { colours };
  } catch {
    return { error: 'unreadable' };
  }
}
