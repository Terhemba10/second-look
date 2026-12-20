# Where things stand

**Live** (<https://secondlookapp.vercel.app>): commit ed573e0, promoted 2026-12-20 after approval; live checks passed with no AI calls.
Rollback point: deployment `secondlookapp-26yshocgw` (commit 2ccce5f). The classifier is not shipped.
201 automated tests and 162/162 screen checks pass.

## Since 29655b4

- The timeline is dated by day and keeps up to 7 steps, with every money request.
- AI lines the device did not read are set aside; the summary and "why this matters" texts are our own.

## Open items

- **Demo video predates ed573e0.** It shows AI wording the app no longer shows. Re-record, or say which build it shows.
- **Music licences not verified** (rain track and piano sting). Check before publishing, or use the no-music file.
- A screenshot the device read badly now loses AI lines from the check. Watch for this on real phones.
- The new "AI read these lines" and "Read by the AI" panels have no browser screen check.
- False Stop on one one-sided ordinary screenshot (g24): two bubbles are joined. Do not tune without approval.
- No LICENSE file.

## Shipped in 29655b4

1. **One rule for "met online and asked for something".** When the answers or the chat show an online meeting and no meeting in person, any request for money or a way to it is at least Caution, with their words quoted. It is Stop with secrecy, hurry, an app or site, or an unusual way to pay. The older named-scam rules stay: removing five of them lost Stop results on 23 chats.
2. **False alarms.** Secrecy and hurry count only around money, an online relationship or being cut off. A surprise party, a relative home from deployment, a family sign-off and paying on collection no longer warn. "Met in person" with nothing asked can now be Low concern.
3. **Safety cap.** Not met and too short or unclear stays a Partial check. Cash apps, "3k" and reading something back now also block Low concern.
4. **Screenshots.** A second, grey reading fixes pictures that came back empty (Telegram, some dark ones). When a picture still cannot be read: a plain message with "Try another screenshot" and "Paste the chat text".

## Numbers (rules only)

| Set | Scams Stop or Caution | Ordinary at Stop | Independent? |
|---|---|---|---|
| Set 1 (used to write the rules) | 88/88 | 0/51 | no |
| Set 2 (hold-out) | 18/18 | 0/9 | no, already read |
| Set 3 (written later, used to find gaps) | 9/22 | 0/22 | no |
| **Set 4, answers filled in** | **21/34 (61.8%)** | 0/32, Caution 0/32 | no longer: written after the met-online rule, rules adjusted once after its first run; same author |
| Drawn screenshots | 62/62 | 0/31 | no |

Set 4 details: `tests/campaign/last-third.md`. Its ordinary chats ask for little, so its false-alarm figure is kinder than real life.

## Open

- **The 95% target is missed, and this is live.** Rules alone flag 21/34 (61.8%) of set 4 and 9/22 of set 3. It matters most in the UK, the EU and Switzerland, where the AI is not offered.
- **Classifier option, off** (`tests/campaign/last-classifier.md`): rules or classifier flags 28/34 (82.4%), 0/32 ordinary, 6 KB gzipped. Needs approval, and real chats, before shipping.
- A bigger option is an in-browser sentence model (tens of MB). It needs a download approved first and has not been measured.
- **To check by hand:** the sign-in code arrives and signs in; deleting a signed-in account; the AI button through consent on a day with checks left; a real screenshot on a real phone (`test-fixtures-private/` was empty).
- The cause of the older AI non-answers is still not proven.
- Real Gemini calls in the test campaign: about 61, one over the cap of 60. None in the last two rounds.
