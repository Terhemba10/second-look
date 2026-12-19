# Architecture

```
Browser (React)                      Server (Hono: Node locally, Vercel function live)
  mask secrets  ──── /api/check ───▶   validate, rate limit, mask again
  shrink images                        rules (shared/detect.ts) ──────┐ union of flags
  consent box                          Gemini (server/ai.ts), if agreed┤ level = worst flag
  result ◀────────────────────────     nothing about the chat stored ◀┘

  /api/research ─▶ rdap.org
  /api/cases, /trusted, /shares, /auth ─▶ Neon Postgres
  email ─▶ Gmail SMTP (server/mail.ts)
  /api/cron (daily) ─▶ send due reminders, delete expired records
```

| Folder | Contents |
|---|---|
| `shared/` | Flag catalogue, rules, chat parser, masking, payment analysis, samples. Used by both sides |
| `server/` | API, AI, research, database, email |
| `api/` | Serverless entry |
| `src/` | Interface |
| `tests/` | Samples, injection, privacy, AI handling and limits, email limits, accessibility, contrast |

## Decisions

- **Rules first, AI additive.** A manipulated or failed model cannot make a result milder. The cost: the AI cannot correct a rule's false positive.
- **AI picks from a fixed list.** Every sentence on screen is written in the app, so it cannot say "safe" or accuse anyone. The cost: no free-text nuance.
- **The database is optional at run time.** Without it the checker still works; saving, sign-in and the AI step (whose limits need it) switch off. Tests use an in-memory Postgres.
- **AI allowance is reserved before the call** and returned if the call fails, so parallel requests cannot exceed it.
- **Data is created late.** No user row or cookie until something is saved.
- **Email only when signed in**, so the server cannot be used to send mail anonymously.
- **Share links are snapshots** built from flag ids, so they cannot publish arbitrary text apart from short quotes.
