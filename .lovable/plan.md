
# Plan : Synchronisation des Sous-Agents avec les Déploiements

## Contexte et Problème

Les sous-agents sont les "bras droits" des agents spécialistes qui exécutent les tâches en parallèle. Actuellement :

1. **Trigger SQL OK** : `trg_copy_sub_agents_on_deployment` copie automatiquement les sous-agents du template vers `deployment_sub_agents` lors du déploiement
2. **Problème** : La fonction `copilot-chat` charge les sous-agents depuis `agent_sub_agents` (templates) au lieu de `deployment_sub_agents` (instances déployées)

Cela signifie que les modifications de sous-agents faites sur une instance client (ajout/retrait via `DeploymentSubAgentsPanel`) ne sont pas prises en compte lors de l'exécution.

---

## Plan d'Implémentation

### Étape 1 : Modifier `loadAgentSubAgents` dans copilot-chat

Créer une nouvelle fonction `loadDeploymentSubAgents` qui charge depuis `deployment_sub_agents` en utilisant les `deploymentId` au lieu des `source_agent_id`.

```text
┌─────────────────────────────────────────────────────────────────┐
│                      FLUX ACTUEL (Incorrect)                     │
├─────────────────────────────────────────────────────────────────┤
│  agent_deployments.source_agent_id ──► agent_sub_agents         │
│  (ID Template)                         (Table Template)          │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                      FLUX CORRIGÉ                                │
├─────────────────────────────────────────────────────────────────┤
│  agent_deployments.id ──► deployment_sub_agents                  │
│  (Deployment ID)          (Table Instance)                       │
└─────────────────────────────────────────────────────────────────┘
```

### Étape 2 : Adapter l'appel dans le handler principal

Modifier le flux pour :
- **Clients** : Utiliser `deployment_sub_agents` via les `deploymentId`
- **Admins** : Continuer à utiliser `agent_sub_agents` (car ils travaillent avec les templates)

### Étape 3 : Injecter les sous-agents dans le contexte d'exécution

Les sous-agents doivent être inclus dans :
1. Le prompt du spécialiste lors de la délégation
2. La décomposition de tâches pour que l'orchestrateur connaisse les capacités disponibles

---

## Détail Technique

### Fichier : `supabase/functions/copilot-chat/index.ts`

**Nouvelle fonction `loadDeploymentSubAgents`** :
```typescript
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

  if (error || !data) return new Map();

  const subAgentMap = new Map<string, SubAgentCapability[]>();
  for (const row of data) {
    const sa = Array.isArray(row.sub_agent) ? row.sub_agent[0] : row.sub_agent;
    if (!sa) continue;

    if (!subAgentMap.has(row.deployment_id)) {
      subAgentMap.set(row.deployment_id, []);
    }
    subAgentMap.get(row.deployment_id)!.push({
      id: sa.id,
      nom: sa.nom,
      capabilityType: sa.capability_type,
      instructions: row.custom_instructions || sa.instructions,
      tools: Array.isArray(sa.tools_config) ? sa.tools_config : [],
    });
  }

  return subAgentMap;
}
```

**Modification du handler principal** (section client) :
```typescript
// Pour les clients : charger les sous-agents depuis deployment_sub_agents
const deploymentIds = deployedAgents.map(a => a.deploymentId);
const subAgentMap = await loadDeploymentSubAgents(supabase, deploymentIds);
for (const agent of deployedAgents) {
  agent.subAgents = subAgentMap.get(agent.deploymentId) || [];
}
```

### Étape 4 : Enrichir le prompt de délégation

Modifier `executeSubTask` pour inclure les sous-agents dans les instructions du spécialiste :

```typescript
// Dans executeSubTask, ajouter au prompt :
let subAgentContext = "";
if (agent.subAgents && agent.subAgents.length > 0) {
  subAgentContext = "\n\n## TES SOUS-AGENTS (capacités parallèles)\n";
  for (const sa of agent.subAgents) {
    subAgentContext += `- **${sa.nom}** (${sa.capabilityType}): ${sa.instructions?.substring(0, 100) || "Exécution spécialisée"}\n`;
  }
  subAgentContext += "\nTu peux orchestrer ces sous-agents pour accomplir ta mission plus efficacement.\n";
}
```

---

## Résumé des Changements

| Fichier | Modification |
|---------|--------------|
| `supabase/functions/copilot-chat/index.ts` | Ajouter `loadDeploymentSubAgents()`, modifier le chargement pour clients |
| `supabase/functions/copilot-chat/index.ts` | Enrichir `executeSubTask()` avec contexte sous-agents |

---

## Bénéfices

1. **Isolation client** : Chaque client a ses propres sous-agents personnalisés
2. **Flexibilité** : Les admins peuvent ajouter/retirer des sous-agents par déploiement
3. **Cohérence** : Le trigger SQL + le chargement fonctionnent ensemble
4. **Parallélisme** : Les sous-agents peuvent être mentionnés dans le prompt pour guider l'exécution
