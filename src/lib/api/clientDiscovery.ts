import { supabase } from "@/integrations/supabase/client";

export interface WebAnalyzerOptions {
  formats?: string[];
  limit?: number;
  maxDepth?: number;
  search?: string;
  includeSubdomains?: boolean;
}

export interface IntegrationBridgeParams {
  clientId: string;
  integrationCode: string;
  action: string;
  params?: Record<string, unknown>;
}

export interface ContextDiscoveryParams {
  clientId: string;
  deploymentId: string;
  deploymentType: "agent" | "crew";
  websiteUrl?: string;
}

export const clientWebApi = {
  /**
   * Scrape a single URL and extract content
   */
  async scrape(url: string, clientId?: string, options?: WebAnalyzerOptions) {
    const { data, error } = await supabase.functions.invoke("client-web-analyzer", {
      body: { url, clientId, mode: "scrape", options },
    });
    if (error) throw error;
    return data;
  },

  /**
   * Map a website to discover all URLs
   */
  async map(url: string, clientId?: string, options?: WebAnalyzerOptions) {
    const { data, error } = await supabase.functions.invoke("client-web-analyzer", {
      body: { url, clientId, mode: "map", options },
    });
    if (error) throw error;
    return data;
  },

  /**
   * Crawl a website recursively
   */
  async crawl(url: string, clientId?: string, options?: WebAnalyzerOptions) {
    const { data, error } = await supabase.functions.invoke("client-web-analyzer", {
      body: { url, clientId, mode: "crawl", options },
    });
    if (error) throw error;
    return data;
  },

  /**
   * Get stored snapshots for a client
   */
  async getSnapshots(clientId: string) {
    const { data, error } = await supabase
      .from("client_web_snapshots")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return data;
  },
};

export const integrationBridgeApi = {
  /**
   * Execute an action on a client's integration
   */
  async execute({ clientId, integrationCode, action, params }: IntegrationBridgeParams) {
    const { data, error } = await supabase.functions.invoke("integration-bridge", {
      body: { clientId, integrationCode, action, params },
    });
    if (error) throw error;
    return data;
  },

  /**
   * List contacts from CRM
   */
  async listContacts(clientId: string, crm: "hubspot" | "salesforce" | "pipedrive") {
    return this.execute({
      clientId,
      integrationCode: crm,
      action: "list_contacts",
    });
  },

  /**
   * List deals/opportunities from CRM
   */
  async listDeals(clientId: string, crm: "hubspot" | "salesforce" | "pipedrive") {
    const action = crm === "salesforce" ? "list_opportunities" : "list_deals";
    return this.execute({
      clientId,
      integrationCode: crm,
      action,
    });
  },

  /**
   * Get pipeline from CRM
   */
  async getPipeline(clientId: string, crm: "hubspot" | "salesforce" | "pipedrive") {
    const action = crm === "pipedrive" ? "list_pipelines" : "get_pipeline";
    return this.execute({
      clientId,
      integrationCode: crm,
      action,
    });
  },
};

export const contextDiscoveryApi = {
  /**
   * Trigger context discovery for a deployment
   */
  async discover({ clientId, deploymentId, deploymentType, websiteUrl }: ContextDiscoveryParams) {
    const { data, error } = await supabase.functions.invoke("context-discovery", {
      body: { clientId, deploymentId, deploymentType, websiteUrl },
    });
    if (error) throw error;
    return data;
  },

  /**
   * Get discovered context for a deployment
   */
  async getContext(deploymentId: string, type: "agent" | "crew") {
    const table = type === "agent" ? "agent_deployments" : "crew_deployments";
    const { data, error } = await supabase
      .from(table)
      .select("discovered_context, technical_config")
      .eq("id", deploymentId)
      .single();
    
    if (error) throw error;
    return data;
  },
};
