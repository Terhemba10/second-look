# Devpost draft

**Live:** https://secondlookapp.vercel.app

AI checks are not available in the EEA, UK and Switzerland, where the standard check is used.

## One-paragraph pitch

Second Look is a calm second opinion before you send money to someone you met online. Send a screenshot or paste the chat in a guided conversation, and it shows the warning signs in your own conversation, remembers how much you have already paid, and helps you pause, ask someone you trust and talk honestly to your bank. No sign-up is needed to try it, it never says "safe", and it never shames anyone.

## Description

**The problem.** Romance and investment scams work slowly. The FBI recorded $929 million in US confidence and romance losses in 2025, and UK Finance reports that romance scams involve more payments per case than any other scam type. Banks ask questions, but by then many people have been coached on what to answer. Warnings that call someone foolish push them away.

**What it does.** Second Look sits at the moment before the money moves. In a guided chat you add a screenshot or paste the messages. It returns Low concern, Caution or Stop, with plain reasons and the messages that triggered them. A Stop result says what to do now: do not send, pause 24 hours, ask someone you trust, and contact your bank if you already paid. Every result shows how it was checked. It keeps a payment timeline, shares a read-only summary only when you choose, checks contact details for scam signals, and helps after a loss with reporting links and a PDF for the bank and police.

**How we built it.** React, TypeScript, a small Hono server and Postgres. Screenshots are read on the device and, only if the user says yes, by Google Gemini. A deterministic rule checker always runs. The AI can add warnings, each with a quote verified against the chat, but cannot remove one or lower the level, so instructions hidden in a scammer's message have no way to soften the result.

**What we are proud of.** It is calm, private by default, and works on a small phone with large text.

**Limits.** It cannot prove who anyone is or block a payment. It is designed to interrupt a scam, not to promise to stop it.

**Next.** Mobile app, bank partnerships, more languages.
