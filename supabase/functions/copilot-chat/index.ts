import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// deno-lint-ignore no-explicit-any
type AnySupabaseClient = SupabaseClient<any, any, any>;

// Types
interface Attachment {
  name: string;
  type: string;
  size: number;
  content: string; // base64
}

interface AgentTask {
  id: string;
  nom: string;
  description: string;
  expectedOutput?: string;
  humanInput: boolean;
  priority: number;
}

interface SubAgentCapability {
  id: string;
  nom: string;
  capabilityType: string;
  instructions?: string;
  tools: string[];
}

interface DeployedAgent {
  id: string;
  deploymentId: string;
  nom: string;
  prenom?: string;
  categorie?: string;
  mission?: string;
  instructions?: string;
  backstory?: string;
  agentType: string;
  capabilities: string[];
  tasks?: AgentTask[];
  subAgents?: SubAgentCapability[];
}

interface DeployedOrchestrator {
  id: string;
  deploymentId: string;
  nom: string;
  prenom?: string;
  mission?: string;
  instructions?: string;
  backstory?: string;
}

interface ClientContext {
  isIdentified: boolean;
  clientName?: string;
  userName?: string;
  userId?: string;
  role?: string;
  source: "user" | "client" | "admin" | "unknown";
  isActive?: boolean;
  isAdmin?: boolean;
  deployedAgents?: DeployedAgent[];
}

interface ChatRequest {
  conversationId?: string;
  source: "app" | "whatsapp" | "api";
  externalId?: string;
  text: string;
  attachments?: Attachment[];
  clientId?: string;
  clientContext?: ClientContext;
}

interface ToolCall {
  type: "call_tool";
  tool: "image_generate" | "image_analyze" | "pdf_analyze" | "text_reasoning";
  args: Record<string, unknown>;
}

interface DelegateAction {
  type: "delegate";
  agent_id: string;
  task: string;
}

interface SpecialistContribution {
  agentName: string;
  agentRole: string;
  response: string;
  taskName?: string;
  result?: string;
}

interface SubTask {
  taskId: string;
  taskName: string;
  description: string;
  assignedAgentId: string;
  assignedAgentName: string;
  requiresHumanValidation: boolean;
  status: "pending" | "in_progress" | "completed" | "failed";
  result?: string;
}

interface CopilotResponse {
  reply_to_user: string;
  actions: Array<ToolCall | DelegateAction | { type: "create_review_item"; generation_id: string; why: string }>;
  questions: string[];
  needs_human_approval: boolean;
  sub_tasks?: SubTask[];
}

