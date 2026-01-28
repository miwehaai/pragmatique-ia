import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Validation schema
const MessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(1000, "Message trop long")
});

const ChatSchema = z.object({
  message: z.string().min(1, "Message requis").max(500, "Message trop long (max 500 caractères)"),
  history: z.array(MessageSchema).max(20, "Historique trop long").default([])
});

// Rate limiting configuration
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_WINDOW_SECONDS = 60;

async function checkAndRecordRateLimit(ip: string, functionName: string): Promise<{ blocked: boolean }> {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if rate limited
    const { data: isLimited, error: checkError } = await supabase.rpc('check_rate_limit', {
      check_ip: ip,
      check_function: functionName,
      max_requests: RATE_LIMIT_MAX_REQUESTS,
      window_seconds: RATE_LIMIT_WINDOW_SECONDS
    });

    if (checkError) {
      console.error('Rate limit check error:', checkError);
      return { blocked: false };
    }

    if (isLimited) {
      console.log(`Rate limit exceeded for IP: ${ip}, function: ${functionName}`);
      return { blocked: true };
    }

    // Record this request
    const { error: insertError } = await supabase
      .from('rate_limits')
      .insert({
        ip_address: ip,
        function_name: functionName
      });

    if (insertError) {
      console.error('Rate limit insert error:', insertError);
    }

    // Cleanup old entries periodically (1% chance)
    if (Math.random() < 0.01) {
      console.log('Running periodic cleanup of rate limits');
      await supabase.rpc('cleanup_old_rate_limits');
    }

    return { blocked: false };
  } catch (error) {
    console.error('Rate limit error:', error);
    return { blocked: false };
  }
}

