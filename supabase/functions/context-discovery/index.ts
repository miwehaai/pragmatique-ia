import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface DiscoveryRequest {
  clientId: string;
  deploymentId: string;
  deploymentType: "agent" | "crew";
  websiteUrl?: string;
}

interface DiscoveredContext {
  website?: {
    summary: string;
    tech_stack: Record<string, string[]>;
    branding: Record<string, unknown>;
    key_pages: string[];
    business_type: string;
  };
  integrations?: Array<{
    code: string;
    name: string;
    status: "connected" | "error";
    capabilities: string[];
  }>;
  discovered_at: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    const firecrawlKey = Deno.env.get("FIRECRAWL_API_KEY");

    const { clientId, deploymentId, deploymentType, websiteUrl }: DiscoveryRequest = await req.json();

    if (!clientId || !deploymentId) {
      return new Response(
        JSON.stringify({ success: false, error: "clientId and deploymentId are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`[context-discovery] Starting for client ${clientId}, deployment ${deploymentId}`);

    const context: DiscoveredContext = {
      discovered_at: new Date().toISOString(),
    };

    // Step 1: Analyze website if URL provided and Firecrawl available
    if (websiteUrl && firecrawlKey) {
      console.log(`[context-discovery] Analyzing website: ${websiteUrl}`);
      
      try {
        // Scrape main page
        const scrapeResponse = await fetch("https://api.firecrawl.dev/v1/scrape", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${firecrawlKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url: websiteUrl,
            formats: ["markdown", "html", "links", "branding"],
            onlyMainContent: true,
          }),
        });

        if (scrapeResponse.ok) {
          const scrapeData = await scrapeResponse.json();
          const data = scrapeData.data || scrapeData;

          // Map the site to get key pages
          const mapResponse = await fetch("https://api.firecrawl.dev/v1/map", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${firecrawlKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              url: websiteUrl,
              limit: 20,
            }),
          });

          let keyPages: string[] = [];
          if (mapResponse.ok) {
            const mapData = await mapResponse.json();
            keyPages = (mapData.links || []).slice(0, 10);
          }

          // Detect tech stack
          const htmlContent = data.html || "";
          const techStack = detectTechStack(htmlContent);

          // Detect business type from content
          const markdown = data.markdown || "";
          const businessType = detectBusinessType(markdown);

          // Generate summary
          const summary = generateSummary(data.metadata, markdown);

          context.website = {
            summary,
            tech_stack: techStack,
            branding: data.branding || {},
            key_pages: keyPages,
            business_type: businessType,
          };

          // Store snapshot
          await supabase.from("client_web_snapshots").insert({
            client_id: clientId,
            url: websiteUrl,
            snapshot_type: "scrape",
            content_markdown: markdown,
            content_html: data.html,
            links: data.links || [],
            metadata: data.metadata || {},
            branding: data.branding,
            tech_stack: techStack,
          });
        }
      } catch (webError) {
        console.error("[context-discovery] Website analysis failed:", webError);
      }
    }

    // Step 2: Check active integrations
    const { data: integrations } = await supabase
      .from("client_integrations")
      .select(`
        id,
        actif,
        connection_status,
        integration_templates(code, nom, categorie)
      `)
      .eq("client_id", clientId)
      .eq("actif", true);

    if (integrations && integrations.length > 0) {
      context.integrations = integrations.map((int) => {
        const template = int.integration_templates as unknown as { code: string; nom: string; categorie: string } | null;
        return {
          code: template?.code || "unknown",
          name: template?.nom || "Unknown",
          status: int.connection_status === "connected" ? "connected" : "error",
          capabilities: getIntegrationCapabilities(template?.code),
        };
      });
    }

    // Step 3: Update deployment with discovered context
    const table = deploymentType === "agent" ? "agent_deployments" : "crew_deployments";
    const { error: updateError } = await supabase
      .from(table)
      .update({ discovered_context: context })
      .eq("id", deploymentId);

    if (updateError) {
      console.error("[context-discovery] Failed to update deployment:", updateError);
    }

    console.log("[context-discovery] Completed successfully");

    return new Response(
      JSON.stringify({ success: true, context }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[context-discovery] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function detectTechStack(html: string): Record<string, string[]> {
  const stack: Record<string, string[]> = {
    frameworks: [],
    cms: [],
    analytics: [],
    libraries: [],
  };

  if (html.includes("react") || html.includes("__NEXT_DATA__")) stack.frameworks.push("React");
  if (html.includes("__NUXT__") || html.includes("nuxt")) stack.frameworks.push("Vue/Nuxt");
  if (html.includes("ng-app")) stack.frameworks.push("Angular");
  if (html.includes("wp-content")) stack.cms.push("WordPress");
  if (html.includes("shopify")) stack.cms.push("Shopify");
  if (html.includes("webflow")) stack.cms.push("Webflow");
  if (html.includes("gtag") || html.includes("google-analytics")) stack.analytics.push("Google Analytics");
  if (html.includes("hotjar")) stack.analytics.push("Hotjar");
  if (html.includes("tailwind")) stack.libraries.push("Tailwind CSS");
  if (html.includes("bootstrap")) stack.libraries.push("Bootstrap");

  return stack;
}

function detectBusinessType(markdown: string): string {
  const content = markdown.toLowerCase();
  
  if (content.includes("e-commerce") || content.includes("shop") || content.includes("acheter")) {
    return "E-commerce";
  }
  if (content.includes("saas") || content.includes("software") || content.includes("platform")) {
    return "SaaS";
  }
  if (content.includes("agence") || content.includes("agency") || content.includes("consulting")) {
    return "Agence/Consulting";
  }
  if (content.includes("restaurant") || content.includes("menu") || content.includes("réservation")) {
    return "Restaurant";
  }
  if (content.includes("immobilier") || content.includes("real estate") || content.includes("property")) {
    return "Immobilier";
  }
  
  return "Entreprise générale";
}

function generateSummary(metadata: Record<string, unknown> | undefined, markdown: string): string {
  const title = metadata?.title || "";
  const description = metadata?.description || "";
  
  if (description) {
    return String(description);
  }
  
  // Extract first paragraph from markdown
  const firstParagraph = markdown.split("\n\n")[0] || "";
  return firstParagraph.slice(0, 300) + (firstParagraph.length > 300 ? "..." : "");
}

function getIntegrationCapabilities(code: string | undefined): string[] {
  const capabilities: Record<string, string[]> = {
    hubspot: ["Contacts", "Deals", "Pipeline", "Companies"],
    salesforce: ["Contacts", "Opportunities", "Accounts", "Reports"],
    pipedrive: ["Persons", "Deals", "Pipeline", "Activities"],
    notion: ["Databases", "Pages", "Search"],
    airtable: ["Bases", "Tables", "Records"],
    gmail: ["Send emails", "Read emails"],
    stripe: ["Payments", "Subscriptions", "Customers"],
  };
  
  return capabilities[code || ""] || [];
}