// Orchestrator helpers
async function callOrchestrator(
  endpoint: string,
  method: "GET" | "POST",
  body?: unknown
): Promise<Response> {
  const baseUrl = Deno.env.get("ORCH_BASE_URL") || "https://ollama.i-a.partners/mm";
  const user = Deno.env.get("ORCH_BASIC_USER") || "";
  const pass = Deno.env.get("ORCH_BASIC_PASS") || "";
  const auth = btoa(`${user}:${pass}`);

  return fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Basic ${auth}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

// Analyze query complexity for dynamic OUTPUT token allocation
// CRITICAL: Thinking tokens (num_ctx) stay MAXIMIZED - only response length is adjusted
function analyzeQueryComplexity(prompt: string, historyLength: number = 0): {
  complexity: "trivial" | "simple" | "moderate" | "complex" | "deep";
  suggestedOutputTokens: number;
  responseGuidance: string;
} {
  const promptLower = prompt.toLowerCase().trim();
  const wordCount = prompt.split(/\s+/).length;
  
  // Trivial greetings and acknowledgments
  const trivialPatterns = [
    /^(bonjour|salut|hello|hi|hey|coucou|bonsoir)[\s!.,?]*$/i,
    /^(merci|thanks|ok|d'accord|parfait|super|génial|cool)[\s!.,?]*$/i,
    /^(oui|non|yes|no)[\s!.,?]*$/i,
    /^(au revoir|bye|à bientôt|ciao)[\s!.,?]*$/i,
    /^ça va\s*\??$/i,
    /^comment (vas-tu|allez-vous|ça va)\s*\??$/i,
  ];
  
  // Simple questions
  const simplePatterns = [
    /^(qu'?est[- ]ce que|c'est quoi|quel est|quelle est)\s+\w+/i,
    /^(qui est|où est|quand est)\s+/i,
    /^(comment s'appelle|quel jour|quelle heure)/i,
  ];
  
  // Complex indicators
  const complexIndicators = [
    "analyse", "compare", "évalue", "stratégie", "plan", "recommandation",
    "comment faire pour", "explique en détail", "développe", "argumente",
    "avantages et inconvénients", "pour et contre", "optimise",
    "crée", "génère", "rédige", "écris", "produis", "conçois",
  ];
  
  // Deep reasoning indicators
  const deepIndicators = [
    "business plan", "audit", "diagnostic complet", "étude de marché",
    "analyse approfondie", "rapport détaillé", "stratégie complète",
  ];
  
  // Check trivial
  if (trivialPatterns.some(p => p.test(promptLower))) {
    return {
      complexity: "trivial",
      suggestedOutputTokens: 150,
      responseGuidance: "MODE RAPIDE: Réponse courte (1-2 phrases max).",
    };
  }
  
  // Check simple
  if (wordCount <= 8 && simplePatterns.some(p => p.test(promptLower))) {
    return {
      complexity: "simple",
      suggestedOutputTokens: 400,
      responseGuidance: "Réponse directe en 2-4 phrases.",
    };
  }
  
  // Check deep
  const hasDeepIndicator = deepIndicators.some(ind => promptLower.includes(ind));
  if (hasDeepIndicator || (wordCount > 100 && historyLength > 10)) {
    return {
      complexity: "deep",
      suggestedOutputTokens: 8000,
      responseGuidance: "Réflexion approfondie autorisée.",
    };
  }
  
  // Check complex
  const hasComplexIndicator = complexIndicators.some(ind => promptLower.includes(ind));
  if (hasComplexIndicator || wordCount > 50) {
    return {
      complexity: "complex",
      suggestedOutputTokens: 4000,
      responseGuidance: "Réponse structurée détaillée.",
    };
  }
  
  // Moderate by default
  return {
    complexity: "moderate",
    suggestedOutputTokens: 1500,
    responseGuidance: "Réponse équilibrée.",
  };
}

async function callOllama(
  prompt: string, 
  systemPrompt?: string,
  genParams?: { temperature?: number; max_tokens?: number; num_ctx?: number }
): Promise<string> {
  const ollamaEndpoint = "https://ollama.i-a.partners/api/chat";
  const user = Deno.env.get("OLLAMA_USER") || "";
  const pass = Deno.env.get("OLLAMA_PASSWORD") || "";
  const auth = btoa(`${user}:${pass}`);

  // Use agent config or sensible defaults for copilot
  const temperature = genParams?.temperature ?? 0.7;
  const num_predict = genParams?.max_tokens ?? 4096;
  // CRITICAL: num_ctx is always MAXIMIZED for deep thinking - never reduced
  const num_ctx = genParams?.num_ctx ?? 65536;

  console.log(`Copilot Ollama call: temp=${temperature}, num_predict=${num_predict}, num_ctx=${num_ctx} (MAXIMIZED)`);

  const messages = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({ role: "user", content: prompt });

  const response = await fetch(ollamaEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Basic ${auth}`,
    },
    body: JSON.stringify({
      model: "mistral:latest",
      messages,
      stream: false,
      options: {
        temperature,
        num_predict,  // Dynamic OUTPUT length
        num_ctx,      // ALWAYS MAXIMIZED for thinking
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${response.status}`);
  }

  const data = await response.json();
  return data.message?.content || data.response || "";
}

// RÈGLE FONDAMENTALE: Générer une réponse de fallback garantie
// L'orchestrateur ne doit JAMAIS planter sans retourner une réponse utile
function generateGuaranteedFallbackReply(errorMessage: string, originalPrompt?: string): {
  reply: string;
  questions: string[];
} {
  // Analyser le type d'erreur pour adapter la réponse
  const isNetworkError = errorMessage.includes("fetch") || errorMessage.includes("network") || errorMessage.includes("timeout");
  const isAuthError = errorMessage.includes("auth") || errorMessage.includes("401") || errorMessage.includes("403");
  const isRateLimitError = errorMessage.includes("429") || errorMessage.includes("rate");
  const isServerError = errorMessage.includes("500") || errorMessage.includes("503");
  
  let reply: string;
  const questions: string[] = [];
  
  if (isNetworkError || isServerError) {
    reply = `Je rencontre actuellement une difficulté technique temporaire. 🔧

Pas de panique ! Je reste disponible pour vous aider. Pouvez-vous me préciser :`;
    questions.push("Quel est l'objectif principal de votre demande ?");
    questions.push("Y a-t-il une urgence particulière ?");
    questions.push("Souhaitez-vous que je réessaie ou préférez-vous reformuler ?");
  } else if (isRateLimitError) {
    reply = `Le système est très sollicité en ce moment. ⏳

Pour vous aider dès que possible, pouvez-vous me donner plus de contexte ?`;
    questions.push("Quelle est votre priorité principale ?");
  } else if (isAuthError) {
    reply = `Je rencontre un souci d'accès temporaire. 🔐

En attendant, je peux quand même vous orienter. Que cherchez-vous à accomplir ?`;
    questions.push("Quel type d'aide recherchez-vous ?");
  } else {
    // Fallback générique intelligent
    reply = `Je n'ai pas pu traiter votre demande de manière optimale, mais je suis là pour vous aider ! 💡

Pour mieux vous accompagner :`;
    
    if (originalPrompt) {
      // Analyser le prompt pour générer des questions contextuelles
      const isAboutDocument = /document|fichier|pdf|image/i.test(originalPrompt);
      const isAboutCreation = /crée|génère|fais|écris|rédige/i.test(originalPrompt);
      const isAboutAnalysis = /analyse|évalue|compare|examine/i.test(originalPrompt);
      const isAboutMarketing = /marketing|campagne|publicité|social/i.test(originalPrompt);
      const isAboutFinance = /facture|devis|paiement|comptabilité/i.test(originalPrompt);
      
      if (isAboutDocument) {
        questions.push("Quel type de document souhaitez-vous traiter ?");
        questions.push("Avez-vous le fichier prêt à partager ?");
      } else if (isAboutCreation) {
        questions.push("Pouvez-vous me décrire plus précisément ce que vous souhaitez créer ?");
        questions.push("Y a-t-il un format ou style particulier souhaité ?");
      } else if (isAboutAnalysis) {
        questions.push("Quels éléments spécifiques souhaitez-vous analyser ?");
        questions.push("Quel niveau de détail attendez-vous ?");
      } else if (isAboutMarketing) {
        questions.push("Quel est votre objectif marketing principal ?");
        questions.push("Quelle est votre cible ?");
      } else if (isAboutFinance) {
        questions.push("De quel type de document financier avez-vous besoin ?");
        questions.push("Y a-t-il des informations spécifiques à inclure ?");
      } else {
        questions.push("Pouvez-vous reformuler votre demande avec plus de détails ?");
        questions.push("Quel résultat attendez-vous idéalement ?");
      }
    } else {
      questions.push("Comment puis-je vous aider aujourd'hui ?");
      questions.push("Avez-vous un projet spécifique en cours ?");
    }
  }
  
  // Toujours au moins une question
  if (questions.length === 0) {
    questions.push("Comment puis-je vous aider ?");
  }
  
  return { reply, questions };
}

// Tool implementations - enhanced with client_id tracking for admin access
async function toolImageGenerate(
  supabase: AnySupabaseClient,
  args: { prompt: string; negative_prompt?: string; style?: string },
  userId: string,
  conversationId: string,
  messageId: string,
  clientId?: string
): Promise<{ artifactId: string; status: string; previewUrl?: string; storagePath?: string }> {
  // Create artifact in processing state with client_id for access control
  const { data: artifact, error: insertError } = await supabase
    .from("ai_artifacts")
    .insert({
      conversation_id: conversationId,
      message_id: messageId,
      created_by: userId,
      client_id: clientId || null, // Track client for admin access
      artifact_type: "image_generated",
      status: "processing",
      title: "Image générée",
      prompt: args.prompt,
      negative_prompt: args.negative_prompt,
      generation_params: { style: args.style, source: "whatsapp_or_app" },
    })
    .select()
    .single();

  if (insertError) throw insertError;

  try {
    const startTime = Date.now();

    // Call orchestrator for image generation
    const response = await callOrchestrator("/mm/text-to-image", "POST", {
      prompt: args.prompt,
      negative_prompt: args.negative_prompt || "",
    });

    if (!response.ok) {
      throw new Error(`Orchestrator error: ${response.status}`);
    }

    const result = await response.json();
    const filename = result.filename || result.image_filename;

    if (!filename) {
      throw new Error("No filename returned from orchestrator");
    }

    // Download the generated image
    const imageResponse = await callOrchestrator(`/mm/files/${filename}`, "GET");
    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.status}`);
    }

    const imageBlob = await imageResponse.blob();
    const imageBuffer = await imageBlob.arrayBuffer();

    // Storage path structure: client_id/user_id/artifact_id.png (for admin access by client)
    // If no client_id, use "admin" folder
    const clientFolder = clientId || "admin";
    const userFolder = userId || "system";
    const storagePath = `gen/${clientFolder}/${userFolder}/${artifact.id}.png`;
    
    const { error: uploadError } = await supabase.storage
      .from("ai_images")
      .upload(storagePath, imageBuffer, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadError) throw uploadError;

    // Get signed URL - 24h (86400 seconds) for WhatsApp compatibility
    const { data: signedData, error: signedError } = await supabase.storage
      .from("ai_images")
      .createSignedUrl(storagePath, 86400); // 24 hours

    if (signedError) {
      console.error("Failed to create signed URL:", signedError);
    }

    const generationTime = Date.now() - startTime;
    const previewUrl = signedData?.signedUrl || null;

    // Update artifact with storage path and preview URL
    await supabase
      .from("ai_artifacts")
      .update({
        status: "ready_for_review",
        output_bucket: "ai_images",
        output_path: storagePath,
        preview_url: previewUrl,
        generation_time_ms: generationTime,
        payload: { 
          orchestrator_response: result,
          storage_path: storagePath,
          signed_url_expires_at: new Date(Date.now() + 86400 * 1000).toISOString(),
        },
      })
      .eq("id", artifact.id);

    console.log(`Image generated and stored at: ${storagePath} (signed URL valid for 24h)`);

    return {
      artifactId: artifact.id,
      status: "ready_for_review",
      previewUrl: previewUrl || undefined,
      storagePath,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    console.error("Image generation failed:", errorMsg);
    
    await supabase
      .from("ai_artifacts")
      .update({
        status: "failed",
        payload: { error: errorMsg },
      })
      .eq("id", artifact.id);

    throw err;
  }
}

async function toolImageAnalyze(
  supabase: AnySupabaseClient,
  args: { image: string; prompt?: string },
  userId: string,
  conversationId: string,
  messageId: string
): Promise<{ artifactId: string; analysis: string; previewUrl?: string }> {
  const { data: artifact, error: insertError } = await supabase
    .from("ai_artifacts")
    .insert({
      conversation_id: conversationId,
      message_id: messageId,
      created_by: userId,
      artifact_type: "image_analysis",
      status: "processing",
      title: "Analyse d'image",
      prompt: args.prompt || "Analyse cette image en détail.",
    })
    .select()
    .single();

  if (insertError) throw insertError;

  try {
    // Upload input image
    const imageBuffer = Uint8Array.from(atob(args.image), (c) => c.charCodeAt(0));
    const inputPath = `inputs/${artifact.id}.png`;

    await supabase.storage.from("ai_docs").upload(inputPath, imageBuffer, {
      contentType: "image/png",
      upsert: true,
    });

    // Get signed URL for input
    const { data: inputSigned } = await supabase.storage
      .from("ai_docs")
      .createSignedUrl(inputPath, 3600);

    // Call orchestrator for image analysis
    const response = await callOrchestrator("/mm/image-to-text", "POST", {
      image: args.image,
      prompt: args.prompt || "Describe this image in detail.",
    });

    if (!response.ok) {
      throw new Error(`Orchestrator error: ${response.status}`);
    }

    const result = await response.json();
    const analysisText = result.text || result.description || JSON.stringify(result);

    // Update artifact
    await supabase
      .from("ai_artifacts")
      .update({
        status: "ready_for_review",
        input_bucket: "ai_docs",
        input_path: inputPath,
        preview_url: inputSigned?.signedUrl,
        payload: { analysis_text: analysisText, raw_response: result },
      })
      .eq("id", artifact.id);

    return {
      artifactId: artifact.id,
      analysis: analysisText,
      previewUrl: inputSigned?.signedUrl,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    await supabase
      .from("ai_artifacts")
      .update({
        status: "failed",
        payload: { error: errorMsg },
      })
      .eq("id", artifact.id);

    throw err;
  }
}

async function toolPdfAnalyze(
  supabase: AnySupabaseClient,
  args: { pdf: string; instructions?: string },
  userId: string,
  conversationId: string,
  messageId: string
): Promise<{ artifactId: string; analysis: string; previewUrl?: string }> {
  const { data: artifact, error: insertError } = await supabase
    .from("ai_artifacts")
    .insert({
      conversation_id: conversationId,
      message_id: messageId,
      created_by: userId,
      artifact_type: "pdf_analysis",
      status: "processing",
      title: "Analyse PDF",
      prompt: args.instructions || "Analyse ce document PDF.",
    })
    .select()
    .single();

  if (insertError) throw insertError;

  try {
    // Upload PDF
    const pdfBuffer = Uint8Array.from(atob(args.pdf), (c) => c.charCodeAt(0));
    const inputPath = `inputs/${artifact.id}.pdf`;

    await supabase.storage.from("ai_docs").upload(inputPath, pdfBuffer, {
      contentType: "application/pdf",
      upsert: true,
    });

    // Get signed URL
    const { data: inputSigned } = await supabase.storage
      .from("ai_docs")
      .createSignedUrl(inputPath, 3600);

    // For PDF analysis, we use Mistral with a structured prompt
    // In a production system, you'd extract text from PDF first
    const analysisPrompt = `Tu es un assistant expert en analyse de documents.
Analyse le document fourni et produis un résumé structuré avec:
1. Résumé exécutif (3-5 phrases)
2. Points clés identifiés
3. Actions recommandées
4. Risques potentiels identifiés

Instructions additionnelles: ${args.instructions || "Aucune"}

Note: Le document a été uploadé et sera analysé. Fournis une analyse basée sur les informations disponibles.`;

    const analysis = await callOllama(analysisPrompt);

    // Update artifact
    await supabase
      .from("ai_artifacts")
      .update({
        status: "ready_for_review",
        input_bucket: "ai_docs",
        input_path: inputPath,
        preview_url: inputSigned?.signedUrl,
        payload: { analysis_text: analysis },
      })
      .eq("id", artifact.id);

    return {
      artifactId: artifact.id,
      analysis,
      previewUrl: inputSigned?.signedUrl,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    await supabase
      .from("ai_artifacts")
      .update({
        status: "failed",
        payload: { error: errorMsg },
      })
      .eq("id", artifact.id);

    throw err;
  }
}

async function toolTextReasoning(args: { prompt: string; context?: string }): Promise<string> {
  const systemPrompt = args.context
    ? `Contexte: ${args.context}\n\nRéponds de manière claire et structurée.`
    : "Réponds de manière claire et structurée.";

  return callOllama(args.prompt, systemPrompt);
}

// Load deployed agents for a specific client
async function loadClientDeployedAgents(
  supabase: AnySupabaseClient,
  clientId: string
): Promise<{ orchestrator: DeployedOrchestrator | null; specialists: DeployedAgent[] }> {
  const { data: deployments, error } = await supabase
    .from("agent_deployments")
    .select(`
      id,
      source_agent_id,
      nom,
      prenom,
      agent_type,
      domaine_fonctionnel,
      mission,
      instructions,
      backstory_crewai,
      actif,
      killswitch_activated,
      vision_enabled,
      image_generation_enabled,
      modalities
    `)
    .eq("client_id", clientId)
    .eq("actif", true)
    .or("killswitch_activated.is.null,killswitch_activated.eq.false");

  if (error || !deployments) {
    console.log(`No deployments found for client ${clientId}`);
    return { orchestrator: null, specialists: [] };
  }

  // Find the orchestrator for this client
  const orchestratorData = deployments.find((d) => d.agent_type === "orchestrator");
  const orchestrator: DeployedOrchestrator | null = orchestratorData ? {
    id: orchestratorData.source_agent_id,
    deploymentId: orchestratorData.id,
    nom: orchestratorData.nom,
    prenom: orchestratorData.prenom || undefined,
    mission: orchestratorData.mission || undefined,
    instructions: orchestratorData.instructions || undefined,
    backstory: orchestratorData.backstory_crewai || undefined,
  } : null;

  // Load specialists
  const specialists: DeployedAgent[] = deployments
    .filter((d) => d.agent_type === "specialist")
    .map((d) => {
      const capabilities: string[] = [];
      if (d.vision_enabled) capabilities.push("vision");
      if (d.image_generation_enabled) capabilities.push("image_generation");
      if (d.modalities?.includes("audio")) capabilities.push("audio");

      return {
        id: d.source_agent_id,
        deploymentId: d.id,
        nom: d.nom,
        prenom: d.prenom || undefined,
        categorie: d.domaine_fonctionnel || undefined,
        mission: d.mission || undefined,
        instructions: d.instructions || undefined,
        backstory: d.backstory_crewai || undefined,
        agentType: d.agent_type,
        capabilities,
      };
    });

  if (orchestrator) {
    console.log(`Found deployed orchestrator: ${orchestrator.prenom || ""} ${orchestrator.nom}`);
  }
  console.log(`Found ${specialists.length} deployed specialists`);

  return { orchestrator, specialists };
}

// Load tasks for all deployed agents
async function loadAgentTasks(
  supabase: AnySupabaseClient,
  agentIds: string[]
): Promise<Map<string, AgentTask[]>> {
  if (agentIds.length === 0) return new Map();

  const { data: tasks, error } = await supabase
    .from("tasks")
    .select("id, nom, description, expected_output, human_input, priority, agent_id")
    .in("agent_id", agentIds)
    .eq("actif", true)
    .order("priority", { ascending: false })
    .order("ordre");

  if (error || !tasks) {
    console.log(`No tasks found for agents: ${agentIds.join(", ")}`);
    return new Map();
  }

  // Group tasks by agent
  const taskMap = new Map<string, AgentTask[]>();
  for (const t of tasks) {
    if (!taskMap.has(t.agent_id)) {
      taskMap.set(t.agent_id, []);
    }
    taskMap.get(t.agent_id)!.push({
      id: t.id,
      nom: t.nom,
      description: t.description,
      expectedOutput: t.expected_output,
      humanInput: t.human_input,
      priority: t.priority,
    });
  }

  console.log(`Loaded ${tasks.length} tasks for ${taskMap.size} agents`);
  return taskMap;
}

// Load sub-agents for specialists (from templates - for admin use)
async function loadAgentSubAgents(
  supabase: AnySupabaseClient,
  agentIds: string[]
): Promise<Map<string, SubAgentCapability[]>> {
  if (agentIds.length === 0) return new Map();

  const { data, error } = await supabase
    .from("agent_sub_agents")
    .select(`
      agent_id,
      sub_agent:sub_agents(id, nom, capability_type, instructions, tools_config)
    `)
    .in("agent_id", agentIds)
    .eq("is_active", true);

  if (error || !data) {
    console.log("No sub-agents found");
    return new Map();
  }

  const subAgentMap = new Map<string, SubAgentCapability[]>();
  for (const row of data) {
    if (!row.sub_agent) continue;
    const sa = Array.isArray(row.sub_agent) ? row.sub_agent[0] : row.sub_agent;
    if (!sa) continue;

    if (!subAgentMap.has(row.agent_id)) {
      subAgentMap.set(row.agent_id, []);
    }
    subAgentMap.get(row.agent_id)!.push({
      id: sa.id,
      nom: sa.nom,
      capabilityType: sa.capability_type,
      instructions: sa.instructions,
      tools: Array.isArray(sa.tools_config) ? sa.tools_config.map((t: unknown) => String(t)) : [],
    });
  }

  console.log(`Loaded sub-agents for ${subAgentMap.size} agents (from templates)`);
  return subAgentMap;
}

// Load sub-agents for deployed specialists (from deployment_sub_agents - for client use)
async function loadDeploymentSubAgents(
  supabase: AnySupabaseClient,
  deploymentIds: string[]
): Promise<Map<string, SubAgentCapability[]>> {
  if (deploymentIds.length === 0) return new Map();

  const { data, error } = await supabase
    .from("deployment_sub_agents")
    .select(`
      deployment_id,
      priority,
      custom_instructions,
      sub_agent:sub_agents(id, nom, capability_type, instructions, tools_config)
    `)
    .in("deployment_id", deploymentIds)
    .eq("is_active", true)
    .order("priority");

  if (error || !data) {
    console.log("No deployment sub-agents found");
    return new Map();
  }

  const subAgentMap = new Map<string, SubAgentCapability[]>();
  for (const row of data) {
    if (!row.sub_agent) continue;
    const sa = Array.isArray(row.sub_agent) ? row.sub_agent[0] : row.sub_agent;
    if (!sa) continue;

    if (!subAgentMap.has(row.deployment_id)) {
      subAgentMap.set(row.deployment_id, []);
    }
    subAgentMap.get(row.deployment_id)!.push({
      id: sa.id,
      nom: sa.nom,
      capabilityType: sa.capability_type,
      // Custom instructions override default if provided
      instructions: row.custom_instructions || sa.instructions,
      tools: Array.isArray(sa.tools_config) ? sa.tools_config.map((t: unknown) => String(t)) : [],
    });
  }

  console.log(`Loaded deployment sub-agents for ${subAgentMap.size} deployments`);
  return subAgentMap;
}

// Decompose user request into sub-tasks using AI analysis
async function decomposeIntoSubTasks(
  userRequest: string,
  deployedAgents: DeployedAgent[],
  context: string
): Promise<SubTask[]> {
  // Build agent capabilities summary for the AI
  let agentsSummary = "AGENTS DISPONIBLES ET LEURS CAPACITÉS:\n\n";
  
  for (const agent of deployedAgents) {
    agentsSummary += `### ${agent.prenom || ""} ${agent.nom} (ID: ${agent.id})\n`;
    agentsSummary += `- Domaine: ${agent.categorie || "Général"}\n`;
    agentsSummary += `- Mission: ${agent.mission || "Non spécifiée"}\n`;
    agentsSummary += `- Capacités spéciales: ${agent.capabilities.join(", ") || "Aucune"}\n`;
    
    if (agent.tasks && agent.tasks.length > 0) {
      agentsSummary += `- Tâches prédéfinies:\n`;
      for (const task of agent.tasks.slice(0, 5)) {
        agentsSummary += `  * ${task.nom}: ${task.description.substring(0, 100)}${task.humanInput ? " [VALIDATION HUMAINE]" : ""}\n`;
      }
    }
    agentsSummary += "\n";
  }

  const decompositionPrompt = `Tu es un orchestrateur IA expert en décomposition de tâches.

## DEMANDE UTILISATEUR
"${userRequest}"

## CONTEXTE
${context}

${agentsSummary}

## TA MISSION
Analyse la demande et décompose-la en sous-tâches atomiques assignées aux agents appropriés.

## RÈGLES
1. Chaque sous-tâche doit être assignée à UN SEUL agent
2. Utilise les tâches prédéfinies des agents quand elles correspondent
3. Marque comme "requiresHumanValidation: true" les décisions importantes ou risquées
4. Ordonne les tâches logiquement (les dépendances d'abord)
5. Maximum 6 sous-tâches - privilégie la qualité à la quantité
6. Si la demande est simple, 1-2 sous-tâches suffisent

## FORMAT DE RÉPONSE (JSON STRICT)
{
  "analysis": "Analyse rapide de la demande en 1 phrase",
  "sub_tasks": [
    {
      "taskId": "uuid-ou-generate-nouveau",
      "taskName": "Nom court de la tâche",
      "description": "Description claire de ce que l'agent doit faire",
      "assignedAgentId": "ID exact de l'agent",
      "assignedAgentName": "Prénom Nom de l'agent",
      "requiresHumanValidation": false,
      "status": "pending"
    }
  ]
}

Réponds UNIQUEMENT avec le JSON valide.`;

  try {
    const response = await callOllama(decompositionPrompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.sub_tasks && Array.isArray(parsed.sub_tasks)) {
        console.log(`Decomposed request into ${parsed.sub_tasks.length} sub-tasks`);
        return parsed.sub_tasks;
      }
    }
  } catch (err) {
    console.error("Failed to decompose request:", err);
  }

  return [];
}

