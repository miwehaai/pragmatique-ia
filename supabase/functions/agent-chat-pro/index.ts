import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEFAULT_OLLAMA_ENDPOINT = "https://ollama.i-a.partners";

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

interface OllamaMessage {
  role: "user" | "assistant" | "system";
  content: string;
  images?: string[]; // base64 images for vision models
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

interface AISettings {
  ai_provider: "ollama" | "lovable" | "hybrid";
  ollama_central_endpoint: string;
  ollama_central_model: string;
  ollama_vision_model: string;
  ollama_central_enabled: boolean;
  // Multimodal settings
  blackllava_model: string;
  comfyui_endpoint: string;
  comfyui_enabled: boolean;
  comfyui_workflow_default: string;
  orchestrator_endpoint: string;
  orchestrator_enabled: boolean;
  multimodal_enabled: boolean;
}

interface AgentMultimodalConfig {
  vision_enabled?: boolean;
  vision_model?: string;
  vision_instructions?: string;
  image_generation_enabled?: boolean;
  comfyui_workflows?: string[];
  default_image_style?: string;
  image_quality_preset?: string;
  requires_human_validation?: boolean;
  validation_types?: string[];
}

// Ensure Ollama server is running before making requests
async function ensureServerRunning(supabaseUrl: string, serviceKey: string): Promise<{ ready: boolean; error?: string; message?: string }> {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/ensure-running`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
    });
    return await response.json();
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Error ensuring server running:", error);
    return { ready: false, error: errorMessage };
  }
}

// Update last activity timestamp for Ollama
async function updateActivity(supabaseUrl: string, serviceKey: string): Promise<void> {
  try {
    await fetch(`${supabaseUrl}/functions/v1/ovh-server-control/update-activity`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Error updating activity:", error);
  }
}

// Analyze query complexity for dynamic OUTPUT token allocation
// CRITICAL: Thinking tokens (num_ctx) stay MAXIMIZED - only response length is adjusted
function analyzeQueryComplexity(prompt: string, history: any[]): {
  complexity: "trivial" | "simple" | "moderate" | "complex" | "deep";
  suggestedOutputTokens: number;
  responseGuidance: string;
} {
  const promptLower = prompt.toLowerCase().trim();
  const wordCount = prompt.split(/\s+/).length;
  const historyLength = history?.length || 0;
  
  // Trivial greetings and acknowledgments
  const trivialPatterns = [
    /^(bonjour|salut|hello|hi|hey|coucou|bonsoir)[\s!.,?]*$/i,
    /^(merci|thanks|ok|d'accord|parfait|super|génial|cool)[\s!.,?]*$/i,
    /^(oui|non|yes|no)[\s!.,?]*$/i,
    /^(au revoir|bye|à bientôt|ciao)[\s!.,?]*$/i,
    /^ça va\s*\??$/i,
    /^comment (vas-tu|allez-vous|ça va)\s*\??$/i,
  ];
  
  // Simple questions (factual, short answers expected)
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
    "refactorisation", "architecture", "conception système",
  ];
  
  // Check trivial
  if (trivialPatterns.some(p => p.test(promptLower))) {
    return {
      complexity: "trivial",
      suggestedOutputTokens: 150,
      responseGuidance: `## RÉPONSE CONCISE REQUISE
Ce message est une salutation ou un simple échange social.
- Réponds en 1-2 phrases maximum
- Sois chaleureux mais bref
- Ne développe pas, ne pose pas de questions complexes`,
    };
  }
  
  // Check simple
  if (wordCount <= 8 && simplePatterns.some(p => p.test(promptLower))) {
    return {
      complexity: "simple",
      suggestedOutputTokens: 400,
      responseGuidance: `## RÉPONSE DIRECTE
Question simple nécessitant une réponse factuelle.
- Va droit au but en 2-4 phrases
- Pas de préambules ni de reformulations
- Réponds directement à la question posée`,
    };
  }
  
  // Check deep
  const hasDeepIndicator = deepIndicators.some(ind => promptLower.includes(ind));
  if (hasDeepIndicator || (wordCount > 100 && historyLength > 10)) {
    return {
      complexity: "deep",
      suggestedOutputTokens: 8000,
      responseGuidance: `## RÉFLEXION APPROFONDIE AUTORISÉE
Cette demande nécessite une analyse en profondeur.
- Prends le temps de structurer ta réflexion
- Décompose le problème en sous-parties
- Fournis une réponse complète et détaillée
- La qualité prime sur la concision`,
    };
  }
  
  // Check complex
  const hasComplexIndicator = complexIndicators.some(ind => promptLower.includes(ind));
  if (hasComplexIndicator || wordCount > 50) {
    return {
      complexity: "complex",
      suggestedOutputTokens: 4000,
      responseGuidance: `## RÉPONSE STRUCTURÉE
Cette demande requiert une réponse élaborée.
- Structure ta réponse avec des sections claires
- Argumente tes recommandations
- Fournis des exemples concrets si pertinent`,
    };
  }
  
  // Moderate by default
  return {
    complexity: "moderate",
    suggestedOutputTokens: 1500,
    responseGuidance: `## RÉPONSE ÉQUILIBRÉE
Ajuste ta réponse à la complexité de la demande.
- Sois complet mais pas verbeux
- Concentre-toi sur l'essentiel`,
  };
}

