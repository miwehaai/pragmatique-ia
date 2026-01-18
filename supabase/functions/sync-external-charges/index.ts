import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// OVH API signature helper
async function signOvhRequest(
  method: string,
  path: string,
  body: string,
  timestamp: number,
  appKey: string,
  appSecret: string,
  consumerKey: string
): Promise<string> {
  const toSign = `${appSecret}+${consumerKey}+${method}+https://eu.api.ovh.com${path}+${body}+${timestamp}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(toSign);
  const hashBuffer = await crypto.subtle.digest("SHA-1", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return `$1$${hashHex}`;
}

async function ovhRequest(method: string, path: string, body: any = null): Promise<{ data?: any; error?: string }> {
  const appKey = Deno.env.get("OVH_APPLICATION_KEY");
  const appSecret = Deno.env.get("OVH_APPLICATION_SECRET");
  const consumerKey = Deno.env.get("OVH_CONSUMER_KEY");

  if (!appKey || !appSecret || !consumerKey) {
    return { error: "OVH credentials not configured" };
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const bodyStr = body ? JSON.stringify(body) : "";
  const signature = await signOvhRequest(method, path, bodyStr, timestamp, appKey, appSecret, consumerKey);

  try {
    const response = await fetch(`https://eu.api.ovh.com${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Ovh-Application": appKey,
        "X-Ovh-Timestamp": timestamp.toString(),
        "X-Ovh-Signature": signature,
        "X-Ovh-Consumer": consumerKey,
      },
      body: body ? bodyStr : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      return { error: `OVH API error: ${response.status} - ${errorText}` };
    }

    const data = await response.json();
    return { data };
  } catch (error: any) {
    return { error: `Network error: ${error?.message || "Unknown error"}` };
  }
}

async function getOvhCurrentUsage(): Promise<{ amount: number; details: any } | null> {
  const projectId = Deno.env.get("OVH_PROJECT_ID");
  if (!projectId) {
    console.error("OVH_PROJECT_ID not configured");
    return null;
  }

  // Get current month usage
  const result = await ovhRequest("GET", `/1.0/cloud/project/${projectId}/usage/current`);
  
  if (result.error) {
    console.error("Failed to get OVH usage:", result.error);
    
    // Try forecast instead
    const forecastResult = await ovhRequest("GET", `/1.0/cloud/project/${projectId}/usage/forecast`);
    if (forecastResult.error) {
      console.error("Failed to get OVH forecast:", forecastResult.error);
      return null;
    }
    
    const forecast = forecastResult.data;
    const totalAmount = forecast?.monthlyUsage?.totalPrice || 0;
    
    return {
      amount: totalAmount,
      details: forecast
    };
  }

  const usage = result.data;
  
  // Calculate total from hourly and monthly usage
  let totalAmount = 0;
  
  if (usage?.hourlyUsage) {
    // Sum up all hourly usage (instances, storage, etc.)
    if (usage.hourlyUsage.instance) {
      for (const inst of usage.hourlyUsage.instance) {
        totalAmount += inst.totalPrice || 0;
      }
    }
    if (usage.hourlyUsage.storage) {
      for (const stor of usage.hourlyUsage.storage) {
        totalAmount += stor.totalPrice || 0;
      }
    }
  }
  
  if (usage?.monthlyUsage) {
    if (usage.monthlyUsage.instance) {
      for (const inst of usage.monthlyUsage.instance) {
        totalAmount += inst.totalPrice || 0;
      }
    }
  }

  return {
    amount: totalAmount,
    details: usage
  };
}

