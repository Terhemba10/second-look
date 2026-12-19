# Where things stand

**Live** (<https://secondlookapp.vercel.app>): commit 20ae5cb, the same as `main` apart from report files.
**Preview** (<https://secondlookapp-next.vercel.app>, Vercel sign-in needed): branch `met-online`, waiting for approval.

## Done on `met-online`

1. **One rule for "met online and asked for something".** When the answers or the chat show an online meeting and no meeting in person, any request for money or a way to it is at least Caution, with their words quoted. It is Stop with secrecy, hurry, an app or site, or an unusual way to pay. The older named-scam rules stay: removing five of them lost Stop results on 23 chats.
2. **False alarms.** Secrecy and hurry count only around money, an online relationship or being cut off. A surprise party, a relative home from deployment, a family sign-off and paying on collection no longer warn. "Met in person" with nothing asked can now be Low concern.
3. **Safety cap.** Not met and too short or unclear stays a Partial check. Cash apps, "3k" and reading something back now also block Low concern.
4. **Screenshots.** A second, grey reading fixes pictures that came back empty (Telegram, some dark ones). When a picture still cannot be read: a plain message with "Try another screenshot" and "Paste the chat text".

## Numbers (rules only)

| Set | Scams Stop or Caution | Ordinary at Stop | Independent? |
|---|---|---|---|
| Tuning | 88/88 | 0/51 | no, rules were written on it |
| First hold-out | 18/18 | 0/9 | no, read before |
| Second set (old "fresh") | 9/22 | 0/22 | no longer: w16 and w19 were re-checked by name |
| **Third set, answers filled in** | **21/34 (61.8%)** | 0/32, Caution 0/32 | written after the rules froze, by the same author |
| Drawn screenshots | 62/62 | 0/31 | no |

Third-set details: `tests/campaign/last-third.md`. Its ordinary chats ask for little, so its false-alarm figure is kinder than real life.

## Open

- **The 95% target is missed.** The general rule added no catches on the tuning set, and unseen scams still slip through when the wording asks in a way it does not recognise.
- **Classifier option, not shipped** (`tests/campaign/last-classifier.md`): rules or classifier flags 28/34 (82.4%) of the third set with 0/32 ordinary, 6 KB gzipped. Still under 95%, and trained on 210 chats by one author. Needs approval, and real chats, before shipping.
- A bigger option is an in-browser sentence model (tens of MB). It needs a download approved first and has not been measured.
- The cause of the older AI non-answers is still not proven.
- Not tested with a real screenshot: `test-fixtures-private/` was empty.
- Classifier and screenshot timings come from a throttled desktop browser, not a real phone.
