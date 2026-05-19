# Security Notes

Tracks security hardening decisions made on the `fix/security-hardening` branch.

## C1 — `.env` removed from git tracking

- `.env` was committed in the repository and has been removed from tracking via `git rm --cached .env`.
- `.gitignore` updated to ignore `.env` and `.env.*` while keeping `.env.example` tracked.
- A sanitized `.env.example` file documents the required variables.

### Rotation status

The three variables stored in `.env` are all **public** Vite variables (prefix `VITE_`), which are bundled into the client JavaScript at build time and are therefore not secret:

- `VITE_SUPABASE_PROJECT_ID` — public project identifier
- `VITE_SUPABASE_URL` — public Supabase URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase anonymous/publishable key (intended for browser use, scoped by RLS)

No rotation is strictly required, but tracking `.env` is poor hygiene because:

1. It hides which env vars are needed (no `.env.example`).
2. It encourages future contributors to commit additional, possibly sensitive, values.
3. Per-developer or per-env overrides leak into the repo history.

If any non-`VITE_` server-side secret (service role key, API keys, etc.) is ever placed in a local `.env`, it MUST be rotated before being placed in the file, since git history is now exposed.

---

## C5 + C8 — npm vulnerabilities

(Populated below after running `npm audit`.)

---

## C7 — CORS allowlist for edge functions

(Populated below after refactor.)
