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

### Before

All **44 edge functions** (excluding `_shared/`) declared the wildcard
`Access-Control-Allow-Origin: '*'`. With CORS wildcarded, any website a
logged-in user happens to visit can issue cross-origin requests to these
functions and read the response in the browser. Since most of these functions
forward the user's Supabase JWT, a malicious page could exfiltrate or
manipulate data using the victim's session.

### Helper

New shared module: `supabase/functions/_shared/cors.ts`.

- `buildCorsHeaders(req)` — reads `SITE_URL` env var (comma-separated for
  multi-domain), prepends localhost dev origins (`3000`, `5173`, `8080`),
  and echoes back the request's `Origin` only if it matches the allowlist.
  Always sets `Vary: Origin`.
- `publicWebhookCorsHeaders` — explicit wildcard constant for endpoints that
  third-party providers (Twilio, Stripe, hCaptcha provider callbacks) must
  call directly. Authentication on these endpoints must come from signature
  verification, never from CORS.

### Refactor — 43 functions (allowlist)

The wildcard `corsHeaders` constant was removed from each function and
replaced with a per-request call inside the handler:

```ts
import { buildCorsHeaders } from "../_shared/cors.ts";

serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  // ...
});
```

Files refactored:

```
admin-export-database, agent-chat-pro, agent-health-check, ai-agent-designer,
ai-chat, ai-team-designer, artifact-review, auto-assign-sub-agents,
check-login-attempt, client-web-analyzer, context-discovery, copilot-chat,
create-client-team-member, create-client-user, create-client-user-with-credentials,
create-partner-user-with-credentials, create-session-token, crewai-api,
crewai-proxy, crewai-sandbox, crewai-sync-config, crewai-test-connection,
crewai-validate-key, elevenlabs-scribe-token, generate-agent-tasks,
generate-sub-agents, integration-bridge, notify-missing-invoice, ollama-proxy,
ovh-server-control, process-signature, renew-api-keys, sandbox-test,
send-document, send-invoice-reminder, send-lead-notification,
send-notification-email, send-partner-notification, send-signature-request,
send-sms-otp, sync-external-charges, tools-gateway, verify-sms-otp
```

### Refactor — 1 function (wildcard kept, documented)

- **`whatsapp-webhook`** — receives webhook callbacks from Twilio (the
  `Form-Data` body and `From` header in the code confirm Twilio is the
  caller). Twilio cannot send a custom `Origin` header that we control, so
  an allowlist would block legitimate calls. Authentication here MUST be
  done by verifying the Twilio request signature (`X-Twilio-Signature`).
  This function now imports `publicWebhookCorsHeaders as corsHeaders` from
  the shared helper, so the wildcard exception is explicit and centralised.

### Functions called by hCaptcha-protected forms (NOT exceptions)

`send-lead-notification` and `send-partner-notification` verify hCaptcha
tokens — but they're called **from our own front-end**, not by hCaptcha as
a third party. They use the standard allowlist.

### Deployment requirement

The Supabase project MUST set the `SITE_URL` env var (in the dashboard
under Edge Functions → Secrets) to the production front-end origin, e.g.
`SITE_URL=https://pragmatique.ai` (multiple comma-separated values are
accepted: `https://pragmatique.ai,https://www.pragmatique.ai`).

Without `SITE_URL`, only the localhost dev origins are accepted, which
will break production calls.

### Regression risk

- If a deployed front-end uses an origin not present in `SITE_URL`, browser
  fetches will be blocked. Mitigation: configure `SITE_URL` before deploying
  the new functions.
- Server-to-server calls (curl, `supabase.functions.invoke` from Node
  scripts) don't send an `Origin` header and aren't affected by CORS.
- Edge functions are Deno code — `npm run build` does not type-check them.
  Manual smoke test of one function per category (admin, public, webhook)
  recommended after deploy.

---

## C2 — Edge function `verify_jwt` audit

Audit found **34 of 45** edge functions declared `verify_jwt = false` in
`supabase/config.toml`, bypassing Supabase's JWT validation. Each was
classified by reviewing the function body and frontend invocation site.

### Legitimate public (kept `verify_jwt = false`, 11 functions)