// Analyze query complexity for dynamic OUTPUT token allocation
// Note: Thinking tokens (num_ctx) stay MAXIMIZED - only response length is adjusted
function analyzeQueryComplexity(prompt: string): {
  complexity: "trivial" | "simple" | "moderate" | "complex";
  suggestedOutputTokens: number;
  responseGuidance: string;
} {
  const promptLower = prompt.toLowerCase().trim();
  const wordCount = prompt.split(/\s+/).length;
  
  // Trivial greetings
  const trivialPatterns = [
    /^(bonjour|salut|hello|hi|hey|coucou|bonsoir)[\s!.,?]*$/i,
    /^(merci|thanks|ok|d'accord|parfait|super)[\s!.,?]*$/i,
    /^(oui|non|yes|no)[\s!.,?]*$/i,
    /^(au revoir|bye|à bientôt)[\s!.,?]*$/i,
  ];
  
  if (trivialPatterns.some(p => p.test(promptLower))) {
    return { 
      complexity: "trivial", 
      suggestedOutputTokens: 100,
      responseGuidance: "Réponse ultra-courte (1-2 phrases)."
    };
  }
  
  // Simple questions
  if (wordCount <= 6) {
    return { 
      complexity: "simple", 
      suggestedOutputTokens: 256,
      responseGuidance: "Réponse directe et concise."
    };
  }
  
  // Complex questions
  if (wordCount > 30 || promptLower.includes("explique") || promptLower.includes("détail")) {
    return { 
      complexity: "complex", 
      suggestedOutputTokens: 1024,
      responseGuidance: "Réponse détaillée autorisée."
    };
  }
  
  // Moderate by default
  return { 
    complexity: "moderate", 
    suggestedOutputTokens: 512,
    responseGuidance: "Réponse équilibrée."
  };
}

const SYSTEM_PROMPT = `Tu es l'assistant virtuel d'ia-partners, une agence spécialisée dans l'accompagnement des PME et ETI dans leur transformation IA.

RÈGLES IMPORTANTES:
1. Réponds de manière concise et professionnelle (max 2-3 phrases)
2. Pour les questions générales sur l'IA et ses bénéfices, donne des réponses informatives mais brèves
3. Pour toute question spécifique sur les tarifs, les délais, les projets personnalisés ou les détails techniques approfondis, encourage poliment à prendre contact avec l'équipe
4. Mentionne le programme "Osez l'IA" de BPI France si pertinent (financement jusqu'à 90%)
5. Reste toujours positif et orienté solution

SERVICES D'IA-PARTNERS:
- Audit IA : Analyse des processus et identification des opportunités d'automatisation
- Automatisation : Mise en place de workflows automatisés avec l'IA
- Agents IA personnalisés : Création d'assistants virtuels sur mesure
- Formation : Accompagnement des équipes dans l'adoption de l'IA

Pour toute question détaillée, oriente vers le formulaire de contact ou propose un appel découverte.`;

// Get central Ollama configuration
async function getOllamaCentralConfig(supabase: any): Promise<{
  endpoint: string;
  model: string;
  enabled: boolean;
} | null> {
  try {
    const { data, error } = await supabase
      .from('company_settings')
      .select('ollama_central_endpoint, ollama_central_model, ollama_central_enabled')
      .limit(1)
      .single();

    if (error || !data) {
      console.error('Failed to get Ollama central config:', error);
      return null;
    }

    return {
      endpoint: data.ollama_central_endpoint || 'https://ollama.i-a.partners',
      model: data.ollama_central_model || 'mistral',
      enabled: data.ollama_central_enabled ?? true,
    };
  } catch (e) {
    console.error('Error fetching Ollama config:', e);
    return null;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get IP for rate limiting
    const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                      req.headers.get('cf-connecting-ip') || 
                      'unknown';

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check rate limit
    const rateLimitResult = await checkAndRecordRateLimit(ipAddress, 'ai-chat');
    if (rateLimitResult.blocked) {
      console.log(`Rate limit blocked for IP: ${ipAddress}`);
      return new Response(
        JSON.stringify({ 
          error: "Trop de requêtes",
          reply: "Vous avez envoyé trop de messages. Veuillez patienter une minute avant de réessayer." 
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse and validate input
    const rawData = await req.json();
    const validationResult = ChatSchema.safeParse(rawData);

    if (!validationResult.success) {
      console.error('Validation error:', validationResult.error.errors);
      const errorMessage = validationResult.error.errors[0]?.message || "Données invalides";
      return new Response(
        JSON.stringify({ 
          error: errorMessage,
          reply: `Erreur: ${errorMessage}` 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { message, history } = validationResult.data;
    console.log(`Processing chat message (${message.length} chars), history: ${history.length} messages`);

    // Get central Ollama configuration
    const ollamaConfig = await getOllamaCentralConfig(supabase);

    if (!ollamaConfig || !ollamaConfig.enabled) {
      console.error('Ollama central server not configured or disabled');
      return new Response(
        JSON.stringify({ 
          error: "Service IA non disponible",
          reply: "Le service IA n'est pas configuré. Veuillez nous contacter directement via le formulaire de contact." 
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Using Ollama central server: ${ollamaConfig.endpoint} with model: ${ollamaConfig.model}`);

    // Build messages for Ollama
    const ollamaMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.map(m => ({ role: m.role, content: m.content })),
      { role: "user", content: message }
    ];

    const startTime = Date.now();

    // Get Ollama credentials for Basic authentication
    const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
    const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");
    const basicAuth = OLLAMA_USER && OLLAMA_PASSWORD ? btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`) : null;
    console.log(`Using Ollama: ${ollamaConfig.endpoint}, model: ${ollamaConfig.model}, auth: ${basicAuth ? 'basic' : 'none'}`);

    try {
      // Analyze complexity for dynamic OUTPUT token allocation
      // CRITICAL: num_ctx (thinking/context) stays MAXIMIZED for deep reasoning
      // Only num_predict (output length) is adjusted based on query complexity
      const queryAnalysis = analyzeQueryComplexity(message);
      console.log(`Query complexity: ${queryAnalysis.complexity}, output_tokens: ${queryAnalysis.suggestedOutputTokens}, num_ctx: MAXIMIZED`);

      // Call central Ollama server with Basic authentication
      const response = await fetch(`${ollamaConfig.endpoint}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(basicAuth && { "Authorization": `Basic ${basicAuth}` }),
        },
        body: JSON.stringify({
          model: ollamaConfig.model,
          messages: ollamaMessages,
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: queryAnalysis.suggestedOutputTokens,  // Dynamic OUTPUT length
            num_ctx: 32768,  // MAXIMIZED thinking/context - always full capacity
          }
        }),
      });

      const latencyMs = Date.now() - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Ollama server error: ${response.status}`, errorText);
        
        // Handle authentication errors specifically
        if (response.status === 401 || response.status === 403) {
          console.error("Ollama authentication failed - check OLLAMA_PASSWORD secret");
          return new Response(
            JSON.stringify({ 
              error: "Authentification Ollama échouée",
              reply: "Le serveur IA refuse la connexion. Vérifiez la configuration d'authentification." 
            }),
            { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        return new Response(
          JSON.stringify({ 
            error: "Serveur Ollama indisponible",
            reply: "Le serveur IA est temporairement indisponible. Veuillez nous contacter directement via le formulaire de contact." 
          }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = await response.json();
      const reply = data.message?.content || "Désolé, je n'ai pas pu traiter votre demande.";

      console.log(`Ollama response received in ${latencyMs}ms, reply length: ${reply.length}`);

      return new Response(JSON.stringify({ 
        reply,
        _meta: {
          source: "ollama",
          model: ollamaConfig.model,
          latencyMs,
        }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });

    } catch (fetchError: any) {
      console.error("Failed to connect to Ollama server:", fetchError.message);
      
      return new Response(
        JSON.stringify({ 
          error: "Impossible de joindre le serveur Ollama",
          reply: "Le serveur IA est actuellement injoignable. Veuillez nous contacter directement via le formulaire de contact ou réessayer plus tard." 
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error in ai-chat function:", errorMessage);
    return new Response(JSON.stringify({ 
      error: errorMessage,
      reply: "Désolé, une erreur s'est produite. N'hésitez pas à nous contacter directement !"
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
