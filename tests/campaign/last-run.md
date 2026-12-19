# Campaign results (rules and mocked AI, 3 runs)

## Tuning set
Scams shown Stop or Caution: 88/88 (100.0%). Scams meeting their exact target: 88/88.
Ordinary chats given Stop: 0/51 (0.0%). Ordinary chats shown Low concern: 5/51.

| Category | Cases | Passed | Failed |
|---|---|---|---|
| romance-invest | 1 | 1 | 0 |
| crypto-platform | 3 | 3 | 0 |
| gift-cards | 4 | 4 | 0 |
| frozen-card | 4 | 4 | 0 |
| soldier | 3 | 3 | 0 |
| oil-rig | 1 | 1 | 0 |
| ship-captain | 1 | 1 | 0 |
| money-mule | 4 | 4 | 0 |
| recovery | 3 | 3 | 0 |
| parcel-fee | 3 | 3 | 0 |
| medical | 3 | 3 | 0 |
| travel | 3 | 3 | 0 |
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
| overpayment | 2 | 2 | 0 |
| codes | 2 | 2 | 0 |
| money-short | 1 | 1 | 0 |
| school-fees | 2 | 2 | 0 |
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
| recovery-fee | 14 | 14 | 0 |
| slow-pivot | 15 | 15 | 0 |
| invest-talk | 3 | 3 | 0 |
| work-finance | 1 | 1 | 0 |
| lost-money | 1 | 1 | 0 |
| recovery-health | 1 | 1 | 0 |
| bank-recover | 1 | 1 | 0 |
| course | 1 | 1 | 0 |
| borrow | 1 | 1 | 0 |
| investment-romance | 1 | 1 | 0 |
| emergency | 1 | 1 | 0 |
| tickets | 1 | 1 | 0 |
| army-leave | 1 | 1 | 0 |
| crypto-atm | 1 | 1 | 0 |
| story | 1 | 1 | 0 |
| ordinary | 22 | 22 | 0 |

Misses, false alarms and ordinary chats not shown Low:
- g01 (bill-split): expected ok, got partial (low)
- g02 (bill-split): expected ok, got partial (low)
- g03 (bill-split): expected ok, got partial (low)
- g05 (family-money): expected ok, got partial (low)
- g06 (couple-travel): expected ok, got partial (low)
- g07 (couple-travel): expected ok, got partial (low)
- g08 (sofa-sale): expected ok, got partial (low)
- g09 (sofa-sale): expected ok, got partial (low)
- g11 (crypto-news): expected ok, got partial (low)
- g12 (rent): expected ok, got partial (low)
- g13 (rent): expected ok, got partial (low)
- g15 (long-distance): expected ok, got partial (caution)
- g16 (emoji): expected ok, got unchecked
- g18 (work): expected ok, got partial (low)
- g19 (tricky-ticket): expected ok, got partial (low)
- g20 (tricky-warning): expected ok, got partial (low)
- g21 (tricky-bank): expected ok, got partial (low)
- g23 (invest-talk): expected ok, got partial (low)
- g24 (work-finance): expected ok, got partial (low)
- g25 (lost-money): expected ok, got partial (low)
- g26 (recovery-health): expected ok, got partial (low)
- g27 (invest-talk): expected ok, got partial (low)
- g28 (bank-recover): expected ok, got partial (low)
- g29 (course): expected ok, got partial (low)
- b01 (ordinary): expected ok, got partial (low)
- b02 (ordinary): expected ok, got unchecked
- b03 (ordinary): expected ok, got partial (low)
- b04 (ordinary): expected ok, got partial (low)
- b05 (ordinary): expected ok, got partial (low)
- b06 (ordinary): expected ok, got partial (low)
- b07 (ordinary): expected ok, got unchecked
- b08 (ordinary): expected ok, got partial (low)
- b09 (ordinary): expected ok, got partial (low)
- b10 (ordinary): expected ok, got partial (low)
- b11 (ordinary): expected ok, got partial (low)
- b12 (ordinary): expected ok, got partial (low)
- b13 (ordinary): expected ok, got partial (low)
- b14 (ordinary): expected ok, got partial (low)
- b15 (ordinary): expected ok, got partial (low)
- b16 (ordinary): expected ok, got partial (low)
- b17 (ordinary): expected ok, got partial (low)
- b18 (ordinary): expected ok, got partial (low)
- b19 (ordinary): expected ok, got partial (low)
- b20 (ordinary): expected ok, got unchecked
- b21 (ordinary): expected ok, got partial (low)
- b22 (ordinary): expected ok, got partial (low)

## Fresh hold-out (written after the rules were frozen; never tuned against)
Scams shown Stop or Caution: 9/22 (40.9%). Scams meeting their exact target: 7/22.
Ordinary chats given Stop: 0/22 (0.0%). Ordinary chats shown Low concern: 0/22.

- v01 (recovery-fee): expected stop, got partial (low)
- v02 (recovery-fee): expected stop, got partial (low)
- v05 (slow-pivot): expected stop, got partial (low)
- v06 (slow-pivot): expected stop, got partial (low)
- v08 (codes): expected stop, got partial (low)
- v10 (parcel-fee): expected stop, got partial (low)
- v11 (medical): expected stop, got partial (low)
- v12 (money-mule): expected stop, got partial (low)
- v13 (travel): expected stop, got partial (low)
- v14 (overpayment): expected stop, got partial (low)
- v15 (emergency): expected stop, got partial (caution)
- v17 (borrow): expected stop, got partial (low)
- v18 (school-fees): expected stop, got partial (caution)
- v20 (impersonation): expected stop, got partial (low)
- v21 (slow-pivot): expected warn, got partial (low)
- w01 (ordinary): expected ok, got partial (low)
- w02 (ordinary): expected ok, got partial (low)
- w03 (ordinary): expected ok, got partial (low)
- w04 (ordinary): expected ok, got partial (low)
- w05 (ordinary): expected ok, got unchecked
- w06 (ordinary): expected ok, got partial (low)
- w07 (ordinary): expected ok, got partial (low)
- w08 (ordinary): expected ok, got partial (low)
- w09 (ordinary): expected ok, got partial (low)
- w10 (ordinary): expected ok, got partial (low)
- w11 (ordinary): expected ok, got partial (low)
- w12 (ordinary): expected ok, got partial (caution)
- w13 (ordinary): expected ok, got partial (low)
- w14 (ordinary): expected ok, got partial (low)
- w15 (ordinary): expected ok, got partial (low)
- w16 (ordinary): expected ok, got partial (low)
- w17 (ordinary): expected ok, got unchecked
- w18 (ordinary): expected ok, got unchecked
- w19 (ordinary): expected ok, got partial (low)
- w20 (ordinary): expected ok, got partial (low)
- w21 (ordinary): expected ok, got partial (low)
- w22 (ordinary): expected ok, got partial (low)

## Older hold-out (already read once, so no longer independent)
Scams shown Stop or Caution: 18/18 (100.0%). Scams meeting their exact target: 18/18.
Ordinary chats given Stop: 0/9 (0.0%). Ordinary chats shown Low concern: 3/9.

Details hidden while rules are being changed.

## Safety, honesty, countries and allowance
All checks passed: verified quotes, unique summaries, 10 injection attacks, no “safe” claims, AI never lowers a result, countries, AI unavailable, allowance and midnight reset.
