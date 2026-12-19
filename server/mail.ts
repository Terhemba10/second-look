// The one place that sends email (Gmail SMTP). Swap the body of createMailer to change provider.
import nodemailer from 'nodemailer';
import { FACE_SWAP_WARNING, REAL_WORLD_TESTS } from '../shared/links.js';

export interface Mail { to: string; subject: string; text: string }
export interface Mailer {
  send(mail: Mail): Promise<void>;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function emailHtml(text: string, baseUrl: string) {
  const body = text.split('\n\n').map((p) => `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, '<br>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1F5FBF">$1</a>')}</p>`).join('');
  return `<div style="font-family:Arial,sans-serif;font-size:18px;line-height:1.6;color:#12294D;max-width:560px;margin:0 auto;padding:24px">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:24px"><tr><td style="padding-right:10px"><img src="${esc(baseUrl)}/email-logo.png" width="40" height="40" alt=""></td><td style="font-size:22px;color:#12294D">Second <span style="font-weight:700">Look</span></td></tr></table>${body}</div>`;
}

export function reminderText() {
  return `You asked me to remind you before sending money. There is no rush to pay.\n\nBefore you send anything, try these:\n${REAL_WORLD_TESTS.map((t) => `- ${t}`).join('\n')}\n\n${FACE_SWAP_WARNING}\n\nTalk to someone you trust. If you already sent money, contact your bank right away.`;
}

export function createMailer(env: NodeJS.ProcessEnv = process.env, baseUrl = env.APP_URL || 'http://localhost:5173', log: (msg: string) => void = console.log): Mailer | null {
  const missing = ['GMAIL_USER', 'GMAIL_APP_PASSWORD'].filter((n) => !env[n]?.trim());
  if (missing.length) {
    log(`Email is off. Set these variables: ${missing.join(', ')}`);
    return null;
  }
  const user = env.GMAIL_USER!.trim();
  const transport = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user, pass: env.GMAIL_APP_PASSWORD!.replace(/\s/g, '') }, // Google shows app passwords in spaced groups
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  return {
    async send(m) {
      try {
        await transport.sendMail({ from: { name: 'Second Look', address: user }, to: m.to, subject: m.subject, text: m.text, html: emailHtml(m.text, baseUrl) });
      } catch (err) {
        const { code, responseCode } = err as { code?: string; responseCode?: number };
        log(`Email was not accepted (${code ?? 'error'} ${responseCode ?? ''}). Check GMAIL_USER and GMAIL_APP_PASSWORD.`);
        throw new Error('Email could not be sent');
      }
    },
  };
}
