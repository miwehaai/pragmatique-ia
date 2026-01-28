// Types for Live Execution Viewer - extends existing agent_operations

export interface ExecutionRun {
  id: string;
  agent_id: string | null;
  crew_id: string | null;
  client_id: string | null;
  deployment_id: string | null;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
}

export interface ExecutionStep {
  id: string;
  operation_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  tool_name: string | null;
  model_used: string | null;
  tokens_used: number | null;
  error_message: string | null;
  input_data: unknown;
  output_data: unknown;
  agent_id: string | null;
  agent_name?: string;
}

export interface AgentNode {
  id: string;
  name: string;
  role: string;
  status: "idle" | "active" | "completed" | "error";
  operations: ExecutionStep[];
  children?: AgentNode[];
}

export interface ExecutionTree {
  root: AgentNode | null;
  totalOperations: number;
  completedOperations: number;
  activeOperations: number;
  errorOperations: number;
}

export type ViewMode = "timeline" | "tree" | "live";
export type FilterType = "all" | "agent" | "operation_type" | "status";

export interface LiveExecutionFilters {
  agentId?: string;
  crewId?: string;
  clientId?: string;
  operationType?: string;
  status?: string;
  dateRange?: {
    from: Date;
    to: Date;
  };
}
