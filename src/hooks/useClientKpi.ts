import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";

export interface KpiData {
  period: {
    start: string;
    end: string;
  };
  kpis: {
    images_generated: number;
    documents_analyzed: number;
    validation_rate: number;
    avg_processing_time_ms: number;
    total_operations: number;
    hours_saved: number;
  };
  financial?: {
    value_saved: number;
    hourly_rate: number;
  };
  roi?: {
    monthly_value_saved: number;
    estimated_cost: number;
    roi_percent: number;
  };
}

export interface KpiDefinition {
  id: string;
  client_id: string | null;
  key: string;
  label: string;
  description: string | null;
  visibility: "all" | "admin" | "owner";
  unit: string;
  icon_name: string;
  color: string;
  ordre: number;
}

export interface KpiEvent {
  id: string;
  event_type: string;
  value: number;
  created_at: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  meta: any;
}

interface UseClientKpiOptions {
  clientId?: string;
  userRole?: string;
  startDate?: Date;
  endDate?: Date;
}

export function useClientKpi(options: UseClientKpiOptions = {}) {
  const [kpiData, setKpiData] = useState<KpiData | null>(null);
  const [definitions, setDefinitions] = useState<KpiDefinition[]>([]);
  const [events, setEvents] = useState<KpiEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { clientId, userRole = "user", startDate, endDate } = options;

  const fetchKpiDashboard = useCallback(async () => {
    if (!clientId) return;

    setIsLoading(true);
    setError(null);

    try {
      const start = startDate?.toISOString().split("T")[0] || null;
      const end = endDate?.toISOString().split("T")[0] || null;

      const { data, error: rpcError } = await supabase.rpc("get_client_kpi_dashboard", {
        p_client_id: clientId,
        p_user_role: userRole,
        p_start_date: start,
        p_end_date: end,
      });

      if (rpcError) throw rpcError;

      // Cast through unknown for JSON response
      setKpiData(data as unknown as KpiData);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur lors du chargement des KPI";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, [clientId, userRole, startDate, endDate]);

  const fetchDefinitions = useCallback(async () => {
    if (!clientId) return;

    try {
      const { data, error: rpcError } = await supabase.rpc("get_visible_kpi_definitions", {
        p_client_id: clientId,
        p_user_role: userRole,
      });

      if (rpcError) throw rpcError;

      setDefinitions((data as KpiDefinition[]) || []);
    } catch (err) {
      console.error("Error fetching KPI definitions:", err);
    }
  }, [clientId, userRole]);

  const fetchRecentEvents = useCallback(async () => {
    if (!clientId) return;

    try {
      const { data, error } = await supabase
        .from("kpi_events")
        .select("id, event_type, value, created_at, meta")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      setEvents(data || []);
    } catch (err) {
      console.error("Error fetching KPI events:", err);
    }
  }, [clientId]);

  const logEvent = useCallback(
    async (
      eventType: string,
      value: number = 1,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      meta: any = {}
    ) => {
      if (!clientId) return null;

      try {
        const { data, error } = await supabase.rpc("log_kpi_event", {
          p_client_id: clientId,
          p_event_type: eventType,
          p_value: value,
          p_meta: meta,
        });

        if (error) throw error;

        // Refresh events
        fetchRecentEvents();
        return data;
      } catch (err) {
        console.error("Error logging KPI event:", err);
        return null;
      }
    },
    [clientId, fetchRecentEvents]
  );

  useEffect(() => {
    if (clientId) {
      fetchKpiDashboard();
      fetchDefinitions();
      fetchRecentEvents();
    }
  }, [clientId, fetchKpiDashboard, fetchDefinitions, fetchRecentEvents]);

  return {
    kpiData,
    definitions,
    events,
    isLoading,
    error,
    refresh: fetchKpiDashboard,
    logEvent,
  };
}
