import type { Image } from '../../shared/types';

/** Shrinks a screenshot in the browser so it uploads quickly and stays under the server limit. */
export async function toImage(file: File): Promise<Image> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please choose a JPG, PNG or WebP picture.');
  if (file.size > 15_000_000) throw new Error('That picture is too large.');
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  for (let attempt = 0; attempt < 4; attempt++, scale *= 0.75) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.75).split(',')[1];
    // Four of these must fit in one request.
    if (data.length < 1_000_000) return { mediaType: 'image/jpeg', data };
  }
  throw new Error('I could not make that picture small enough.');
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
