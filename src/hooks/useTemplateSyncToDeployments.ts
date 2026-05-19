import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { logger } from "@/lib/logger";

/**
 * Synchronizes template changes to all active deployments.
 * This is a one-way sync: Templates → Deployments
 * Changes on deployed instances do NOT sync back to templates.
 */

// Fields to sync from agent template to agent_deployments
const AGENT_SYNC_FIELDS = [
  'nom', 'prenom', 'description', 'mission', 'role_crewai', 'goal_crewai',
  'backstory_crewai', 'instructions', 'limites', 'sources_donnees',
  'allow_delegation', 'max_iter', 'max_rpm', 'tools_crewai', 'config_crewai',
  // Multimodal capabilities
  'vision_enabled', 'vision_model', 'vision_instructions',
  'image_generation_enabled', 'comfyui_workflows', 'default_image_style',
  'image_quality_preset', 'requires_human_validation', 'validation_types',
  'modalities', 'deliverable_types', 'quality_standards', 'autonomous_actions',
  'can_request_files', 'can_generate_images', 'expertise_level', 'output_format',
  'required_context', 'domaine_fonctionnel', 'agent_type',
  // Memory and learning capabilities
  'use_memory', 'memory_type', 'memory_config', 'learning_enabled', 'learning_config',
  // Advanced reasoning and workflow - AUTO-SYNC
  'workflow_config', 'guardrails_config',
];

// Fields to sync from crew template to crew_deployments
const CREW_SYNC_FIELDS = [
  'nom', 'description', 'objectif', 'process', 'use_memory', 'config'
];

/**
 * Sync agent template changes to all active deployments
 */
