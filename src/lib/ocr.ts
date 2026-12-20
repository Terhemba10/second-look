// Reads the words in a screenshot on the device (Tesseract.js). Every file it needs comes from this site.
import { dayLabel } from '../../shared/chat';
import { maskSecrets } from '../../shared/mask';
import type { Image } from '../../shared/types';

/** Cleans up what the reader saw. Returns '' when it is too poor to show as a chat. */
export function tidyOcr(text: string, confidence: number): string {
  const lines = text
    .split('\n')
    // A capital I on its own is often seen as a bar.
    .map((l) => l.replace(/(^|\s)\|(?=\s+\p{Ll})/gu, '$1I'))
    // Message times and delivery ticks at the end of a bubble.
    .map((l) => (dayLabel(l) ? l.trim() : l.replace(/\s*\b(?:\d{1,2}[:.]|[\dos]{1,2}:)\d{2}(\s?[AP]\.?M\.?)?[^\p{L}\p{N}]{0,6}$/iu, '').trim()))
    .filter((l) => /\p{L}{2}/u.test(l) || dayLabel(l));
  const words = lines.join(' ').match(/\p{L}{2,}/gu)?.length ?? 0;
  return confidence < 45 || words < 4 ? '' : maskSecrets(lines.join('\n')).text;
}

export interface Line { text: string; x0: number; x1: number; y0: number; y1: number }

// A status bar, or a back arrow before the contact's name.
const HEADER = /^[‹〈<«]\s*\p{L}|^\d{1,2}[:.]\d{2}\b.*(\b[345]G\b|LTE|\d%)|\b([345]G|LTE)\b\W*(\d{1,3}%)?$/u;

/**
 * Takes the chat's header off the top of a picture and marks centred day lines (“Day 3”), so neither
 * is read as a message. A picture with no visible header is left as it is.
 */
export function chatLines(lines: Line[], width: number): Line[] {
  const top = lines.filter((l) => l.y0 < width * 0.4 && HEADER.test(l.text.trim()));
  const below = top.length ? Math.max(...top.map((l) => l.y0)) : -1;
  return lines.filter((l) => l.y0 > below).map((l) => {
    const day = Math.abs((l.x0 + l.x1) / 2 - width / 2) < width * 0.08 && dayLabel(`— ${l.text.trim()} —`);
    return day ? { ...l, text: `— ${day} —` } : l;
  });
}

const isDay = (text: string) => /^— .+ —$/.test(text);

/**
 * Uses where each line sits to say who sent it: chat apps put your messages on the right. Lines of one
 * bubble are joined. If the two sides are not both clearly there, nothing is labelled, because
 * calling their message yours would hide it from the warning checks.
 */
export function bySide(all: Line[], width: number): string | null {
  const lines = chatLines(all, width);
  const plain = lines.filter((l) => !isDay(l.text));
  // Theirs start at the left edge. Yours start well in, and sit nearer the right than the left.
  const side = (l: Line) => (l.x0 / width > 0.2 && (width - l.x1) < l.x0 * 0.75 ? 'Me' : l.x0 / width < 0.15 ? 'Them' : '');
  const sides = lines.map((l) => (isDay(l.text) ? 'day' : side(l)));
  // One side only: nothing is labelled, but a header or day line has still been dealt with.
  if (!plain.map(side).includes('Me') || !plain.map(side).includes('Them')) {
    return lines.length < all.length || plain.length < lines.length ? lines.map((l) => l.text.trim()).join('\n') : null;
  }
  const out: { who: string; text: string; bottom: number }[] = [];
  lines.forEach((l, i) => {
    const text = l.text.trim();
    const last = out[out.length - 1];
    // Times, ticks and other scraps must not become messages.
    if (sides[i] === 'day') { out.push({ who: '', text, bottom: -Infinity }); return; }
    if (!/\p{L}{2}/u.test(text)) return;
    if (last && !isDay(last.text) && last.who === sides[i] && l.y0 - last.bottom < (l.y1 - l.y0) * 0.9) { last.text += ` ${text}`; last.bottom = l.y1; }
    else out.push({ who: sides[i], text, bottom: l.y1 });
  });
  return out.map((m) => (m.who ? `${m.who}: ${m.text}` : m.text)).join('\n');
}

const load = async (src: string) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

/**
 * The same picture without its colours. On some chat backgrounds (Telegram's pale green) the reader
 * finds no words in the colour picture and reads the grey one without trouble.
 */
function grey(img: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const g = canvas.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  g.putImageData(pixels, 0, 0);
  return canvas.toDataURL('image/png');
}

const within = <T,>(ms: number, work: Promise<T>) =>
  Promise.race([work, new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

/** One string per picture; '' where it could not be read. Never throws. */
export async function readPictures(images: Image[]): Promise<{ text: string; low: boolean }[]> {
  const out = images.map(() => ({ text: '', low: false }));
  try {
    const { createWorker } = await import('tesseract.js');
    const starting = createWorker('eng', 1, {
      workerPath: '/tesseract/worker.min.js',
      corePath: '/tesseract',
      langPath: '/tesseract',
      workerBlobURL: false,
      errorHandler: () => {},
    });
    const worker = await within(60_000, starting);
    try {
      for (const [i, image] of images.entries()) {
        const src = `data:${image.mediaType};base64,${image.data}`;
        const img = await load(src);
        const read = async (picture: string) => {
          const { data } = await within(60_000, worker.recognize(picture, {}, { text: true, blocks: true }));
          const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((para) => para.lines))
            .map((l) => ({ text: l.text.replace(/\s+/g, ' '), ...l.bbox }));
          const labelled = lines.length ? bySide(lines, img.naturalWidth) : null;
          return { text: tidyOcr(labelled ?? data.text, data.confidence), low: data.confidence < 75 };
        };
        const first = await read(src);
        out[i] = first.text ? first : await read(grey(img));
      }
    } finally {
      await worker.terminate();
    }
  } catch {
    // Old phone, no memory or a blocked file: the screen offers the other routes.
  }
  return out;
}
