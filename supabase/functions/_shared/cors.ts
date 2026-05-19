// Shared CORS helper for Supabase edge functions.
//
// Previously each function shipped `Access-Control-Allow-Origin: '*'`, which
// allows any website to invoke the function from a user's browser using their
// session. We replace that with an allowlist derived from environment config
// plus the standard local-dev origins.
//
// Allowed origins come from the `SITE_URL` env var (comma-separated for multi-
// domain setups). Local dev origins (Vite default 5173/8080, plus 3000) are
// always added.
//
// Usage:
//
//   import { buildCorsHeaders, handlePreflight } from "../_shared/cors.ts";
//
//   serve(async (req) => {
//     const cors = buildCorsHeaders(req);
//     const preflight = handlePreflight(req, cors);
//     if (preflight) return preflight;
//     // ... your handler, returning { headers: { ...cors, 'Content-Type': ... } }
//   });
//
// For webhooks that must be callable from arbitrary external services
// (Twilio, Stripe, hCaptcha), use `publicWebhookCorsHeaders` instead.

const LOCAL_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:5173",
  "http://localhost:8080",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:8080",
];

const DEFAULT_ALLOW_HEADERS =
  "authorization, x-client-info, apikey, content-type, x-api-key";
const DEFAULT_ALLOW_METHODS = "GET, POST, OPTIONS";

function getAllowedOrigins(): string[] {
  const siteUrl = Deno.env.get("SITE_URL") ?? "";
  const fromEnv = siteUrl
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return [...fromEnv, ...LOCAL_DEV_ORIGINS];
}

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;
  return getAllowedOrigins().includes(origin);
}

/**
 * Returns CORS headers for a given request, echoing the request's `Origin`
 * header back only if it appears in the allowlist. Falls back to the first
 * configured `SITE_URL` if the request has no Origin (e.g. server-to-server)
 * so responses are still well-formed.
 */
export function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  const allowed = getAllowedOrigins();
  const resolvedOrigin = isOriginAllowed(origin)
    ? (origin as string)
    : (allowed[0] ?? "");
  return {
    "Access-Control-Allow-Origin": resolvedOrigin,
    "Access-Control-Allow-Headers": DEFAULT_ALLOW_HEADERS,
    "Access-Control-Allow-Methods": DEFAULT_ALLOW_METHODS,
    "Vary": "Origin",
  };
}

/**
 * If the request is an OPTIONS preflight, returns the appropriate response.
 * Otherwise returns null and the caller continues normally.
 */
export function handlePreflight(
  req: Request,
  corsHeaders: Record<string, string>,
): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  return null;
}

/**
 * CORS headers for endpoints that MUST accept requests from any origin,
 * specifically third-party webhook providers (Twilio, Stripe, hCaptcha, etc.).
 * These endpoints rely on signature verification — not CORS — to authenticate
 * callers, so a wildcard origin is acceptable here.
 *
 * Do NOT use this for endpoints invoked by the project's own front-end.
 */
export const publicWebhookCorsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": DEFAULT_ALLOW_HEADERS,
  "Access-Control-Allow-Methods": DEFAULT_ALLOW_METHODS,
};
