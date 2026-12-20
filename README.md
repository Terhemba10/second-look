# <img src="public/logo-icon.svg" width="40" height="40" alt=""> Second Look

**A calm second opinion before you send money to someone you met online.**

Second Look is a web app for adults who are being asked for money by someone they met online, and for the family member or friend who helps them. In a guided chat you send a screenshot or paste the messages, and get a calm, honest result with reasons quoted from the chat, then help to pause, talk to someone, and talk to your bank.

It is advice only. It cannot see or block payments, and it cannot prove who anyone is. It is built to **interrupt** a scam, not to guarantee it stops.

- **Live link:** https://secondlookapp.vercel.app
- **Demo video:** https://youtu.be/wfOPPUL68MI
- **AI is off for users in the UK, the EU and Switzerland** (and the rest of the EEA). They get the rule-based check only.
- **Advice only.** It never tells anyone that a person or a payment is safe, and it makes no promise about how many scams it catches.
- **All examples are fictional.** The sample chats, names, addresses and screenshots in this repository and in the app are made up.
- **Try it with no sign-up and no key:** open **New check** and press **Try a fictional example** (or add `/?sample=daniel`, `elena`, `amara`, `friend` or `seller` to the address)

![Home screen](docs/screenshots/home.png)
![A Stop result](docs/screenshots/result-stop.png)

## The problem

