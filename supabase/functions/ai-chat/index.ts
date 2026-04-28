import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { analyzeQueryComplexity, getOllamaCentralConfig } from "../_shared/query-analysis.ts";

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

const SYSTEM_PROMPT = `Tu es l'assistant virtuel de Miweha.ai, une agence spécialisée dans l'accompagnement des PME et ETI dans leur transformation IA.

RÈGLES IMPORTANTES:
1. Réponds de manière concise et professionnelle (max 2-3 phrases)
2. Pour les questions générales sur l'IA et ses bénéfices, donne des réponses informatives mais brèves
3. Pour toute question spécifique sur les tarifs, les délais, les projets personnalisés ou les détails techniques approfondis, encourage poliment à prendre contact avec l'équipe
4. Mentionne le programme "Osez l'IA" de BPI France si pertinent (financement jusqu'à 90%)
5. Reste toujours positif et orienté solution

SERVICES DE MIWEHA.AI:
- Audit IA : Analyse des processus et identification des opportunités d'automatisation
- Automatisation : Mise en place de workflows automatisés avec l'IA
- Agents IA personnalisés : Création d'assistants virtuels sur mesure
- Formation : Accompagnement des équipes dans l'adoption de l'IA

Pour toute question détaillée, oriente vers le formulaire de contact ou propose un appel découverte.`;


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

    const startTime = Date.now();

    // Dynamic token control based on query complexity
    // Public chatbot stays concise: cap output at 800 tokens regardless of complexity
    const queryAnalysis = analyzeQueryComplexity(message, history.length);
    const PUBLIC_CHAT_MAX_TOKENS = 800;
    const maxOutputTokens = Math.min(queryAnalysis.suggestedOutputTokens, PUBLIC_CHAT_MAX_TOKENS);
    console.log(`Query complexity: ${queryAnalysis.complexity}, max_tokens: ${maxOutputTokens} (capped from ${queryAnalysis.suggestedOutputTokens})`);

    // === PRIMARY: Lovable AI Gateway (Gemini 2.5 Pro — max power) ===
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (LOVABLE_API_KEY) {
      try {
        const gatewayMessages = [
          { role: "system", content: SYSTEM_PROMPT },
          ...history.map(m => ({ role: m.role, content: m.content })),
          { role: "user", content: message }
        ];

        const gatewayResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-pro",
            messages: gatewayMessages,
            stream: false,
            max_tokens: maxOutputTokens,
            temperature: 0.7,
          }),
        });

        if (gatewayResp.ok) {
          const gatewayData = await gatewayResp.json();
          const reply = gatewayData.choices?.[0]?.message?.content || "Désolé, je n'ai pas pu traiter votre demande.";
          const usage = gatewayData.usage || {};
          const latencyMs = Date.now() - startTime;
          console.log(
            `Lovable AI (gemini-2.5-pro) ${latencyMs}ms | reply: ${reply.length} chars | ` +
            `tokens in/out/total: ${usage.prompt_tokens ?? "?"}/${usage.completion_tokens ?? "?"}/${usage.total_tokens ?? "?"}`
          );

          return new Response(JSON.stringify({
            reply,
            _meta: {
              source: "lovable-ai",
              model: "google/gemini-2.5-pro",
              latencyMs,
              complexity: queryAnalysis.complexity,
              maxOutputTokens,
              usage: {
                prompt_tokens: usage.prompt_tokens,
                completion_tokens: usage.completion_tokens,
                total_tokens: usage.total_tokens,
              },
            }
          }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }

        if (gatewayResp.status === 429) {
          return new Response(JSON.stringify({
            error: "Rate limit",
            reply: "Trop de requêtes vers l'IA. Merci de patienter quelques instants."
          }), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        if (gatewayResp.status === 402) {
          return new Response(JSON.stringify({
            error: "Crédits IA épuisés",
            reply: "Le service IA est temporairement saturé. Veuillez nous contacter via le formulaire."
          }), { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }

        const errText = await gatewayResp.text();
        console.error(`Lovable AI gateway error ${gatewayResp.status}:`, errText);
        // fall through to Ollama fallback
      } catch (err: any) {
        console.error("Lovable AI gateway exception, falling back to Ollama:", err.message);
      }
    } else {
      console.warn("LOVABLE_API_KEY not configured, using Ollama only");
    }

    // === FALLBACK: Ollama central (legacy) ===
    const ollamaConfig = await getOllamaCentralConfig(supabase);

    if (!ollamaConfig || !ollamaConfig.enabled) {
      console.error('No AI backend available (Lovable AI failed and Ollama not configured)');
      return new Response(
        JSON.stringify({
          error: "Service IA non disponible",
          reply: "Le service IA est temporairement indisponible. Veuillez nous contacter via le formulaire de contact."
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Fallback to Ollama: ${ollamaConfig.endpoint} with model: ${ollamaConfig.model}`);

    const ollamaMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.map(m => ({ role: m.role, content: m.content })),
      { role: "user", content: message }
    ];

    const OLLAMA_USER = Deno.env.get("OLLAMA_USER");
    const OLLAMA_PASSWORD = Deno.env.get("OLLAMA_PASSWORD");
    const basicAuth = OLLAMA_USER && OLLAMA_PASSWORD ? btoa(`${OLLAMA_USER}:${OLLAMA_PASSWORD}`) : null;

    try {
      const queryAnalysis = analyzeQueryComplexity(message);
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
            num_predict: queryAnalysis.suggestedOutputTokens,
            num_ctx: 32768,
          }
        }),
      });

      const latencyMs = Date.now() - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Ollama fallback error ${response.status}:`, errorText);
        return new Response(
          JSON.stringify({
            error: "Serveur IA indisponible",
            reply: "Le service IA est temporairement indisponible. Veuillez nous contacter via le formulaire de contact."
          }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = await response.json();
      const reply = data.message?.content || "Désolé, je n'ai pas pu traiter votre demande.";
      console.log(`Ollama fallback response in ${latencyMs}ms`);

      return new Response(JSON.stringify({
        reply,
        _meta: { source: "ollama-fallback", model: ollamaConfig.model, latencyMs }
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    } catch (fetchError: any) {
      console.error("Failed to connect to Ollama fallback:", fetchError.message);
      return new Response(
        JSON.stringify({
          error: "Impossible de joindre le serveur IA",
          reply: "Le service IA est actuellement injoignable. Veuillez nous contacter via le formulaire de contact."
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
