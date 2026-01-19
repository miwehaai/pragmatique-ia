import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface MessageContent {
  type: "text" | "image_url" | "file";
  text?: string;
  image_url?: { url: string };
  file?: { name: string; content: string; mime_type: string };
}

interface Message {
  role: "user" | "assistant" | "system";
  content: string | MessageContent[];
}

interface AgentQuestion {
  id: string;
  question_text: string;
  question_type: "text" | "choice" | "file_request" | "confirmation" | "rating";
  options?: string[];
  required: boolean;
  context_key?: string;
}

interface ChatRequest {
  prompt: string;
  systemPrompt?: string;
  agentId?: string;
  crewId?: string;
  clientId?: string;
  history?: Message[];
  attachments?: Array<{
    name: string;
    content: string; // base64
    mime_type: string;
  }>;
  context?: Record<string, any>;
  mode?: "chat" | "execute" | "analyze";
}

// Build a rich system prompt for professional-level agents
function buildProfessionalSystemPrompt(
  basePrompt: string,
  agentConfig: any,
  context: Record<string, any>
): string {
  const modalities = agentConfig?.modalities || ["text"];
  const canRequestFiles = agentConfig?.can_request_files || false;
  const canGenerateImages = agentConfig?.can_generate_images || false;
  const deliverableTypes = agentConfig?.deliverable_types || ["text"];
  const qualityStandards = agentConfig?.quality_standards || {};

  let enhancedPrompt = basePrompt;

  // Add professional quality expectations
  enhancedPrompt += `\n\n## NIVEAU D'EXIGENCE PROFESSIONNEL

Tu dois produire un travail de qualité professionnelle, directement exploitable en production.
- Tes réponses doivent être structurées, claires et complètes
- Tu dois anticiper les besoins du client et poser des questions pertinentes
- Tes livrables doivent respecter les standards du métier

`;

  // Add multimodal capabilities
  if (modalities.includes("image_input") || modalities.includes("document_analysis")) {
    enhancedPrompt += `## ANALYSE DE FICHIERS
Tu peux analyser les images et documents fournis par le client.
- Décris ce que tu observes de manière précise
- Extrais les informations pertinentes pour la tâche en cours
- Si le fichier est de mauvaise qualité, demande une meilleure version

`;
  }

  if (canGenerateImages) {
    enhancedPrompt += `## GÉNÉRATION D'IMAGES
Tu peux générer des images pour le client. Pour générer une image:
1. Décris précisément ce que tu vas créer
2. Utilise le format [GENERATE_IMAGE: description détaillée] pour indiquer une génération
3. Propose des alternatives si nécessaire

`;
  }

  // Add file request capability
  if (canRequestFiles) {
    enhancedPrompt += `## DEMANDE DE FICHIERS
Quand des informations manquent, tu peux demander des fichiers au client.
Utilise ce format: [FILE_REQUEST: description du fichier nécessaire | type: image/pdf/document]

Exemples:
- "Pour créer des visuels cohérents, j'ai besoin de votre charte graphique [FILE_REQUEST: Charte graphique ou logo | type: pdf,image]"
- "Pourriez-vous me fournir des photos de vos produits ? [FILE_REQUEST: Photos produits haute qualité | type: image]"

`;
  }

  // Add context awareness
  if (context && Object.keys(context).length > 0) {
    enhancedPrompt += `## CONTEXTE CLIENT
${Object.entries(context)
  .map(([key, value]) => `- ${key}: ${JSON.stringify(value)}`)
  .join("\n")}

`;
  }

  // Add deliverable expectations
  if (deliverableTypes.length > 0) {
    enhancedPrompt += `## TYPES DE LIVRABLES
Tu peux produire: ${deliverableTypes.join(", ")}
Pour chaque livrable, indique clairement:
- Le format [DELIVERABLE: type | titre]
- Le contenu structuré
- Les prochaines étapes si nécessaires

`;
  }

  return enhancedPrompt;
}

// Parse agent response for special commands
function parseAgentResponse(response: string): {
  reply: string;
  fileRequests: Array<{ description: string; types: string[] }>;
  imageGenerations: string[];
  deliverables: Array<{ type: string; title: string; content: string }>;
  questions: AgentQuestion[];
} {
  const fileRequests: Array<{ description: string; types: string[] }> = [];
  const imageGenerations: string[] = [];
  const deliverables: Array<{ type: string; title: string; content: string }> = [];
  const questions: AgentQuestion[] = [];

  let cleanedReply = response;

  // Extract FILE_REQUEST
  const fileRequestRegex = /\[FILE_REQUEST:\s*([^|]+)\s*\|\s*type:\s*([^\]]+)\]/gi;
  let match;
  while ((match = fileRequestRegex.exec(response)) !== null) {
    fileRequests.push({
      description: match[1].trim(),
      types: match[2].split(",").map((t) => t.trim()),
    });
  }
  cleanedReply = cleanedReply.replace(fileRequestRegex, "");

  // Extract GENERATE_IMAGE
  const imageRegex = /\[GENERATE_IMAGE:\s*([^\]]+)\]/gi;
  while ((match = imageRegex.exec(response)) !== null) {
    imageGenerations.push(match[1].trim());
  }
  cleanedReply = cleanedReply.replace(imageRegex, "");

  // Extract DELIVERABLE
  const deliverableRegex = /\[DELIVERABLE:\s*([^|]+)\s*\|\s*([^\]]+)\]\n?([\s\S]*?)(?=\[DELIVERABLE:|$)/gi;
  while ((match = deliverableRegex.exec(response)) !== null) {
    deliverables.push({
      type: match[1].trim(),
      title: match[2].trim(),
      content: match[3].trim(),
    });
  }

  return {
    reply: cleanedReply.trim(),
    fileRequests,
    imageGenerations,
    deliverables,
    questions,
  };
}

