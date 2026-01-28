/**
 * Shared Query Analysis Module for Edge Functions
 * 
 * This module centralizes the analyzeQueryComplexity function used across
 * multiple edge functions to eliminate code duplication.
 * 
 * Used by: ai-chat, agent-chat-pro, copilot-chat
 */

export interface QueryComplexityResult {
  complexity: "trivial" | "simple" | "moderate" | "complex" | "deep";
  suggestedOutputTokens: number;
  responseGuidance: string;
}

/**
 * Analyze query complexity for dynamic OUTPUT token allocation
 * CRITICAL: Thinking tokens (num_ctx) stay MAXIMIZED - only response length is adjusted
 */
export function analyzeQueryComplexity(
  prompt: string,
  historyLength: number = 0
): QueryComplexityResult {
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
    "refactorisation", "architecture", "conception système",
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

/**
 * Get Ollama Central Configuration from company_settings
 */
export async function getOllamaCentralConfig(supabase: any): Promise<{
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

/**
 * Build Chain-of-Thought prompt injection
 */
export function buildCoTPrompt(customPrompt?: string): string {
  return customPrompt || `
Avant de répondre, suis ces étapes de raisonnement:
1. 📋 COMPRENDRE: Reformule la demande pour confirmer ta compréhension
2. 🔍 ANALYSER: Liste les faits pertinents et les hypothèses
3. 💡 ÉVALUER: Considère plusieurs approches possibles
4. ✅ DÉCIDER: Choisis la meilleure option avec justification
5. 📝 RÉPONDRE: Fournis ta réponse finale structurée

Montre ton raisonnement étape par étape.`;
}

/**
 * Build self-critique prompt injection
 */
export function buildSelfCritiquePrompt(critiqueIterations: number): string {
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

/**
 * Build deep reasoning prompt injection
 */
export function buildDeepReasoningPrompt(thinkingBudget: number): string {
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
