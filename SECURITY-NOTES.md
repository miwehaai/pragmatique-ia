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

### Before

`npm audit` reported **19 vulnerabilities** before any action:

| Severity | Count |
| --- | --- |
| critical | 1 |
| high | 9 |
| moderate | 9 |
| low | 0 |
| **total** | **19** |

Critical/high packages included: `jspdf` (PDF injection → JS execution), `@remix-run/router` / `react-router` / `react-router-dom` (XSS via open redirect), `flatted`, `glob`, `lodash`, `minimatch`, `picomatch`, `rollup`.

### Action taken

```
npm audit fix --legacy-peer-deps
```

`--legacy-peer-deps` was required because of a peer-dependency conflict between `react@19` and `react-leaflet@^5.0.0` (which declares `react@^19.0.0` but resolves through transitive deps). No `--force` was used.

`jspdf` was already pulled in at `4.2.1` (latest, not vulnerable) by the fix — no explicit `npm install jspdf@latest` was needed.

### After

| Severity | Count |
| --- | --- |
| critical | 0 |
| high | 0 |
| moderate | 2 |
| low | 0 |
| **total** | **2** |

Net reduction: **19 → 2** (89% reduction; eliminated 1 critical and 9 high).

### Remaining vulnerabilities (require breaking changes)

Both remaining moderate vulns are in the **build toolchain only** (not shipped to clients):

1. **`esbuild` ≤ 0.24.2** — *moderate* — [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) — the dev server can be queried cross-origin. Only affects local development.
2. **`vite` ≤ 6.4.1** — *moderate* — pulls in the vulnerable `esbuild`.

Fix requires `npm audit fix --force`, which installs `vite@8.x` — a **breaking major upgrade** affecting the build config (rollup options, plugin API). Deferred to a separate PR because:
- Both issues only exploit the dev server (not production bundles).
- Vite 6 → 8 is a deliberate migration, not a security-hardening drive-by.

### Build verification

`npm run build` runs successfully after the fix.

---

## C7 — CORS allowlist for edge functions

(Populated below after refactor.)