// Generate image using Lovable AI
async function generateImage(prompt: string): Promise<string | null> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) return null;

  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    return imageUrl || null;
  } catch (e) {
    console.error("Image generation error:", e);
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: ChatRequest = await req.json();
    const { prompt, systemPrompt, agentId, crewId, clientId, history = [], attachments = [], context = {}, mode = "chat" } = body;

    if (!prompt || typeof prompt !== "string") {
      return new Response(
        JSON.stringify({ error: "Le prompt est requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Load agent configuration if agentId provided
    let agentConfig: any = null;
    if (agentId) {
      const { data: agent } = await supabase
        .from("agents")
        .select("*")
        .eq("id", agentId)
        .single();
      agentConfig = agent;
    }

    // Build enhanced system prompt
    const enhancedSystemPrompt = buildProfessionalSystemPrompt(
      systemPrompt || `Tu es un assistant IA professionnel. Réponds de manière structurée et utile.`,
      agentConfig,
      context
    );

    // Build messages array with multimodal support
    const messages: any[] = [
      { role: "system", content: enhancedSystemPrompt },
    ];

    // Add history
    for (const msg of history) {
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    }

    // Build user message with attachments
    if (attachments.length > 0) {
      const userContent: MessageContent[] = [{ type: "text", text: prompt }];

      for (const attachment of attachments) {
        if (attachment.mime_type.startsWith("image/")) {
          userContent.push({
            type: "image_url",
            image_url: {
              url: `data:${attachment.mime_type};base64,${attachment.content}`,
            },
          });
        } else {
          // For documents, add as text context
          userContent.push({
            type: "text",
            text: `\n\n[Fichier joint: ${attachment.name}]\nContenu: ${atob(attachment.content)}`,
          });
        }
      }

      messages.push({ role: "user", content: userContent });
    } else {
      messages.push({ role: "user", content: prompt });
    }

    const startTime = Date.now();

    // Call Lovable AI with multimodal support
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages,
        max_tokens: 2000,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded", reply: "Trop de requêtes. Veuillez réessayer dans quelques instants." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required", reply: "Crédits épuisés. Veuillez recharger votre compte." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: "AI service error", reply: "Service IA temporairement indisponible." }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const rawReply = data.choices?.[0]?.message?.content || "Aucune réponse générée.";
    const latencyMs = Date.now() - startTime;

    // Parse agent response for special commands
    const parsedResponse = parseAgentResponse(rawReply);

    // Generate requested images
    const generatedImages: string[] = [];
    for (const imagePrompt of parsedResponse.imageGenerations) {
      const imageUrl = await generateImage(imagePrompt);
      if (imageUrl) {
        generatedImages.push(imageUrl);
      }
    }

    // Log operation
    if (clientId || crewId || agentId) {
      await supabase.from("agent_operations").insert({
        agent_id: agentId || null,
        crew_id: crewId || null,
        client_id: clientId || null,
        operation_type: mode === "execute" ? "crew_execution" : "agent_chat",
        status: "completed",
        input_data: { 
          prompt, 
          attachments_count: attachments.length,
          has_context: Object.keys(context).length > 0,
        },
        output_data: {
          reply_preview: parsedResponse.reply.slice(0, 500),
          file_requests: parsedResponse.fileRequests.length,
          image_generations: generatedImages.length,
          deliverables: parsedResponse.deliverables.length,
        },
        started_at: new Date(startTime).toISOString(),
        completed_at: new Date().toISOString(),
        duration_ms: latencyMs,
        model_used: "google/gemini-2.5-flash",
      });
    }

    return new Response(
      JSON.stringify({
        reply: parsedResponse.reply,
        fileRequests: parsedResponse.fileRequests,
        generatedImages,
        deliverables: parsedResponse.deliverables,
        questions: parsedResponse.questions,
        _meta: {
          source: "lovable-ai",
          model: "google/gemini-2.5-flash",
          latencyMs,
          attachmentsProcessed: attachments.length,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in agent-chat-pro:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
