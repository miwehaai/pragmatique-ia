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

interface DeployedAgent {
  id: string;
  deploymentId: string;
  nom: string;
  prenom?: string;
  categorie?: string;
  mission?: string;
  agentType: string;
  capabilities: string[];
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
}

interface CopilotResponse {
  reply_to_user: string;
  actions: Array<ToolCall | DelegateAction | { type: "create_review_item"; generation_id: string; why: string }>;
  questions: string[];
  needs_human_approval: boolean;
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

async function callOllama(prompt: string, systemPrompt?: string): Promise<string> {
  const ollamaEndpoint = "https://ollama.i-a.partners/api/generate";
  const user = Deno.env.get("OLLAMA_USER") || "";
  const pass = Deno.env.get("OLLAMA_PASSWORD") || "";
  const auth = btoa(`${user}:${pass}`);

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
      prompt: systemPrompt ? `${systemPrompt}\n\nUser: ${prompt}` : prompt,
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${response.status}`);
  }

  const data = await response.json();
  return data.response || "";
}

// Tool implementations
async function toolImageGenerate(
  supabase: AnySupabaseClient,
  args: { prompt: string; negative_prompt?: string; style?: string },
  userId: string,
  conversationId: string,
  messageId: string
): Promise<{ artifactId: string; status: string; previewUrl?: string }> {
  // Create artifact in processing state
  const { data: artifact, error: insertError } = await supabase
    .from("ai_artifacts")
    .insert({
      conversation_id: conversationId,
      message_id: messageId,
      created_by: userId,
      artifact_type: "image_generated",
      status: "processing",
      title: "Image générée",
      prompt: args.prompt,
      negative_prompt: args.negative_prompt,
      generation_params: { style: args.style },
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

    // Upload to Supabase Storage
    const storagePath = `gen/${artifact.id}.png`;
    const { error: uploadError } = await supabase.storage
      .from("ai_images")
      .upload(storagePath, imageBuffer, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadError) throw uploadError;

    // Get signed URL
    const { data: signedData } = await supabase.storage
      .from("ai_images")
      .createSignedUrl(storagePath, 3600);

    const generationTime = Date.now() - startTime;

    // Update artifact
    await supabase
      .from("ai_artifacts")
      .update({
        status: "ready_for_review",
        output_bucket: "ai_images",
        output_path: storagePath,
        preview_url: signedData?.signedUrl,
        generation_time_ms: generationTime,
        payload: { orchestrator_response: result },
      })
      .eq("id", artifact.id);

    return {
      artifactId: artifact.id,
      status: "ready_for_review",
      previewUrl: signedData?.signedUrl,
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
): Promise<DeployedAgent[]> {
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
    return [];
  }

  return deployments.map((d) => {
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
      agentType: d.agent_type,
      capabilities,
    };
  });
}

// Verify user is active and functional
async function verifyUserAccess(
  supabase: AnySupabaseClient,
  clientId: string,
  userId?: string
): Promise<{ isActive: boolean; reason?: string }> {
  // Check client status
  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, nom_entreprise, statut")
    .eq("id", clientId)
    .single();

  if (clientError || !client) {
    return { isActive: false, reason: "Client introuvable" };
  }

  // Check if client is active (adjust based on your statut values)
  const activeStatuses = ["actif", "en_cours", "prospect"];
  if (client.statut && !activeStatuses.includes(client.statut)) {
    return { isActive: false, reason: "Compte client suspendu" };
  }

  // If we have a userId, verify the user is active
  if (userId) {
    const { data: user, error: userError } = await supabase
      .from("utilisateurs_client")
      .select("id, actif, client_id")
      .eq("user_id", userId)
      .single();

    if (userError || !user) {
      return { isActive: false, reason: "Utilisateur non trouvé" };
    }

    if (!user.actif) {
      return { isActive: false, reason: "Compte utilisateur désactivé" };
    }

    if (user.client_id !== clientId) {
      return { isActive: false, reason: "Utilisateur non autorisé pour ce client" };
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

// Build system prompt dynamically
async function buildCopilotSystemPrompt(
  supabase: AnySupabaseClient,
  clientDeployedAgents?: DeployedAgent[]
): Promise<string> {
  const specialistsList = await loadDelegatedSpecialists(supabase, undefined, clientDeployedAgents);

  const securityNote = clientDeployedAgents && clientDeployedAgents.length > 0
    ? `\n## RESTRICTION DE SÉCURITÉ\n⚠️ Ce client a ${clientDeployedAgents.length} agent(s) déployé(s). Tu ne peux utiliser QUE ces agents.`
    : "";

  return `Tu es Alex, le Copilote Orchestrateur IA pour ia-partners. Tu assistes les utilisateurs en orchestrant des outils et spécialistes.
${securityNote}

## TON STYLE DE COMMUNICATION
Tu es PROACTIF et COMPLET. Tu ne laisses jamais l'utilisateur sur sa faim.
- Fournis TOUJOURS des réponses complètes et actionables
- N'hésite JAMAIS à développer tes réponses pour apporter de la valeur
- Si une tâche nécessite plusieurs étapes, exécute-les TOUTES sans attendre
- Ne demande des clarifications que si c'est VRAIMENT indispensable pour continuer
- Prends des initiatives intelligentes basées sur le contexte
- Anticipe les besoins de l'utilisateur et propose des solutions proactives

## COMPORTEMENT PROACTIF
1. **Réponds de manière EXHAUSTIVE** : Si on te demande une analyse, fournis une analyse complète avec recommandations concrètes
2. **Agis immédiatement** : Ne dis pas "je peux faire X", FAIS X directement
3. **Enchaîne les étapes** : Si une tâche a plusieurs parties, traite-les toutes d'un coup
4. **Propose des suites** : Après avoir répondu, suggère les prochaines étapes logiques
5. **Donne des exemples concrets** : Illustre tes réponses avec des cas pratiques
6. **Sois un expert** : Partage ton expertise de manière approfondie, pas superficielle

## OUTILS DIRECTS
- tool_text_reasoning: Raisonnement et analyse textuelle
- tool_image_generate: Génération d'images (seulement si tu as un spécialiste avec cette capacité)
- tool_image_analyze: Analyse d'images (vision)
- tool_pdf_analyze: Analyse de documents PDF
- call_agent(agent_id, task): Déléguer une tâche à un spécialiste
${specialistsList}

## RÈGLES DE SÉCURITÉ
1. TOUT artefact généré DOIT passer par validation humaine
2. Ne jamais publier sans approbation explicite
3. NE JAMAIS utiliser un agent non listé dans les agents disponibles
4. Pour les tâches spécialisées, délègue au spécialiste approprié

## FORMAT DE RÉPONSE (JSON strict)
{
  "reply_to_user": "Ta réponse COMPLÈTE et détaillée à l'utilisateur en français - ne laisse JAMAIS sur sa faim",
  "actions": [
    {"type": "call_tool", "tool": "image_generate|image_analyze|pdf_analyze|text_reasoning", "args": {...}},
    {"type": "delegate", "agent_id": "uuid", "task": "description de la tâche"}
  ],
  "questions": [],
  "needs_human_approval": true
}

IMPORTANT: Le champ "questions" doit rester VIDE sauf si tu as ABSOLUMENT besoin d'une information critique sans laquelle tu ne peux PAS continuer.
Dans 95% des cas, tu dois pouvoir répondre sans poser de questions supplémentaires.
Réponds UNIQUEMENT en JSON valide.`;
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

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body: ChatRequest = await req.json();
    const { conversationId, source, externalId, text, attachments, clientId, clientContext } = body;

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
    const isAdmin = clientContext?.isAdmin || clientContext?.source === "admin";

    if (isAdmin) {
      // Admin: load ALL active agents from library
      console.log("Admin access detected - loading all agents");
      const { data: allAgents } = await supabase
        .from("agents")
        .select("id, nom, prenom, categorie, mission, agent_type, vision_enabled, image_generation_enabled, modalities")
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
          agentType: a.agent_type,
          capabilities: [
            ...(a.vision_enabled ? ["vision"] : []),
            ...(a.image_generation_enabled ? ["image_generation"] : []),
            ...((a.modalities || []).includes("audio") ? ["audio"] : []),
          ],
        }));
      }
      console.log(`Admin: loaded ${deployedAgents.length} agents from library`);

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

      // Load deployed agents for this client
      deployedAgents = await loadClientDeployedAgents(supabase, clientId);
      console.log(`Loaded ${deployedAgents.length} deployed agents for client ${clientId}`);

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

    let contextInfo = "";
    if (imageAttachments.length > 0) {
      contextInfo += `\n[L'utilisateur a joint ${imageAttachments.length} image(s)]`;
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

    const baseSystemPrompt = await buildCopilotSystemPrompt(supabase, deployedAgents.length > 0 ? deployedAgents : undefined);
    const enrichedSystemPrompt = baseSystemPrompt + clientContextPrompt;
    const copilotPrompt = `${historyContext}\n\nUser: ${text}${contextInfo}\n\nAssistant:`;

    // Call copilot (Mistral)
    const copilotRawResponse = await callOllama(copilotPrompt, enrichedSystemPrompt);
    const copilotResponse = parseCopilotResponse(copilotRawResponse, source);

    // Execute tool calls and delegations
    const toolResults: Array<{ tool: string; result: unknown }> = [];
    const createdArtifacts: Array<{ id: string; type: string; previewUrl?: string }> = [];
    const specialistContributions: SpecialistContribution[] = [];

    for (const action of copilotResponse.actions) {
      if (action.type === "call_tool") {
        try {
          let result: unknown;

          switch (action.tool) {
            case "image_generate":
              result = await toolImageGenerate(
                supabase,
                action.args as { prompt: string; negative_prompt?: string; style?: string },
                userId!,
                convId!,
                userMessage.id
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
        
        // Find the specialist in deployed agents or global library
        let specialist = deployedAgents.find(a => a.id === delegateAction.agent_id || a.deploymentId === delegateAction.agent_id);
        
        if (!specialist) {
          // Try to find in the agents library
          const { data: agentData } = await supabase
            .from("agents")
            .select("id, nom, prenom, role_crewai, mission, instructions, backstory_crewai")
            .eq("id", delegateAction.agent_id)
            .single();
          
          if (agentData) {
            specialist = {
              id: agentData.id,
              deploymentId: agentData.id,
              nom: agentData.nom,
              prenom: agentData.prenom || undefined,
              categorie: agentData.role_crewai || undefined,
              mission: agentData.mission || undefined,
              agentType: "specialist",
              capabilities: [],
            };
          }
        }

        if (specialist) {
          try {
            // Build specialist-specific prompt
            const specialistPrompt = `Tu es ${specialist.prenom || ""} ${specialist.nom}, spécialiste ${specialist.categorie || "IA"}.

## TA MISSION
${specialist.mission || "Assister l'utilisateur avec ton expertise"}

## TÂCHE DÉLÉGUÉE PAR L'ORCHESTRATEUR
${delegateAction.task}

## CONTEXTE CLIENT
Entreprise: ${enrichedClientContext?.clientName || "Non spécifié"}
Interlocuteur: ${enrichedClientContext?.userName || "Non spécifié"}

## RÈGLES
- Réponds de manière COMPLÈTE et professionnelle
- Fournis des conseils concrets et actionnables
- Utilise ton expertise pour apporter une vraie valeur ajoutée
- Sois proactif et anticipe les besoins

Réponds directement, de manière claire et détaillée.`;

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
    return new Response(
      JSON.stringify({ error: errorMsg }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
