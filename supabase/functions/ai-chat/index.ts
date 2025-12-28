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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get IP for rate limiting
    const ipAddress = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                      req.headers.get('cf-connecting-ip') || 
                      'unknown';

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

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history,
      { role: "user", content: message }
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages,
        max_tokens: 300,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI Gateway error:", errorText);
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const reply = data.choices[0]?.message?.content || "Désolé, je n'ai pas pu traiter votre demande.";

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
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
