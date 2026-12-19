// @vitest-environment jsdom
import sharp from 'sharp';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSmallJpeg } from '../server/app';
import { planSlices, TOO_BIG, toImages, UNREADABLE } from '../src/lib/files';

/** jsdom cannot decode pictures, so the browser's decoder and canvas are stood in for here. */
function fakeBrowser({ width = 1080, height = 2400, bitmapFails = false, imgFails = false, dataLength = 100 } = {}) {
  const drawn: number[][] = [];
  const bitmap = vi.fn(async () => {
    if (bitmapFails) throw new DOMException('The source image could not be decoded.', 'InvalidStateError');
    return { width, height, close: () => {} };
  });
  vi.stubGlobal('createImageBitmap', bitmap);
  vi.stubGlobal('Image', class {
    naturalWidth = width; naturalHeight = height; src = '';
    async decode() { if (imgFails) throw new DOMException('The source image could not be decoded.', 'EncodingError'); }
  });
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: () => {}, drawImage: (...a: unknown[]) => drawn.push(a.slice(1) as number[]),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(`data:image/jpeg;base64,${'A'.repeat(dataLength)}`);
  return { drawn, bitmap };
}
const file = (type: string, name = 'a') => new File([new Uint8Array([1, 2, 3])], name, { type });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('screenshots in the browser', () => {
  it.each(['image/png', 'image/jpeg', 'image/webp', 'image/heic', ''])('re-encodes "%s" as a JPEG no longer than 1600px', async (type) => {
    const { drawn, bitmap } = fakeBrowser();
    const [out] = await toImages(file(type));
    expect(out.mediaType).toBe('image/jpeg');
    expect(drawn[0].slice(-2)).toEqual([720, 1600]);
    expect(bitmap).toHaveBeenCalledWith(expect.anything(), { imageOrientation: 'from-image' });
  });

  it('shrinks a 4000px photo', async () => {
    const { drawn } = fakeBrowser({ width: 4000, height: 3000 });
    await toImages(file('image/jpeg'));
    expect(drawn[0].slice(-2)).toEqual([1600, 1200]);
  });

  it('cuts a very tall chat screenshot into readable pieces, within the free slots', async () => {
    fakeBrowser({ width: 1080, height: 9000 });
    expect(await toImages(file('image/png'))).toHaveLength(4);
    expect(await toImages(file('image/png'), 1)).toHaveLength(1);
    expect(planSlices(1080, 9000, 4).reduce((sum, s) => sum + s.height, 0)).toBe(9000);
    expect(planSlices(1080, 2400, 4)).toHaveLength(1);
  });

  it('falls back to <img> when createImageBitmap cannot decode', async () => {
    fakeBrowser({ bitmapFails: true });
    expect(await toImages(file('image/png'))).toHaveLength(1);
  });

  it('gives a calm message, never the browser’s own', async () => {
    fakeBrowser({ bitmapFails: true, imgFails: true });
    await expect(toImages(file('image/heic'))).rejects.toThrow(UNREADABLE);
  });

  it('says so when a picture cannot be made small enough', async () => {
    fakeBrowser({ dataLength: 1_200_000 });
    await expect(toImages(file('image/png'))).rejects.toThrow(TOO_BIG);
  });
});

describe('screenshots on the server', () => {
  const make = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: '#fff' } });
  it('accepts only an already-shrunk JPEG', async () => {
    expect(isSmallJpeg(await make(720, 1600).jpeg().toBuffer())).toBe(true);
    expect(isSmallJpeg(await make(720, 1600).jpeg({ progressive: true }).toBuffer())).toBe(true);
    expect(isSmallJpeg(await make(4000, 3000).jpeg().toBuffer())).toBe(false);
    expect(isSmallJpeg(await make(100, 100).png().toBuffer())).toBe(false);
    expect(isSmallJpeg(Buffer.from([0xff, 0xd8, 1, 2, 3]))).toBe(false);
  });
});
