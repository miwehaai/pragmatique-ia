import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Activity, Bot, Brain, CheckCircle2, Clock, Loader2, MessageSquare,
  Users, Wrench, XCircle, Zap, ChevronDown, ChevronUp, Search, Sparkles,
  Eye, RefreshCw,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { AgentDirectChat } from "./AgentDirectChat";

interface CrewMember {
  id: string;
  agent_id: string;
  role: string;
  agents: {
    id: string;
    nom: string;
    prenom: string | null;
    mission: string | null;
  };
}

interface AgentOperation {
  id: string;
  agent_id: string;
  operation_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  tool_name: string | null;
  error_message: string | null;
  output_data: Record<string, any> | null;
}

interface AgentLiveState {
  agentId: string;
  agentName: string;
  agentRole: string;
  isActive: boolean;
  currentOperation: AgentOperation | null;
  recentOperations: AgentOperation[];
  status: "idle" | "thinking" | "processing" | "searching" | "generating" | "error" | "complete";
}

interface TeamLiveMonitorProps {
  crewId: string;
  crewName?: string;
  onClose?: () => void;
}

const STATUS_CONFIG = {
  idle: { icon: Clock, color: "text-gray-400", bg: "bg-gray-500/10", label: "En attente" },
  thinking: { icon: Brain, color: "text-blue-500", bg: "bg-blue-500/10", label: "Réflexion" },
  processing: { icon: Wrench, color: "text-cyan-500", bg: "bg-cyan-500/10", label: "Traitement" },
  searching: { icon: Search, color: "text-purple-500", bg: "bg-purple-500/10", label: "Recherche" },
  generating: { icon: Sparkles, color: "text-amber-500", bg: "bg-amber-500/10", label: "Génération" },
  error: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10", label: "Erreur" },
  complete: { icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10", label: "Terminé" },
};

const OPERATION_TO_STATUS: Record<string, AgentLiveState["status"]> = {
  chat: "thinking",
  generation: "generating",
  image_generation: "generating",
  search: "searching",
  tool_call: "processing",
  file_analysis: "processing",
  delegation: "processing",
  reasoning: "thinking",
  critique: "thinking",
};

export function TeamLiveMonitor({ crewId, crewName, onClose }: TeamLiveMonitorProps) {
  const queryClient = useQueryClient();
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [chatAgent, setChatAgent] = useState<{ id: string; name: string } | null>(null);

  // Fetch crew members
  const { data: crewMembers = [] } = useQuery({
    queryKey: ["crew-members-monitoring", crewId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_members")
        .select("id, agent_id, role, agents(id, nom, prenom, mission)")
        .eq("crew_id", crewId);

      if (error) throw error;
      return data as unknown as CrewMember[];
    },
    enabled: !!crewId,
  });

  // Fetch recent operations for all agents in the crew
  const agentIds = crewMembers.map(m => m.agent_id);
  
  const { data: operations = [], refetch: refetchOperations } = useQuery({
    queryKey: ["crew-agent-operations", agentIds],
    queryFn: async () => {
      if (agentIds.length === 0) return [];
      
      const { data, error } = await supabase
        .from("agent_operations")
        .select("*")
        .in("agent_id", agentIds)
        .order("started_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data as AgentOperation[];
    },
    enabled: agentIds.length > 0,
    refetchInterval: 3000, // Refresh every 3 seconds for live updates
  });

  // Subscribe to realtime updates
  useEffect(() => {
    if (agentIds.length === 0) return;

    const channel = supabase
      .channel(`crew-monitoring-${crewId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_operations",
        },
        (payload) => {
          const op = payload.new as AgentOperation;
          if (agentIds.includes(op.agent_id)) {
            queryClient.invalidateQueries({ queryKey: ["crew-agent-operations"] });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [crewId, agentIds, queryClient]);

  // Build agent live states
  const agentStates: AgentLiveState[] = crewMembers.map((member) => {
    const agentOps = operations.filter(o => o.agent_id === member.agent_id);
    const runningOp = agentOps.find(o => o.status === "running" || o.status === "pending");
    const recentCompleted = agentOps.filter(o => o.status === "completed" || o.status === "failed").slice(0, 5);

    let status: AgentLiveState["status"] = "idle";
    if (runningOp) {
      status = OPERATION_TO_STATUS[runningOp.operation_type] || "processing";
    } else if (agentOps[0]?.status === "failed") {
      status = "error";
    } else if (agentOps[0]?.status === "completed" && 
               new Date(agentOps[0].completed_at || 0).getTime() > Date.now() - 30000) {
      status = "complete";
    }

    return {
      agentId: member.agent_id,
      agentName: member.agents.prenom 
        ? `${member.agents.prenom} ${member.agents.nom}` 
        : member.agents.nom,
      agentRole: member.role,
      isActive: !!runningOp,
      currentOperation: runningOp || null,
      recentOperations: recentCompleted,
      status,
    };
  });

  const activeAgents = agentStates.filter(a => a.isActive).length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <CardTitle className="flex items-center gap-2">
                  {crewName || "Équipe"}
                  {activeAgents > 0 && (
                    <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 animate-pulse">
                      <motion.span
                        className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5"
                        animate={{ opacity: [1, 0.3, 1] }}
                        transition={{ duration: 1, repeat: Infinity }}
                      />
                      {activeAgents} actif{activeAgents > 1 ? "s" : ""}
                    </Badge>
                  )}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {crewMembers.length} agent{crewMembers.length > 1 ? "s" : ""} dans l'équipe
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetchOperations()}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Actualiser
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Agents Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {agentStates.map((agent) => {
          const statusConfig = STATUS_CONFIG[agent.status];
          const StatusIcon = statusConfig.icon;
          const isExpanded = expandedAgent === agent.agentId;

          return (
            <Card 
              key={agent.agentId}
              className={cn(
                "relative overflow-hidden transition-all duration-300",
                agent.isActive && "ring-2 ring-primary/30",
                agent.status === "error" && "border-red-500/30"
              )}
            >
              {/* Active indicator bar */}
              <motion.div 
                className={cn("absolute top-0 left-0 right-0 h-1", statusConfig.bg.replace("/10", ""))}
                animate={agent.isActive ? { opacity: [1, 0.5, 1] } : { opacity: 1 }}
                transition={{ duration: 1.5, repeat: agent.isActive ? Infinity : 0 }}
              />

              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center",
                      statusConfig.bg
                    )}>
                      {agent.isActive ? (
                        <motion.div
                          animate={{ rotate: agent.status === "thinking" ? 0 : 360 }}
                          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        >
                          <StatusIcon className={cn("w-4 h-4", statusConfig.color)} />
                        </motion.div>
                      ) : (
                        <StatusIcon className={cn("w-4 h-4", statusConfig.color)} />
                      )}
                    </div>
                    <div>
                      <h3 className="font-medium text-sm">{agent.agentName}</h3>
                      <p className="text-xs text-muted-foreground capitalize">
                        {agent.agentRole === "orchestrator" ? "Orchestrateur" : "Spécialiste"}
                      </p>
                    </div>
                  </div>
                  <Badge className={cn("text-xs", statusConfig.bg, statusConfig.color, "border-0")}>
                    {statusConfig.label}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {/* Current operation */}
                {agent.currentOperation && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-2 bg-primary/5 rounded-lg border border-primary/10"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      <Loader2 className="w-3 h-3 animate-spin text-primary" />
                      <span className="font-medium">
                        {agent.currentOperation.operation_type === "chat" && "Réflexion en cours..."}
                        {agent.currentOperation.operation_type === "tool_call" && `Outil: ${agent.currentOperation.tool_name}`}
                        {agent.currentOperation.operation_type === "search" && "Recherche en cours..."}
                        {agent.currentOperation.operation_type === "generation" && "Génération..."}
                        {!["chat", "tool_call", "search", "generation"].includes(agent.currentOperation.operation_type) && "Traitement..."}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Démarré {formatDistanceToNow(new Date(agent.currentOperation.started_at), { addSuffix: true, locale: fr })}
                    </p>
                  </motion.div>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => setChatAgent({ id: agent.agentId, name: agent.agentName })}
                        >
                          <MessageSquare className="w-3.5 h-3.5 mr-1" />
                          Chat direct
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Envoyer des instructions à cet agent</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setExpandedAgent(isExpanded ? null : agent.agentId)}
                  >
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </Button>
                </div>

                {/* Expanded history */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <ScrollArea className="h-[150px] mt-2">
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground">Historique récent</p>
                          {agent.recentOperations.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">Aucune opération récente</p>
                          ) : (
                            agent.recentOperations.map((op) => (
                              <div
                                key={op.id}
                                className={cn(
                                  "p-2 rounded text-xs",
                                  op.status === "completed" ? "bg-green-500/5" : "bg-red-500/5"
                                )}
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-medium">
                                    {op.operation_type === "chat" && "💬 Chat"}
                                    {op.operation_type === "tool_call" && `🔧 ${op.tool_name}`}
                                    {op.operation_type === "search" && "🔍 Recherche"}
                                    {op.operation_type === "generation" && "✨ Génération"}
                                    {!["chat", "tool_call", "search", "generation"].includes(op.operation_type) && `⚡ ${op.operation_type}`}
                                  </span>
                                  <span className="text-muted-foreground">
                                    {op.duration_ms ? `${op.duration_ms}ms` : ""}
                                  </span>
                                </div>
                                {op.error_message && (
                                  <p className="text-red-500 mt-1 truncate">{op.error_message}</p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </ScrollArea>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Direct Chat Dialog */}
      {chatAgent && (
        <AgentDirectChat
          agentId={chatAgent.id}
          agentName={chatAgent.name}
          crewId={crewId}
          open={!!chatAgent}
          onOpenChange={(open) => !open && setChatAgent(null)}
        />
      )}
    </div>
  );
}