// Get workflow/reasoning configuration from agent
function getReasoningConfig(agentConfig: any): {
  reasoning_mode: string;
  thinking_budget: number;
  enable_self_critique: boolean;
  critique_iterations: number;
  chain_of_thought_prompt: string;
  show_reasoning: boolean;
  max_iterations: number;
} {
  const workflowConfig = agentConfig?.workflow_config || {};
  return {
    reasoning_mode: workflowConfig.reasoning_mode || "direct",
    thinking_budget: workflowConfig.thinking_budget || 3,
    enable_self_critique: workflowConfig.enable_self_critique || false,
    critique_iterations: workflowConfig.critique_iterations || 2,
    chain_of_thought_prompt: workflowConfig.chain_of_thought_prompt || "",
    show_reasoning: workflowConfig.show_reasoning || false,
    max_iterations: workflowConfig.max_iterations || 3,
  };
}

// Build Chain-of-Thought prompt injection
function buildCoTPrompt(customPrompt?: string): string {
  return customPrompt || `
Avant de répondre, suis ces étapes de raisonnement:
1. 📋 COMPRENDRE: Reformule la demande pour confirmer ta compréhension
2. 🔍 ANALYSER: Liste les faits pertinents et les hypothèses
3. 💡 ÉVALUER: Considère plusieurs approches possibles
4. ✅ DÉCIDER: Choisis la meilleure option avec justification
5. 📝 RÉPONDRE: Fournis ta réponse finale structurée

Montre ton raisonnement étape par étape.`;
}

// Build self-critique prompt injection
function buildSelfCritiquePrompt(critiqueIterations: number): string {
  return `
## AUTO-CRITIQUE ACTIVÉE
Après avoir formulé ta réponse, applique ${critiqueIterations} cycle(s) d'auto-critique:

Pour chaque cycle:
1. 🔍 ÉVALUATION: Cette réponse est-elle complète, précise et utile?
2. ❌ FAIBLESSES: Quels aspects peuvent être améliorés?
3. 💡 AMÉLIORATION: Comment puis-je la rendre meilleure?
4. 🔄 RÉVISION: Reformule la réponse améliorée

Continue jusqu'à ce que tu sois satisfait de la qualité finale.
Présente uniquement la version finale optimisée.`;
}

// Build deep reasoning prompt injection
function buildDeepReasoningPrompt(thinkingBudget: number): string {
  return `
## RAISONNEMENT PROFOND ACTIVÉ
Tu disposes d'un budget de réflexion de ${thinkingBudget} passes.
Utilise ce budget pour approfondir ta réflexion avant de répondre.

Pipeline obligatoire:
1. 📋 PLANIFICATION: Décompose le problème en sous-tâches
2. ⚡ EXÉCUTION: Traite chaque sous-tâche méthodiquement  
3. ✅ VÉRIFICATION: Valide la cohérence et l'exactitude
4. 🔍 CRITIQUE: Identifie les points faibles de ta solution
5. 🔄 RAFFINEMENT: Améliore basé sur ta critique
6. 📤 SYNTHÈSE: Présente la réponse finale optimisée

Pour chaque étape, réfléchis profondément avant de passer à la suivante.
La qualité prime sur la vitesse.`;
}

