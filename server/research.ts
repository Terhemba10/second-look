// Scam-signal checks only: does an identifier look fake, very new, or reported? No profiles of people.
import type { About, ResearchItem } from '../shared/types.js';

const FREE_MAIL = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.uk', 'outlook.com', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'aol.com', 'icloud.com', 'proton.me', 'protonmail.com', 'mail.com', 'gmx.com']);
const OFFICIAL = /army|navy|air force|marine|military|united nations|\bun\b|hospital|clinic|bank|government|police|customs|ltd|inc|company|agency/i;

const search = (q: string) => ({ title: 'Search for scam reports yourself', url: `https://www.google.com/search?q=${encodeURIComponent(`"${q}" scam`)}` });

export function hostFrom(value: string): string | null {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    return /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

async function domainAge(host: string, fetcher: typeof fetch): Promise<ResearchItem> {
  const links = [{ title: 'Look up this web address (ICANN)', url: `https://lookup.icann.org/en/lookup?name=${encodeURIComponent(host)}` }, search(host)];
  const unchecked: ResearchItem = { subject: `Website ${host}`, label: 'unchecked', detail: 'I could not find out when this web address was registered.', links };
  try {
    // rdap.org is the free public bootstrap for domain registration data. Try the parent domain too.
    const parts = host.split('.');
    for (let i = 0; i <= parts.length - 2; i++) {
      const res = await fetcher(`https://rdap.org/domain/${parts.slice(i).join('.')}`, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const data = (await res.json()) as { events?: { eventAction: string; eventDate: string }[] };
      const reg = data.events?.find((e) => e.eventAction === 'registration')?.eventDate;
      if (!reg) return unchecked;
      const days = Math.floor((Date.now() - Date.parse(reg)) / 86_400_000);
      const when = new Date(reg).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      return days < 365
        ? { subject: `Website ${host}`, label: 'warning', detail: `This web address was only registered in ${when}. Scam sites are often very new.`, links }
        : { subject: `Website ${host}`, label: 'nothing', detail: `Registered in ${when}. An older address does not show that it is genuine.`, links };
    }
    return unchecked;
  } catch {
    return unchecked;
  }
}

async function localChecks(about: About, fetcher: typeof fetch): Promise<ResearchItem[]> {
  const items: ResearchItem[] = [];
  if (about.hasPhoto) {
    items.push({
      subject: 'Profile photo', label: 'unchecked',
      detail: 'I did not check the photo. Save it, open one of these sites, and upload it. If it appears under another name, treat that as a warning.',
      links: [
        { title: 'Google Lens', url: 'https://lens.google.com/' },
        { title: 'TinEye', url: 'https://tineye.com/' },
        { title: 'Bing Visual Search', url: 'https://www.bing.com/visualsearch' },
      ],
    });
  }
  if (about.email) {
    const host = about.email.split('@')[1]?.toLowerCase();
    if (host && FREE_MAIL.has(host)) {
      const official = OFFICIAL.test(about.business ?? '') || /army|navy|military|bank|hospital|\bun\b|official/i.test(about.email.split('@')[0]);
      items.push({
        subject: `Email ${about.email}`, label: official ? 'warning' : 'unchecked',
        detail: official
          ? `This is a free ${host} address, but it is linked to an organisation. Real organisations usually use their own web address.`
          : 'This is a free email address. That is normal for people, and tells us nothing about who they are.',
        links: [search(about.email)],
      });
    } else if (host && hostFrom(host)) {
      items.push({ ...(await domainAge(hostFrom(host)!, fetcher)), subject: `Email address ${about.email}` });
    }
  }
  if (about.website) {
    const host = hostFrom(about.website);
    items.push(host ? await domainAge(host, fetcher) : { subject: 'Website', label: 'unchecked', detail: 'That does not look like a web address I can check.', links: [] });
  }
  for (const [label, value] of [['Phone number', about.phone], ['Username or profile', about.username], ['Business name', about.business]] as const) {
    if (value) items.push({ subject: `${label} ${value}`, label: 'unchecked', detail: 'I have not checked this against scam reports.', links: [search(value)] });
  }
  if (about.wallet) {
    items.push({
      subject: `Crypto wallet ${about.wallet.slice(0, 10)}…`, label: 'unchecked',
      detail: 'I have not checked this wallet. Money sent in crypto usually cannot be reversed.',
      links: [{ title: 'Search Chainabuse reports', url: `https://www.chainabuse.com/address/${encodeURIComponent(about.wallet)}` }, search(about.wallet)],
    });
  }
  return items;
}

export async function research(about: About, fetcher: typeof fetch = fetch): Promise<ResearchItem[]> {
  return localChecks(about, fetcher);
}
