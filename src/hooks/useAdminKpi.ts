import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface AdminKpiSummary {
  total_clients: number;
  active_clients: number;
  total_images: number;
  total_documents: number;
  total_operations: number;
  total_hours_saved: number;
  total_value_saved: number;
  avg_validation_rate: number;
  avg_processing_time_ms: number;
  at_risk_clients: number;
  high_performers: number;
}

export interface AdminClientKpi {
  client_id: string;
  client_name: string;
  sector: string | null;
  operations: number;
  images: number;
  hours_saved: number;
  value_saved: number;
  validation_rate: number | null;
  score: number;
  color: "green" | "yellow" | "orange" | "red";
}

export interface AdminKpiAlert {
  type: "risk" | "opportunity" | "info";
  client_id: string;
  client_name: string;
  message: string;
  score: number;
}

export interface AdminKpiOverview {
  period: { start: string; end: string };
  summary: AdminKpiSummary;
  clients: AdminClientKpi[];
  alerts: AdminKpiAlert[];
}

export interface ClientKpiDetail {
  client: {
    id: string;
    name: string;
    sector: string | null;
    email: string;
    status: string;
  };
  period: { start: string; end: string };
  kpis: Array<{
    key: string;
    label: string;
    value: number;
    previous_value: number;
    trend: number;
    unit: string;
    visibility: string;
    enabled: boolean;
  }>;
  history: Array<{
    date: string;
    operations: number;
    artifacts: number;
  }>;
}

export interface KpiBenchmarks {
  period: { start: string; end: string };
  operations: {
    min: number;
    max: number;
    avg: number;
    median: number;
    p75: number;
    p90: number;
  };
  images: {
    min: number;
    max: number;
    avg: number;
    median: number;
  };
  sector_filter: string | null;
}

interface UseAdminKpiOptions {
  startDate?: Date;
  endDate?: Date;
  clientIds?: string[];
}

export function useAdminKpi(options: UseAdminKpiOptions = {}) {
  const [overview, setOverview] = useState<AdminKpiOverview | null>(null);
  const [selectedClientDetail, setSelectedClientDetail] = useState<ClientKpiDetail | null>(null);
  const [benchmarks, setBenchmarks] = useState<KpiBenchmarks | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { startDate, endDate, clientIds } = options;

  const fetchOverview = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const start = startDate?.toISOString().split("T")[0] || null;
      const end = endDate?.toISOString().split("T")[0] || null;

      const { data, error: rpcError } = await supabase.rpc("get_admin_kpi_overview", {
        p_start_date: start,
        p_end_date: end,
        p_client_ids: clientIds || null,
      });

      if (rpcError) throw rpcError;

      setOverview(data as unknown as AdminKpiOverview);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur lors du chargement des KPI admin";
      setError(message);
      console.error("Admin KPI fetch error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate, clientIds]);

  const fetchClientDetail = useCallback(async (clientId: string) => {
    setIsLoadingDetail(true);

    try {
      const start = startDate?.toISOString().split("T")[0] || null;
      const end = endDate?.toISOString().split("T")[0] || null;

      const { data, error: rpcError } = await supabase.rpc("get_admin_client_kpi_detail", {
        p_client_id: clientId,
        p_start_date: start,
        p_end_date: end,
      });

      if (rpcError) throw rpcError;

      setSelectedClientDetail(data as unknown as ClientKpiDetail);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur lors du chargement du détail client";
      toast.error(message);
      console.error("Client detail fetch error:", err);
    } finally {
      setIsLoadingDetail(false);
    }
  }, [startDate, endDate]);

  const fetchBenchmarks = useCallback(async (sector?: string) => {
    try {
      const start = startDate?.toISOString().split("T")[0] || null;
      const end = endDate?.toISOString().split("T")[0] || null;

      const { data, error: rpcError } = await supabase.rpc("get_kpi_benchmarks", {
        p_start_date: start,
        p_end_date: end,
        p_sector: sector || null,
      });

      if (rpcError) throw rpcError;

      setBenchmarks(data as unknown as KpiBenchmarks);
    } catch (err) {
      console.error("Benchmarks fetch error:", err);
    }
  }, [startDate, endDate]);

  const clearClientDetail = useCallback(() => {
    setSelectedClientDetail(null);
  }, []);

  useEffect(() => {
    fetchOverview();
    fetchBenchmarks();
  }, [fetchOverview, fetchBenchmarks]);

  return {
    overview,
    selectedClientDetail,
    benchmarks,
    isLoading,
    isLoadingDetail,
    error,
    refresh: fetchOverview,
    fetchClientDetail,
    clearClientDetail,
    fetchBenchmarks,
  };
}