// Build a rich system prompt for professional-level agents with dynamic token allocation
function buildProfessionalSystemPrompt(
  basePrompt: string,
  agentConfig: any,
  context: Record<string, any>,
  queryAnalysis?: ReturnType<typeof analyzeQueryComplexity>,
  templateLearnings?: any[]
): string {
  const modalities = agentConfig?.modalities || ["text"];
  const canRequestFiles = agentConfig?.can_request_files || false;
  const canGenerateImages = agentConfig?.can_generate_images || false;
  const deliverableTypes = agentConfig?.deliverable_types || ["text"];
  
  // Get advanced reasoning configuration
  const reasoningConfig = getReasoningConfig(agentConfig);

  let enhancedPrompt = basePrompt;

  // CRITICAL: Add dynamic response guidance based on query complexity
  if (queryAnalysis) {
    enhancedPrompt += `\n\n${queryAnalysis.responseGuidance}`;
    
    // For trivial/simple queries, skip heavy reasoning modes
    if (queryAnalysis.complexity === "trivial" || queryAnalysis.complexity === "simple") {
      // Don't add chain of thought for trivial queries - just respond naturally
      if (queryAnalysis.complexity === "trivial") {
        enhancedPrompt += `\n\n⚡ MODE RAPIDE: Réponds directement sans analyse approfondie.`;
      }
    } else {
      // Add advanced reasoning mode instructions for complex queries
      switch (reasoningConfig.reasoning_mode) {
        case "chain_of_thought":
          enhancedPrompt += `\n\n${buildCoTPrompt(reasoningConfig.chain_of_thought_prompt)}`;
          break;
        case "self_reflection":
          enhancedPrompt += `\n\n${buildCoTPrompt()}`;
          enhancedPrompt += `\n\n${buildSelfCritiquePrompt(reasoningConfig.critique_iterations)}`;
          break;
        case "deep_reasoning":
          enhancedPrompt += `\n\n${buildDeepReasoningPrompt(reasoningConfig.thinking_budget)}`;
          enhancedPrompt += `\n\n${buildSelfCritiquePrompt(reasoningConfig.critique_iterations)}`;
          break;
      }
    }
  } else {
    // Fallback to original behavior if no analysis
    switch (reasoningConfig.reasoning_mode) {
      case "chain_of_thought":
        enhancedPrompt += `\n\n${buildCoTPrompt(reasoningConfig.chain_of_thought_prompt)}`;
        break;
      case "self_reflection":
        enhancedPrompt += `\n\n${buildCoTPrompt()}`;
        enhancedPrompt += `\n\n${buildSelfCritiquePrompt(reasoningConfig.critique_iterations)}`;
        break;
      case "deep_reasoning":
        enhancedPrompt += `\n\n${buildDeepReasoningPrompt(reasoningConfig.thinking_budget)}`;
        enhancedPrompt += `\n\n${buildSelfCritiquePrompt(reasoningConfig.critique_iterations)}`;
        break;
    }
  }

  // Add professional quality expectations (condensed for simple queries)
  if (!queryAnalysis || queryAnalysis.complexity !== "trivial") {
    enhancedPrompt += `\n\n## NIVEAU D'EXIGENCE PROFESSIONNEL

Tu dois produire un travail de qualité professionnelle, directement exploitable en production.
- Tes réponses doivent être structurées, claires et complètes
- Tu dois anticiper les besoins du client et poser des questions pertinentes
- Tes livrables doivent respecter les standards du métier

`;
  }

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

  // CRITICAL: Inject template learnings for deployed agents (TTL propagation)
  if (templateLearnings && templateLearnings.length > 0) {
    const successPatterns = templateLearnings.filter(l => l.learning_type === "success_pattern");
    const improvements = templateLearnings.filter(l => l.learning_type === "improvement_needed");
    
    if (successPatterns.length > 0) {
      enhancedPrompt += `## PATTERNS VALIDÉS (apprentissages du template)
Voici des exemples de réponses qui ont été validées comme excellentes:
${successPatterns.slice(0, 5).map(l => `- ${l.category || 'général'}: ${l.content.slice(0, 200)}...`).join("\n")}

Inspire-toi de ces patterns pour maintenir la qualité et la cohérence.

`;
    }
    
    if (improvements.length > 0) {
      enhancedPrompt += `## CORRECTIONS À APPLIQUER
Ces points ont été identifiés comme nécessitant une amélioration:
${improvements.slice(0, 3).map(l => `- ${l.content.slice(0, 150)}...`).join("\n")}

Évite ces erreurs et applique les corrections suggérées.

`;
    }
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

// RÈGLE FONDAMENTALE: Générer une réponse de fallback garantie
// Un agent ne doit JAMAIS planter sans retourner une réponse utile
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
    reply = `Je rencontre actuellement une difficulté technique temporaire pour traiter votre demande complètement. 🔧

Cependant, je reste à votre disposition ! Pouvez-vous me préciser :`;
    questions.push("Quel est l'objectif principal de votre demande ?");
    questions.push("Y a-t-il une urgence particulière ?");
    questions.push("Souhaitez-vous que je réessaie ou préférez-vous reformuler différemment ?");
  } else if (isRateLimitError) {
    reply = `Le système est très sollicité en ce moment. ⏳

Pour vous aider au mieux dès que possible, pouvez-vous me donner plus de contexte sur votre besoin ?`;
    questions.push("Quelle est votre priorité principale ?");
  } else if (isAuthError) {
    reply = `Je rencontre un souci d'accès aux ressources nécessaires. 🔐

En attendant la résolution, je peux quand même vous orienter. Que cherchez-vous à accomplir ?`;
    questions.push("Quel type d'aide recherchez-vous ?");
  } else {
    // Fallback générique avec questions de clarification
    reply = `Je n'ai pas pu traiter votre demande de manière optimale, mais je suis là pour vous aider ! 💡

Pour mieux vous accompagner, j'ai quelques questions :`;
    
    if (originalPrompt) {
      // Analyser le prompt pour générer des questions contextuelles
      const isAboutDocument = /document|fichier|pdf|image/i.test(originalPrompt);
      const isAboutCreation = /crée|génère|fais|écris|rédige/i.test(originalPrompt);
      const isAboutAnalysis = /analyse|évalue|compare|examine/i.test(originalPrompt);
      
      if (isAboutDocument) {
        questions.push("Quel type de document souhaitez-vous traiter ?");
        questions.push("Avez-vous le fichier prêt à partager ?");
      } else if (isAboutCreation) {
        questions.push("Pouvez-vous me décrire plus précisément ce que vous souhaitez créer ?");
        questions.push("Y a-t-il un format ou style particulier souhaité ?");
      } else if (isAboutAnalysis) {
        questions.push("Quels éléments spécifiques souhaitez-vous analyser ?");
        questions.push("Quel niveau de détail attendez-vous ?");
      } else {
        questions.push("Pouvez-vous reformuler votre demande avec plus de détails ?");
        questions.push("Quel résultat attendez-vous idéalement ?");
      }
    } else {
      questions.push("Comment puis-je vous aider aujourd'hui ?");
      questions.push("Avez-vous un projet spécifique en cours ?");
    }
  }
  
  // Toujours ajouter une question de fallback si aucune n'a été générée
  if (questions.length === 0) {
    questions.push("Comment puis-je vous aider ?");
  }
  
  return { reply, questions };
}

