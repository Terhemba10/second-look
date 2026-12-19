import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui';

const CONTACT = 'secondlookapp.help@gmail.com';
const UPDATED = '19 December 2026';

export function Privacy() {
  return (
    <div className="stack">
      <PageHeader title="Privacy policy">Last updated {UPDATED}</PageHeader>
      <p>Second Look is built to keep as little as possible. There is no advertising and no tracking, and your information is never sold.</p>
      <h2>Checking a chat</h2>
      <p>Screenshots are read on your own device. The words and your answers are sent to our server, checked, and then discarded. Card numbers, codes and passwords in typed or read text are hidden in your browser first.</p>
      <h2>Screenshots and the optional AI</h2>
      <p>Your screenshots are sent to Google’s Gemini service only if you tick the consent box. They pass through our server and we do not store them, even if you save the check. Nothing inside a picture can be hidden for you, so cover names, bank details and passwords first if you can.</p>
      <p>For typed text, only if you tick the box and the built-in rules are not sure, the words are sent to Gemini, with names, emails and phone numbers we can find removed first. On the free service, Google may use what is sent to improve its products and people at Google may read it. See <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Google’s Gemini API terms</a>.</p>
      <h2>History on your device</h2>
      <p>Each result (the level, how it was checked, the warning signs and their short quotes) is kept in your browser so you can find it in the menu. It is not sent to us. Delete one from the menu, or all of them with “Delete my data”. On a shared phone or computer, others can see it.</p>
      <h2>What a saved check holds</h2>
      <p>If you choose to save a check we keep: the name you gave, where you met, the result, how it was checked, the warning signs with the short quotes from the chat, your payment log, and the whole conversation text only if you also tick that box. We never keep the screenshots. <Link to="/settings">Delete my data</Link> removes all of it.</p>
      <h2>What is stored, and for how long</h2>
      <ul>
        <li>If you sign in: your email address, and a sign-in cookie that lasts up to 90 days.</li>
        <li>If you save: your cases, payments you log, and trusted people, until you delete them.</li>
        <li>If you share a summary: the summary, for 14 days or until you turn the link off.</li>
        <li>If you ask for a reminder: the time to send it, until it is sent.</li>
        <li>To limit abuse: scrambled counters based on your internet address or account, for about a day.</li>
      </ul>
      <h2>Services we use</h2>
      <ul>
        <li>Vercel runs the website and keeps standard server logs, including internet addresses.</li>
        <li>Neon stores the database.</li>
        <li>Google (Gmail) delivers sign-in codes, reminders and messages you ask us to send.</li>
        <li>We do not look up the details you give about someone. The check links open in your own browser.</li>
      </ul>
      <p>These services may process data outside your country.</p>
      <h2>Other people’s information</h2>
      <p>A chat includes someone else’s words. Add only what you need for the check.</p>
      <h2>Your choices</h2>
      <p>Use <Link to="/settings">Delete my data</Link> to remove everything linked to you. You can also write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a> to ask what we hold, or to have it corrected or removed. You may also complain to your local data protection authority.</p>
    </div>
  );
}

export function Terms() {
  return (
    <div className="stack">
      <PageHeader title="Terms of use">Last updated {UPDATED}</PageHeader>
      <h2>Advice only</h2>
      <p>Second Look points out patterns that often appear in scams. It can be wrong in both directions: it can miss a scam, and it can warn about an honest person. It cannot prove who anyone is, block or reverse a payment, or give legal or financial advice. The decision is yours.</p>
      <h2>Fair use</h2>
      <ul>
        <li>You must be 18 or over.</li>
        <li>Use it to protect yourself, or to help someone who agrees to your help.</li>
        <li>Do not use it to harass, investigate or profile anyone, or to publish accusations.</li>
        <li>Do not try to break, overload or get around its limits.</li>
      </ul>
      <h2>No guarantee</h2>
      <p>The service is free and provided as it is. It may be unavailable, limited or closed. As far as the law allows, we are not responsible for losses from relying on it. Your rights under consumer law are not affected.</p>
      <h2>Contact</h2>
      <p><a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
      <p><Link to="/privacy">Privacy policy</Link></p>
    </div>
  );
}