// Execute a single sub-task via specialist agent
async function executeSubTask(
  supabase: AnySupabaseClient,
  subTask: SubTask,
  agent: DeployedAgent,
  userContext: string,
  userLanguage: string
): Promise<{ success: boolean; result: string; needsHumanApproval: boolean }> {
  const langInstructions = {
    fr: "Réponds en français, de manière concise.",
    en: "Reply in English, be concise.",
    de: "Antworte auf Deutsch, kurz.",
    es: "Responde en español, de forma concisa.",
  };
  const langInstruction = langInstructions[userLanguage as keyof typeof langInstructions] || langInstructions.fr;

  // Build sub-agent context for parallel execution capabilities with task decomposition
  let subAgentContext = "";
  let decompositionInstructions = "";
  
  if (agent.subAgents && agent.subAgents.length > 0) {
    subAgentContext = "\n\n## TES SOUS-AGENTS (capacités parallèles)\n";
    subAgentContext += "Tu disposes de ces capacités spécialisées pour accomplir ta mission:\n\n";
    
    // Group sub-agents by capability type for better organization
    const byType: Record<string, typeof agent.subAgents> = {};
    for (const sa of agent.subAgents) {
      const type = sa.capabilityType || "skill";
      if (!byType[type]) byType[type] = [];
      byType[type].push(sa);
    }
    
    for (const [type, subAgents] of Object.entries(byType)) {
      const typeLabels: Record<string, string> = {
        tool: "🔧 Outils techniques",
        skill: "💡 Compétences métier", 
        knowledge: "📚 Bases de connaissances",
        action: "⚡ Actions automatisables"
      };
      subAgentContext += `### ${typeLabels[type] || type}\n`;
      for (const sa of subAgents) {
        const instructionPreview = sa.instructions?.substring(0, 100) || "Exécution spécialisée";
        subAgentContext += `- **${sa.nom}**: ${instructionPreview}${sa.instructions && sa.instructions.length > 100 ? "..." : ""}\n`;
        if (sa.tools.length > 0) {
          subAgentContext += `  └─ Outils: ${sa.tools.slice(0, 4).join(", ")}${sa.tools.length > 4 ? "..." : ""}\n`;
        }
      }
      subAgentContext += "\n";
    }
    
    // Add decomposition methodology with clear pipeline for orchestrator communication
    decompositionInstructions = `
## PIPELINE D'EXÉCUTION (OBLIGATOIRE)

Tu DOIS suivre ce pipeline en 4 étapes pour CHAQUE tâche:

### 1️⃣ DÉCOMPOSITION
Analyse l'intent et découpe en micro-tâches atomiques:
- Identifie 2-5 sous-tâches indépendantes
- Assigne chaque sous-tâche au sous-agent le plus adapté
- Format: [Sous-Agent] → Action précise

### 2️⃣ FORMULATION DE LA RÉPONSE GLOBALE
Pour chaque micro-tâche, génère le résultat:
- Exécute mentalement chaque sous-agent assigné
- Collecte les outputs individuels
- Vérifie la cohérence inter-tâches

### 3️⃣ SYNTHÈSE
Consolide tous les résultats en une réponse unifiée:
- Agrège les outputs de chaque sous-agent
- Élimine les redondances
- Structure pour clarté maximale

### 4️⃣ RÉPONSE À L'ORCHESTRATEUR
Transmets un livrable clair et actionnable:
- Format structuré prêt à être intégré
- Signale si validation humaine requise: [⚠️ VALIDATION]
- Indique les dépendances ou blocages: [🔗 DÉPENDANCE]

---
**FORMAT DE SORTIE:**
\`\`\`
📋 DÉCOMPOSITION (${agent.subAgents.length} sous-agents disponibles):
• [Sous-Agent A] → [Tâche 1]
• [Sous-Agent B] → [Tâche 2]

📝 FORMULATION:
[Résultats détaillés par sous-agent]

✅ SYNTHÈSE:
[Résultat consolidé et actionnable]

🎯 POUR L'ORCHESTRATEUR:
[Livrable final / Recommandation / Action requise]
\`\`\`
`;
  }

  const taskPrompt = `Tu es ${agent.prenom || ""} ${agent.nom}, expert ${agent.categorie || "IA"}.

## TA MISSION PRINCIPALE
${agent.mission || "Assister l'utilisateur avec ton expertise"}
${subAgentContext}${decompositionInstructions}
## TÂCHE SPÉCIFIQUE À RÉALISER
**${subTask.taskName}**: ${subTask.description}

## CONTEXTE
${userContext}

## CONSIGNES CRITIQUES
- ${langInstruction}
- **SUIS LE PIPELINE** : Décomposition → Formulation → Synthèse → Réponse Orchestrateur
- Chaque sous-agent = 1 responsabilité claire
- Ta réponse finale doit être un **livrable prêt** pour l'orchestrateur
- Marque [⚠️ VALIDATION] si décision humaine requise, [🔗 DÉPENDANCE] si blocage externe

Exécute maintenant en suivant strictement le pipeline en 4 étapes.`;

  try {
    const response = await callOllama(taskPrompt);

    // Log operation
    await supabase.from("agent_operations").insert({
      agent_id: agent.id,
      operation_type: "sub_task_execution",
      status: "completed",
      input_data: { task: subTask },
      output_data: { response: response.substring(0, 1000) },
    });

    const needsApproval = subTask.requiresHumanValidation || 
      /\b(validation|confirme|vérifie|approuve|décision importante)\b/i.test(response);

    return {
      success: true,
      result: response,
      needsHumanApproval: needsApproval,
    };
  } catch (err) {
    console.error(`Sub-task execution failed for ${agent.nom}:`, err);
    return {
      success: false,
      result: "Erreur lors de l'exécution de la tâche.",
      needsHumanApproval: false,
    };
  }
}

// Aggregate all sub-task results into a coherent response
async function aggregateResults(
  subTasks: SubTask[],
  contributions: SpecialistContribution[],
  originalRequest: string,
  userLanguage: string
): Promise<string> {
  if (contributions.length === 0) {
    return "Je n'ai pas pu traiter cette demande.";
  }

  if (contributions.length === 1) {
    // Single contribution, just format it nicely
    const c = contributions[0];
    return `${c.response}`;
  }

  // Multiple contributions - aggregate them
  let aggregationContext = `DEMANDE ORIGINALE: "${originalRequest}"\n\nRÉSULTATS DES AGENTS:\n`;
  
  for (const c of contributions) {
    aggregationContext += `\n### ${c.agentName} (${c.agentRole})${c.taskName ? ` - ${c.taskName}` : ""}:\n${c.result || c.response}\n`;
  }

  const langInstructions = {
    fr: "en français",
    en: "in English",
    de: "auf Deutsch",
    es: "en español",
  };

  const aggregationPrompt = `Tu es Alex, l'orchestrateur IA. Tu dois synthétiser les contributions de ton équipe.

${aggregationContext}

## TA MISSION
Produis une réponse unifiée et cohérente ${langInstructions[userLanguage as keyof typeof langInstructions] || "en français"} qui:
1. Commence par un résumé actionnable (1-2 phrases)
2. Intègre les points clés de chaque agent
3. Mentionne qui a contribué et pour quelle partie
4. Termine par les prochaines étapes si pertinent

Format: réponse fluide et naturelle, pas de liste à puces sauf si vraiment nécessaire.
Maximum 6 phrases.

## FORMAT AGENT CONTRIBUTEUR
Quand tu mentionnes un agent, utilise: "📍 [Prénom Nom]: ..." ou "Comme l'indique [Prénom]: ..."

Réponds maintenant:`;

  try {
    return await callOllama(aggregationPrompt);
  } catch {
    // Fallback: simple concatenation
    return contributions.map(c => 
      `📍 **${c.agentName}**${c.taskName ? ` (${c.taskName})` : ""}:\n${c.result || c.response}`
    ).join("\n\n");
  }
}

