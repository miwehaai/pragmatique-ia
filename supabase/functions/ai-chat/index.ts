import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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
    const { message, history = [] } = await req.json();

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
