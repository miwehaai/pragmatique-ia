import { useState, useEffect } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Activity, Bot, Brain, CheckCircle2, Clock, Loader2, MessageSquare,
  Users, Wrench, XCircle, Search, Sparkles, ChevronDown, ChevronUp,
  Send, RefreshCw,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";

interface CrewMember {
  id: string;
  agent_id: string;
  role: string;
  custom_instructions: string | null;
  agent_deployments: {
    id: string;
    nom: string;
    prenom: string | null;
    mission: string | null;
    agent_type: string;
  };
}

interface AgentOperation {
  id: string;
  agent_id: string;
  deployment_id: string;
  operation_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  tool_name: string | null;
  error_message: string | null;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface ClientTeamMonitorProps {
  crewDeploymentId: string;
  crewName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type AgentStatus = "idle" | "thinking" | "processing" | "searching" | "generating" | "error" | "complete";

const STATUS_CONFIG = {
  idle: { icon: Clock, color: "text-gray-400", bg: "bg-gray-500/10", label: "En attente" },
  thinking: { icon: Brain, color: "text-blue-500", bg: "bg-blue-500/10", label: "Réflexion" },
  processing: { icon: Wrench, color: "text-cyan-500", bg: "bg-cyan-500/10", label: "Traitement" },
  searching: { icon: Search, color: "text-purple-500", bg: "bg-purple-500/10", label: "Recherche" },
  generating: { icon: Sparkles, color: "text-amber-500", bg: "bg-amber-500/10", label: "Génération" },
  error: { icon: XCircle, color: "text-red-500", bg: "bg-red-500/10", label: "Erreur" },
  complete: { icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10", label: "Terminé" },
};

const OPERATION_TO_STATUS: Record<string, AgentStatus> = {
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

export function ClientTeamMonitor({
  crewDeploymentId,
  crewName,
  open,
  onOpenChange,
}: ClientTeamMonitorProps) {
  const { clientUser } = useClientAuth();
  const queryClient = useQueryClient();
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [chatAgent, setChatAgent] = useState<{ id: string; deploymentId: string; name: string } | null>(null);
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState("");

  // Fetch crew deployment members
  const { data: crewMembers = [] } = useQuery({
    queryKey: ["client-crew-deployment-members", crewDeploymentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_deployment_members")
        .select(`
          id, role, custom_instructions,
          agent_deployments!crew_deployment_members_agent_deployment_id_fkey(
            id, nom, prenom, mission, agent_type
          )
        `)
        .eq("crew_deployment_id", crewDeploymentId);

      if (error) throw error;
      
      // Normalize the response
      return (data || []).map((m: any) => ({
        ...m,
        agent_id: m.agent_deployments?.id || m.id,
        agent_deployments: Array.isArray(m.agent_deployments) ? m.agent_deployments[0] : m.agent_deployments,
      })) as CrewMember[];
    },
    enabled: open && !!crewDeploymentId,
  });

  // Fetch agent deployment IDs
  const deploymentIds = crewMembers.map(m => m.agent_deployments?.id).filter(Boolean);

  // Fetch recent operations for all agents in the crew
  const { data: operations = [], refetch: refetchOperations } = useQuery({
    queryKey: ["client-crew-agent-operations", deploymentIds],
    queryFn: async () => {
      if (deploymentIds.length === 0) return [];
      
      const { data, error } = await supabase
        .from("agent_operations")
        .select("*")
        .in("deployment_id", deploymentIds)
        .eq("client_id", clientUser?.client_id)
        .order("started_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data as AgentOperation[];
    },
    enabled: open && deploymentIds.length > 0 && !!clientUser?.client_id,
    refetchInterval: 3000,
  });

  // Realtime subscription
  useEffect(() => {
    if (!open || deploymentIds.length === 0 || !clientUser?.client_id) return;

    const channel = supabase
      .channel(`client-crew-monitoring-${crewDeploymentId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "agent_operations",
          filter: `client_id=eq.${clientUser.client_id}`,
        },
        (payload) => {
          const op = payload.new as AgentOperation;
          if (deploymentIds.includes(op.deployment_id)) {
            queryClient.invalidateQueries({ queryKey: ["client-crew-agent-operations"] });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [open, crewDeploymentId, deploymentIds, clientUser?.client_id, queryClient]);

  // Send chat message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ deploymentId, content }: { deploymentId: string; content: string }) => {
      const { data, error } = await supabase.functions.invoke("agent-chat-pro", {
        body: {
          prompt: content,
          deploymentId,
          clientId: clientUser?.client_id,
          mode: "chat",
          context: {
            source: "client_direct_chat",
          },
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      const assistantMessage: Message = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.reply || "Message reçu.",
        timestamp: new Date(),
      };
      setChatMessages(prev => [...prev, assistantMessage]);
    },
    onError: (error) => {
      toast.error("Erreur lors de l'envoi du message");
      console.error(error);
    },
  });

  const handleSendMessage = () => {
    if (!chatInput.trim() || !chatAgent || sendMessageMutation.isPending) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: chatInput.trim(),
      timestamp: new Date(),
    };
    setChatMessages(prev => [...prev, userMessage]);

    sendMessageMutation.mutate({
      deploymentId: chatAgent.deploymentId,
      content: chatInput.trim(),
    });

    setChatInput("");
  };

  // Build agent states
  const agentStates = crewMembers.map((member) => {
    const agentOps = operations.filter(o => o.deployment_id === member.agent_deployments?.id);
    const runningOp = agentOps.find(o => o.status === "running" || o.status === "pending");
    const recentCompleted = agentOps.filter(o => o.status === "completed" || o.status === "failed").slice(0, 5);

    let status: AgentStatus = "idle";
    if (runningOp) {
      status = OPERATION_TO_STATUS[runningOp.operation_type] || "processing";
    } else if (agentOps[0]?.status === "failed") {
      status = "error";
    } else if (agentOps[0]?.status === "completed" && 
               new Date(agentOps[0].completed_at || 0).getTime() > Date.now() - 30000) {
      status = "complete";
    }

    const agentName = member.agent_deployments?.prenom 
      ? `${member.agent_deployments.prenom} ${member.agent_deployments.nom}` 
      : member.agent_deployments?.nom || "Agent";

    return {
      id: member.id,
      deploymentId: member.agent_deployments?.id || "",
      agentName,
      agentRole: member.role,
      agentType: member.agent_deployments?.agent_type,
      isActive: !!runningOp,
      currentOperation: runningOp || null,
      recentOperations: recentCompleted,
      status,
    };
  });

  const activeAgents = agentStates.filter(a => a.isActive).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            Monitoring - {crewName}
            {activeAgents > 0 && (
              <Badge variant="outline" className="ml-2 bg-green-500/10 text-green-600 border-green-500/20 animate-pulse">
                <motion.span
                  className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5"
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                />
                {activeAgents} actif{activeAgents > 1 ? "s" : ""}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            Suivez l'activité de votre équipe IA en temps réel
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => refetchOperations()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
        </div>

        {/* Agents Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          {agentStates.map((agent) => {
            const statusConfig = STATUS_CONFIG[agent.status];
            const StatusIcon = statusConfig.icon;
            const isExpanded = expandedAgent === agent.id;
            const isChatOpen = chatAgent?.id === agent.id;

            return (
              <Card 
                key={agent.id}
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
                          {agent.agentType === "orchestrator" ? "Orchestrateur" : "Spécialiste"}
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
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        if (isChatOpen) {
                          setChatAgent(null);
                          setChatMessages([]);
                        } else {
                          setChatAgent({
                            id: agent.id,
                            deploymentId: agent.deploymentId,
                            name: agent.agentName,
                          });
                          setChatMessages([]);
                        }
                      }}
                    >
                      <MessageSquare className="w-3.5 h-3.5 mr-1" />
                      {isChatOpen ? "Fermer" : "Chat"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setExpandedAgent(isExpanded ? null : agent.id)}
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </Button>
                  </div>

                  {/* Chat inline */}
                  <AnimatePresence>
                    {isChatOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="border rounded-lg p-2"
                      >
                        <ScrollArea className="h-[150px] mb-2">
                          <div className="space-y-2">
                            {chatMessages.length === 0 ? (
                              <p className="text-xs text-muted-foreground text-center py-4">
                                Envoyez un message à {agent.agentName}
                              </p>
                            ) : (
                              chatMessages.map((msg) => (
                                <div
                                  key={msg.id}
                                  className={cn(
                                    "text-xs p-2 rounded",
                                    msg.role === "user"
                                      ? "bg-primary text-primary-foreground ml-4"
                                      : "bg-muted mr-4"
                                  )}
                                >
                                  {msg.content}
                                </div>
                              ))
                            )}
                            {sendMessageMutation.isPending && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                {agent.agentName} réfléchit...
                              </div>
                            )}
                          </div>
                        </ScrollArea>
                        <div className="flex gap-1">
                          <Textarea
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            placeholder="Message..."
                            className="min-h-[40px] text-xs resize-none"
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                handleSendMessage();
                              }
                            }}
                          />
                          <Button
                            size="sm"
                            onClick={handleSendMessage}
                            disabled={!chatInput.trim() || sendMessageMutation.isPending}
                          >
                            <Send className="w-3 h-3" />
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Expanded history */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <ScrollArea className="h-[120px] mt-2">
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

        {crewMembers.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Aucun agent dans cette équipe</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
