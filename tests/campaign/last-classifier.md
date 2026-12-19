# Classifier option (NOT shipped)

Logistic regression on hashed words and word pairs, 4096 weights. Trained on 210 older fictional chats
(tuning and both earlier hold-outs), scored once on the third set. Threshold set on the training chats only.

| Third set | Scams flagged | Ordinary chats flagged |
|---|---|---|
| Rules alone | 21/34 (61.8%) | 0/32 |
| Classifier alone | 20/34 (58.8%) | 0/32 |
| Rules or classifier | 28/34 (82.4%) | 0/32 |

- Cross-validation on the training chats: 51.6% of scams at about 5% of ordinary chats flagged.
- Model size: 18.5 KB, 6.3 KB gzipped. No library needed.
- Low-end phone profile (processor 6x slower, 400 kbit/s, 300 ms delay, nothing cached): load 474 ms;
  one chat takes 0.2 ms (middle), 12.1 ms (slowest).
- Measured in a desktop browser with throttling, not on a real phone.
- All chats, training and test, were written by the same author. Real chats will differ more, so expect worse.