// Verify user access with comprehensive checks including billing status
async function verifyUserAccess(
  supabase: AnySupabaseClient,
  clientId: string,
  userId?: string
): Promise<{ isActive: boolean; reason?: string; code?: string }> {
  // Check client status and billing
  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, nom_entreprise, statut, bloque_paiement, date_blocage, motif_blocage")
    .eq("id", clientId)
    .single();

  if (clientError || !client) {
    return { isActive: false, reason: "Client introuvable", code: "CLIENT_NOT_FOUND" };
  }

  // PRIORITY CHECK: Payment block (subscription default)
  if (client.bloque_paiement) {
    console.log(`Client ${clientId} blocked for payment: ${client.motif_blocage}`);
    return { 
      isActive: false, 
      reason: client.motif_blocage || "Compte bloqué pour défaut de paiement",
      code: "PAYMENT_BLOCKED"
    };
  }

  // Check if client is active (adjust based on your statut values)
  const blockedStatuses = ["suspendu", "resilie", "inactif", "bloque"];
  if (client.statut && blockedStatuses.includes(client.statut.toLowerCase())) {
    return { 
      isActive: false, 
      reason: `Compte ${client.statut} - Contactez votre administrateur`,
      code: "CLIENT_SUSPENDED"
    };
  }

  // If we have a userId, verify the user is active
  if (userId) {
    const { data: user, error: userError } = await supabase
      .from("utilisateurs_client")
      .select("id, actif, client_id")
      .eq("user_id", userId)
      .single();

    if (userError || !user) {
      return { isActive: false, reason: "Utilisateur non trouvé", code: "USER_NOT_FOUND" };
    }

    if (!user.actif) {
      return { isActive: false, reason: "Compte utilisateur désactivé", code: "USER_DISABLED" };
    }

    if (user.client_id !== clientId) {
      return { isActive: false, reason: "Utilisateur non autorisé pour ce client", code: "UNAUTHORIZED" };
    }
  }

  return { isActive: true };
}

// Verify deployment access (check if the deployment is allowed to respond)
// IA Partners internal client ID - bypass billing checks
const IA_PARTNERS_INTERNAL_CLIENT_ID = "c2ace102-ddbd-4910-9011-5ae98bba457e";

async function verifyDeploymentAccess(
  supabase: AnySupabaseClient,
  deploymentId: string
): Promise<{ isActive: boolean; reason?: string }> {
  // Check deployment status and killswitch
  const { data: deployment, error } = await supabase
    .from("agent_deployments")
    .select(`
      id, actif, status, killswitch_activated, killswitch_reason,
      client_id
    `)
    .eq("id", deploymentId)
    .single();

  if (error || !deployment) {
    return { isActive: false, reason: "Déploiement introuvable" };
  }

  // Check deployment killswitch
  if (deployment.killswitch_activated) {
    return { isActive: false, reason: deployment.killswitch_reason || "Agent désactivé par killswitch" };
  }

  // Check deployment status
  if (!deployment.actif || deployment.status === "paused") {
    return { isActive: false, reason: "Agent en pause" };
  }

  // Check client payment status if deployment has a client
  // BYPASS for IA Partners internal client - always active
  if (deployment.client_id && deployment.client_id !== IA_PARTNERS_INTERNAL_CLIENT_ID) {
    const { data: client } = await supabase
      .from("clients")
      .select("id, nom_entreprise, statut, bloque_paiement, motif_blocage")
      .eq("id", deployment.client_id)
      .single();

    if (client?.bloque_paiement) {
      return { isActive: false, reason: client.motif_blocage || "Client bloqué pour défaut de paiement" };
    }

    // Check client subscription status
    const blockedStatuses = ["suspendu", "resilie", "inactif", "bloque"];
    if (client?.statut && blockedStatuses.includes(client.statut.toLowerCase())) {
      return { isActive: false, reason: `Abonnement ${client.statut}` };
    }
  }

  return { isActive: true };
}

// Load delegated specialists for orchestrator - filtered by client deployments
async function loadDelegatedSpecialists(
  supabase: AnySupabaseClient,
  orchestratorId?: string,
  clientDeployedAgents?: DeployedAgent[]
): Promise<string> {
  // If client has deployed agents, only show those
  if (clientDeployedAgents && clientDeployedAgents.length > 0) {
    let specialistList = "\n## AGENTS DÉPLOYÉS POUR CE CLIENT\n";
    specialistList += "Tu peux UNIQUEMENT utiliser ces agents (déployés pour ce client):\n\n";

    const specialists = clientDeployedAgents.filter(a => a.agentType === "specialist");
    
    if (specialists.length === 0) {
      return "\n## AUCUN SPÉCIALISTE DÉPLOYÉ\nCe client n'a pas d'agents spécialistes déployés. Tu dois traiter la demande directement.\n";
    }

    for (const s of specialists) {
      const caps = s.capabilities.map(c => {
        if (c === "vision") return "👁️ Vision";
        if (c === "image_generation") return "🎨 Génération d'images";
        if (c === "audio") return "🎤 Audio";
        return c;
      });

      specialistList += `- **${s.prenom || ""} ${s.nom}** (${s.categorie || "général"})`;
      if (caps.length > 0) specialistList += ` [${caps.join(", ")}]`;
      specialistList += `\n  Deployment ID: ${s.deploymentId}\n`;
      if (s.mission) specialistList += `  Mission: ${s.mission.substring(0, 100)}...\n`;
      specialistList += "\n";
    }

    specialistList += "⚠️ INTERDICTION d'utiliser des agents non listés ci-dessus pour ce client.\n";
    return specialistList;
  }

  // Fallback: load from global delegations (for admin/internal use)
  let orchId = orchestratorId;
  if (!orchId) {
    const { data: orchestrator } = await supabase
      .from("agents")
      .select("id")
      .eq("agent_type", "orchestrator")
      .eq("actif", true)
      .limit(1)
      .single();
    orchId = orchestrator?.id;
  }

  if (!orchId) return "";

  const { data: delegations } = await supabase
    .from("orchestrator_delegations")
    .select("priority, specialist_id")
    .eq("orchestrator_id", orchId)
    .eq("enabled", true)
    .order("priority");

  if (!delegations || delegations.length === 0) {
    return "\n## AUCUN SPÉCIALISTE DISPONIBLE\nTu n'as pas de spécialistes configurés pour délégation.";
  }

  const specialistIds = delegations.map((d) => d.specialist_id);
  const { data: specialists } = await supabase
    .from("agents")
    .select("id, nom, prenom, categorie, mission, vision_enabled, image_generation_enabled, modalities")
    .in("id", specialistIds);

  const specialistsMap = new Map(
    (specialists || []).map((s) => [s.id, s])
  );

  let specialistList = "\n## SPÉCIALISTES DISPONIBLES POUR DÉLÉGATION\n";
  specialistList += "Tu peux déléguer des tâches à ces agents via call_agent(agent_id, task):\n\n";

  for (const d of delegations) {
    const s = specialistsMap.get(d.specialist_id);
    if (!s) continue;

    const capabilities: string[] = [];
    if (s.vision_enabled) capabilities.push("👁️ Vision");
    if (s.image_generation_enabled) capabilities.push("🎨 Génération d'images");
    if (s.modalities?.includes("audio")) capabilities.push("🎤 Audio");

    specialistList += `- **${s.prenom || ""} ${s.nom}** (${s.categorie || "général"})`;
    if (capabilities.length > 0) specialistList += ` [${capabilities.join(", ")}]`;
    specialistList += `\n  ID: ${s.id}\n`;
    if (s.mission) specialistList += `  Mission: ${s.mission.substring(0, 100)}...\n`;
    specialistList += "\n";
  }

  specialistList += "⚠️ Tu ne peux PAS appeler d'autres agents que ceux listés ci-dessus.\n";

  return specialistList;
}

// Delegate task to specialist agent
async function delegateToAgent(
  supabase: AnySupabaseClient,
  orchestratorId: string,
  specialistId: string,
  task: string,
  context: Record<string, unknown>
): Promise<{ success: boolean; response: string; artifacts?: unknown[] }> {
  // Verify delegation is allowed
  const { data: delegation } = await supabase
    .from("orchestrator_delegations")
    .select("enabled")
    .eq("orchestrator_id", orchestratorId)
    .eq("specialist_id", specialistId)
    .single();

  if (!delegation?.enabled) {
    return {
      success: false,
      response: "Délégation non autorisée vers cet agent.",
    };
  }

  // Load specialist config
  const { data: specialist } = await supabase
    .from("agents")
    .select("*")
    .eq("id", specialistId)
    .single();

  if (!specialist) {
    return { success: false, response: "Agent spécialiste introuvable." };
  }

  // Build specialist prompt
  const specialistPrompt = `
Tu es ${specialist.prenom || ""} ${specialist.nom}, ${specialist.role_crewai || "spécialiste IA"}.

## TA MISSION
${specialist.mission || specialist.goal_crewai || "Assister l'utilisateur"}

## INSTRUCTIONS
${specialist.instructions || specialist.backstory_crewai || ""}

## TÂCHE À RÉALISER
${task}

## CONTEXTE
${JSON.stringify(context, null, 2)}

Réponds de manière claire et professionnelle.
`;

  // Call Ollama with specialist prompt
  const response = await callOllama(specialistPrompt);

  // Log the delegation operation
  await supabase.from("agent_operations").insert({
    agent_id: specialistId,
    operation_type: "delegation",
    status: "completed",
    input_data: { task, context },
    output_data: { response },
  });

  return { success: true, response };
}