| Function | Reason public |
| --- | --- |
| `send-lead-notification` | Public contact form (hCaptcha-protected) |
| `send-partner-notification` | Public partner form (hCaptcha-protected) |
| `ai-chat` | Public chatbot — IP rate-limit + zod input validation |
| `check-login-attempt` | Pre-login (no JWT possible yet) |
| `send-sms-otp` | Pre-auth OTP send (called with signature/login flow token) |
| `verify-sms-otp` | Pre-auth OTP verify |
| `create-session-token` | Auth flow bootstrap |
| `process-signature` | Public signature link, authenticated via signed token |
| `crewai-api` | External client API — `X-API-Key` header auth |
| `crewai-validate-key` | External API-key validation endpoint |
| `tools-gateway` | External client API — `X-API-Key` header auth |

For Twilio/Stripe-style external webhooks specifically:

- `whatsapp-webhook` is **default** (`verify_jwt = true` not declared in config; Twilio cannot send JWTs). It is listed here for visibility; **TODO**: confirm with the user whether this function is currently reachable from Twilio in production — if so, it MUST be moved to `verify_jwt = false` and gated by Twilio signature verification.

### Reactivated (`verify_jwt = true` via removal from config, 21 functions)

These were removed from `config.toml` entirely so the Supabase default
(`verify_jwt = true`) applies. Most do their own `auth.getUser(token) +
has_role` checks inside, but defence-in-depth recommends letting the
platform reject anonymous calls before the function code runs.

| Function | Frontend caller | Previous in-function auth |
| --- | --- | --- |
| `send-document` | admin | `has_role` check |
| `send-signature-request` | admin | `has_role` check |
| `send-notification-email` | admin | **none** — was wide open |
| `send-invoice-reminder` | admin | none |
| `notify-missing-invoice` | admin | **none** — was wide open |
| `create-client-user` | admin | `auth.getUser` |
| `create-client-user-with-credentials` | admin | `auth.getUser` |
| `create-partner-user-with-credentials` | admin | `auth.getUser` |
| `create-client-team-member` | client-admin | `auth.getUser` |
| `crewai-sync-config` | admin | `auth.getUser` |
| `crewai-sandbox` | admin | `auth.getUser` |
| `crewai-proxy` | admin | `auth.getUser` |
| `crewai-test-connection` | admin | `auth.getUser` |
| `ai-agent-designer` | admin | none |
| `ai-team-designer` | admin | none |
| `client-web-analyzer` | admin | none |
| `integration-bridge` | admin | none |
| `context-discovery` | admin | none |
| `ollama-proxy` | admin | none |
| `elevenlabs-scribe-token` | authenticated | none |
| `sandbox-test` | authenticated client | none |

### Ambiguous — kept `verify_jwt = false`, needs user confirmation (2)

- **`renew-api-keys`** — cron-style job. Frontend never invokes it (`grep
  -r 'renew-api-keys' src/` returns nothing). Could be called from
  Supabase Scheduled Functions / external scheduler / pg_cron — none of
  these typically forward a user JWT. **Action needed**: confirm
  invocation mechanism, then either keep public + add a shared-secret
  header check, or set `verify_jwt = true` and call via service role.

- **`ovh-server-control`** — admin frontend uses `/status`, `/start`,
  `/stop`, `/config`. Subroute `/check-idle` is annotated `for cron` in
  the function source. Enabling `verify_jwt = true` would break the
  cron path. **Action needed**: either split the function so `/check-idle`
  lives separately, or keep public and add a shared-secret header.

### Regression risk

Reactivating JWT on the 21 functions above could break callers that
invoke them without an `Authorization: Bearer <jwt>` header. All known
callers go through `supabase.functions.invoke(...)` which automatically
attaches the session JWT, so the risk is low — but worth smoke-testing
each admin flow after deploy.

---

## C3 — RLS `USING(true)` on critical tables (DRY-RUN MIGRATION)

Migration: `supabase/migrations/20260519225821_fix_rls_critical.sql`
**Not applied** to production. User must review and run manually.

