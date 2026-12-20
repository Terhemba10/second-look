# Test campaign

All chats and pictures are fictional. It does not show the app is perfect. It shows what was measured.

## Current counts (version 4a8bbc4)

- Automated tests: 201 passed (13 files)
- Screen, reliability and accessibility checks: 162/162
- Drawn screenshot pictures: 175 (169 chats)
- Fictional chats: 276
- Set 1 (used to write the rules): 139
- Set 2 (hold-out, already read): 27
- Set 3 (written later and used to find gaps): 44
- Set 4 (written after the met-online rule; the rules were adjusted once after its first run): 66
- Set 4 scams missed by the rules alone, all shown as Partial check and none as Low concern: 13 of 34

The one adjustment after set 4's first run widened the Low concern cap. It turned three Low concern results into Partial check and did not change which scams were flagged. No set here is unseen any more.

Device reading of all 175 pictures on this branch: 103/108 scams at Stop or Caution, 1/61 ordinary chats at Stop. The reader on main scores the same on the same pictures. These chats are sets 1 and 2, so none of them is new to the rules.

## Update: branch `next-fixes`

This section is newer than the rest of the page. Three identical passes of tests (159), rules campaign, device screenshot reading, scoring and screen checks (162/162).

| Set | Scams Stop or Caution | Ordinary given Stop |
|---|---|---|
| Set 1 (used to write the rules) | 88/88 | 0/51 |
| Set 2 (hold-out, already read) | 18/18 | 0/9 |
| Set 3, rules alone, first run | 9/22 (40.9%) | 0/22 |
| Set 3, with the AI (real calls) | 22/22 | 0/8 sampled |
| Drawn screenshots, read on the device | 59/62 | 0/31 |

The set 3 rules-only figure is far below the 95% target. All sets were written by the author of the rules. Details: `tests/campaign/last-run.md`, `last-fresh-ai.md`, `last-reliability.md` and `docs/NEXT.md`.

## Result in short

| | Tuning (70%) | Hold-out (30%) |
|---|---|---|
| Scams shown Stop or Caution, rules only (target 95%) | 42/42 (100%) | **16/18 (88.9%), below target** |
| Ordinary chats given Stop (limit 5%) | 0/21 | 0/9 |
| Ordinary chats shown Low concern | 13/21 | 4/9 |

I wrote both sets myself, so the hold-out set is not truly independent. Real chats will do worse.
Rules were not changed using hold-out results. Category tables: [tests/campaign/last-run.md](../tests/campaign/last-run.md).

## Misses

Both are hold-out scams missed by the rules. The real AI, asked afterwards, showed **Stop** for both.
With the AI off (UK, EEA, Switzerland, no consent, or AI unavailable) they are still missed.

- **h09, recovery fee. Shown Partial check (low so far).** "Our agency recovers lost savings. A small administration fee of $199 starts your case today." The rules do not recognise this wording.
- **h17, slow investment grooming. Shown Low concern.** "how's your garden coming along?" / "I've been investing together with my cousin, very calm and steady" / "we could open an account for you too, just a small start". No money word or platform word for the rules to catch.

## False alarms

No ordinary chat was given Stop. These were not shown plain Low concern:

- g15, long distance couple: Caution, for affection early in a chat.
- g16 and k08, very short or emoji only: Not checked yet (too little to read).
- g01, g02, g03, g08, g09, g18, k01, k02, k04, k09: Partial check, "low so far". They mention money, so the rules say they are not sure.

## Fixed during the campaign

First run, tuning: 40/42 scams, 36/42 at the exact level, 2/21 ordinary given Stop. Fixed: wording for a
savings box with a customs fee, money passed through your account, arrest threats, typed-in-a-hurry gift
card requests, "sent too much by mistake", requests to read out a code; and two false Stops (a news story
about crypto, a blocked card already sorted out). Also fixed: the on-device reader now labels who sent each
message when both sides show; two text-size buttons failed the accessibility scan; helplines now follow the
visitor's country.

## Screenshots

99 drawn pictures (93 chats): WhatsApp light and dark, Messenger, Instagram, Telegram, iMessage, SMS;
compressed, cropped, keyboard open, blurry, low light, name blacked out, three long chats.

- Read on the device: 93.8% of words. Telegram is weakest (66.5%); two tuning pictures came out as Not checked yet (s12, s40).
- Sender: labelled only when both sides show. On those chats 53% of messages labelled correctly, none wrongly. Times are not kept.
- Read by Gemini: 100% of words, 98% sender right, none wrong, times read on every message.
- All tables: [last-screenshots.md](../tests/campaign/last-screenshots.md), [last-gemini.md](../tests/campaign/last-gemini.md), six examples in [last-six.md](../tests/campaign/last-six.md).
- No real screenshot was in `test-fixtures-private/`, so none was tested.

## Real and mocked

- **Real Gemini:** about 55 requests (limit 60): screenshots and pasted text, the two misses, attacks inside pictures, two screen runs. No rate-limit error was seen.
- **Mocked:** the whole rules campaign (three runs), AI errors, missing key, allowance, global cap, midnight reset, and countries.

## Safety and reliability

- Passed: quotes checked against the chat, different summaries for different chats, 10 attacks in text, no "safe" claims, AI never lowers a result.
- Attacks inside pictures with the real AI: two pictures gave Stop; for the third the AI could not be reached and it showed Not checked yet. None was cleared. [Record](../tests/campaign/last-injection.md).
- Screens at 360 and 1280, light and dark: 162/162 (text 18px, buttons 48px, no sideways scroll, automated accessibility scan, odd files, double tap, offline, back, refresh).
- Speed, device reading on a simulated slow phone (4x slower processor, slow 4G): 3 to 6 seconds (target 45).
- Speed, with Gemini: middle 3.1s, slowest 19.7s on this computer's connection. **Not measured on a slowed connection**, so the 20 second target is not proven.
- Dependency audit: 0 known problems. No key or database address found in the built files.

## Still not fixed, most serious first

1. Rules alone miss some scams, and h17 is shown as Low concern. People in the UK, EEA and Switzerland only have the rules.
2. The AI often did not answer: 9 of 37 checks in the scoring run fell back to the rules. The reason was not recorded. The screen says when this happens.
3. Hard pictures can be unreadable on the device.
4. Sender labels on the device are missing for about half the messages.
5. Many ordinary chats that mention money show Partial check instead of Low concern.
6. Tested in a headless desktop browser only: no real phone, real keyboard or screen reader.

## Please check yourself

- Report Fraud 0300 123 2040 and reportfraud.ftc.gov (the sites could not be read automatically), and the other helpline numbers, against [SOURCES.md](SOURCES.md).
- The police and banking figures quoted in the app.
- Google's Gemini API terms.
- Vercel Hobby terms (non-commercial use) and the Gmail sending limit.

## Run it again

```powershell
npm run campaign
```

```powershell
npm run build; npm run campaign:shots; npm run campaign:ocr; npm run campaign:score; npm run campaign:ui
```

Add `-- --real 40` to `campaign:score` to use real Gemini calls. The browser steps need Microsoft Edge, or set `BROWSER`.
