import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface SubAgent {
  id: string;
  nom: string;
  description: string | null;
  capability_type: "tool" | "skill" | "knowledge" | "action";
  icon_name: string | null;
  instructions: string | null;
  tools_config: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AgentSubAgent {
  id: string;
  agent_id: string;
  sub_agent_id: string;
  priority: number;
  is_active: boolean;
  custom_instructions: string | null;
  created_at: string;
  sub_agent?: SubAgent;
}

export function useSubAgents() {
  const [subAgents, setSubAgents] = useState<SubAgent[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchSubAgents = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("sub_agents")
        .select("*")
        .eq("is_active", true)
        .order("capability_type")
        .order("nom");

      if (error) throw error;

      const mapped: SubAgent[] = (data || []).map((sa) => ({
        id: sa.id,
        nom: sa.nom,
        description: sa.description,
        capability_type: sa.capability_type as SubAgent["capability_type"],
        icon_name: sa.icon_name,
        instructions: sa.instructions,
        tools_config: Array.isArray(sa.tools_config) 
          ? sa.tools_config.map((t) => String(t)) 
          : [],
        is_active: sa.is_active ?? true,
        created_at: sa.created_at,
        updated_at: sa.updated_at,
      }));

      setSubAgents(mapped);
      return mapped;
    } catch (error) {
      console.error("Error fetching sub-agents:", error);
      toast.error("Erreur lors du chargement des sous-agents");
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createSubAgent = useCallback(async (data: Omit<SubAgent, "id" | "created_at" | "updated_at">) => {
    try {
      const { data: newSubAgent, error } = await supabase
        .from("sub_agents")
        .insert({
          nom: data.nom,
          description: data.description,
          capability_type: data.capability_type,
          icon_name: data.icon_name,
          instructions: data.instructions,
          tools_config: data.tools_config,
          is_active: data.is_active,
        })
        .select()
        .single();

      if (error) throw error;
      toast.success("Sous-agent créé avec succès");
      await fetchSubAgents();
      return newSubAgent;
    } catch (error) {
      console.error("Error creating sub-agent:", error);
      toast.error("Erreur lors de la création du sous-agent");
      return null;
    }
  }, [fetchSubAgents]);

  const updateSubAgent = useCallback(async (id: string, data: Partial<SubAgent>) => {
    try {
      const { error } = await supabase
        .from("sub_agents")
        .update({
          nom: data.nom,
          description: data.description,
          capability_type: data.capability_type,
          icon_name: data.icon_name,
          instructions: data.instructions,
          tools_config: data.tools_config,
          is_active: data.is_active,
        })
        .eq("id", id);

      if (error) throw error;
      toast.success("Sous-agent mis à jour");
      await fetchSubAgents();
      return true;
    } catch (error) {
      console.error("Error updating sub-agent:", error);
      toast.error("Erreur lors de la mise à jour");
      return false;
    }
  }, [fetchSubAgents]);

  const deleteSubAgent = useCallback(async (id: string) => {
    try {
      const { error } = await supabase
        .from("sub_agents")
        .update({ is_active: false })
        .eq("id", id);

      if (error) throw error;
      toast.success("Sous-agent supprimé");
      await fetchSubAgents();
      return true;
    } catch (error) {
      console.error("Error deleting sub-agent:", error);
      toast.error("Erreur lors de la suppression");
      return false;
    }
  }, [fetchSubAgents]);

  return {
    subAgents,
    isLoading,
    fetchSubAgents,
    createSubAgent,
    updateSubAgent,
    deleteSubAgent,
  };
}

export function useAgentSubAgents(agentId: string | null) {
  const [linkedSubAgents, setLinkedSubAgents] = useState<AgentSubAgent[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchLinkedSubAgents = useCallback(async () => {
    if (!agentId) {
      setLinkedSubAgents([]);
      return [];
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("agent_sub_agents")
        .select(`
          *,
          sub_agent:sub_agents(*)
        `)
        .eq("agent_id", agentId)
        .eq("is_active", true)
        .order("priority");

      if (error) throw error;

      const mapped: AgentSubAgent[] = (data || []).map((asa) => {
        const subAgentData = Array.isArray(asa.sub_agent) ? asa.sub_agent[0] : asa.sub_agent;
        return {
          id: asa.id,
          agent_id: asa.agent_id,
          sub_agent_id: asa.sub_agent_id,
          priority: asa.priority ?? 1,
          is_active: asa.is_active ?? true,
          custom_instructions: asa.custom_instructions,
          created_at: asa.created_at,
          sub_agent: subAgentData ? {
            id: subAgentData.id,
            nom: subAgentData.nom,
            description: subAgentData.description,
            capability_type: subAgentData.capability_type as SubAgent["capability_type"],
            icon_name: subAgentData.icon_name,
            instructions: subAgentData.instructions,
            tools_config: Array.isArray(subAgentData.tools_config) 
              ? subAgentData.tools_config.map((t: unknown) => String(t)) 
              : [],
            is_active: subAgentData.is_active ?? true,
            created_at: subAgentData.created_at,
            updated_at: subAgentData.updated_at,
          } : undefined,
        };
      });

      setLinkedSubAgents(mapped);
      return mapped;
    } catch (error) {
      console.error("Error fetching linked sub-agents:", error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [agentId]);

  const linkSubAgent = useCallback(async (subAgentId: string, customInstructions?: string) => {
    if (!agentId) return false;

    try {
      const { error } = await supabase
        .from("agent_sub_agents")
        .insert({
          agent_id: agentId,
          sub_agent_id: subAgentId,
          custom_instructions: customInstructions || null,
          priority: linkedSubAgents.length + 1,
        });

      if (error) {
        if (error.code === "23505") {
          toast.error("Ce sous-agent est déjà lié");
          return false;
        }
        throw error;
      }

      toast.success("Sous-agent ajouté");
      await fetchLinkedSubAgents();
      return true;
    } catch (error) {
      console.error("Error linking sub-agent:", error);
      toast.error("Erreur lors de l'ajout du sous-agent");
      return false;
    }
  }, [agentId, linkedSubAgents.length, fetchLinkedSubAgents]);

  const unlinkSubAgent = useCallback(async (linkId: string) => {
    try {
      const { error } = await supabase
        .from("agent_sub_agents")
        .delete()
        .eq("id", linkId);

      if (error) throw error;

      toast.success("Sous-agent retiré");
      await fetchLinkedSubAgents();
      return true;
    } catch (error) {
      console.error("Error unlinking sub-agent:", error);
      toast.error("Erreur lors du retrait du sous-agent");
      return false;
    }
  }, [fetchLinkedSubAgents]);

  const updateLinkPriority = useCallback(async (linkId: string, priority: number) => {
    try {
      const { error } = await supabase
        .from("agent_sub_agents")
        .update({ priority })
        .eq("id", linkId);

      if (error) throw error;
      await fetchLinkedSubAgents();
      return true;
    } catch (error) {
      console.error("Error updating priority:", error);
      return false;
    }
  }, [fetchLinkedSubAgents]);

  return {
    linkedSubAgents,
    isLoading,
    fetchLinkedSubAgents,
    linkSubAgent,
    unlinkSubAgent,
    updateLinkPriority,
  };
}