Five policies created in `20260117185551` (commented "Admin full access
for now") used `USING (true)`, which despite the name allowed **any**
authenticated user — including client users — to read AND write these
tables:

| Table | Sensitive columns |
| --- | --- |
| `public.agents` | `instructions`, `tools_crewai`, `backstory_crewai`, `config_crewai` |
| `public.crews` | `config`, `ollama_endpoint`, `client_id` |
| `public.tasks` | `description`, `expected_output` |
| `public.crew_members` | crew/agent linkage |
| `public.executions` | `inputs`, `outputs`, `logs` (could contain PII / tool outputs) |

### Fix

For each table:

1. DROP the `Admin full access on <table>` policy.
2. CREATE `Admins manage <table>` — `FOR ALL` gated by
   `has_role(auth.uid(), 'admin'::app_role)`.
3. CREATE a non-admin `SELECT` policy scoped by ownership:
   - `agents` — `created_by = auth.uid() OR est_public = true`
   - `crews` — `client_id IN (SELECT current_user_client_ids())`
   - `tasks`, `crew_members`, `executions` — gated through parent crew.
4. For `executions` only: also allow non-admin `INSERT` for users whose
   `client_id` owns the parent crew (clients trigger their own crews).

Added helper `public.current_user_client_ids()` (SECURITY DEFINER, sets
`search_path = public`) to look up the caller's client membership via
`utilisateurs_client.user_id = auth.uid()`. Marked SECURITY DEFINER to
avoid RLS recursion when policies reference it.

### `has_role` reuse

`public.has_role(_user_id uuid, _role app_role)` is the existing
SECURITY DEFINER function from `20251228181743`. The new migration
**fails fast** at the top if it is missing, rather than installing
broken policies silently.

### Regression risk

- Existing admin flows continue to work (admins keep `FOR ALL`).
- Client-side reads/writes that previously relied on `USING(true)`
  (i.e. any client app that read crews/agents/tasks without going
  through their own client_id) will start returning empty result sets
  and need to be patched.
- `executions` realtime subscriptions: clients now only receive events
  for executions whose parent crew is in their `client_id`.

### SQL to review

See full file at `supabase/migrations/20260519225821_fix_rls_critical.sql`.
Manual verification queries are appended at the bottom of the migration.

---

## C4 — leads RLS (defensive re-assertion)

Audit reported "all authenticated users can read all leads". Source
review shows this was **already mitigated** by migration `20251228200318`
on 2025-12-28: SELECT/UPDATE/DELETE on `public.leads` are gated by
`has_role(auth.uid(), 'admin'::app_role)`. Only INSERT remains public
(`Anyone can insert leads` — intentional, used by the public contact form).

The C3 migration **re-asserts** the admin-only policies idempotently
(DROP IF EXISTS + CREATE) so the final state is unambiguous regardless
of any intermediate ad-hoc policies created on the production database.

---

## C6 — Hardcoded admin phone number

`supabase/functions/whatsapp-webhook/index.ts:56` previously listed the
Miweha.ai admin phone as a hardcoded array
`["0695048359", "+33695048359"]`. Any WhatsApp message from that number
was granted `role: "admin", source: "admin", isAdmin: true` —
short-circuiting the normal `utilisateurs_client` lookup.

### Fix

Read the list from `Deno.env.get("ADMIN_PHONE")` (comma-separated, to
keep the normalised + international variants the original code
supported). Fail-closed: if the env var is unset, no number is treated
as admin — so a misconfigured deploy cannot grant accidental admin via
some default.

### Secret to configure post-merge

In Supabase → Edge Functions → secrets:

```
ADMIN_PHONE=0695048359,+33695048359
```

If the admin phone needs to be rotated, update this secret only — no
code change or redeploy required.


---

## Tech debt — `react-leaflet` peer dependency conflict

`react-leaflet@5.0.0` declares `react@^19.0.0` as a peer dependency, but
the project is pinned to `react@18.3.1`. `npm install` without
`--legacy-peer-deps` fails with `ERESOLVE`:

```
npm error Could not resolve dependency:
npm error peer react@"^19.0.0" from react-leaflet@5.0.0
```

### Workaround in use

Install and CI commands use `--legacy-peer-deps`:

- `npm ci --legacy-peer-deps` in `.github/workflows/ci.yml`
- Developers must run `npm install --legacy-peer-deps` locally

### Why this is not critical

- `react-leaflet@5` only ships React 19 *type definitions*; the runtime
  works correctly with React 18 in practice — the project's map views
  (`AddressMap`) render and behave normally in production builds.
- All other dependencies resolve cleanly against React 18.
- No security vulnerability is introduced; the peer warning is purely
  about version metadata.

### Clean resolution (deferred)

Two options for a future cycle:

1. **Downgrade** `react-leaflet` to `^4.2.1`, which declares
   `react@^18.0.0` as peer. Low risk; the v4 API used by `AddressMap`
   is unchanged in v5.
2. **Upgrade** the project to React 19. Higher risk: would require
   audits of every Radix/dnd-kit/etc. peer range, plus React 19's
   breaking changes (concurrent renderer defaults, `use()`, etc.).

Option 1 is the recommended fix when next someone has bandwidth to test
the map flow end-to-end. Until then, `--legacy-peer-deps` stays.


**User decides the timing of this change.** Until `ADMIN_PHONE` is set
in Supabase Secrets, the WhatsApp webhook is silently fail-closed:
admin-shortcut messages from the previously-hardcoded numbers will no
longer be granted admin role, and admin-WhatsApp notifications routed
through this path are effectively disabled. Set the secret before
relying on WhatsApp for any admin workflow.

---

## Phase 1C — Corrections post-validation user

Three follow-ups after Phase 1B user review.

### 1C.1 — `renew-api-keys` cron via pg_cron + service-role (C2 follow-up)

Commit `5ede380`. Phase 1B left `renew-api-keys` ambiguous because the
invocation mechanism was unclear. User confirmed: invoked from a pg_cron
schedule. pg_cron sends `Authorization: Bearer <service_role_key>`,
which Supabase accepts as valid platform auth regardless of `verify_jwt`,
so the cron continues to work with `verify_jwt = true`.

**Action**:
- Removed `[functions.renew-api-keys]` from `supabase/config.toml`
  (default `verify_jwt = true` applies — no anonymous calls accepted).
- Added a header comment in `supabase/functions/renew-api-keys/index.ts`
  documenting the exact `net.http_post(...)` invocation pattern used by
  pg_cron with `current_setting('app.service_role_key')`.

### 1C.2 — Split `ovh-server-control` (C2 follow-up)

Commit `b88073a`. Phase 1B left `ovh-server-control` ambiguous because
its `/check-idle` subroute is called by cron while every other subroute
(`/status`, `/start`, `/stop`, `/config`, `/ensure-running`,
`/update-activity`) is admin-only.

**Action**:
- Extracted the `/check-idle` logic into a new function
  `supabase/functions/ovh-server-check-idle/index.ts`. Standalone
  `serve()`, no router. Called by pg_cron via service-role bearer.
- Removed the `/check-idle` route from
  `supabase/functions/ovh-server-control/index.ts`. The remaining admin
  routes now benefit from `verify_jwt = true` (the previous
  `verify_jwt = false` entry was kept off `config.toml`).
- Added `[functions.ovh-server-check-idle]` to `config.toml` as
  explicit documentation that the new function runs with default
  `verify_jwt = true`.
- Updated `src/pages/admin/AdminOllamaConfig.tsx` so the admin-side
  periodic idle check (executed every minute while the page is open)
  calls `ovh-server-check-idle` instead of
  `ovh-server-control/check-idle`.

### 1C.3 — `whatsapp-webhook` Twilio signature verification (C2 follow-up)

Commit `1df7d1a`. User confirmed: the WhatsApp webhook is actively
called by Twilio in production. Twilio cannot present a JWT, so
`verify_jwt = false` must stay. In-handler signature verification was
added to compensate.

**Action**:
- Added `[functions.whatsapp-webhook]` with `verify_jwt = false` to
  `supabase/config.toml` (explicit, documented).
- Added `verifyTwilioSignature(url, params, signature, authToken)` to
  `supabase/functions/whatsapp-webhook/index.ts`. Computes
  HMAC-SHA1(`authToken`, `url + sortedParams.map(k => k + v).join("")`)
  and compares the base64-encoded result against the
  `X-Twilio-Signature` header in constant time.
- The handler now reads `TWILIO_AUTH_TOKEN` from env, then for any
  `POST`:
  - If `TWILIO_AUTH_TOKEN` is unset → log a warning and accept
    (dev mode). Production deploys MUST set the secret.
  - If the `X-Twilio-Signature` header is missing → respond 401.
  - If the signature does not match → respond 401.
  - Otherwise → process the message normally.
- Reference: <https://www.twilio.com/docs/usage/webhooks/webhooks-security>.

### Post-merge deploy checklist (Phase 1C)

- [ ] Set `TWILIO_AUTH_TOKEN` in Supabase → Edge Functions → secrets.
- [ ] Set `ADMIN_PHONE` (if/when admin-via-WhatsApp shortcut is wanted).
- [ ] Schedule pg_cron jobs for `renew-api-keys` and
      `ovh-server-check-idle` using `net.http_post(...)` with
      `Authorization: Bearer <service_role_key>`.
- [ ] Smoke-test Twilio webhook delivery with the auth token set
      (a real Twilio request should now return 200; a forged request
      without `X-Twilio-Signature` should return 401).
