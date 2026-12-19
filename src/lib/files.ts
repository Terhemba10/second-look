import type { Image } from '../../shared/types';

export const UNREADABLE = 'I couldn’t open that picture. Please take a new screenshot of the chat and try again.';
export const TOO_BIG = 'That picture is too large for me. Please take a new screenshot of just the chat.';
export const MAX_SIDE = 1600;
export const MAX_IMAGES = 4;
/** Base64 characters per picture: four of these must fit in one request. */
const MAX_DATA = 1_000_000;

export class PictureError extends Error {}

/**
 * The parts of a picture to draw. A very tall screenshot is cut into pieces, one under the other:
 * shrinking it whole to 1600px would leave the words too small to read.
 */
export function planSlices(width: number, height: number, room: number) {
  const count = height > width * 2.5 ? Math.max(1, Math.min(room, Math.ceil(height / (width * 2.2)))) : 1;
  const part = Math.ceil(height / count);
  return Array.from({ length: count }, (_, i) => ({ y: i * part, height: Math.min(part, height - i * part) }));
}

interface Decoded { source: CanvasImageSource; width: number; height: number; close: () => void }

/** createImageBitmap first; some phones fail there but can still show the picture in an <img>. */
async function decode(blob: Blob): Promise<Decoded> {
  try {
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode(); // <img> applies the camera's rotation by itself
      if (!img.naturalWidth) throw new PictureError(UNREADABLE);
      return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
    } catch {
      URL.revokeObjectURL(url);
      throw new PictureError(UNREADABLE);
    }
  }
}

function encode(picture: Decoded, y: number, height: number): Image {
  let scale = Math.min(1, MAX_SIDE / Math.max(picture.width, height));
  for (let attempt = 0; attempt < 5; attempt++, scale *= 0.75) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new PictureError(UNREADABLE);
    ctx.fillStyle = '#fff'; // see-through parts would otherwise turn black in a JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(picture.source, 0, y, picture.width, height, 0, 0, canvas.width, canvas.height);
    const [head, data] = canvas.toDataURL('image/jpeg', 0.85).split(',');
    if (!head.includes('image/jpeg') || !data) throw new PictureError(UNREADABLE);
    if (data.length <= MAX_DATA) return { mediaType: 'image/jpeg', data };
  }
  throw new PictureError(TOO_BIG);
}

/**
 * Turns a chosen file into one or more small JPEGs, all in the browser. The file's declared type is
 * not trusted or required: Android sometimes leaves it blank or gets it wrong.
 */
export async function toImages(file: File, room = MAX_IMAGES): Promise<Image[]> {
  if (file.size > 30_000_000) throw new PictureError(TOO_BIG);
  let blob: Blob;
  try {
    // Read the bytes straight away: Android can withdraw access to the chosen file later.
    blob = new Blob([await file.arrayBuffer()], { type: file.type });
  } catch {
    throw new PictureError(UNREADABLE);
  }
  const picture = await decode(blob);
  try {
    if (!picture.width || !picture.height) throw new PictureError(UNREADABLE);
    return planSlices(picture.width, picture.height, room).map((s) => encode(picture, s.y, s.height));
  } catch (e) {
    throw e instanceof PictureError ? e : new PictureError(UNREADABLE); // canvas out of memory and the like
  } finally {
    picture.close();
  }
}

export function downloadReminder() {
  const at = new Date(Date.now() + 24 * 3_600_000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Second Look//EN', 'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(at)}`, `DTEND:${stamp(new Date(at.getTime() + 900_000))}`,
    'SUMMARY:Take a second look before paying',
    'DESCRIPTION:Ask for a live video call. Ask them to hold up today’s date and make a gesture you choose. Video can be faked. If you have not met in person\\, do not send money.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Second Look', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'second-look-reminder.ics';
  a.click();
  URL.revokeObjectURL(a.href);
}
