/** Draws large faces apart from the page, which goes on meanwhile. */
import { drawFace } from './draw';

export type FaceArgs = Parameters<typeof drawFace>;
export interface FaceAnswer { n: number; picture: string }

self.onmessage = ({ data: { n, args } }: MessageEvent<{ n: number; args: FaceArgs }>) => {
  self.postMessage({ n, picture: drawFace(...args) } satisfies FaceAnswer);
};
