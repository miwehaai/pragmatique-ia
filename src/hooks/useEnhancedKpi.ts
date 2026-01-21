import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface EnhancedKpi {
  key: string;
  label: string;
  description: string | null;
  value: number;
  unit: string;
  target: number | null;
  benchmark: number | null;
  score: number;
  color: "green" | "yellow" | "orange" | "red";
  trend: number;
  icon_name: string;
  visibility: "all" | "admin" | "owner";
}

export interface KpiDashboardData {
  period: {
    start: string;
    end: string;
  };
  kpis: EnhancedKpi[];
}

export interface KpiDefinitionConfig {
  key: string;
  label: string;
  description: string | null;
  enabled: boolean;
  visibility: "all" | "admin" | "owner";
  threshold: {
    target?: number;
    benchmark?: number;
    min?: number;
    max?: number;
  };
}

interface UseEnhancedKpiOptions {
  clientId?: string;
  userRole?: string;
  startDate?: Date;
  endDate?: Date;
}

export function useEnhancedKpi(options: UseEnhancedKpiOptions = {}) {
  const [dashboardData, setDashboardData] = useState<KpiDashboardData | null>(null);
  const [definitions, setDefinitions] = useState<KpiDefinitionConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { clientId, userRole = "user", startDate, endDate } = options;

  const fetchDashboard = useCallback(async () => {
    if (!clientId) return;

    setIsLoading(true);
    setError(null);

    try {
      const start = startDate?.toISOString().split("T")[0] || null;
      const end = endDate?.toISOString().split("T")[0] || null;

      const { data, error: rpcError } = await supabase.rpc("get_enhanced_kpi_dashboard", {
        p_client_id: clientId,
        p_user_role: userRole,
        p_start_date: start,
        p_end_date: end,
      });

      if (rpcError) throw rpcError;

      setDashboardData(data as unknown as KpiDashboardData);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur lors du chargement des KPI";
      setError(message);
      console.error("KPI fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [clientId, userRole, startDate, endDate]);

  const fetchDefinitions = useCallback(async () => {
    if (!clientId) return;

    try {
      // Get all definitions (client-specific + global)
      const { data, error } = await supabase
        .from("kpi_definitions")
        .select("key, label, description, enabled, visibility, threshold")
        .or(`client_id.eq.${clientId},client_id.is.null`)
        .eq("actif", true)
        .order("ordre");

      if (error) throw error;

      // Merge client-specific overrides with global defaults
      const merged = new Map<string, KpiDefinitionConfig>();
      
      (data || []).forEach((def) => {
        const existing = merged.get(def.key);
        // Client-specific takes precedence over global
        if (!existing || def.enabled !== null) {
          merged.set(def.key, {
            key: def.key,
            label: def.label,
            description: def.description,
            enabled: def.enabled ?? false,
            visibility: def.visibility as "all" | "admin" | "owner",
            threshold: (def.threshold as KpiDefinitionConfig["threshold"]) || {},
          });
        }
      });

      setDefinitions(Array.from(merged.values()));
    } catch (err) {
      console.error("Error fetching KPI definitions:", err);
    }
  }, [clientId]);

  const toggleKpi = useCallback(
    async (kpiKey: string, enabled: boolean) => {
      if (!clientId) return false;

      try {
        const { error } = await supabase.rpc("toggle_kpi_enabled", {
          p_client_id: clientId,
          p_kpi_key: kpiKey,
          p_enabled: enabled,
        });

        if (error) throw error;

        // Update local state
        setDefinitions((prev) =>
          prev.map((def) =>
            def.key === kpiKey ? { ...def, enabled } : def
          )
        );

        toast.success(`KPI ${enabled ? "activé" : "désactivé"}`);
        
        // Refresh dashboard
        fetchDashboard();
        
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erreur lors de la modification";
        toast.error(message);
        return false;
      }
    },
    [clientId, fetchDashboard]
  );

  const updateThreshold = useCallback(
    async (kpiKey: string, threshold: KpiDefinitionConfig["threshold"]) => {
      if (!clientId) return false;

      try {
        const { error } = await supabase.rpc("update_kpi_threshold", {
          p_client_id: clientId,
          p_kpi_key: kpiKey,
          p_threshold: threshold,
        });

        if (error) throw error;

        // Update local state
        setDefinitions((prev) =>
          prev.map((def) =>
            def.key === kpiKey ? { ...def, threshold } : def
          )
        );

        toast.success("Objectif mis à jour");
        
        // Refresh dashboard
        fetchDashboard();
        
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erreur lors de la modification";
        toast.error(message);
        return false;
      }
    },
    [clientId, fetchDashboard]
  );

  useEffect(() => {
    if (clientId) {
      fetchDashboard();
      fetchDefinitions();
    }
  }, [clientId, fetchDashboard, fetchDefinitions]);

  return {
    dashboardData,
    definitions,
    kpis: dashboardData?.kpis || [],
    isLoading,
    error,
    refresh: fetchDashboard,
    toggleKpi,
    updateThreshold,
  };
}
