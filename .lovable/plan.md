
# Plan: Débloquer les limites de tokens et ajouter num_ctx

## Objectif
Transmettre les paramètres de génération (temperature, max_tokens, num_ctx) configurés par agent depuis l'UI vers les edge functions, et augmenter les plafonds UI selon les capacités réelles des modèles GPU souverains.

## Changements prévus

### 1. Augmenter les plafonds UI dans ModelsCapabilitiesTab.tsx
- **Max tokens pour Text** : passer de 16 384 → 128 000 (pour exploiter les modèles compatibles)
- **Max tokens pour Vision** : passer de 16 384 → 32 000
- **Ajouter un champ "Context Window" (num_ctx)** : nouvelle option avec valeurs 4096 → 131072

L'UI affichera un nouveau champ dans les paramètres des capacités "text" et "vision" :
- 📦 Context Window (num_ctx) - avec aide contextuelle expliquant que c'est la taille de la fenêtre de contexte Ollama

### 2. Modifier les Edge Functions pour lire la config agent

**agent-chat-pro/index.ts** :
- Charger `model_configs` depuis la table `agent_model_configs` pour l'agent actif
- Extraire `temperature`, `max_tokens` (→ `num_predict`), `num_ctx` depuis `custom_params`
- Passer ces valeurs dans les options Ollama au lieu des valeurs hardcodées

```text
Avant (hardcodé):
options: { temperature: 0.7, num_predict: 2000 }

Après (dynamique):
options: { 
  temperature: agentConfig?.temperature || 0.7, 
  num_predict: agentConfig?.max_tokens || 4096,
  num_ctx: agentConfig?.num_ctx || 8192 
}
```

**copilot-chat/index.ts** :
- Appliquer la même logique pour le Copilot

**crewai-sandbox/index.ts** et **crewai-api/index.ts** :
- Idem pour la cohérence complète du système

### 3. Ajouter num_ctx dans le formulaire AgentFormData
- Étendre le type `AgentModelConfig` pour inclure `num_ctx`
- Mettre à jour `defaultFormData` avec num_ctx par défaut à 8192

### 4. Migration des données existantes (optionnel)
- Les agents existants conserveront leurs valeurs actuelles
- Les nouveaux agents auront des défauts sensibles (max_tokens: 4096, num_ctx: 8192)

---

## Détails techniques

### Fichiers à modifier

| Fichier | Modification |
|---------|--------------|
| `src/components/admin/agent-editor/tabs/ModelsCapabilitiesTab.tsx` | Ajouter champ num_ctx, augmenter max de max_tokens |
| `src/components/admin/agent-editor/AgentUnifiedEditor.tsx` | Étendre AgentModelConfig type |
| `supabase/functions/agent-chat-pro/index.ts` | Lire config agent, passer params dynamiques |
| `supabase/functions/copilot-chat/index.ts` | Idem |
| `supabase/functions/crewai-sandbox/index.ts` | Idem |
| `supabase/functions/crewai-api/index.ts` | Idem |
| `supabase/functions/ai-chat/index.ts` | Idem (chatbot public) |

### Valeurs par défaut recommandées

| Paramètre | Défaut | Min | Max | Description |
|-----------|--------|-----|-----|-------------|
| `temperature` | 0.7 | 0 | 2 | Créativité |
| `max_tokens` (num_predict) | 4096 | 256 | 128000 | Tokens de sortie max |
| `num_ctx` | 8192 | 2048 | 131072 | Fenêtre de contexte totale |
| `timeout` | 120 | 10 | 900 | Timeout en secondes |

### Logique de fallback
Si aucune config agent n'est trouvée, utiliser les valeurs par défaut globales (settings company ou hardcodé).

---

## Avantages
- Exploiter pleinement la puissance de vos modèles GPU locaux
- Configuration fine par agent selon leur mission (agent créatif = haute température, agent analytique = basse température)
- Contexte plus large pour les agents complexes
- Rétrocompatibilité totale avec les agents existants