| Figure | Source |
|---|---|
| US, 2025: $929 million in reported confidence/romance losses, out of $20.877 billion total reported cybercrime losses | [FBI IC3 2025 Annual Report](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf) |
| UK, 2024/25: romance fraud losses over £106 million, reports up 9% | [FCA review of romance fraud](https://www.fca.org.uk/publications/multi-firm-reviews/combating-romance-fraud-prevention-detection-and-supporting-victims) |
| UK, 2025: over £102 million lost to romance fraud | [City of London Police](https://www.cityoflondon.police.uk/news/city-of-london/news/2026/may/romance-fraud-costs-uk-victims-102-million-in-a-year-as-reports-surge-by-nearly-a-third/) |
| UK, 2025: 9.7 payments per romance scam case on average, the highest of any scam type | [UK Finance Fraud Report 2026](https://www.ukfinance.org.uk/system/files/2026-06/UK+Finance+Fraud+Report+2026.pdf) |
| One victim made 403 payments in a year, losing over £72,000 | [FCA review](https://www.fca.org.uk/publications/multi-firm-reviews/combating-romance-fraud-prevention-detection-and-supporting-victims) |
| Canada, 2025: over $704 million reported lost to fraud, over $63 million of it to relationship scams | [Canadian Anti-Fraud Centre](https://antifraudcentre-centreantifraude.ca/features-vedette/2026/02/top-fraud-2025-fraudes-plus-courantes-eng.htm) |
| Only an estimated 5 to 10% of frauds are reported in Canada | [Competition Bureau Canada](https://www.canada.ca/en/competition-bureau/news/2026/03/fraud-prevention-month-to-bring-hidden-crime-into-the-spotlight.html) |

Reported figures understate reality because most victims never report. How each figure was checked is in [docs/SOURCES.md](docs/SOURCES.md).

## What it does

- **Guided chat:** send a screenshot or paste the chat. The guide reads it, runs the checks, asks before using AI, and shows the result in the conversation. It is not a general chatbot.
- **Red-flag check:** 29 warning signs, with the matching messages quoted and highlighted.
- **Result:** Low concern, Caution or Stop. Never "Safe". A Stop screen has exactly three next steps.
- **What you told me about them:** your details listed back, things that do not fit, and links you open yourself (reverse image search, username and name searches, a live video call guide). We do not look anyone up.
- **Payment memory:** log payments and see the pattern ("This is your 4th payment to this person").
- **Trusted people:** a read-only link (expires in 14 days), a PDF, or an email. Only when you choose.
- **Pause and bank helper:** a reminder by email (in a day or two) or calendar, real-world tests, and honest answers for the bank's questions.
- **After-loss mode:** calm steps, a recovery-scam warning, reporting links for the UK, US and Canada, and a PDF case report.

## How it works

1. Secrets (card numbers, codes, passwords, account numbers) are masked in the browser and again on the server.
2. A **rule-based checker** reads the other person's messages. It is deterministic and always runs.
3. **Screenshot first.** Every screenshot is read on your device (Tesseract.js, English) and checked by the rules. If you say yes, Google Gemini also reads the pictures and analyses the chat (needs a key, a visitor outside the EEA, UK and Switzerland, and checks left today). Without a yes, pictures never leave the device. Every result shows how it was checked.
4. The AI can only **add** flags from a fixed list, each with a quote that is checked against the chat. It cannot remove a flag or lower the level. The summary and the “why this matters” texts are our own, not the AI's. A line the AI reads in a screenshot that the device did not read is left out of the check and listed separately; if the device read nothing, the AI's reading is shown as unverified. The AI's suggested questions are filtered.
5. If the AI is off, fails or is used up, the rules give the result and the screen says so.
6. The AI's first reply is a draft. Our code checks its quotes, warning types, and the names, amounts, dates and promises it mentions; if something fails, the AI is asked once to correct only those items, and what is still wrong is set aside.
7. When something was caught, the result shows it under “Checked and corrected”. The demo example (`/?sample=fixloop`) shows this with a scripted first draft and needs no key.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech stack

React, TypeScript and Vite · Hono on Node · Postgres (Neon) · Gemini API · Gmail SMTP · jsPDF · Vitest and axe-core. No Docker, no local models.

## Run it

Needs Node 22 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:5173. No `.env` file is needed to try the checker. Saving and sign-in need `DATABASE_URL` and `SESSION_SECRET`; email needs the Gmail variables; the AI step needs `GEMINI_API_KEY`. Nothing is stored in local files.

```powershell
npm test
```

```powershell
npm run build
```

`npm start` serves the built site and the API from one process.

## Environment variables

Copy `.env.example` to `.env`. Never commit `.env`. A missing variable switches its feature off; it does not crash the app.

| Variable | Needed for |
|---|---|
| `DATABASE_URL` | Saving, sign-in and the AI limits (Neon pooled connection string) |
| `SESSION_SECRET` | Signing in and saving in production. A long random value |
| `GEMINI_API_KEY` | The AI step |
| `GEMINI_MODEL` | Optional. Defaults to `gemini-3.5-flash-lite`, then `gemini-3.8-flash` |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Sign-in codes, reminders, emails to trusted people |
| `APP_URL` | Links in emails and the social share image |
| `AI_DAILY_LIMIT_PER_USER` | AI checks per person per UTC day (default 3) |
| `AI_GLOBAL_DAILY_CAP` | AI checks per UTC day for everyone together (default 100) |
| `CRON_SECRET` | Optional. Restricts the daily reminder and clean-up job to Vercel Cron |

## Deploy (Vercel Hobby and Neon free)

`vercel.json` and `api/index.ts` run the API as a serverless function, with a daily cron job for reminders and clean-up. Tables are created on first use. Set the variables above, run `npx vercel` for a preview, then `npx vercel --prod`.

### Free-tier limits to know

- Google's [Gemini API terms](https://ai.google.dev/gemini-api/terms) allow only the **paid** service for users in the EEA, UK and Switzerland, so the AI step is switched off for visitors there. The rule-based check works everywhere.
- On the free Gemini tier, Google may use what is sent to improve its products.
- Gmail limits how many messages an account can send each day; the app stops at 300.
- Vercel Hobby is for non-commercial use, and its cron jobs run once a day.

## Privacy and safety design

- Screenshots are never stored by us. Past results, with short quotes, are kept in the browser until deleted. Saving a case on the server is a choice, and keeping the chat text is a second, separate choice.
- No server record at all for a visitor until they choose to save something.
- "Delete my data" removes cases, trusted people, links, reminders and sign-in.
- Pasted chats are treated as untrusted data. There is a test for prompt injection.
- Rate limits per IP and user, size and type limits on uploads, no request bodies in logs.
- No passwords. Email one-time codes only, with per-address limits.
- A privacy policy, terms and helplines are in the app.
- We do not look anyone up, and the person's details are sent to no outside service from our server.
- No judgement by country, nationality, race, religion or accent.

## Testing

```powershell
npm test
```

The campaign with fictional chats (rules and a mocked AI), then drawn screenshots and browser checks:

```powershell
npm run campaign
```

```powershell
npm run build; npm run campaign:shots; npm run campaign:ocr; npm run campaign:score; npm run campaign:ui
```

Results are in [docs/CAMPAIGN.md](docs/CAMPAIGN.md).

## Honest limits

- **The test figures are not independent.** The fictional test chats were written by the same AI coding tool (Claude) that wrote and tuned the rules, and some sets were read before rules were changed. Real chats will be harder.
- **The rules miss scams.** There is no detection-rate promise. Do not treat a Low concern or Partial check result as a sign that sending money is all right.

- It cannot prove that someone is real or fake, and video calls are not proof either.
- It cannot read chats you do not give it, or block or reverse a payment.
- It is not legal or financial advice.
- Limits for visitors who are not signed in are per internet address, so people sharing one share the allowance.
- The rules are English only and pattern-based: they will miss some scams and can flag honest people.
- On-device reading is English only and can misread small or dark screenshots; the words are shown so you can fix them.
- If you agree to let the AI read a screenshot, nothing inside the picture can be masked.
- Reverse image search is a guided manual step, not automatic.

## Brand

The logo is two overlapping rings on a navy tile: a first look and a second one. The files are built from `public/logo-icon.svg` with `npm run icons`. The wordmark is live text in Inter, "Second" regular and "Look" bold.

| Token | Colour | Use |
|---|---|---|
| `--navy` | `#12294D` | brand, sidebar |
| `--primary` | `#1F5FBF` | buttons, links |
| `--mint` | `#2BD9A0` | tiny accents, never text on white |
| `--bg` / `--surface` | `#F6F8FB` / `#FFFFFF` | page and cards |
| `--line` | `#D9E1EC` | card borders |
| `--text` / `--muted` | `#0F1B2D` / `#55657C` | text |
| `--stop-line` / `--stop-bg` | `#C62828` / `#FDECEC` | Stop |
| `--caution-line` / `--caution-bg` | `#8F5500` / `#FFF4E0` | Caution |
| `--low-line` / `--low-bg` | `#176F51` / `#E6F6EF` | Low concern |

All tokens, type and spacing are defined once in `src/styles.css`. In dark mode the navy tile gets a 2px `#3A5A8C` outline. Do not stretch, recolour, rotate or add effects to the mark.

## What's next

A mobile app, partnerships with banks, more languages, and a review of the wording with people who have been through a scam.