// Generate image using ComfyUI orchestrator on ollama.i-a.partners and store in Supabase Storage
// Returns: { base64: string, storedUrl: string | null } - storedUrl is signed URL for external access (WhatsApp)
async function generateImage(
  prompt: string,
  supabase?: any,
  metadata?: { agentId?: string; clientId?: string; crewId?: string },
  settings?: AISettings
): Promise<{ base64: string | null; storedUrl: string | null }> {
  const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
  const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");
  const basicAuth = OLLAMA_USER && OLLAMA_PASSWORD ? btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`) : "";
  
  // Use configured orchestrator endpoint or default
  const orchestratorEndpoint = settings?.orchestrator_endpoint || "https://ollama.i-a.partners/mm";
  const workflow = settings?.comfyui_workflow_default || "flux-schnell";

  try {
    console.log(`Generating image via ComfyUI orchestrator: ${orchestratorEndpoint}`);
    console.log(`Prompt: ${prompt.slice(0, 100)}..., Workflow: ${workflow}`);
    
    const startTime = Date.now();
    
    // Call the multimodal orchestrator for text-to-image
    const response = await fetch(`${orchestratorEndpoint}/text-to-image`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(basicAuth && { "Authorization": `Basic ${basicAuth}` }),
      },
      body: JSON.stringify({
        prompt: prompt,
        workflow: workflow,
        // Add quality settings from metadata if available
        width: 1024,
        height: 1024,
        steps: 20,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`ComfyUI orchestrator error: ${response.status} - ${errorText}`);
      return { base64: null, storedUrl: null };
    }

    const data = await response.json();
    
    // The orchestrator returns base64 image data
    const base64Data = data.image || data.base64 || data.result?.image;
    
    if (!base64Data) {
      console.log("No image data in ComfyUI response:", Object.keys(data));
      return { base64: null, storedUrl: null };
    }

    const generationTime = Date.now() - startTime;
    console.log(`Image generated in ${generationTime}ms, storing to bucket...`);
    
    // Build full base64 data URL
    const mimeType = data.mime_type || data.mimeType || "image/png";
    const base64DataUrl = base64Data.startsWith("data:") 
      ? base64Data 
      : `data:${mimeType};base64,${base64Data}`;
    
    // If no supabase client provided, return base64 only
    if (!supabase) {
      return { base64: base64DataUrl, storedUrl: null };
    }

    // Extract base64 data for storage
    const matches = base64DataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) {
      console.log("Invalid base64 format, returning as-is");
      return { base64: base64DataUrl, storedUrl: null };
    }
    
    const storageMimeType = matches[1];
    const rawBase64 = matches[2];
    const extension = storageMimeType.includes("png") ? "png" : storageMimeType.includes("webp") ? "webp" : "jpg";
    
    // Generate unique filename
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 10);
    const clientFolder = metadata?.clientId || "global";
    const fileName = `${clientFolder}/${timestamp}-${randomId}.${extension}`;
    
    // Convert base64 to Uint8Array for upload
    const binaryString = atob(rawBase64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // Upload to ai_images bucket
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("ai_images")
      .upload(fileName, bytes, {
        contentType: storageMimeType,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Failed to upload image to storage:", uploadError);
      // Fallback: return base64 only
      return { base64: base64DataUrl, storedUrl: null };
    }

    console.log(`Image stored at: ai_images/${fileName}`);

    // Create 24h signed URL for external access (WhatsApp/Twilio)
    const { data: signedData, error: signedError } = await supabase.storage
      .from("ai_images")
      .createSignedUrl(fileName, 86400); // 24 hours

    if (signedError) {
      console.error("Failed to create signed URL:", signedError);
      return { base64: base64DataUrl, storedUrl: null };
    }

    console.log(`Signed URL created (24h validity)`);

    // Log to generated_images table for tracking
    try {
      await supabase.from("generated_images").insert({
        agent_id: metadata?.agentId || null,
        client_id: metadata?.clientId || null,
        crew_id: metadata?.crewId || null,
        prompt: prompt.slice(0, 1000),
        workflow_name: workflow,
        image_url: signedData.signedUrl,
        storage_path: fileName,
        status: "completed",
        generation_time_ms: generationTime,
      });
    } catch (logError) {
      console.warn("Failed to log generated image:", logError);
    }

    return { 
      base64: base64DataUrl, 
      storedUrl: signedData.signedUrl 
    };
  } catch (e) {
    console.error("ComfyUI image generation error:", e);
    return { base64: null, storedUrl: null };
  }
}

// Call Ollama API with dynamic generation params
async function callOllama(
  endpoint: string,
  model: string,
  messages: OllamaMessage[],
  basicAuth: string,
  genParams?: { temperature?: number; max_tokens?: number; num_ctx?: number; timeout?: number }
): Promise<{ content: string; error?: string }> {
  try {
    // Use agent config or sensible defaults
    const temperature = genParams?.temperature ?? 0.7;
    const num_predict = genParams?.max_tokens ?? 4096;
    const num_ctx = genParams?.num_ctx ?? 8192;

    console.log(`Ollama call with params: temp=${temperature}, num_predict=${num_predict}, num_ctx=${num_ctx}`);

    const response = await fetch(`${endpoint}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Basic ${basicAuth}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        options: {
          temperature,
          num_predict,
          num_ctx,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Ollama error: ${response.status} - ${errorText}`);
      return { content: "", error: `Ollama error: ${response.status}` };
    }

    const data = await response.json();
    return { content: data.message?.content || "" };
  } catch (error) {
    console.error("Ollama call error:", error);
    return { content: "", error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Call Lovable AI API (fallback)
async function callLovableAI(
  messages: any[],
  apiKey: string
): Promise<{ content: string; error?: string }> {
  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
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
      if (response.status === 429) {
        return { content: "", error: "rate_limit" };
      }
      if (response.status === 402) {
        return { content: "", error: "payment_required" };
      }
      return { content: "", error: `Lovable AI error: ${response.status}` };
    }

    const data = await response.json();
    return { content: data.choices?.[0]?.message?.content || "" };
  } catch (error) {
    console.error("Lovable AI call error:", error);
    return { content: "", error: error instanceof Error ? error.message : "Unknown error" };
  }
}

// Convert messages to Ollama format
function convertToOllamaMessages(
  systemPrompt: string,
  history: Message[],
  prompt: string,
  attachments: Array<{ name: string; content: string; mime_type: string }>
): { messages: OllamaMessage[]; hasImages: boolean } {
  const messages: OllamaMessage[] = [];
  let hasImages = false;

  // Add system prompt
  messages.push({ role: "system", content: systemPrompt });

  // Add history
  for (const msg of history) {
    if (typeof msg.content === "string") {
      messages.push({ role: msg.role, content: msg.content });
    } else {
      // Extract text from multimodal content
      const textContent = msg.content
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("\n");
      messages.push({ role: msg.role, content: textContent });
    }
  }

  // Build user message with attachments
  const images: string[] = [];
  let textContent = prompt;

  for (const attachment of attachments) {
    if (attachment.mime_type.startsWith("image/")) {
      // Add image as base64 (without data URL prefix for Ollama)
      images.push(attachment.content);
      hasImages = true;
    } else {
      // For documents, add as text context
      try {
        const decodedContent = atob(attachment.content);
        textContent += `\n\n[Fichier joint: ${attachment.name}]\nContenu: ${decodedContent}`;
      } catch {
        textContent += `\n\n[Fichier joint: ${attachment.name}] (contenu non lisible)`;
      }
    }
  }

  if (images.length > 0) {
    messages.push({ role: "user", content: textContent, images });
  } else {
    messages.push({ role: "user", content: textContent });
  }

  return { messages, hasImages };
}

// Convert messages to Lovable AI format
function convertToLovableMessages(
  systemPrompt: string,
  history: Message[],
  prompt: string,
  attachments: Array<{ name: string; content: string; mime_type: string }>
): any[] {
  const messages: any[] = [{ role: "system", content: systemPrompt }];

  // Add history
  for (const msg of history) {
    messages.push({ role: msg.role, content: msg.content });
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
        try {
          const decodedContent = atob(attachment.content);
          userContent.push({
            type: "text",
            text: `\n\n[Fichier joint: ${attachment.name}]\nContenu: ${decodedContent}`,
          });
        } catch {
          userContent.push({
            type: "text",
            text: `\n\n[Fichier joint: ${attachment.name}] (contenu non lisible)`,
          });
        }
      }
    }

    messages.push({ role: "user", content: userContent });
  } else {
    messages.push({ role: "user", content: prompt });
  }

  return messages;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Variable pour capturer l'input utilisateur pour le fallback
  let userInputPrompt = "";

  try {
    const body: ChatRequest = await req.json();
    const { prompt, systemPrompt, agentId, crewId, clientId, history = [], attachments = [], context = {}, mode = "chat" } = body;
    userInputPrompt = prompt || ""; // Capture pour le fallback

    if (!prompt || typeof prompt !== "string") {
      return new Response(
        JSON.stringify({ error: "Le prompt est requis" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Load AI settings including multimodal configuration
    const { data: settings } = await supabase
      .from("company_settings")
      .select(`
        ai_provider, ollama_central_endpoint, ollama_central_model, ollama_vision_model, ollama_central_enabled,
        blackllava_model, comfyui_endpoint, comfyui_enabled, comfyui_workflow_default,
        orchestrator_endpoint, orchestrator_enabled, multimodal_enabled
      `)
      .single();

    const aiSettings: AISettings = {
      ai_provider: settings?.ai_provider || "hybrid",
      ollama_central_endpoint: settings?.ollama_central_endpoint || DEFAULT_OLLAMA_ENDPOINT,
      ollama_central_model: settings?.ollama_central_model || "mistral:latest",
      ollama_vision_model: settings?.ollama_vision_model || "llava:13b",
      ollama_central_enabled: settings?.ollama_central_enabled ?? true,
      // Multimodal settings
      blackllava_model: settings?.blackllava_model || "blackllava:latest",
      comfyui_endpoint: settings?.comfyui_endpoint || "https://comfyui.i-a.partners",
      comfyui_enabled: settings?.comfyui_enabled ?? true,
      comfyui_workflow_default: settings?.comfyui_workflow_default || "txt2img",
      orchestrator_endpoint: settings?.orchestrator_endpoint || "https://orchestrator.i-a.partners",
      orchestrator_enabled: settings?.orchestrator_enabled ?? true,
      multimodal_enabled: settings?.multimodal_enabled ?? true,
    };

    // Load agent configuration if agentId provided
    let agentConfig: any = null;
    let templateLearnings: any[] = [];
    let deploymentId: string | null = null;
    
    if (agentId) {
      // First check if this is a deployment or a template
      const { data: deployment } = await supabase
        .from("agent_deployments")
        .select("id, source_agent_id, client_id")
        .eq("id", agentId)
        .maybeSingle();
      
      if (deployment) {
        // This is a deployed agent - load config from deployment and fetch template learnings
        deploymentId = deployment.id;
        const sourceAgentId = deployment.source_agent_id;
        
        const { data: agent } = await supabase
          .from("agent_deployments")
          .select("*")
          .eq("id", agentId)
          .single();
        agentConfig = agent;
        
        // CRITICAL: Fetch template learnings for propagation (TTL sync on each API call)
        const { data: learnings } = await supabase
          .from("agent_learnings")
          .select("*")
          .eq("agent_id", sourceAgentId)
          .is("deployment_id", null) // Only template-level learnings
          .eq("is_active", true)
          .order("confidence_score", { ascending: false })
          .limit(20);
        
        templateLearnings = learnings || [];
        console.log(`Loaded ${templateLearnings.length} template learnings for deployment ${agentId}`);
      } else {
        // This is a template agent
        const { data: agent } = await supabase
          .from("agents")
          .select("*")
          .eq("id", agentId)
          .single();
        agentConfig = agent;
      }
    }

    // Analyze query complexity for dynamic OUTPUT token allocation
    // CRITICAL: num_ctx (thinking/context) stays MAXIMIZED - only num_predict (output) is adjusted
    const queryAnalysis = analyzeQueryComplexity(prompt, history);
    console.log(`Query complexity: ${queryAnalysis.complexity}, output_tokens: ${queryAnalysis.suggestedOutputTokens}, num_ctx: MAXIMIZED`);

    // Build enhanced system prompt with dynamic response guidance and template learnings
    const enhancedSystemPrompt = buildProfessionalSystemPrompt(
      systemPrompt || `Tu es un assistant IA professionnel. Réponds de manière structurée et utile.`,
      agentConfig,
      context,
      queryAnalysis,
      templateLearnings // Pass template learnings for TTL propagation
    );

    const startTime = Date.now();
    let rawReply = "";
    let modelUsed = "";
    let provider = "";

    // Determine which provider to use
    const useOllama = aiSettings.ai_provider === "ollama" || aiSettings.ai_provider === "hybrid";
    const useLovable = aiSettings.ai_provider === "lovable";

    if (useOllama && aiSettings.ollama_central_enabled) {
      // Ollama mode or Hybrid mode
      const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
      const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");

      if (!OLLAMA_USER || !OLLAMA_PASSWORD) {
        console.error("OLLAMA_USER or OLLAMA_PASSWORD not configured");
        // Fallback to Lovable AI if available
        const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
        if (LOVABLE_API_KEY) {
          console.log("Falling back to Lovable AI due to missing Ollama credentials");
          const lovableMessages = convertToLovableMessages(enhancedSystemPrompt, history, prompt, attachments);
          const result = await callLovableAI(lovableMessages, LOVABLE_API_KEY);
          
          if (result.error === "rate_limit") {
            return new Response(
              JSON.stringify({ error: "Rate limit exceeded", reply: "Trop de requêtes. Veuillez réessayer dans quelques instants." }),
              { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          if (result.error === "payment_required") {
            return new Response(
              JSON.stringify({ error: "Payment required", reply: "Crédits épuisés. Veuillez recharger votre compte." }),
              { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          
          rawReply = result.content || "Aucune réponse générée.";
          modelUsed = "google/gemini-2.5-flash";
          provider = "lovable-ai-fallback";
        } else {
          return new Response(
            JSON.stringify({ error: "AI not configured", reply: "Aucun service IA configuré." }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } else {
        // Ensure Ollama server is running
        console.log("Ensuring Ollama server is running...");
        const serverStatus = await ensureServerRunning(supabaseUrl, supabaseServiceKey);
        
        if (!serverStatus.ready) {
          console.error("Ollama server not ready:", serverStatus);
          
          // Fallback to Lovable AI in hybrid mode
          if (aiSettings.ai_provider === "hybrid") {
            const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
            if (LOVABLE_API_KEY) {
              console.log("Falling back to Lovable AI due to Ollama server unavailable");
              const lovableMessages = convertToLovableMessages(enhancedSystemPrompt, history, prompt, attachments);
              const result = await callLovableAI(lovableMessages, LOVABLE_API_KEY);
              rawReply = result.content || "Aucune réponse générée.";
              modelUsed = "google/gemini-2.5-flash";
              provider = "lovable-ai-fallback";
            }
          }
          
          if (!rawReply) {
            return new Response(
              JSON.stringify({ 
                error: "Server not ready", 
                reply: serverStatus.message || "Le serveur IA démarre, veuillez réessayer dans quelques instants.",
                serverStatus: "starting",
              }),
              { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        } else {
          // Convert messages to Ollama format
          const { messages: ollamaMessages, hasImages } = convertToOllamaMessages(
            enhancedSystemPrompt,
            history,
            prompt,
            attachments
          );

          // Select appropriate model (vision model if images present)
          const selectedModel = hasImages 
            ? aiSettings.ollama_vision_model 
            : aiSettings.ollama_central_model;

          const basicAuth = btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`);

          // Load agent-specific generation params from model config
          let genParams = { temperature: 0.7, max_tokens: 4096, num_ctx: 65536 }; // Default: MAXIMIZED context
          if (agentId) {
            const { data: agentModelConfig } = await supabase
              .from("agent_model_configs")
              .select("custom_params")
              .eq("agent_id", agentId)
              .eq("is_primary", true)
              .maybeSingle();
            
            if (agentModelConfig?.custom_params) {
              genParams = {
                temperature: agentModelConfig.custom_params.temperature ?? 0.7,
                max_tokens: agentModelConfig.custom_params.max_tokens ?? 4096,
                // CRITICAL: num_ctx is always MAXIMIZED for deep thinking
                num_ctx: agentModelConfig.custom_params.num_ctx ?? 65536,
              };
            }
          }
          
          // Apply dynamic OUTPUT token allocation based on query complexity
          // CRITICAL: Only response length (num_predict) is adjusted - thinking capacity (num_ctx) stays FULL
          const dynamicOutputTokens = Math.min(genParams.max_tokens, queryAnalysis.suggestedOutputTokens);
          console.log(`Dynamic output_tokens: ${dynamicOutputTokens} (config: ${genParams.max_tokens}, suggested: ${queryAnalysis.suggestedOutputTokens}), num_ctx: ${genParams.num_ctx} (FULL)`);

          const result = await callOllama(
            aiSettings.ollama_central_endpoint,
            selectedModel,
            ollamaMessages,
            basicAuth,
            {
              temperature: genParams.temperature,
              max_tokens: dynamicOutputTokens,  // Dynamic OUTPUT length only
              num_ctx: genParams.num_ctx,        // ALWAYS MAXIMIZED for thinking
            }
          );

          if (result.error) {
            console.error("Ollama error:", result.error);
            
            // Fallback to Lovable AI in hybrid mode
            if (aiSettings.ai_provider === "hybrid") {
              const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
              if (LOVABLE_API_KEY) {
                console.log("Falling back to Lovable AI due to Ollama error");
                const lovableMessages = convertToLovableMessages(enhancedSystemPrompt, history, prompt, attachments);
                const fallbackResult = await callLovableAI(lovableMessages, LOVABLE_API_KEY);
                rawReply = fallbackResult.content || "Aucune réponse générée.";
                modelUsed = "google/gemini-2.5-flash";
                provider = "lovable-ai-fallback";
              }
            }
            
            if (!rawReply) {
              return new Response(
                JSON.stringify({ error: result.error, reply: "Erreur du service IA." }),
                { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          } else {
            rawReply = result.content || "Aucune réponse générée.";
            modelUsed = selectedModel;
            provider = "ollama";
            
            // Update activity timestamp
            await updateActivity(supabaseUrl, supabaseServiceKey);
          }
        }
      }
    } else if (useLovable) {
      // Pure Lovable AI mode
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
      if (!LOVABLE_API_KEY) {
        return new Response(
          JSON.stringify({ error: "LOVABLE_API_KEY not configured" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const lovableMessages = convertToLovableMessages(enhancedSystemPrompt, history, prompt, attachments);
      const result = await callLovableAI(lovableMessages, LOVABLE_API_KEY);

      if (result.error === "rate_limit") {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded", reply: "Trop de requêtes. Veuillez réessayer dans quelques instants." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (result.error === "payment_required") {
        return new Response(
          JSON.stringify({ error: "Payment required", reply: "Crédits épuisés. Veuillez recharger votre compte." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (result.error) {
        return new Response(
          JSON.stringify({ error: result.error, reply: "Service IA temporairement indisponible." }),
          { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      rawReply = result.content || "Aucune réponse générée.";
      modelUsed = "google/gemini-2.5-flash";
      provider = "lovable-ai";
    } else {
      return new Response(
        JSON.stringify({ error: "No AI provider configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const latencyMs = Date.now() - startTime;

    // Parse agent response for special commands
    const parsedResponse = parseAgentResponse(rawReply);
    
    // ALSO parse the original user prompt for [GENERATE_IMAGE:] commands
    // This allows direct image generation requests from users
    const userImageRegex = /\[GENERATE_IMAGE:\s*([^\]]+)\]/gi;
    let userImageMatch;
    while ((userImageMatch = userImageRegex.exec(prompt)) !== null) {
      const userImagePrompt = userImageMatch[1].trim();
      if (!parsedResponse.imageGenerations.includes(userImagePrompt)) {
        parsedResponse.imageGenerations.push(userImagePrompt);
        console.log(`User requested image generation: ${userImagePrompt.slice(0, 50)}...`);
      }
    }

    // Extract multimodal config from agent
    const multimodalConfig: AgentMultimodalConfig = {
      vision_enabled: agentConfig?.vision_enabled ?? false,
      vision_model: agentConfig?.vision_model || aiSettings.blackllava_model,
      vision_instructions: agentConfig?.vision_instructions,
      image_generation_enabled: agentConfig?.image_generation_enabled ?? false,
      comfyui_workflows: agentConfig?.comfyui_workflows || [aiSettings.comfyui_workflow_default],
      default_image_style: agentConfig?.default_image_style,
      image_quality_preset: agentConfig?.image_quality_preset || "balanced",
      requires_human_validation: agentConfig?.requires_human_validation ?? false,
      validation_types: agentConfig?.validation_types || [],
    };

    // Generate requested images
    // generatedImages: base64 for UI display, generatedImageUrls: signed URLs for external (WhatsApp)
    const generatedImages: string[] = [];
    const generatedImageUrls: string[] = [];
    const pendingValidationImages: Array<{ prompt: string; imageUrl: string; storedUrl?: string }> = [];

    for (const imagePrompt of parsedResponse.imageGenerations) {
      // Check if agent can generate images OR global multimodal is enabled
      if (!multimodalConfig.image_generation_enabled && !aiSettings.multimodal_enabled) {
        console.log("Image generation disabled for this agent and globally");
        continue;
      }

      // Apply default style if configured
      const enhancedPrompt = multimodalConfig.default_image_style
        ? `${imagePrompt}, ${multimodalConfig.default_image_style}`
        : imagePrompt;

      console.log(`Generating image via ComfyUI: ${enhancedPrompt.slice(0, 50)}...`);
      
      // Use ComfyUI orchestrator for image generation
      const imageResult = await generateImage(
        enhancedPrompt, 
        supabase, 
        {
          agentId: agentId || undefined,
          clientId: clientId || undefined,
          crewId: crewId || undefined,
        },
        aiSettings
      );
      
      if (imageResult.base64) {
        // Check if human validation is required
        if (multimodalConfig.requires_human_validation && 
            (multimodalConfig.validation_types?.includes("image_generation") || multimodalConfig.validation_types?.length === 0)) {
          // Image already saved by generateImage, just track for validation
          pendingValidationImages.push({ 
            prompt: enhancedPrompt, 
            imageUrl: imageResult.base64,
            storedUrl: imageResult.storedUrl || undefined,
          });
          console.log(`Image pending validation`);
        } else {
          // No validation required, add directly to response
          generatedImages.push(imageResult.base64);
          if (imageResult.storedUrl) {
            generatedImageUrls.push(imageResult.storedUrl);
          }
        }
      }
    }

    // Log operation with advanced reasoning details
    const reasoningConfig = getReasoningConfig(agentConfig);
    
    if (clientId || crewId || agentId) {
      await supabase.from("agent_operations").insert({
        agent_id: agentId || null,
        crew_id: crewId || null,
        client_id: clientId || null,
        operation_type: mode === "execute" ? "crew_execution" : 
                        reasoningConfig.reasoning_mode !== "direct" ? "reasoning" : "chat",
        status: "completed",
        input_data: { 
          prompt, 
          attachments_count: attachments.length,
          has_context: Object.keys(context).length > 0,
          reasoning_mode: reasoningConfig.reasoning_mode,
          thinking_budget: reasoningConfig.thinking_budget,
        },
        output_data: {
          reply_preview: parsedResponse.reply.slice(0, 500),
          file_requests: parsedResponse.fileRequests.length,
          image_generations: generatedImages.length,
          deliverables: parsedResponse.deliverables.length,
          provider,
          reasoning_mode: reasoningConfig.reasoning_mode,
          self_critique_enabled: reasoningConfig.enable_self_critique,
        },
        started_at: new Date(startTime).toISOString(),
        completed_at: new Date().toISOString(),
        duration_ms: latencyMs,
        model_used: modelUsed,
      });
    }

    return new Response(
      JSON.stringify({
        reply: parsedResponse.reply,
        fileRequests: parsedResponse.fileRequests,
        generatedImages,
        generatedImageUrls, // Signed URLs for external access (WhatsApp/Twilio)
        pendingValidationImages,
        deliverables: parsedResponse.deliverables,
        questions: parsedResponse.questions,
        multimodalConfig: {
          visionEnabled: multimodalConfig.vision_enabled,
          imageGenerationEnabled: multimodalConfig.image_generation_enabled,
          requiresValidation: multimodalConfig.requires_human_validation,
        },
        _meta: {
          source: provider,
          model: modelUsed,
          latencyMs,
          attachmentsProcessed: attachments.length,
          multimodalEnabled: aiSettings.multimodal_enabled,
          imagesStoredCount: generatedImageUrls.length,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in agent-chat-pro:", error);
    
    // RÈGLE FONDAMENTALE: Toujours retourner une réponse utile, jamais un échec silencieux
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    
    // Générer une réponse de fallback intelligente
    const fallbackReply = generateGuaranteedFallbackReply(errorMessage, userInputPrompt);
    
    return new Response(
      JSON.stringify({ 
        reply: fallbackReply.reply,
        questions: fallbackReply.questions,
        fileRequests: [],
        generatedImages: [],
        deliverables: [],
        _meta: {
          source: "fallback-recovery",
          error: errorMessage,
          recovered: true,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});