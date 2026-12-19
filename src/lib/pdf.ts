import { jsPDF } from 'jspdf';
import { FLAG_BY_ID, LEVEL_TEXT } from '../../shared/flags';
import { REPORTING } from '../../shared/links';
import { howSteps } from '../../shared/how';
import { analysePayments, FUNDING_LABEL, money } from '../../shared/payments';
import type { CaseData } from './types';

// The built-in PDF fonts only cover Western European characters.
const clean = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[^\x20-\x7E\xA0-\xFF€\n]/g, '?');

async function logo(): Promise<string | null> {
  try {
    const blob = await (await fetch('/icon-192.png')).blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadReport(data: CaseData, notes = '') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 16;
  const icon = await logo();
  if (icon) doc.addImage(icon, 'PNG', 16, y - 4, 14, 14);
  doc.setTextColor('#12294D').setFontSize(20).setFont('helvetica', 'normal').text('Second', 34, y + 6);
  const w = doc.getTextWidth('Second ');
  doc.setFont('helvetica', 'bold').text('Look', 34 + w, y + 6);
  y += 22;

  const write = (text: string, size = 11, bold = false, gap = 2) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
    for (const line of doc.splitTextToSize(clean(text), 178) as string[]) {
      if (y > 282) { doc.addPage(); y = 18; }
      doc.text(line, 16, y);
      y += size * 0.46;
    }
    y += gap;
  };

  write('Case summary for my bank and the police', 15, true, 4);
  write(`Prepared ${new Date().toLocaleDateString('en-GB', { dateStyle: 'long' })}. Person: ${data.name}${data.platform ? `. Met on: ${data.platform}` : ''}.`);
  write(`Result of the check: ${LEVEL_TEXT[data.level].label}. This tool cannot verify anyone's identity.`, 11, false, 5);

  if (data.how) {
    write('How this was checked', 13, true);
    for (const s of howSteps(data.how)) write(`${s.title}: ${s.text}`);
    y += 3;
  }

  write('Payment timeline', 13, true);
  const p = analysePayments(data.payments);
  if (!p.sorted.length) write('No payments have been logged.');
  else {
    write(p.message);
    for (const x of p.sorted) write(`${x.date}  ${money(x.currency, x.amount)}  ${x.method}. ${x.purpose}. From: ${FUNDING_LABEL[x.funding]}.`);
  }
  y += 3;

  write('Warning signs found', 13, true);
  if (!data.flags.length) write('No common warning signs were found.');
  for (const f of data.flags) {
    const def = FLAG_BY_ID.get(f.id);
    if (!def) continue;
    write(`- ${def.title}`, 11, true, 0.5);
    for (const q of f.quotes) write(`  "${q}"`, 10, false, 0.5);
  }
  y += 3;

  if (notes.trim()) { write('My notes', 13, true); write(notes.trim()); y += 3; }
  if (data.chatText) { write('Conversation I saved', 13, true); write(data.chatText, 9); y += 3; }

  write('Where to report', 13, true);
  for (const c of REPORTING) write(`${c.country}: ${c.contacts.map((x) => `${x.name} ${x.phone ?? x.url ?? ''}`).join('; ')}`, 10);
  write('Warning: anyone who offers to recover lost money for a fee may be running a second scam.', 10, true);
  doc.save('second-look-report.pdf');
}
