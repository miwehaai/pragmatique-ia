import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
};

interface ToolRequest {
  tool: string;
  action?: string;
  params?: Record<string, unknown>;
}

interface ApiKeyValidation {
  valid: boolean;
  clientId?: string;
  apiKeyId?: string;
  error?: string;
}

interface RateLimitResult {
  allowed: boolean;
  remaining?: number;
  resetAt?: string;
}

// List of available tools
const AVAILABLE_TOOLS = [
  "firecrawl_scrape",
  "firecrawl_map",
  "firecrawl_crawl",
  "firecrawl_search",
  "integration_bridge",
  "context_discovery",
  "web_analyzer",
] as const;

type ToolCode = typeof AVAILABLE_TOOLS[number];

// Hash params for audit (don't store sensitive data)
function hashParams(params: Record<string, unknown>): string {
  const str = JSON.stringify(params);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString(16);
}

// Validate API key and get client ID
async function validateApiKey(
  supabase: any,
  apiKey: string
): Promise<ApiKeyValidation> {
  try {
    // Call existing validation function
    const { data, error } = await supabase.functions.invoke("crewai-validate-key", {
      body: { apiKey },
    });

    if (error || !data?.valid) {
      return { valid: false, error: error?.message || "Invalid API key" };
    }

    return {
      valid: true,
      clientId: data.clientId,
      apiKeyId: data.keyId,
    };
  } catch (e: any) {
    console.error("API key validation error:", e);
    return { valid: false, error: e.message };
  }
}

// Check tool permission for client
async function checkToolPermission(
  supabase: any,
  clientId: string,
  toolCode: string
): Promise<{ allowed: boolean; rateLimitHour: number; rateLimitDay: number }> {
  const { data: permission } = await supabase
    .from("client_tool_permissions")
    .select("allowed, rate_limit_per_hour, rate_limit_per_day")
    .eq("client_id", clientId)
    .eq("tool_code", toolCode)
    .maybeSingle();

  // If no specific permission, allow with default limits
  if (!permission) {
    return { allowed: true, rateLimitHour: 100, rateLimitDay: 1000 };
  }

  return {
    allowed: permission.allowed,
    rateLimitHour: permission.rate_limit_per_hour || 100,
    rateLimitDay: permission.rate_limit_per_day || 1000,
  };
}

// Check and update rate limits
async function checkRateLimit(
  supabase: any,
  clientId: string,
  toolCode: string,
  limitHour: number,
  limitDay: number
): Promise<RateLimitResult> {
  const now = new Date();
  const hourStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours());
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Check hourly limit
  const { data: hourData } = await supabase
    .from("tool_rate_limits")
    .select("request_count")
    .eq("client_id", clientId)
    .eq("tool_code", toolCode)
    .eq("window_type", "hour")
    .eq("window_start", hourStart.toISOString())
    .maybeSingle();

  if (hourData && hourData.request_count >= limitHour) {
    const resetAt = new Date(hourStart.getTime() + 60 * 60 * 1000);
    return { allowed: false, remaining: 0, resetAt: resetAt.toISOString() };
  }

  // Check daily limit
  const { data: dayData } = await supabase
    .from("tool_rate_limits")
    .select("request_count")
    .eq("client_id", clientId)
    .eq("tool_code", toolCode)
    .eq("window_type", "day")
    .eq("window_start", dayStart.toISOString())
    .maybeSingle();

  if (dayData && dayData.request_count >= limitDay) {
    const resetAt = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    return { allowed: false, remaining: 0, resetAt: resetAt.toISOString() };
  }

  // Increment counters using upsert
  await Promise.all([
    supabase.from("tool_rate_limits").upsert(
      {
        client_id: clientId,
        tool_code: toolCode,
        window_type: "hour",
        window_start: hourStart.toISOString(),
        request_count: (hourData?.request_count || 0) + 1,
      },
      { onConflict: "client_id,tool_code,window_start,window_type" }
    ),
    supabase.from("tool_rate_limits").upsert(
      {
        client_id: clientId,
        tool_code: toolCode,
        window_type: "day",
        window_start: dayStart.toISOString(),
        request_count: (dayData?.request_count || 0) + 1,
      },
      { onConflict: "client_id,tool_code,window_start,window_type" }
    ),
  ]);

  return {
    allowed: true,
    remaining: Math.min(
      limitHour - (hourData?.request_count || 0) - 1,
      limitDay - (dayData?.request_count || 0) - 1
    ),
  };
}

// Log tool call for audit
async function logToolCall(
  supabase: any,
  params: {
    clientId: string;
    apiKeyId?: string;
    deploymentId?: string;
    toolCode: string;
    action?: string;
    paramsHash: string;
    requestOrigin?: string;
    responseStatus: number;
    responseSummary?: string;
    durationMs: number;
    errorMessage?: string;
  }
) {
  try {
    await supabase.from("tool_gateway_logs").insert({
      client_id: params.clientId,
      api_key_id: params.apiKeyId,
      deployment_id: params.deploymentId,
      tool_code: params.toolCode,
      action: params.action,
      params_hash: params.paramsHash,
      request_origin: params.requestOrigin,
      response_status: params.responseStatus,
      response_summary: params.responseSummary?.substring(0, 500),
      duration_ms: params.durationMs,
      error_message: params.errorMessage?.substring(0, 1000),
    });
  } catch (e) {
    console.error("Failed to log tool call:", e);
  }
}

