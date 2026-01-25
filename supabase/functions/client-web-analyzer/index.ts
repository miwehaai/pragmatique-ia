import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AnalyzeRequest {
  clientId?: string;
  url: string;
  mode: "scrape" | "crawl" | "map";
  options?: {
    formats?: string[];
    limit?: number;
    maxDepth?: number;
    search?: string;
    includeSubdomains?: boolean;
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const apiKey = Deno.env.get("FIRECRAWL_API_KEY");
    if (!apiKey) {
      console.error("FIRECRAWL_API_KEY not configured");
      return new Response(
        JSON.stringify({ success: false, error: "Firecrawl connector not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { clientId, url, mode, options = {} }: AnalyzeRequest = await req.json();

    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: "URL is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Format URL
    let formattedUrl = url.trim();
    if (!formattedUrl.startsWith("http://") && !formattedUrl.startsWith("https://")) {
      formattedUrl = `https://${formattedUrl}`;
    }

    console.log(`[client-web-analyzer] Mode: ${mode}, URL: ${formattedUrl}`);

    let firecrawlResponse: Response;
    let endpoint: string;
    let body: Record<string, unknown>;

    switch (mode) {
      case "scrape":
        endpoint = "https://api.firecrawl.dev/v1/scrape";
        body = {
          url: formattedUrl,
          formats: options.formats || ["markdown", "html", "links", "branding"],
          onlyMainContent: true,
        };
        break;

      case "map":
        endpoint = "https://api.firecrawl.dev/v1/map";
        body = {
          url: formattedUrl,
          search: options.search,
          limit: options.limit || 100,
          includeSubdomains: options.includeSubdomains ?? false,
        };
        break;

      case "crawl":
        endpoint = "https://api.firecrawl.dev/v1/crawl";
        body = {
          url: formattedUrl,
          limit: options.limit || 50,
          maxDepth: options.maxDepth || 2,
          scrapeOptions: {
            formats: ["markdown", "html"],
          },
        };
        break;

      default:
        return new Response(
          JSON.stringify({ success: false, error: "Invalid mode. Use scrape, crawl, or map" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }

    firecrawlResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await firecrawlResponse.json();

    if (!firecrawlResponse.ok) {
      console.error("[client-web-analyzer] Firecrawl error:", data);
      return new Response(
        JSON.stringify({ success: false, error: data.error || `Request failed with status ${firecrawlResponse.status}` }),
        { status: firecrawlResponse.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Extract tech stack from HTML if available
    let techStack: Record<string, unknown> = {};
    const htmlContent = data.data?.html || data.html || "";
    if (htmlContent) {
      techStack = detectTechStack(htmlContent);
    }

    // Store snapshot if clientId provided
    if (clientId) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      const snapshotData = {
        client_id: clientId,
        url: formattedUrl,
        snapshot_type: mode,
        content_markdown: data.data?.markdown || data.markdown || null,
        content_html: data.data?.html || data.html || null,
        links: data.data?.links || data.links || [],
        metadata: data.data?.metadata || data.metadata || {},
        branding: data.data?.branding || null,
        tech_stack: techStack,
        screenshot_url: data.data?.screenshot || null,
        crawl_depth: options.maxDepth || 1,
        pages_count: mode === "crawl" ? (data.data?.length || 1) : 1,
      };

      const { error: insertError } = await supabase
        .from("client_web_snapshots")
        .insert(snapshotData);

      if (insertError) {
        console.error("[client-web-analyzer] Failed to store snapshot:", insertError);
      } else {
        console.log("[client-web-analyzer] Snapshot stored for client:", clientId);
      }
    }

    // Return enriched response
    const response = {
      success: true,
      mode,
      url: formattedUrl,
      data: {
        ...data.data,
        ...data,
        tech_stack: techStack,
      },
    };

    console.log(`[client-web-analyzer] Success for ${formattedUrl}`);

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[client-web-analyzer] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// Detect technologies from HTML
function detectTechStack(html: string): Record<string, unknown> {
  const stack: Record<string, string[]> = {
    frameworks: [],
    cms: [],
    analytics: [],
    libraries: [],
    hosting: [],
  };

  // Frameworks
  if (html.includes("react") || html.includes("__NEXT_DATA__")) stack.frameworks.push("React");
  if (html.includes("__NUXT__") || html.includes("nuxt")) stack.frameworks.push("Nuxt/Vue");
  if (html.includes("ng-app") || html.includes("ng-controller")) stack.frameworks.push("Angular");
  if (html.includes("svelte")) stack.frameworks.push("Svelte");

  // CMS
  if (html.includes("wp-content") || html.includes("wordpress")) stack.cms.push("WordPress");
  if (html.includes("shopify")) stack.cms.push("Shopify");
  if (html.includes("wix.com")) stack.cms.push("Wix");
  if (html.includes("squarespace")) stack.cms.push("Squarespace");
  if (html.includes("webflow")) stack.cms.push("Webflow");

  // Analytics
  if (html.includes("google-analytics") || html.includes("gtag") || html.includes("GA_TRACKING_ID")) {
    stack.analytics.push("Google Analytics");
  }
  if (html.includes("hotjar")) stack.analytics.push("Hotjar");
  if (html.includes("segment.com") || html.includes("analytics.js")) stack.analytics.push("Segment");
  if (html.includes("mixpanel")) stack.analytics.push("Mixpanel");

  // Libraries
  if (html.includes("jquery")) stack.libraries.push("jQuery");
  if (html.includes("bootstrap")) stack.libraries.push("Bootstrap");
  if (html.includes("tailwind")) stack.libraries.push("Tailwind CSS");

  // Hosting
  if (html.includes("vercel")) stack.hosting.push("Vercel");
  if (html.includes("netlify")) stack.hosting.push("Netlify");
  if (html.includes("cloudflare")) stack.hosting.push("Cloudflare");

  return stack;
}
