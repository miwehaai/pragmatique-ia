import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface BridgeRequest {
  clientId: string;
  integrationCode: string;
  action: string;
  params?: Record<string, unknown>;
}

interface IntegrationConfig {
  api_base_url: string;
  auth_type: "api_key" | "oauth2" | "basic";
  endpoints: Record<string, { method: string; path: string; params?: string[] }>;
}

// Integration templates with their endpoint configurations
const INTEGRATION_TEMPLATES: Record<string, IntegrationConfig> = {
  hubspot: {
    api_base_url: "https://api.hubapi.com",
    auth_type: "api_key",
    endpoints: {
      list_contacts: { method: "GET", path: "/crm/v3/objects/contacts" },
      get_contact: { method: "GET", path: "/crm/v3/objects/contacts/{id}" },
      list_deals: { method: "GET", path: "/crm/v3/objects/deals" },
      get_deal: { method: "GET", path: "/crm/v3/objects/deals/{id}" },
      list_companies: { method: "GET", path: "/crm/v3/objects/companies" },
      get_pipeline: { method: "GET", path: "/crm/v3/pipelines/deals" },
    },
  },
  salesforce: {
    api_base_url: "https://{instance}.salesforce.com",
    auth_type: "oauth2",
    endpoints: {
      list_contacts: { method: "GET", path: "/services/data/v58.0/sobjects/Contact" },
      get_contact: { method: "GET", path: "/services/data/v58.0/sobjects/Contact/{id}" },
      list_opportunities: { method: "GET", path: "/services/data/v58.0/sobjects/Opportunity" },
      query: { method: "GET", path: "/services/data/v58.0/query", params: ["q"] },
    },
  },
  pipedrive: {
    api_base_url: "https://api.pipedrive.com/v1",
    auth_type: "api_key",
    endpoints: {
      list_persons: { method: "GET", path: "/persons" },
      list_deals: { method: "GET", path: "/deals" },
      get_deal: { method: "GET", path: "/deals/{id}" },
      list_pipelines: { method: "GET", path: "/pipelines" },
      list_stages: { method: "GET", path: "/stages" },
    },
  },
  notion: {
    api_base_url: "https://api.notion.com/v1",
    auth_type: "api_key",
    endpoints: {
      search: { method: "POST", path: "/search" },
      get_database: { method: "GET", path: "/databases/{id}" },
      query_database: { method: "POST", path: "/databases/{id}/query" },
      get_page: { method: "GET", path: "/pages/{id}" },
    },
  },
  airtable: {
    api_base_url: "https://api.airtable.com/v0",
    auth_type: "api_key",
    endpoints: {
      list_records: { method: "GET", path: "/{baseId}/{tableId}" },
      get_record: { method: "GET", path: "/{baseId}/{tableId}/{recordId}" },
      list_bases: { method: "GET", path: "/meta/bases" },
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { clientId, integrationCode, action, params = {} }: BridgeRequest = await req.json();

    if (!clientId || !integrationCode || !action) {
      return new Response(
        JSON.stringify({ success: false, error: "clientId, integrationCode, and action are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[integration-bridge] Client: ${clientId}, Integration: ${integrationCode}, Action: ${action}`);

    // Fetch client integration with credentials
    const { data: clientIntegration, error: fetchError } = await supabase
      .from("client_integrations")
      .select(`
        *,
        integration_templates!inner(code, nom, api_base_url, auth_type, endpoints_config)
      `)
      .eq("client_id", clientId)
      .eq("integration_templates.code", integrationCode)
      .eq("actif", true)
      .single();

    if (fetchError || !clientIntegration) {
      console.error("[integration-bridge] Integration not found:", fetchError);
      return new Response(
        JSON.stringify({ success: false, error: `Integration ${integrationCode} not found or not active for client` }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get template configuration
    const template = INTEGRATION_TEMPLATES[integrationCode];
    if (!template) {
      return new Response(
        JSON.stringify({ success: false, error: `Integration ${integrationCode} not supported` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get endpoint configuration
    const endpoint = template.endpoints[action];
    if (!endpoint) {
      return new Response(
        JSON.stringify({ success: false, error: `Action ${action} not supported for ${integrationCode}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Decrypt credentials (stored in config_json)
    const credentials = clientIntegration.config_json as Record<string, string>;
    if (!credentials?.api_key && !credentials?.access_token) {
      return new Response(
        JSON.stringify({ success: false, error: "No valid credentials found for this integration" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build request URL
    let baseUrl = template.api_base_url;
    let path = endpoint.path;

    // Replace path parameters
    for (const [key, value] of Object.entries(params)) {
      path = path.replace(`{${key}}`, String(value));
      baseUrl = baseUrl.replace(`{${key}}`, String(value));
    }

    const url = new URL(path, baseUrl);

    // Add query parameters for GET requests
    if (endpoint.method === "GET" && endpoint.params) {
      for (const param of endpoint.params) {
        if (params[param]) {
          url.searchParams.set(param, String(params[param]));
        }
      }
    }

    // Build headers based on auth type
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    switch (template.auth_type) {
      case "api_key":
        if (integrationCode === "hubspot") {
          headers["Authorization"] = `Bearer ${credentials.api_key}`;
        } else if (integrationCode === "pipedrive") {
          url.searchParams.set("api_token", credentials.api_key);
        } else if (integrationCode === "notion") {
          headers["Authorization"] = `Bearer ${credentials.api_key}`;
          headers["Notion-Version"] = "2022-06-28";
        } else if (integrationCode === "airtable") {
          headers["Authorization"] = `Bearer ${credentials.api_key}`;
        } else {
          headers["Authorization"] = `Bearer ${credentials.api_key}`;
        }
        break;
      case "oauth2":
        headers["Authorization"] = `Bearer ${credentials.access_token}`;
        break;
      case "basic":
        const basicAuth = btoa(`${credentials.username}:${credentials.password}`);
        headers["Authorization"] = `Basic ${basicAuth}`;
        break;
    }

    console.log(`[integration-bridge] Calling: ${endpoint.method} ${url.toString()}`);

    // Make the API call
    const response = await fetch(url.toString(), {
      method: endpoint.method,
      headers,
      body: endpoint.method !== "GET" ? JSON.stringify(params.body || {}) : undefined,
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("[integration-bridge] API error:", data);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: data.message || data.error || `API returned ${response.status}`,
          details: data 
        }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[integration-bridge] Success for ${integrationCode}/${action}`);

    return new Response(
      JSON.stringify({ success: true, data, integration: integrationCode, action }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[integration-bridge] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