// Route to appropriate tool handler
async function routeToTool(
  supabase: any,
  tool: ToolCode,
  action: string | undefined,
  params: Record<string, unknown>
): Promise<{ success: boolean; data?: any; error?: string; status?: number }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  switch (tool) {
    case "firecrawl_scrape":
    case "firecrawl_map":
    case "firecrawl_crawl":
    case "firecrawl_search": {
      // Route to client-web-analyzer with appropriate action
      const firecrawlAction = tool.replace("firecrawl_", "");
      const response = await fetch(`${supabaseUrl}/functions/v1/client-web-analyzer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify({
          action: firecrawlAction,
          ...params,
        }),
      });
      const data = await response.json();
      return { success: response.ok, data, status: response.status };
    }

    case "integration_bridge": {
      const response = await fetch(`${supabaseUrl}/functions/v1/integration-bridge`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify({
          action: action || params.action,
          ...params,
        }),
      });
      const data = await response.json();
      return { success: response.ok, data, status: response.status };
    }

    case "context_discovery": {
      const response = await fetch(`${supabaseUrl}/functions/v1/context-discovery`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify(params),
      });
      const data = await response.json();
      return { success: response.ok, data, status: response.status };
    }

    case "web_analyzer": {
      const response = await fetch(`${supabaseUrl}/functions/v1/client-web-analyzer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify({
          action: action || "scrape",
          ...params,
        }),
      });
      const data = await response.json();
      return { success: response.ok, data, status: response.status };
    }

    default:
      return { success: false, error: `Unknown tool: ${tool}`, status: 400 };
  }
}

serve(async (req) => {
  // Handle CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let clientId: string | undefined;
  let apiKeyId: string | undefined;
  let toolCode: string | undefined;
  let paramsHash = "";

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get API key from header
    const apiKey = req.headers.get("X-API-Key") || req.headers.get("x-api-key");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: "API key required", code: "MISSING_API_KEY" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate API key
    const validation = await validateApiKey(supabase, apiKey);
    if (!validation.valid) {
      return new Response(
        JSON.stringify({ success: false, error: validation.error, code: "INVALID_API_KEY" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    clientId = validation.clientId!;
    apiKeyId = validation.apiKeyId;

    // Parse request
    const body: ToolRequest = await req.json();
    toolCode = body.tool;

    if (!toolCode || !AVAILABLE_TOOLS.includes(toolCode as ToolCode)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `Invalid tool. Available: ${AVAILABLE_TOOLS.join(", ")}`,
          code: "INVALID_TOOL",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // CRITICAL: Inject clientId into params (prevents cross-tenant access)
    const secureParams = {
      ...(body.params || {}),
      clientId: clientId, // Force override - NEVER trust client-provided clientId
    };
    paramsHash = hashParams(secureParams);

    // Check tool permission
    const permission = await checkToolPermission(supabase, clientId, toolCode);
    if (!permission.allowed) {
      await logToolCall(supabase, {
        clientId,
        apiKeyId,
        toolCode,
        action: body.action,
        paramsHash,
        responseStatus: 403,
        durationMs: Date.now() - startTime,
        errorMessage: "Tool not authorized for this client",
      });

      return new Response(
        JSON.stringify({ success: false, error: "Tool not authorized", code: "TOOL_NOT_AUTHORIZED" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check rate limits
    const rateLimit = await checkRateLimit(
      supabase,
      clientId,
      toolCode,
      permission.rateLimitHour,
      permission.rateLimitDay
    );

    if (!rateLimit.allowed) {
      await logToolCall(supabase, {
        clientId,
        apiKeyId,
        toolCode,
        action: body.action,
        paramsHash,
        responseStatus: 429,
        durationMs: Date.now() - startTime,
        errorMessage: "Rate limit exceeded",
      });

      return new Response(
        JSON.stringify({
          success: false,
          error: "Rate limit exceeded",
          code: "RATE_LIMIT_EXCEEDED",
          resetAt: rateLimit.resetAt,
        }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
            "X-RateLimit-Reset": rateLimit.resetAt || "",
          },
        }
      );
    }

    // Route to tool
    console.log(`[tools-gateway] Client ${clientId} calling ${toolCode}`);
    const result = await routeToTool(supabase, toolCode as ToolCode, body.action, secureParams);

    const durationMs = Date.now() - startTime;

    // Log the call
    await logToolCall(supabase, {
      clientId,
      apiKeyId,
      toolCode,
      action: body.action,
      paramsHash,
      requestOrigin: req.headers.get("origin") || req.headers.get("referer") || undefined,
      responseStatus: result.status || (result.success ? 200 : 500),
      responseSummary: result.success
        ? JSON.stringify(result.data).substring(0, 200)
        : result.error,
      durationMs,
      errorMessage: result.error,
    });

    if (!result.success) {
      return new Response(
        JSON.stringify({ success: false, error: result.error }),
        { status: result.status || 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: result.data,
        metadata: {
          tool: toolCode,
          durationMs,
          rateLimitRemaining: rateLimit.remaining,
        },
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "X-RateLimit-Remaining": String(rateLimit.remaining || 0),
        },
      }
    );
  } catch (error: any) {
    console.error("[tools-gateway] Error:", error);

    const durationMs = Date.now() - startTime;

    // Try to log error
    if (clientId && toolCode) {
      try {
        const supabase = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );
        await logToolCall(supabase, {
          clientId,
          apiKeyId,
          toolCode,
          paramsHash,
          responseStatus: 500,
          durationMs,
          errorMessage: error.message,
        });
      } catch (e) {
        console.error("Failed to log error:", e);
      }
    }

    return new Response(
      JSON.stringify({ success: false, error: error.message || "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