export async function syncAgentToDeployments(
  agentId: string, 
  templateData: Record<string, any>,
  options: { silent?: boolean } = {}
): Promise<{ success: boolean; syncedCount: number; error?: string }> {
  try {
    // Find all active deployments for this agent template
    const { data: deployments, error: fetchError } = await supabase
      .from("agent_deployments")
      .select("id, client_id, actif")
      .eq("source_agent_id", agentId)
      .eq("actif", true);

    if (fetchError) {
      console.error("Error fetching agent deployments:", fetchError);
      return { success: false, syncedCount: 0, error: fetchError.message };
    }

    if (!deployments || deployments.length === 0) {
      logger.debug(`No active deployments found for agent ${agentId}`);
      return { success: true, syncedCount: 0 };
    }

    // Prepare update data with only sync-able fields
    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString(),
      sync_status: 'synced',
      last_sync_at: new Date().toISOString(),
    };

    for (const field of AGENT_SYNC_FIELDS) {
      if (field in templateData) {
        updateData[field] = templateData[field];
      }
    }

    // Update source_version to track which template version is deployed
    if (templateData.version) {
      updateData.source_version = templateData.version;
    }

    // Batch update all deployments
    const deploymentIds = deployments.map(d => d.id);
    const { error: updateError } = await supabase
      .from("agent_deployments")
      .update(updateData as any)
      .in("id", deploymentIds);

    if (updateError) {
      console.error("Error syncing to deployments:", updateError);
      return { success: false, syncedCount: 0, error: updateError.message };
    }

    logger.debug(`Synced agent template ${agentId} to ${deployments.length} deployments`);
    
    if (!options.silent && deployments.length > 0) {
      toast.success(`Template synchronisé vers ${deployments.length} déploiement(s)`);
    }

    return { success: true, syncedCount: deployments.length };
  } catch (error) {
    console.error("Sync error:", error);
    return { 
      success: false, 
      syncedCount: 0, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

/**
 * Sync crew template changes to all active deployments
 */
export async function syncCrewToDeployments(
  crewId: string, 
  templateData: Record<string, any>,
  options: { silent?: boolean } = {}
): Promise<{ success: boolean; syncedCount: number; error?: string }> {
  try {
    // Find all active deployments for this crew template
    const { data: deployments, error: fetchError } = await supabase
      .from("crew_deployments")
      .select("id, client_id, actif")
      .eq("source_crew_id", crewId)
      .or("actif.eq.true,status.eq.internal");

    if (fetchError) {
      console.error("Error fetching crew deployments:", fetchError);
      return { success: false, syncedCount: 0, error: fetchError.message };
    }

    if (!deployments || deployments.length === 0) {
      logger.debug(`No active deployments found for crew ${crewId}`);
      return { success: true, syncedCount: 0 };
    }

    // Prepare update data with only sync-able fields
    const updateData: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    for (const field of CREW_SYNC_FIELDS) {
      if (field in templateData) {
        updateData[field] = templateData[field];
      }
    }

    // Update source_version to track which template version is deployed
    if (templateData.version) {
      updateData.source_version = templateData.version;
    }

    // Batch update all crew deployments
    const deploymentIds = deployments.map(d => d.id);
    const { error: updateError } = await supabase
      .from("crew_deployments")
      .update(updateData as any)
      .in("id", deploymentIds);

    if (updateError) {
      console.error("Error syncing crew to deployments:", updateError);
      return { success: false, syncedCount: 0, error: updateError.message };
    }

    logger.debug(`Synced crew template ${crewId} to ${deployments.length} deployments`);
    
    if (!options.silent && deployments.length > 0) {
      toast.success(`Équipe synchronisée vers ${deployments.length} déploiement(s)`);
    }

    return { success: true, syncedCount: deployments.length };
  } catch (error) {
    console.error("Crew sync error:", error);
    return { 
      success: false, 
      syncedCount: 0, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

/**
 * Sync crew members (agents within a crew) to deployment members
 * Note: This re-creates the deployment members based on the template's crew_members
 */
export async function syncCrewMembersToDeployments(
  crewId: string,
  options: { silent?: boolean } = {}
): Promise<{ success: boolean; syncedCount: number; error?: string }> {
  try {
    // Get crew deployments and their agent deployments
    const { data: crewDeployments, error: crewError } = await supabase
      .from("crew_deployments")
      .select("id")
      .eq("source_crew_id", crewId)
      .or("actif.eq.true,status.eq.internal");

    if (crewError || !crewDeployments?.length) {
      return { success: true, syncedCount: 0 };
    }

    // Get original crew members with their agents
    const { data: originalMembers, error: membersError } = await supabase
      .from("crew_members")
      .select("agent_id, ordre, role_dans_equipe, est_coordinateur, agents(id, agent_type)")
      .eq("crew_id", crewId)
      .order("ordre");

    if (membersError) {
      return { success: false, syncedCount: 0, error: membersError.message };
    }

    let totalSynced = 0;

    // For each crew deployment, sync the members
    for (const crewDeployment of crewDeployments) {
      // Get agent deployments for this crew deployment
      const { data: agentDeployments } = await supabase
        .from("agent_deployments")
        .select("id, source_agent_id")
        .eq("crew_deployment_id", crewDeployment.id);

      if (!agentDeployments?.length) continue;

      // Create a mapping from source_agent_id to deployment id
      const agentDeploymentMap = new Map(
        agentDeployments.map(ad => [ad.source_agent_id, ad.id])
      );

      // Delete existing deployment members for this crew
      await supabase
        .from("crew_deployment_members")
        .delete()
        .eq("crew_deployment_id", crewDeployment.id);

      // Re-create members based on template
      if (originalMembers && originalMembers.length > 0) {
        const membersToInsert = originalMembers
          .filter(member => agentDeploymentMap.has(member.agent_id))
          .map(member => ({
            crew_deployment_id: crewDeployment.id,
            agent_deployment_id: agentDeploymentMap.get(member.agent_id)!,
            ordre: member.ordre,
            role_dans_equipe: member.role_dans_equipe,
            est_coordinateur: member.est_coordinateur,
          }));

        if (membersToInsert.length > 0) {
          const { error: insertError } = await supabase
            .from("crew_deployment_members")
            .insert(membersToInsert);

          if (!insertError) {
            totalSynced += membersToInsert.length;
          }
        }
      }
    }

    if (!options.silent && totalSynced > 0) {
      toast.success(`${totalSynced} membre(s) synchronisé(s) vers les déploiements`);
    }

    return { success: true, syncedCount: totalSynced };
  } catch (error) {
    console.error("Crew members sync error:", error);
    return { 
      success: false, 
      syncedCount: 0, 
      error: error instanceof Error ? error.message : "Unknown error" 
    };
  }
}

/**
 * Hook export for convenience
 */
export function useTemplateSyncToDeployments() {
  return {
    syncAgentToDeployments,
    syncCrewToDeployments,
    syncCrewMembersToDeployments,
  };
}
