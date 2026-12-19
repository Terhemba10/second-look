# Next task: what is done and what is open

Branch `next-fixes`, preview only. The live site is unchanged (commit 52a09a3).

## Done

- **a.** A chat that mentions money, an account, a fee, pressure and so on is never "Low concern" when only the rules looked: it is a Partial check with the reason. The same for a screenshot the device read badly.
- **b.** "Ask the AI for a second look (X of 3 left)" with consent in place; where it cannot be offered, the reason is shown.
- **c.** "What you told me about them": the details, things worth asking about, what cannot be checked, and links the user opens. The server-side website lookup was removed, so their details are sent to no outside service.
- **d.** Quotes first. Answers are listed under "From the answers you gave", and a rating that rests on them says so.
- **e.** Recovery-fee and slow investment rules, with fictional chats in the tuning set. See the limit below.
- **g.** Version and commit on every screen.
- **i.** The broken summary sentence, with a grammar test.
- **j.** The input bar no longer covers the end of a page or anything tabbed to.
- **f.** Retries, a fallback model, one JSON repair and a recorded reason for every failed try. 30 of 30 real checks answered.
- **h.** One preview address: <https://secondlookapp-next.vercel.app> (re-pointed after each preview deploy).

## Open

- **The rules alone do not generalise (e).** On 22 unseen fictional scams they flagged 9 (40.9%), far under the 95% target. An earlier unseen set scored 14 of 24 (58.3%) and was then used for tuning. No unseen scam in the final set was shown Low concern. With the AI, all 22 were flagged.
  - This matters most in the UK, the EU and Switzerland, where the AI is not offered.
  - More keyword rules will not close the gap. Options: a small classifier that runs in the browser, or a paid AI plan that may be offered in those countries (not free, so not done).
- **The cause of the earlier AI non-answers is not proven (f).** It could not be reproduced, and the old code recorded no reason. New failures are logged as `ai-attempt` lines, which Vercel Hobby keeps only briefly.
- **Ordinary chats are rarely "Low concern" without the AI.** Money words cap them at Partial check, as intended, and very short chats are too little to judge.
- **The unseen sets were written by the same author as the rules**, so they are not independent evidence.
- **Not tested with a real screenshot:** `test-fixtures-private/` was empty.