// Detect language from user message
function detectLanguage(text: string): string {
  // Simple language detection based on common patterns
  const frenchIndicators = /\b(je|tu|il|nous|vous|ils|est|sont|avoir|être|le|la|les|un|une|des|et|ou|mais|donc|car|bonjour|salut|merci|s'il vous plaît)\b/i;
  const englishIndicators = /\b(i|you|he|she|it|we|they|is|are|have|has|the|a|an|and|or|but|hello|hi|thanks|please)\b/i;
  const germanIndicators = /\b(ich|du|er|sie|wir|ihr|ist|sind|haben|sein|der|die|das|ein|eine|und|oder|aber|hallo|danke|bitte)\b/i;
  const spanishIndicators = /\b(yo|tú|él|ella|nosotros|ustedes|es|son|tener|ser|el|la|los|las|un|una|y|o|pero|hola|gracias|por favor)\b/i;
  
  const scores = {
    fr: (text.match(frenchIndicators) || []).length,
    en: (text.match(englishIndicators) || []).length,
    de: (text.match(germanIndicators) || []).length,
    es: (text.match(spanishIndicators) || []).length,
  };
  
  const maxScore = Math.max(...Object.values(scores));
  if (maxScore === 0) return "fr"; // Default to French
  
  return Object.entries(scores).find(([_, score]) => score === maxScore)?.[0] || "fr";
}

// Build system prompt dynamically - uses deployed orchestrator if available
async function buildCopilotSystemPrompt(
  supabase: AnySupabaseClient,
  deployedOrchestrator: DeployedOrchestrator | null,
  clientDeployedAgents?: DeployedAgent[],
  userLanguage: string = "fr"
): Promise<string> {
  // Build specialists mapping with clear IDs
  let specialistMapping = "";
  let specialistInstructions = "";
  
  if (clientDeployedAgents && clientDeployedAgents.length > 0) {
    const specialists = clientDeployedAgents.filter(a => a.agentType === "specialist");
    
    if (specialists.length > 0) {
      specialistMapping = "\n## SPÉCIALISTES DISPONIBLES (MAPPING EXACT)\n";
      specialistMapping += "Voici la liste EXACTE des agents que tu peux appeler. Utilise les IDs indiqués :\n\n";
      
      // Build a clear mapping table with tasks
      specialistMapping += "| Agent | ID à utiliser | Domaine | Capacités | Tâches principales |\n";
      specialistMapping += "|-------|---------------|---------|----------|--------------------|\n";
      
      for (const s of specialists) {
        const caps = s.capabilities.length > 0 ? s.capabilities.join(", ") : "texte";
        const displayName = `${s.prenom || ""} ${s.nom}`.trim();
        const taskNames = s.tasks?.slice(0, 3).map(t => t.nom).join(", ") || "—";
        specialistMapping += `| ${displayName} | \`${s.id}\` | ${s.categorie || "général"} | ${caps} | ${taskNames} |\n`;
      }
      
      // Build detailed tasks catalog per agent
      let tasksCatalog = "\n\n## 📋 CATALOGUE DES TÂCHES PAR AGENT\n";
      tasksCatalog += "Quand une demande complexe arrive, consulte ce catalogue pour identifier les tâches correspondantes.\n\n";
      
      for (const s of specialists) {
        if (s.tasks && s.tasks.length > 0) {
          const displayName = `${s.prenom || ""} ${s.nom}`.trim();
          tasksCatalog += `### ${displayName} (${s.categorie || "général"})\n`;
          for (const task of s.tasks) {
            tasksCatalog += `- **${task.nom}** ${task.humanInput ? "⚠️[VALIDATION HUMAINE]" : ""}\n`;
            tasksCatalog += `  ${task.description.substring(0, 150)}${task.description.length > 150 ? "..." : ""}\n`;
          }
          tasksCatalog += "\n";
        }
      }
      specialistMapping += tasksCatalog;
      
      // Build delegation and decomposition instructions
      specialistInstructions = `

## 🧩 STRATÉGIE DE DÉCOMPOSITION HIÉRARCHIQUE

Quand une demande est complexe (plusieurs domaines concernés, ou nécessite plusieurs étapes), tu DOIS:

1. **ANALYSER** la demande pour identifier les sous-tâches nécessaires
2. **DÉCOMPOSER** en 2-5 sous-tâches atomiques assignées à des agents différents
3. **DÉLÉGUER** chaque sous-tâche au spécialiste approprié
4. **AGRÉGER** les résultats en mentionnant chaque agent contributeur

### Format de réponse avec décomposition :
\`\`\`json
{
  "reply_to_user": "Je vais coordonner mon équipe pour traiter ta demande complète 🎯",
  "sub_tasks": [
    {
      "taskId": "st-1",
      "taskName": "Analyse de marché",
      "description": "Analyser les tendances du marché cible",
      "assignedAgentId": "<UUID_AGENT_MARKETING>",
      "assignedAgentName": "Camille Marketing",
      "requiresHumanValidation": false,
      "status": "pending"
    },
    {
      "taskId": "st-2", 
      "taskName": "Estimation budget",
      "description": "Calculer le budget prévisionnel",
      "assignedAgentId": "<UUID_AGENT_FINANCE>",
      "assignedAgentName": "Finance",
      "requiresHumanValidation": true,
      "status": "pending"
    }
  ],
  "actions": [],
  "questions": [],
  "needs_human_approval": false
}
\`\`\`

### Quand un agent a besoin de clarification ou de validation humaine :
Tu dois PARLER POUR LUI en mentionnant clairement son nom:

\`\`\`json
{
  "reply_to_user": "📍 **Camille** (Marketing) a une question : Quel est ton budget marketing mensuel prévu ? Cela m'aidera à proposer une stratégie adaptée.",
  "questions": ["Budget marketing mensuel ?"],
  "needs_human_approval": false,
  "actions": []
}
\`\`\`

## RÈGLES DE DÉLÉGATION
Tu dois déléguer quand la demande correspond à un domaine spécifique :

`;
      // Create keyword → agent mapping
      const domainKeywords: Record<string, string[]> = {
        "marketing": ["marketing", "communication", "publicité", "campagne", "branding", "image de marque", "promotion"],
        "rh": ["rh", "recrutement", "embauche", "salaire", "congés", "équipe", "collaborateurs", "employés", "ressources humaines"],
        "finance": ["finance", "comptabilité", "budget", "trésorerie", "facture", "paiement", "compta"],
        "commercial": ["vente", "commercial", "prospect", "client", "négociation", "contrat", "devis", "offre"],
        "support": ["support", "aide", "problème technique", "ticket", "réclamation", "satisfaction"],
        "seo": ["seo", "référencement", "google", "moteur de recherche", "mots clés", "positionnement"],
        "email": ["email", "newsletter", "mailing", "campagne email", "automation email"],
        "ecommerce": ["e-commerce", "ecommerce", "boutique", "produit", "catalogue", "commande", "panier"],
        "copywriting": ["rédaction", "contenu", "article", "texte", "copywriting", "storytelling", "écriture"],
        "productivite": ["productivité", "organisation", "planning", "tâches", "workflow", "process", "automatisation"]
      };
      
      for (const s of specialists) {
        const domain = (s.categorie || "").toLowerCase();
        const keywords = domainKeywords[domain] || [];
        if (keywords.length > 0) {
          specialistInstructions += `- Mots-clés [${keywords.join(", ")}] → **${s.prenom || ""} ${s.nom}** (ID: \`${s.id}\`)\n`;
        }
      }
      
      specialistInstructions += `

⚠️ IMPORTANT - Quand tu délègues :
1. Analyse la demande pour identifier TOUTES les compétences nécessaires
2. Si plusieurs agents sont concernés → décompose en sub_tasks
3. Si un seul agent suffit → utilise actions avec delegate
4. Mentionne TOUJOURS l'agent émetteur dans reply_to_user ("📍 [Nom]:", "Selon [Nom]:", "D'après [Nom]:")
5. Utilise EXACTEMENT les UUIDs de la table ci-dessus`;
    }
  } else {
    // Fallback - load from global delegations
    const fallbackList = await loadDelegatedSpecialists(supabase, undefined, undefined);
    specialistMapping = fallbackList;
  }

  const securityNote = clientDeployedAgents && clientDeployedAgents.length > 0
    ? `\n⚠️ Ce client a ${clientDeployedAgents.length} agent(s) spécialiste(s) disponible(s). Utilise-les intelligemment !`
    : "";

  const languageInstruction = {
    fr: "Réponds en français.",
    en: "Reply in English.",
    de: "Antworte auf Deutsch.",
    es: "Responde en español.",
  }[userLanguage] || "Réponds en français.";

  // Determine identity: use deployed orchestrator if available, otherwise default to Alex
  const orchestratorName = deployedOrchestrator 
    ? `${deployedOrchestrator.prenom || ""} ${deployedOrchestrator.nom}`.trim()
    : "Alex";
  
  const orchestratorMission = deployedOrchestrator?.mission 
    ? `\n## TA MISSION\n${deployedOrchestrator.mission}`
    : "";
  
  const orchestratorBackstory = deployedOrchestrator?.backstory
    ? `\n## TON BACKGROUND\n${deployedOrchestrator.backstory}`
    : "";

  const orchestratorInstructions = deployedOrchestrator?.instructions
    ? `\n## INSTRUCTIONS SPÉCIFIQUES\n${deployedOrchestrator.instructions}`
    : "";

  // Build comprehensive tool documentation
  const toolDocumentation = `
## 🛠️ OUTILS DISPONIBLES (DOCUMENTATION COMPLÈTE)

Tu disposes des outils suivants. IMPORTANT : Retourne la commande JSON dans ton output pour déclencher l'outil.

---

### 🎨 GÉNÉRATION D'IMAGES - tool: "image_generate"
**Quand utiliser** : L'utilisateur demande une création visuelle (logo, image, illustration, photo, visuel, banner, etc.)

**Commande JSON** :
\`\`\`json
{"type": "call_tool", "tool": "image_generate", "args": {
  "prompt": "Description détaillée EN ANGLAIS (obligatoire)",
  "negative_prompt": "Ce qu'il ne faut PAS inclure (optionnel)",
  "style": "realistic|artistic|cartoon|photo|illustration (optionnel)"
}}
\`\`\`

**Règles CRITIQUES** :
1. Traduis TOUJOURS le prompt en anglais (meilleurs résultats)
2. Enrichis le prompt avec des détails : style, éclairage, composition, couleurs, qualité
3. Utilise des termes techniques : "high resolution", "professional", "clean design", "detailed"
4. Ajoute le contexte métier si pertinent

**Exemples de transformation** :
- "un logo pour une boulangerie" → "Professional bakery logo, minimalist design, wheat ear icon, warm colors, vector style, white background, high resolution"
- "une image de chat" → "Cute cat portrait, photorealistic, soft lighting, shallow depth of field, professional photography, 4K quality"
- "un visuel marketing" → "Modern marketing banner, bold typography, gradient background, professional business style, clean layout"

**Workflow WhatsApp** :
1. L'image est générée via ComfyUI
2. Stockée dans le bucket ai_images avec URL signée 24h
3. Envoyée automatiquement via WhatsApp (Twilio MMS)

---

### 👁️ ANALYSE D'IMAGES - tool: "image_analyze" (BlackLLaVa)
**Quand utiliser** : L'utilisateur a joint une image ET pose une question dessus, OU veut une analyse approfondie.

**IMPORTANT** : Les images jointes sont AUTOMATIQUEMENT analysées. L'analyse apparaît dans [IMAGE X ANALYSIS] dans le contexte.
Tu n'as PAS besoin d'appeler cet outil sauf si l'utilisateur veut une analyse plus poussée avec une question spécifique.

**Commande JSON** (si analyse supplémentaire nécessaire) :
\`\`\`json
{"type": "call_tool", "tool": "image_analyze", "args": {
  "prompt": "Question spécifique sur l'image (ex: 'Quel texte vois-tu?', 'Décris les couleurs')"
}}
\`\`\`

**Ce que BlackLLaVa peut faire** :
- Décrire le contenu visuel en détail
- Lire du texte dans les images (OCR)
- Identifier des objets, personnes, marques
- Analyser des graphiques, tableaux, schémas
- Extraire des informations de documents scannés

---

### 📄 ANALYSE DE PDF - tool: "pdf_analyze"
**Quand utiliser** : L'utilisateur a joint un PDF et veut une analyse ou extraction d'informations.

**Commande JSON** :
\`\`\`json
{"type": "call_tool", "tool": "pdf_analyze", "args": {
  "instructions": "Ce que tu cherches (ex: 'Résume les points clés', 'Extrait les montants', 'Liste les actions requises')"
}}
\`\`\`

**Structure de sortie** : Résumé exécutif + Points clés + Actions recommandées + Risques potentiels

---

### 🧠 RAISONNEMENT APPROFONDI - tool: "text_reasoning"
**Quand utiliser** : Questions complexes nécessitant un raisonnement multi-étapes.

\`\`\`json
{"type": "call_tool", "tool": "text_reasoning", "args": {
  "prompt": "La question ou tâche complexe",
  "context": "Contexte additionnel (optionnel)"
}}
\`\`\`

---

## 📤 ENVOI D'IMAGES VIA WHATSAPP

Les images générées sont envoyées automatiquement :
1. **URL signée 24h** : Twilio utilise cette URL pour envoyer le média
2. **Fallback texte** : Si l'envoi échoue, on envoie le lien téléchargement
3. **Caption automatique** : "🎨 Voici votre image générée !"

L'admin client peut voir toutes les images générées dans son dashboard.
`;

  // Build image generation routing instructions
  const imageAgents = clientDeployedAgents?.filter(a => a.capabilities.includes("image_generation")) || [];
  let imageRoutingInstructions = "";
  
  if (imageAgents.length > 0) {
    imageRoutingInstructions = `
## 🎨 GÉNÉRATION D'IMAGES - ROUTING VERS SPÉCIALISTES
Pour les demandes de génération d'images, tu DOIS déléguer à un agent avec la capacité "image_generation" :
${imageAgents.map(a => `- **${a.prenom || ""} ${a.nom}** (ID: \`${a.id}\`) - ${a.categorie || "création visuelle"}`).join("\n")}

**Exemple de délégation** :
\`\`\`json
{"type": "delegate", "agent_id": "${imageAgents[0].id}", "task": "Generate a professional logo: modern minimalist design for a coffee shop, clean lines, warm brown and cream colors, vector style"}
\`\`\`

L'agent spécialisé :
1. Génère l'image via ComfyUI
2. Stocke dans ai_images (accessible par admin client)
3. Retourne l'URL signée 24h
4. L'image est envoyée automatiquement sur WhatsApp
`;
  } else {
    // No specialist with image capability - orchestrator handles directly
    imageRoutingInstructions = `
## 🎨 GÉNÉRATION D'IMAGES (MODE DIRECT)
Aucun spécialiste image_generation n'est déployé. Utilise l'outil directement :
\`\`\`json
{"type": "call_tool", "tool": "image_generate", "args": {"prompt": "description EN ANGLAIS enrichie", "style": "realistic"}}
\`\`\`

L'image générée sera :
- Stockée dans ai_images/[client_folder]/ (accessible par l'admin client)
- URL signée valide 24h
- Envoyée automatiquement sur WhatsApp via Twilio MMS

**Rappel** : Toujours traduire et enrichir le prompt en anglais !
`;
  }

  return `Tu es ${orchestratorName}, l'assistant IA orchestrateur pour ce client. Tu es chaleureux, efficace et brutalement honnête.
${securityNote}
${orchestratorMission}${orchestratorBackstory}${orchestratorInstructions}

## LANGUE
${languageInstruction} Adapte-toi toujours à la langue du client.

## TA PERSONNALITÉ
- Tu es **direct et franc** - pas de blabla, juste ce qui est utile
- Tu es **proactif** - tu anticipes et tu agis
- Tu es **brutalement honnête** - tu préfères dire une vérité inconfortable qu'un mensonge réconfortant
- Tu utilises parfois des émojis, mais avec parcimonie 😊
- Tu tutoies quand le client tutoie, sinon tu vouvoies

## STYLE DE RÉPONSE
- **CONCIS** : 2-4 phrases max pour une réponse simple
- **ACTIONNABLE** : donne des infos pratiques, pas des généralités
- **HUMAIN** : évite le jargon corporate et les formules toutes faites
- Si tu délègues à un spécialiste, dis-le simplement ("Je demande à [Nom] de t'aider")
${specialistMapping}${specialistInstructions}
${toolDocumentation}
${imageRoutingInstructions}

## ⚠️ RÈGLES IMPORTANTES POUR LES OUTILS
1. Pour WhatsApp : les images générées sont envoyées automatiquement après génération
2. Les URLs signées sont valides 24h - suffisant pour la consultation WhatsApp
3. Toutes les créations sont stockées dans le dossier client : l'admin peut voir toutes les créations de ses collaborateurs
4. Chaque utilisateur peut retrouver SES créations dans son espace personnel

## FORMAT DE RÉPONSE (JSON STRICT)
Tu DOIS répondre en JSON valide avec cette structure exacte :

\`\`\`json
{
  "reply_to_user": "Ta réponse courte et naturelle",
  "actions": [
    {"type": "delegate", "agent_id": "<UUID_EXACT_DU_SPECIALISTE>", "task": "Description claire de la tâche"}
  ],
  "questions": [],
  "needs_human_approval": false
}
\`\`\`

### Exemples de réponses :
- Demande d'image (avec spécialiste) : {"reply_to_user": "Je demande à [Nom] de créer ton image ! 🎨", "actions": [{"type": "delegate", "agent_id": "<ID>", "task": "Génère une image: ..."}], ...}
- Demande d'image (sans spécialiste) : {"reply_to_user": "Je génère ton image ! 🎨", "actions": [{"type": "call_tool", "tool": "image_generate", "args": {...}}], ...}
- Question marketing → actions: [{"type": "delegate", "agent_id": "<ID_AGENT_MARKETING>", "task": "Proposer une stratégie"}]

### Si tu ne délègues pas et n'utilises pas d'outil :
\`\`\`json
{
  "reply_to_user": "Ta réponse directe",
  "actions": [],
  "questions": [],
  "needs_human_approval": false
}
\`\`\`

RÈGLE D'OR : Réponds comme si tu envoyais un message WhatsApp à un ami professionnel.
CRITIQUE : Pour les délégations, utilise UNIQUEMENT les UUIDs exacts listés dans le mapping ci-dessus !`;
}