async function syncOvhCharges(supabaseAdmin: any): Promise<{ success: boolean; message: string; amount?: number }> {
  const usage = await getOvhCurrentUsage();
  
  if (!usage) {
    return { success: false, message: "Impossible de récupérer les données OVH" };
  }

  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const chargeLibelle = `OVH Cloud - ${currentMonth}`;
  
  // Check if charge already exists for this month
  const { data: existingCharge } = await supabaseAdmin
    .from("charges_societe")
    .select("*")
    .eq("external_source", "ovh")
    .eq("external_id", currentMonth)
    .single();

  if (existingCharge) {
    // Update existing charge
    const { error } = await supabaseAdmin
      .from("charges_societe")
      .update({
        montant: usage.amount,
        notes: `Dernière sync: ${new Date().toISOString()}\n${JSON.stringify(usage.details, null, 2).slice(0, 500)}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingCharge.id);

    if (error) {
      return { success: false, message: `Erreur mise à jour: ${error.message}` };
    }

    // Update sync source
    await supabaseAdmin
      .from("charges_auto_sources")
      .update({
        last_sync_at: new Date().toISOString(),
        last_amount: usage.amount,
      })
      .eq("source_type", "ovh")
      .eq("source_id", "cloud_project");

    return { success: true, message: `Charge OVH mise à jour: ${usage.amount}€`, amount: usage.amount };
  } else {
    // Create new charge for this month
    const { error } = await supabaseAdmin
      .from("charges_societe")
      .insert({
        libelle: chargeLibelle,
        description: "Consommation OVH Cloud (serveur Ollama)",
        type_charge: "variable",
        categorie: "hebergement",
        montant: usage.amount,
        fournisseur: "OVH",
        external_source: "ovh",
        external_id: currentMonth,
        auto_sync: true,
        actif: true,
        notes: `Créé automatiquement\n${JSON.stringify(usage.details, null, 2).slice(0, 500)}`,
      });

    if (error) {
      return { success: false, message: `Erreur création: ${error.message}` };
    }

    // Update sync source
    await supabaseAdmin
      .from("charges_auto_sources")
      .update({
        last_sync_at: new Date().toISOString(),
        last_amount: usage.amount,
      })
      .eq("source_type", "ovh")
      .eq("source_id", "cloud_project");

    return { success: true, message: `Nouvelle charge OVH créée: ${usage.amount}€`, amount: usage.amount };
  }
}

// ElevenLabs API helpers
async function getElevenLabsUsage(): Promise<{ 
  subscription: any; 
  usage: any; 
  estimatedCost: number;
} | null> {
  const apiKey = Deno.env.get("ELEVENLABS_API_KEY");
  if (!apiKey) {
    console.error("ELEVENLABS_API_KEY not configured");
    return null;
  }

  try {
    // Get user subscription info
    const userResponse = await fetch("https://api.elevenlabs.io/v1/user", {
      headers: { "xi-api-key": apiKey }
    });

    if (!userResponse.ok) {
      console.error("Failed to get ElevenLabs user info:", userResponse.status);
      return null;
    }

    const userData = await userResponse.json();
    
    // Get usage statistics for current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startTimestamp = Math.floor(startOfMonth.getTime() / 1000);
    const endTimestamp = Math.floor(now.getTime() / 1000);

    const usageResponse = await fetch(
      `https://api.elevenlabs.io/v1/usage/character-stats?start_unix=${startTimestamp}&end_unix=${endTimestamp}`,
      { headers: { "xi-api-key": apiKey } }
    );

    let usageData = null;
    if (usageResponse.ok) {
      usageData = await usageResponse.json();
    }

    // Calculate estimated cost based on subscription tier
    const subscription = userData.subscription;
    let estimatedCost = 0;
    
    // ElevenLabs pricing tiers (approximate monthly costs)
    const pricingTiers: Record<string, number> = {
      "free": 0,
      "starter": 5,
      "creator": 22,
      "pro": 99,
      "scale": 330,
      "business": 1320,
      "enterprise": 0 // Custom pricing
    };

    const tierName = subscription?.tier?.toLowerCase() || "free";
    estimatedCost = pricingTiers[tierName] || 0;

    return {
      subscription: {
        tier: subscription?.tier,
        character_count: subscription?.character_count,
        character_limit: subscription?.character_limit,
        next_character_count_reset_unix: subscription?.next_character_count_reset_unix,
      },
      usage: usageData,
      estimatedCost
    };
  } catch (error: any) {
    console.error("Error fetching ElevenLabs data:", error);
    return null;
  }
}

async function syncElevenLabsCharges(supabaseAdmin: any): Promise<{ success: boolean; message: string; amount?: number; details?: any }> {
  const usage = await getElevenLabsUsage();
  
  if (!usage) {
    return { success: false, message: "Impossible de récupérer les données ElevenLabs" };
  }

  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
  const chargeLibelle = `ElevenLabs - ${currentMonth}`;
  
  // Get fournisseur ID for ElevenLabs
  const { data: fournisseur } = await supabaseAdmin
    .from("fournisseurs")
    .select("id")
    .eq("nom", "ElevenLabs")
    .single();

  // Check if charge already exists for this month
  const { data: existingCharge } = await supabaseAdmin
    .from("charges_societe")
    .select("*")
    .eq("external_source", "elevenlabs")
    .eq("external_id", currentMonth)
    .single();

  const charData = {
    montant: usage.estimatedCost,
    notes: `Tier: ${usage.subscription?.tier || 'N/A'}
Caractères utilisés: ${usage.subscription?.character_count?.toLocaleString() || 0}/${usage.subscription?.character_limit?.toLocaleString() || 0}
Dernière sync: ${new Date().toISOString()}`,
    updated_at: new Date().toISOString(),
  };

  if (existingCharge) {
    // Update existing charge
    const { error } = await supabaseAdmin
      .from("charges_societe")
      .update(charData)
      .eq("id", existingCharge.id);

    if (error) {
      return { success: false, message: `Erreur mise à jour: ${error.message}` };
    }
  } else {
    // Create new charge for this month
    const { error } = await supabaseAdmin
      .from("charges_societe")
      .insert({
        libelle: chargeLibelle,
        description: "API vocale ElevenLabs (STT/TTS)",
        type_charge: "variable",
        categorie: "saas",
        montant: usage.estimatedCost,
        fournisseur: "ElevenLabs",
        fournisseur_id: fournisseur?.id || null,
        external_source: "elevenlabs",
        external_id: currentMonth,
        auto_sync: true,
        actif: true,
        notes: charData.notes,
      });

    if (error) {
      return { success: false, message: `Erreur création: ${error.message}` };
    }
  }

  // Update sync source
  await supabaseAdmin
    .from("charges_auto_sources")
    .update({
      last_sync_at: new Date().toISOString(),
      last_amount: usage.estimatedCost,
      config: { 
        tier: usage.subscription?.tier,
        character_count: usage.subscription?.character_count,
        character_limit: usage.subscription?.character_limit,
      },
    })
    .eq("source_type", "elevenlabs");

  return { 
    success: true, 
    message: `Charge ElevenLabs ${existingCharge ? 'mise à jour' : 'créée'}: ${usage.estimatedCost}€`, 
    amount: usage.estimatedCost,
    details: usage
  };
}

async function syncLovableSubscription(supabaseAdmin: any, planInfo: { plan: string; amount: number }): Promise<{ success: boolean; message: string }> {
  const { plan, amount } = planInfo;
  
  // Check if Lovable charge exists
  const { data: existingCharge } = await supabaseAdmin
    .from("charges_societe")
    .select("*")
    .eq("external_source", "lovable")
    .eq("external_id", "subscription")
    .single();

  if (existingCharge) {
    // Update existing charge
    const { error } = await supabaseAdmin
      .from("charges_societe")
      .update({
        libelle: `Abonnement Lovable - ${plan}`,
        montant: amount,
        notes: `Plan: ${plan}\nDernière mise à jour: ${new Date().toISOString()}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingCharge.id);

    if (error) {
      return { success: false, message: `Erreur mise à jour: ${error.message}` };
    }

    // Update sync source
    await supabaseAdmin
      .from("charges_auto_sources")
      .update({
        last_sync_at: new Date().toISOString(),
        last_amount: amount,
        config: { plan, description: `Abonnement Lovable - ${plan}` },
      })
      .eq("source_type", "lovable")
      .eq("source_id", "subscription");

    return { success: true, message: `Abonnement Lovable mis à jour: ${plan} - ${amount}€/mois` };
  } else {
    // Create new charge
    const { error } = await supabaseAdmin
      .from("charges_societe")
      .insert({
        libelle: `Abonnement Lovable - ${plan}`,
        description: "Abonnement plateforme Lovable",
        type_charge: "recurrente",
        categorie: "saas",
        montant: amount,
        frequence: "mensuel",
        fournisseur: "Lovable",
        external_source: "lovable",
        external_id: "subscription",
        auto_sync: true,
        actif: true,
        notes: `Plan: ${plan}\nCréé automatiquement`,
      });

    if (error) {
      return { success: false, message: `Erreur création: ${error.message}` };
    }

    // Update sync source
    await supabaseAdmin
      .from("charges_auto_sources")
      .update({
        last_sync_at: new Date().toISOString(),
        last_amount: amount,
        config: { plan, description: `Abonnement Lovable - ${plan}` },
      })
      .eq("source_type", "lovable")
      .eq("source_id", "subscription");

    return { success: true, message: `Charge Lovable créée: ${plan} - ${amount}€/mois` };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    
    // Parse action from path - handle both direct calls and supabase.functions.invoke
    // Path formats: 
    // - /sync-external-charges (default to status for GET)
    // - /sync-external-charges/sync-ovh
    // - /functions/v1/sync-external-charges/sync-ovh
    let action = "status"; // default
    
    if (pathParts.length > 0) {
      const lastPart = pathParts[pathParts.length - 1];
      // Check if last part is an action (not the function name itself)
      if (lastPart !== "sync-external-charges") {
        action = lastPart;
      }
    }
    
    console.log("Path parts:", pathParts, "Action:", action, "Method:", req.method);

    // POST /sync-ovh - Sync OVH billing
    if (req.method === "POST" && action === "sync-ovh") {
      const result = await syncOvhCharges(supabaseAdmin);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: result.success ? 200 : 500,
      });
    }

    // POST /sync-lovable - Update Lovable subscription
    if (req.method === "POST" && action === "sync-lovable") {
      const { plan, amount } = await req.json();
      if (!plan || amount === undefined) {
        return new Response(JSON.stringify({ error: "plan and amount required" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        });
      }
      const result = await syncLovableSubscription(supabaseAdmin, { plan, amount });
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: result.success ? 200 : 500,
      });
    }

    // POST /sync-elevenlabs - Sync ElevenLabs usage
    if (req.method === "POST" && action === "sync-elevenlabs") {
      const result = await syncElevenLabsCharges(supabaseAdmin);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: result.success ? 200 : 500,
      });
    }

    // GET /status - Get sync status
    if (req.method === "GET" && action === "status") {
      const { data: sources } = await supabaseAdmin
        .from("charges_auto_sources")
        .select("*")
        .order("source_type");

      const { data: autoCharges } = await supabaseAdmin
        .from("charges_societe")
        .select("*")
        .eq("auto_sync", true)
        .order("external_source");

      return new Response(JSON.stringify({ sources, charges: autoCharges }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // POST /sync-all - Sync all sources
    if (req.method === "POST" && action === "sync-all") {
      const results: any[] = [];
      
      // Sync OVH
      const ovhResult = await syncOvhCharges(supabaseAdmin);
      results.push({ source: "ovh", ...ovhResult });

      // Sync ElevenLabs
      const elevenLabsResult = await syncElevenLabsCharges(supabaseAdmin);
      results.push({ source: "elevenlabs", ...elevenLabsResult });

      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action", receivedAction: action, path: url.pathname }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 404,
    });

  } catch (error: any) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error?.message || "Unknown error" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
