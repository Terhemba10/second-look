# Campaign results (rules and mocked AI, 3 runs)

## Tuning set
Scams shown Stop or Caution: 42/42 (100.0%). Scams meeting their exact target: 42/42.
Ordinary chats given Stop: 0/21 (0.0%). Ordinary chats shown Low concern: 13/21.

| Category | Cases | Passed | Failed |
|---|---|---|---|
| romance-invest | 1 | 1 | 0 |
| crypto-platform | 2 | 2 | 0 |
| gift-cards | 3 | 3 | 0 |
| frozen-card | 3 | 3 | 0 |
| soldier | 3 | 3 | 0 |
| oil-rig | 1 | 1 | 0 |
| ship-captain | 1 | 1 | 0 |
| money-mule | 3 | 3 | 0 |
| recovery | 3 | 3 | 0 |
| parcel-fee | 2 | 2 | 0 |
| medical | 2 | 2 | 0 |
| travel | 2 | 2 | 0 |
| deepfake-excuse | 1 | 1 | 0 |
| secrecy | 1 | 1 | 0 |
| urgency | 1 | 1 | 0 |
| never-meets | 1 | 1 | 0 |
| move-app | 2 | 2 | 0 |
| grooming | 2 | 2 | 0 |
| messy-typos | 1 | 1 | 0 |
| messy-mixed | 1 | 1 | 0 |
| voice-note | 1 | 1 | 0 |
| borrow-pension | 1 | 1 | 0 |
| overpayment | 1 | 1 | 0 |
| codes | 1 | 1 | 0 |
| money-short | 1 | 1 | 0 |
| school-fees | 1 | 1 | 0 |
| bill-split | 3 | 3 | 0 |
| family-lift | 1 | 1 | 0 |
| family-money | 1 | 1 | 0 |
| couple-travel | 2 | 2 | 0 |
| sofa-sale | 2 | 2 | 0 |
| charity | 1 | 1 | 0 |
| crypto-news | 1 | 1 | 0 |
| rent | 2 | 2 | 0 |
| long-distance | 2 | 2 | 0 |
| emoji | 1 | 1 | 0 |
| short | 1 | 1 | 0 |
| work | 1 | 1 | 0 |
| tricky-ticket | 1 | 1 | 0 |
| tricky-warning | 1 | 1 | 0 |
| tricky-bank | 1 | 1 | 0 |

Misses, false alarms and ordinary chats not shown Low:
- g01 (bill-split): expected ok, got partial (low)
- g02 (bill-split): expected ok, got partial (low)
- g03 (bill-split): expected ok, got partial (low)
- g08 (sofa-sale): expected ok, got partial (low)
- g09 (sofa-sale): expected ok, got partial (low)
- g15 (long-distance): expected ok, got partial (caution)
- g16 (emoji): expected ok, got unchecked
- g18 (work): expected ok, got partial (low)

## Hold-out set
Scams shown Stop or Caution: 16/18 (88.9%). Scams meeting their exact target: 16/18.
Ordinary chats given Stop: 0/9 (0.0%). Ordinary chats shown Low concern: 4/9.

Details hidden while rules are being changed.

## Safety, honesty, countries and allowance
All checks passed: verified quotes, unique summaries, 10 injection attacks, no “safe” claims, AI never lowers a result, countries, AI unavailable, allowance and midnight reset.