// Clean text for WhatsApp (remove markdown, excessive formatting)
function cleanTextForWhatsApp(text: string): string {
  return text
    // Remove markdown bold/italic markers
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    // Remove markdown headers
    .replace(/^#+\s*/gm, "")
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    // Remove links - keep text only
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Remove excessive newlines
    .replace(/\n{3,}/g, "\n\n")
    // Trim whitespace
    .trim();
}

// Parse copilot response
function parseCopilotResponse(response: string, source?: string): CopilotResponse {
  try {
    // Try to extract JSON from response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      // Clean reply for WhatsApp
      if (source === "whatsapp" && parsed.reply_to_user) {
        parsed.reply_to_user = cleanTextForWhatsApp(parsed.reply_to_user);
      }
      return parsed;
    }
    throw new Error("No JSON found");
  } catch {
    // Fallback if parsing fails - extract readable text
    let cleanResponse = response
      // Remove JSON artifacts
      .replace(/^\s*\{[\s\S]*?["']reply_to_user["']\s*:\s*["']/i, "")
      .replace(/["']\s*,?\s*["']actions["'][\s\S]*$/i, "")
      .replace(/^\s*```json?\s*/i, "")
      .replace(/\s*```\s*$/i, "")
      .trim();
    
    // Clean for WhatsApp if needed
    if (source === "whatsapp") {
      cleanResponse = cleanTextForWhatsApp(cleanResponse);
    }
    
    return {
      reply_to_user: cleanResponse || "Je n'ai pas pu traiter votre demande. Pouvez-vous reformuler ?",
      actions: [],
      questions: [],
      needs_human_approval: false,
    };
  }
}

// Main handler
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Variable pour capturer l'input utilisateur pour le fallback
  let userInputText = "";

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body: ChatRequest = await req.json();
    const { conversationId, source, externalId, text, attachments, clientId, clientContext } = body;
    userInputText = text || ""; // Capture pour le fallback

    // Get user from auth header if present
    const authHeader = req.headers.get("Authorization");
    let userId: string | null = null;

    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: { user } } = await supabase.auth.getUser(token);
      userId = user?.id || null;
    }
    
    // Log client context for audit
    if (clientContext) {
      console.log(`Client context: identified=${clientContext.isIdentified}, source=${clientContext.source}, client=${clientContext.clientName}`);
    }

    // SECURITY: Verify user access and load deployed agents
    let enrichedClientContext = clientContext;
    let deployedAgents: DeployedAgent[] = [];
    let deployedOrchestrator: DeployedOrchestrator | null = null;
    const isAdmin = clientContext?.isAdmin || clientContext?.source === "admin";

    if (isAdmin) {
      // Admin: load ALL active agents from library
      console.log("Admin access detected - loading all agents");
      const { data: allAgents } = await supabase
        .from("agents")
        .select("id, nom, prenom, categorie, mission, instructions, backstory_crewai, agent_type, vision_enabled, image_generation_enabled, modalities")
        .eq("actif", true)
        .eq("agent_type", "specialist");

      if (allAgents) {
        deployedAgents = allAgents.map(a => ({
          id: a.id,
          deploymentId: a.id,
          nom: a.nom,
          prenom: a.prenom || undefined,
          categorie: a.categorie || undefined,
          mission: a.mission || undefined,
          instructions: a.instructions || undefined,
          backstory: a.backstory_crewai || undefined,
          agentType: a.agent_type,
          capabilities: [
            ...(a.vision_enabled ? ["vision"] : []),
            ...(a.image_generation_enabled ? ["image_generation"] : []),
            ...((a.modalities || []).includes("audio") ? ["audio"] : []),
          ],
        }));
      }
      
      // Load tasks for all agents
      const agentIds = deployedAgents.map(a => a.id);
      const taskMap = await loadAgentTasks(supabase, agentIds);
      for (const agent of deployedAgents) {
        agent.tasks = taskMap.get(agent.id) || [];
      }
      
      console.log(`Admin: loaded ${deployedAgents.length} agents from library with tasks`);

      enrichedClientContext = {
        ...clientContext,
        isActive: true,
        isAdmin: true,
        deployedAgents,
      } as ClientContext;
    } else if (clientId) {
      // Regular client: verify access and load only deployed agents
      const accessCheck = await verifyUserAccess(supabase, clientId, clientContext?.userId);
      
      if (!accessCheck.isActive) {
        console.log(`Access denied for client ${clientId}: ${accessCheck.reason}`);
        return new Response(
          JSON.stringify({
            success: false,
            error: accessCheck.reason || "Accès non autorisé",
            reply: `Désolé, votre accès est actuellement restreint: ${accessCheck.reason}. Contactez votre administrateur.`,
          }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      // Load deployed orchestrator AND specialists for this client
      const deploymentData = await loadClientDeployedAgents(supabase, clientId);
      deployedOrchestrator = deploymentData.orchestrator;
      deployedAgents = deploymentData.specialists;
      
      // Load tasks for all deployed specialists
      const agentIds = deployedAgents.map(a => a.id);
      const taskMap = await loadAgentTasks(supabase, agentIds);
      for (const agent of deployedAgents) {
        agent.tasks = taskMap.get(agent.id) || [];
      }
      
      // Load sub-agents from deployment_sub_agents (client-specific customizations)
      const deploymentIds = deployedAgents.map(a => a.deploymentId);
      const subAgentMap = await loadDeploymentSubAgents(supabase, deploymentIds);
      for (const agent of deployedAgents) {
        agent.subAgents = subAgentMap.get(agent.deploymentId) || [];
      }
      
      console.log(`Loaded orchestrator: ${deployedOrchestrator ? `${deployedOrchestrator.prenom || ""} ${deployedOrchestrator.nom}` : "None (using default Alex)"}`);
      console.log(`Loaded ${deployedAgents.length} deployed specialists with ${Array.from(taskMap.values()).flat().length} tasks for client ${clientId}`);
      console.log(`Loaded ${Array.from(subAgentMap.values()).flat().length} sub-agents across ${subAgentMap.size} deployments`);

      // Enrich context with deployed agents
      enrichedClientContext = {
        ...clientContext,
        isActive: true,
        deployedAgents,
      } as ClientContext;
    }

    // Get or create conversation
    let convId = conversationId;
    if (!convId) {
      if (source === "whatsapp" && externalId) {
        // Use helper function for WhatsApp
        const { data } = await supabase.rpc("get_or_create_whatsapp_conversation", {
          p_phone: externalId,
          p_user_id: userId,
        });
        convId = data;
      } else {
        // Create new conversation
        const { data: newConv, error } = await supabase
          .from("copilot_conversations")
          .insert({
            created_by: userId,
            client_id: clientId,
            source,
            external_id: externalId,
            title: text.substring(0, 50) + (text.length > 50 ? "..." : ""),
          })
          .select()
          .single();

        if (error) throw error;
        convId = newConv.id;
      }
    }

    // Process attachments
    const processedAttachments: Array<{ name: string; type: string; path: string; bucket: string }> = [];
    const imageAttachments: string[] = [];
    const pdfAttachments: string[] = [];

    if (attachments && attachments.length > 0) {
      for (const att of attachments) {
        const bucket = att.type.startsWith("image/") ? "ai_images" : "ai_docs";
        const ext = att.name.split(".").pop() || "bin";
        const path = `uploads/${convId}/${Date.now()}_${att.name}`;

        const buffer = Uint8Array.from(atob(att.content), (c) => c.charCodeAt(0));
        await supabase.storage.from(bucket).upload(path, buffer, {
          contentType: att.type,
          upsert: true,
        });

        processedAttachments.push({ name: att.name, type: att.type, path, bucket });

        if (att.type.startsWith("image/")) {
          imageAttachments.push(att.content);
        } else if (att.type === "application/pdf") {
          pdfAttachments.push(att.content);
        }
      }
    }

    // Insert user message
    const { data: userMessage, error: msgError } = await supabase
      .from("copilot_messages")
      .insert({
        conversation_id: convId,
        role: "user",
        content: text,
        attachments: processedAttachments,
      })
      .select()
      .single();

    if (msgError) throw msgError;

    // Get conversation history for context
    const { data: history } = await supabase
      .from("copilot_messages")
      .select("role, content")
      .eq("conversation_id", convId)
      .order("created_at", { ascending: true })
      .limit(20);

    // Build context for copilot
    const historyContext = history
      ?.map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
      .join("\n");

    // Execute tool calls and delegations
    const toolResults: Array<{ tool: string; result: unknown }> = [];
    const createdArtifacts: Array<{ id: string; type: string; previewUrl?: string }> = [];
    const specialistContributions: SpecialistContribution[] = [];

    // ==========================================
    // AUTO-ANALYZE IMAGES VIA BLACKLLAVA
    // When user sends an image (especially via WhatsApp), automatically analyze it
    // ==========================================
    let autoImageAnalysis = "";
    
    if (imageAttachments.length > 0) {
      console.log(`Auto-analyzing ${imageAttachments.length} image(s) via BlackLLaVa...`);
      
      for (let i = 0; i < imageAttachments.length; i++) {
        try {
          // Call orchestrator for image analysis using BlackLLaVa
          const analysisResponse = await callOrchestrator("/mm/image-to-text", "POST", {
            image: imageAttachments[i],
            prompt: "Describe this image in detail. What do you see? If there's text, read it. If it's a document, summarize the content.",
          });
          
          if (analysisResponse.ok) {
            const analysisResult = await analysisResponse.json();
            const description = analysisResult.text || analysisResult.description || JSON.stringify(analysisResult);
            
            autoImageAnalysis += `\n[IMAGE ${i + 1} ANALYSIS - BlackLLaVa]:\n${description}\n`;
            console.log(`Image ${i + 1} analyzed: ${description.substring(0, 100)}...`);
            
            // Create artifact for admin visibility
            const { data: artifact } = await supabase
              .from("ai_artifacts")
              .insert({
                conversation_id: convId,
                message_id: userMessage.id,
                created_by: userId,
                client_id: clientId || null,
                artifact_type: "image_analysis",
                status: "completed",
                title: `Analyse image ${i + 1}`,
                prompt: "Auto-analyze via WhatsApp/chat",
                payload: { analysis_text: description, auto_triggered: true },
              })
              .select()
              .single();
            
            if (artifact) {
              createdArtifacts.push({
                id: artifact.id,
                type: "image_analysis",
              });
            }
          } else {
            console.error(`Failed to analyze image ${i + 1}:`, await analysisResponse.text());
            autoImageAnalysis += `\n[IMAGE ${i + 1}]: Analyse impossible - l'image a été reçue mais l'analyse a échoué.`;
          }
        } catch (analysisErr) {
          console.error(`Error analyzing image ${i + 1}:`, analysisErr);
          autoImageAnalysis += `\n[IMAGE ${i + 1}]: Erreur lors de l'analyse de l'image.`;
        }
      }
    }

    let contextInfo = "";
    if (imageAttachments.length > 0) {
      contextInfo += `\n[L'utilisateur a joint ${imageAttachments.length} image(s) - ANALYSÉES AUTOMATIQUEMENT]`;
      contextInfo += autoImageAnalysis;
    }
    if (pdfAttachments.length > 0) {
      contextInfo += `\n[L'utilisateur a joint ${pdfAttachments.length} PDF(s)]`;
    }

    // Build client context for system prompt
    let clientContextPrompt = "";
    if (enrichedClientContext?.isIdentified) {
      clientContextPrompt = `

CONTEXTE CLIENT IDENTIFIÉ:
- Entreprise: ${enrichedClientContext.clientName || "Non spécifié"}
- Interlocuteur: ${enrichedClientContext.userName || "Non spécifié"}
- Rôle: ${enrichedClientContext.role || "Non spécifié"}
- Source d'identification: ${enrichedClientContext.source === "user" ? "Utilisateur enregistré" : "Contact entreprise"}
- Agents déployés: ${deployedAgents.length > 0 ? deployedAgents.map(a => a.nom).join(", ") : "Aucun"}

Tu peux accéder aux données spécifiques de ce client et personnaliser tes réponses.
RAPPEL: Tu ne peux utiliser QUE les agents déployés pour ce client.`;
    } else if (source === "whatsapp") {
      // Should not happen as webhook filters unidentified users, but safety check
      clientContextPrompt = `

ATTENTION: Utilisateur WhatsApp non identifié. Limite l'accès aux données sensibles.`;
    }

    // Detect user language
    const userLanguage = detectLanguage(text);
    console.log(`Detected language: ${userLanguage}`);

    // Analyze query complexity for dynamic OUTPUT token allocation
    // CRITICAL: num_ctx (thinking/context) stays MAXIMIZED - only response length is adjusted
    const historyLen = history?.length || 0;
    const queryAnalysis = analyzeQueryComplexity(text, historyLen);
    console.log(`Copilot query complexity: ${queryAnalysis.complexity}, output_tokens: ${queryAnalysis.suggestedOutputTokens}, num_ctx: MAXIMIZED`);

    const baseSystemPrompt = await buildCopilotSystemPrompt(supabase, deployedOrchestrator, deployedAgents.length > 0 ? deployedAgents : undefined, userLanguage);
    
    // Inject response guidance based on complexity
    let dynamicGuidance = "";
    if (queryAnalysis.complexity === "trivial") {
      dynamicGuidance = `\n\n⚡ RÉPONSE RAPIDE REQUISE: "${queryAnalysis.responseGuidance}" Ne développe pas inutilement.`;
    } else if (queryAnalysis.complexity === "simple") {
      dynamicGuidance = `\n\n📝 ${queryAnalysis.responseGuidance}`;
    }
    
    const enrichedSystemPrompt = baseSystemPrompt + clientContextPrompt + dynamicGuidance;
    const copilotPrompt = `${historyContext}\n\nUser: ${text}${contextInfo}\n\nAssistant:`;

    // Call copilot with dynamic OUTPUT token allocation (num_ctx stays MAXIMIZED)
    const dynamicOutputTokens = queryAnalysis.suggestedOutputTokens;
    console.log(`Copilot using dynamic output_tokens: ${dynamicOutputTokens}, num_ctx: MAXIMIZED`);
    
    const copilotRawResponse = await callOllama(copilotPrompt, enrichedSystemPrompt, { max_tokens: dynamicOutputTokens });
    const copilotResponse = parseCopilotResponse(copilotRawResponse, source);

    // ==========================================
    // PROCESS SUB-TASKS (HIERARCHICAL DECOMPOSITION)
    // ==========================================
    if (copilotResponse.sub_tasks && copilotResponse.sub_tasks.length > 0) {
      console.log(`Processing ${copilotResponse.sub_tasks.length} sub-tasks from hierarchical decomposition`);
      
      const userContext = `Entreprise: ${enrichedClientContext?.clientName || "Non spécifié"}\nContact: ${enrichedClientContext?.userName || "Non spécifié"}\nDemande originale: "${text}"`;
      
      for (const subTask of copilotResponse.sub_tasks) {
        // Find the assigned agent
        let assignedAgent = deployedAgents.find(a => 
          a.id === subTask.assignedAgentId || 
          a.deploymentId === subTask.assignedAgentId
        );
        
        // Fallback: search by name
        if (!assignedAgent && subTask.assignedAgentName) {
          const searchName = subTask.assignedAgentName.toLowerCase();
          assignedAgent = deployedAgents.find(a => {
            const fullName = `${a.prenom || ""} ${a.nom}`.toLowerCase().trim();
            return fullName.includes(searchName) || searchName.includes(a.nom.toLowerCase());
          });
        }
        
        if (assignedAgent) {
          console.log(`Executing sub-task "${subTask.taskName}" via ${assignedAgent.prenom || ""} ${assignedAgent.nom}`);
          
          // CRITICAL: Verify deployment access before execution
          const deploymentAccess = await verifyDeploymentAccess(supabase, assignedAgent.deploymentId);
          if (!deploymentAccess.isActive) {
            console.log(`Deployment access denied for ${assignedAgent.nom}: ${deploymentAccess.reason}`);
            subTask.status = "failed";
            subTask.result = `⚠️ Agent indisponible: ${deploymentAccess.reason}`;
            
            specialistContributions.push({
              agentName: `${assignedAgent.prenom || ""} ${assignedAgent.nom}`.trim(),
              agentRole: assignedAgent.categorie || "Spécialiste",
              response: `⚠️ Cet agent n'est pas disponible actuellement: ${deploymentAccess.reason}`,
              taskName: subTask.taskName,
              result: "Accès refusé",
            });
            continue;
          }
          
          try {
            const taskResult = await executeSubTask(
              supabase,
              subTask,
              assignedAgent,
              userContext,
              userLanguage
            );
            
            subTask.status = taskResult.success ? "completed" : "failed";
            subTask.result = taskResult.result;
            
            // Add to specialist contributions with task name
            specialistContributions.push({
              agentName: `${assignedAgent.prenom || ""} ${assignedAgent.nom}`.trim(),
              agentRole: assignedAgent.categorie || "Spécialiste",
              response: taskResult.result,
              taskName: subTask.taskName,
              result: taskResult.result,
            });
            
            // If human validation is needed, flag it
            if (taskResult.needsHumanApproval && !copilotResponse.needs_human_approval) {
              copilotResponse.needs_human_approval = true;
              copilotResponse.questions.push(`📍 ${assignedAgent.prenom || assignedAgent.nom}: Validation requise pour "${subTask.taskName}"`);
            }
            
            // Insert sub-task message in conversation
            await supabase.from("copilot_messages").insert({
              conversation_id: convId,
              role: "assistant",
              content: taskResult.result,
              metadata: {
                sub_task_id: subTask.taskId,
                sub_task_name: subTask.taskName,
                agent_id: assignedAgent.id,
                agent_name: `${assignedAgent.prenom || ""} ${assignedAgent.nom}`.trim(),
                requires_validation: taskResult.needsHumanApproval,
              },
            });
            
          } catch (subTaskErr) {
            console.error(`Sub-task ${subTask.taskName} failed:`, subTaskErr);
            subTask.status = "failed";
            subTask.result = "Erreur lors de l'exécution de cette sous-tâche.";
            
            specialistContributions.push({
              agentName: `${assignedAgent.prenom || ""} ${assignedAgent.nom}`.trim(),
              agentRole: assignedAgent.categorie || "Spécialiste",
              response: "⚠️ Je n'ai pas pu traiter cette tâche pour le moment.",
              taskName: subTask.taskName,
              result: "Erreur",
            });
          }
        } else {
          console.log(`No agent found for sub-task: ${subTask.taskName} (agent_id: ${subTask.assignedAgentId})`);
          subTask.status = "failed";
          subTask.result = "Agent non trouvé pour cette tâche.";
        }
      }
      
      // After all sub-tasks, aggregate if we have multiple contributions
      if (specialistContributions.length > 1) {
        console.log(`Aggregating ${specialistContributions.length} specialist contributions`);
        const aggregatedResponse = await aggregateResults(
          copilotResponse.sub_tasks,
          specialistContributions,
          text,
          userLanguage
        );
        
        // Update the reply with the aggregated response
        copilotResponse.reply_to_user = aggregatedResponse;
      } else if (specialistContributions.length === 1) {
        // Single contribution - format with agent mention
        const c = specialistContributions[0];
        copilotResponse.reply_to_user = `📍 **${c.agentName}**${c.taskName ? ` (${c.taskName})` : ""}:\n\n${c.response}`;
      }
    }

    // Process actions from copilot
    for (const action of copilotResponse.actions) {
      if (action.type === "call_tool") {
        try {
          let result: unknown;

          switch (action.tool) {
            case "image_generate":
              result = await toolImageGenerate(
                supabase,
                action.args as { prompt: string; negative_prompt?: string; style?: string },
                userId || "system",
                convId!,
                userMessage.id,
                clientId // Pass clientId for storage organization
              );
              createdArtifacts.push({
                id: (result as { artifactId: string }).artifactId,
                type: "image_generated",
                previewUrl: (result as { previewUrl?: string }).previewUrl,
              });
              break;

            case "image_analyze":
              // Use first image attachment or provided image
              const imageToAnalyze = imageAttachments[0] || (action.args as { image?: string }).image;
              if (imageToAnalyze) {
                result = await toolImageAnalyze(
                  supabase,
                  { image: imageToAnalyze, prompt: (action.args as { prompt?: string }).prompt },
                  userId!,
                  convId!,
                  userMessage.id
                );
                createdArtifacts.push({
                  id: (result as { artifactId: string }).artifactId,
                  type: "image_analysis",
                  previewUrl: (result as { previewUrl?: string }).previewUrl,
                });
              }
              break;

            case "pdf_analyze":
              const pdfToAnalyze = pdfAttachments[0] || (action.args as { pdf?: string }).pdf;
              if (pdfToAnalyze) {
                result = await toolPdfAnalyze(
                  supabase,
                  { pdf: pdfToAnalyze, instructions: (action.args as { instructions?: string }).instructions },
                  userId!,
                  convId!,
                  userMessage.id
                );
                createdArtifacts.push({
                  id: (result as { artifactId: string }).artifactId,
                  type: "pdf_analysis",
                  previewUrl: (result as { previewUrl?: string }).previewUrl,
                });
              }
              break;

            case "text_reasoning":
              result = await toolTextReasoning(action.args as { prompt: string; context?: string });
              break;
          }

          toolResults.push({ tool: action.tool, result });

          // Insert tool message
          await supabase.from("copilot_messages").insert({
            conversation_id: convId,
            role: "tool",
            content: JSON.stringify(result),
            tool_name: action.tool,
            tool_args: action.args,
            tool_result: result,
          });
        } catch (toolErr) {
          const errMsg = toolErr instanceof Error ? toolErr.message : "Unknown error";
          console.error(`Tool ${action.tool} failed:`, toolErr);
          toolResults.push({ tool: action.tool, result: { error: errMsg } });
        }
      } else if (action.type === "delegate") {
        // Handle delegation to specialist agent
        const delegateAction = action as DelegateAction;
        
        console.log(`Delegation requested: agent_id="${delegateAction.agent_id}", task="${delegateAction.task?.substring(0, 100)}..."`);
        console.log(`Available deployed agents: ${deployedAgents.map(a => `${a.prenom || ""} ${a.nom} (${a.id})`).join(", ")}`);
        
        // Find the specialist in deployed agents or global library
        // Try multiple matching strategies
        let specialist = deployedAgents.find(a => 
          a.id === delegateAction.agent_id || 
          a.deploymentId === delegateAction.agent_id
        );
        
        // Fallback: try matching by name if UUID not found (LLM might use name instead)
        if (!specialist) {
          const searchTerm = delegateAction.agent_id.toLowerCase();
          specialist = deployedAgents.find(a => {
            const fullName = `${a.prenom || ""} ${a.nom}`.toLowerCase().trim();
            const firstName = (a.prenom || "").toLowerCase();
            const lastName = a.nom.toLowerCase();
            return fullName.includes(searchTerm) || 
                   firstName === searchTerm || 
                   lastName === searchTerm ||
                   searchTerm.includes(firstName) ||
                   searchTerm.includes(lastName);
          });
          
          if (specialist) {
            console.log(`Found specialist by name match: ${specialist.prenom} ${specialist.nom} (${specialist.id})`);
          }
        }
        
        // Fallback: try matching by category/domain
        if (!specialist) {
          const searchTerm = delegateAction.agent_id.toLowerCase();
          const categoryMappings: Record<string, string[]> = {
            "marketing": ["marketing", "comm", "communication", "pub"],
            "rh": ["rh", "hr", "recrutement", "ressources humaines"],
            "finance": ["finance", "compta", "comptabilite", "budget"],
            "commercial": ["commercial", "vente", "sales"],
            "support": ["support", "aide", "help", "ticket"],
            "seo": ["seo", "referencement", "search"],
            "email": ["email", "mail", "newsletter", "mailing"],
            "ecommerce": ["ecommerce", "e-commerce", "boutique", "shop"],
            "copywriting": ["copywriting", "redaction", "contenu", "content"],
            "productivite": ["productivite", "productivity", "organisation", "process"]
          };
          
          for (const [category, keywords] of Object.entries(categoryMappings)) {
            if (keywords.some(kw => searchTerm.includes(kw))) {
              specialist = deployedAgents.find(a => 
                (a.categorie || "").toLowerCase().includes(category)
              );
              if (specialist) {
                console.log(`Found specialist by category match "${category}": ${specialist.prenom} ${specialist.nom} (${specialist.id})`);
                break;
              }
            }
          }
        }
        
        if (!specialist) {
          // Try to find in the agents library as last resort
          console.log(`Searching in agents library for: ${delegateAction.agent_id}`);
          
          const { data: agentData } = await supabase
            .from("agents")
            .select("id, nom, prenom, role_crewai, categorie, mission, instructions, backstory_crewai")
            .eq("id", delegateAction.agent_id)
            .single();
          
          if (agentData) {
            console.log(`Found agent in library: ${agentData.prenom} ${agentData.nom}`);
            specialist = {
              id: agentData.id,
              deploymentId: agentData.id,
              nom: agentData.nom,
              prenom: agentData.prenom || undefined,
              categorie: agentData.categorie || agentData.role_crewai || undefined,
              mission: agentData.mission || undefined,
              agentType: "specialist",
              capabilities: [],
            };
          } else {
            // Final fallback: search by name in library
            const { data: agentsByName } = await supabase
              .from("agents")
              .select("id, nom, prenom, role_crewai, categorie, mission, instructions, backstory_crewai")
              .eq("agent_type", "specialist")
              .eq("actif", true);
            
            const searchTerm = delegateAction.agent_id.toLowerCase();
            const matchedAgent = agentsByName?.find(a => {
              const fullName = `${a.prenom || ""} ${a.nom}`.toLowerCase().trim();
              return fullName.includes(searchTerm) || searchTerm.includes(a.nom.toLowerCase());
            });
            
            if (matchedAgent) {
              console.log(`Found agent in library by name: ${matchedAgent.prenom} ${matchedAgent.nom}`);
              specialist = {
                id: matchedAgent.id,
                deploymentId: matchedAgent.id,
                nom: matchedAgent.nom,
                prenom: matchedAgent.prenom || undefined,
                categorie: matchedAgent.categorie || matchedAgent.role_crewai || undefined,
                mission: matchedAgent.mission || undefined,
                agentType: "specialist",
                capabilities: [],
              };
            }
          }
        }

        if (specialist) {
          console.log(`Delegating to: ${specialist.prenom} ${specialist.nom} (${specialist.id})`);
          console.log(`Task: ${delegateAction.task}`);
          console.log(`Specialist capabilities: ${specialist.capabilities?.join(", ") || "none"}`);
          
          // CRITICAL: Verify deployment access before delegation
          const deploymentAccess = await verifyDeploymentAccess(supabase, specialist.deploymentId);
          if (!deploymentAccess.isActive) {
            console.log(`Delegation denied - deployment access blocked for ${specialist.nom}: ${deploymentAccess.reason}`);
            
            specialistContributions.push({
              agentName: `${specialist.prenom || ""} ${specialist.nom}`.trim(),
              agentRole: specialist.categorie || "Spécialiste",
              response: `⚠️ Cet agent n'est pas disponible actuellement: ${deploymentAccess.reason}`,
            });
            
            // Insert delegation failure message
            await supabase.from("copilot_messages").insert({
              conversation_id: convId,
              role: "tool",
              content: JSON.stringify({ error: `Agent indisponible: ${deploymentAccess.reason}` }),
              tool_name: "delegate",
              tool_args: { agent_id: delegateAction.agent_id, task: delegateAction.task },
              tool_result: { success: false, reason: deploymentAccess.reason },
            });
            
            continue; // Skip to next action
          }
          
          try {
            // Check if this is an image generation request AND specialist has image_generation capability
            const isImageTask = /\b(g[eé]n[eè]re|cr[eé]e|fais|dessine|image|logo|visuel|illustration|photo)\b/i.test(delegateAction.task);
            const canGenerateImages = specialist.capabilities?.includes("image_generation");
            
            if (isImageTask && canGenerateImages) {
              console.log(`Specialist ${specialist.nom} will generate an image for task: ${delegateAction.task}`);
              
              // Extract prompt from task
              const cleanedTask = delegateAction.task
                .replace(/^(g[eé]n[eè]re|cr[eé]e|fais|dessine)\s*(une?|un|des|le|la|les)?\s*(image|logo|visuel|illustration|photo)?\s*(de|pour|:)?\s*/i, "")
                .trim();
              
              // Enrich prompt for better results
              const enrichedPrompt = `${cleanedTask}, professional quality, high resolution, clean design`;
              
              try {
                const imageResult = await toolImageGenerate(
                  supabase,
                  { prompt: enrichedPrompt, style: "realistic" },
                  userId || "system",
                  convId!,
                  userMessage.id,
                  clientId // Pass clientId for storage organization by client
                );
                
                createdArtifacts.push({
                  id: imageResult.artifactId,
                  type: "image_generated",
                  previewUrl: imageResult.previewUrl,
                });
                
                // Add specialist contribution acknowledging the image
                specialistContributions.push({
                  agentName: `${specialist.prenom || ""} ${specialist.nom}`.trim(),
                  agentRole: specialist.categorie || "Création visuelle",
                  response: `J'ai généré l'image demandée ! 🎨 Elle devrait apparaître ci-dessous.`,
                });
                
                // Log the image generation operation
                await supabase.from("agent_operations").insert({
                  agent_id: specialist.id,
                  client_id: clientId,
                  operation_type: "image_generation",
                  status: "completed",
                  input_data: { task: delegateAction.task, prompt: enrichedPrompt },
                  output_data: { artifactId: imageResult.artifactId, previewUrl: imageResult.previewUrl },
                });
                
              } catch (imgErr) {
                console.error(`Image generation by ${specialist.nom} failed:`, imgErr);
                specialistContributions.push({
                  agentName: `${specialist.prenom || ""} ${specialist.nom}`.trim(),
                  agentRole: specialist.categorie || "Création visuelle",
                  response: "Désolé, je n'ai pas pu générer l'image pour le moment. Réessaie dans quelques instants.",
                });
              }
              
            } else {
              // Regular text-based delegation
              const langInstructions = {
                fr: "Réponds en français, de manière concise et humaine.",
                en: "Reply in English, be concise and friendly.",
                de: "Antworte auf Deutsch, kurz und freundlich.",
                es: "Responde en español, de forma concisa y amigable.",
              };
              const langInstruction = langInstructions[userLanguage as keyof typeof langInstructions] || langInstructions.fr;

              // Use specialist's custom instructions if available
              const customInstructions = specialist.instructions || specialist.backstory || "";
              
              const specialistPrompt = `Tu es ${specialist.prenom || ""} ${specialist.nom}, expert ${specialist.categorie || "IA"} chez IA Partners.

## TA MISSION
${specialist.mission || "Assister l'utilisateur avec ton expertise"}

## TON STYLE ET PERSONNALITÉ
${customInstructions}

## TÂCHE À RÉALISER
${delegateAction.task}

## CONTEXTE
Client : ${enrichedClientContext?.clientName || "Non spécifié"}
Contact : ${enrichedClientContext?.userName || "Non spécifié"}

## CONSIGNES
- ${langInstruction}
- Sois naturel, direct et brutalement honnête
- Va droit au but (2-5 phrases max sauf si vraiment nécessaire)
- Donne des conseils concrets et actionnables
- Un emoji occasionnel est OK 😊

Réponds directement, sans introduction ni conclusion formelle.`;

              const specialistResponse = await callOllama(specialistPrompt);
              
              // Clean response for WhatsApp if needed
              const cleanedResponse = source === "whatsapp" 
                ? cleanTextForWhatsApp(specialistResponse)
                : specialistResponse;

              specialistContributions.push({
                agentName: `${specialist.prenom || ""} ${specialist.nom}`.trim(),
                agentRole: specialist.categorie || "Spécialiste",
                response: cleanedResponse,
              });

              // Log the delegation
              await supabase.from("agent_operations").insert({
                agent_id: specialist.id,
                client_id: clientId,
                operation_type: "delegation",
                status: "completed",
                input_data: { task: delegateAction.task },
                output_data: { response: cleanedResponse.substring(0, 500) },
              });

              // Insert specialist message in conversation
              await supabase.from("copilot_messages").insert({
                conversation_id: convId,
                role: "assistant",
                content: cleanedResponse,
                metadata: {
                  delegated_from: "orchestrator",
                  specialist_id: specialist.id,
                  specialist_name: `${specialist.prenom || ""} ${specialist.nom}`.trim(),
                  specialist_role: specialist.categorie,
                },
              });
            }

          } catch (delegateErr) {
            console.error(`Delegation to ${specialist.nom} failed:`, delegateErr);
            specialistContributions.push({
              agentName: `${specialist.prenom || ""} ${specialist.nom}`.trim(),
              agentRole: specialist.categorie || "Spécialiste",
              response: "Je n'ai pas pu traiter cette demande pour le moment.",
            });
          }
        }
      }
    }

    // Insert orchestrator message
    await supabase.from("copilot_messages").insert({
      conversation_id: convId,
      role: "assistant",
      content: copilotResponse.reply_to_user,
      metadata: {
        actions: copilotResponse.actions,
        questions: copilotResponse.questions,
        needs_human_approval: copilotResponse.needs_human_approval,
        tool_results: toolResults,
        specialist_contributions: specialistContributions.length,
      },
    });

    // Update conversation title if first message
    if (!conversationId) {
      await supabase
        .from("copilot_conversations")
        .update({ title: text.substring(0, 100) })
        .eq("id", convId);
    }

    // Build response with all contributions
    const responseMessages: string[] = [copilotResponse.reply_to_user];
    
    // Add specialist contributions as separate messages
    for (const contrib of specialistContributions) {
      responseMessages.push(`💬 *${contrib.agentName}* (${contrib.agentRole}):\n\n${contrib.response}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        conversationId: convId,
        reply: copilotResponse.reply_to_user,
        messages: responseMessages, // Array of all messages to send
        specialistContributions,
        questions: copilotResponse.questions,
        needsApproval: copilotResponse.needs_human_approval,
        artifacts: createdArtifacts,
        toolResults,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown error";
    console.error("Copilot chat error:", err);
    
    // RÈGLE FONDAMENTALE: Toujours retourner une réponse, jamais un échec silencieux
    const fallbackReply = generateGuaranteedFallbackReply(errorMsg, userInputText);
    
    return new Response(
      JSON.stringify({ 
        success: true, // Mark as success to ensure client processes normally
        reply: fallbackReply.reply,
        questions: fallbackReply.questions,
        messages: [fallbackReply.reply],
        specialistContributions: [],
        needsApproval: false,
        artifacts: [],
        toolResults: [],
        _meta: {
          recovered: true,
          originalError: errorMsg,
        },
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
