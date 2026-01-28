import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProChatInterface } from "@/components/chat/ProChatInterface";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Users,
  Search,
  MessageSquare,
  Building2,
  Globe,
  Sparkles,
  Zap,
  ArrowLeft,
  Crown,
  Activity,
} from "lucide-react";

interface ChatTarget {
  type: "crew" | "agent";
  id: string;
  name: string;
  crewId?: string;
  agentId?: string;
  clientId?: string;
  description?: string;
  capabilities?: {
    canGenerateImages?: boolean;
    canRequestFiles?: boolean;
    modalities?: string[];
  };
}

interface DiscussionPanelProps {
  crewDeployments: any[];
  agentDeployments: any[];
}

export function DiscussionPanel({ crewDeployments, agentDeployments }: DiscussionPanelProps) {
  const [chatTarget, setChatTarget] = useState<ChatTarget | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "crews" | "agents">("all");

  // Combine and filter entities
  const allEntities = useMemo(() => {
    const crews = crewDeployments.map((d: any) => ({
      type: "crew" as const,
      id: d.id,
      name: d.nom,
      description: d.description || d.crews?.objectif || "Équipe d'agents IA",
      crewId: d.source_crew_id || d.id,
      clientId: d.client_id || undefined,
      isInternal: !d.client_id || d.status === "internal",
      clientName: Array.isArray(d.clients) ? d.clients[0]?.nom_entreprise : d.clients?.nom_entreprise,
      agentCount: d.crew_deployment_members?.length || 0,
      status: d.status,
      usageType: d.usage_type,
    }));

    const agents = agentDeployments
      .filter((d: any) => d.actif && !d.killswitch_activated)
      .map((d: any) => ({
        type: "agent" as const,
        id: d.id,
        name: d.nom,
        description: d.description || d.mission || "Agent IA spécialisé",
        agentId: d.source_agent_id || d.id,
        clientId: d.client_id || undefined,
        isInternal: !d.client_id,
        clientName: Array.isArray(d.clients) ? d.clients[0]?.nom_entreprise : d.clients?.nom_entreprise,
        capabilities: {
          canGenerateImages: d.can_generate_images || d.image_generation_enabled,
          canRequestFiles: d.can_request_files,
          modalities: d.modalities || [],
        },
        agentType: d.agent_type,
        status: d.status,
      }));

    return [...crews, ...agents];
  }, [crewDeployments, agentDeployments]);

  // Filter entities
  const filteredEntities = useMemo(() => {
    return allEntities.filter((entity) => {
      const matchesSearch =
        entity.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        entity.description?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType =
        filterType === "all" ||
        (filterType === "crews" && entity.type === "crew") ||
        (filterType === "agents" && entity.type === "agent");
      return matchesSearch && matchesType;
    });
  }, [allEntities, searchQuery, filterType]);

  // Group by internal/external
  const internalEntities = filteredEntities.filter((e) => e.isInternal);
  const externalEntities = filteredEntities.filter((e) => !e.isInternal);

  const handleSelectEntity = (entity: any) => {
    setChatTarget({
      type: entity.type,
      id: entity.id,
      name: entity.name,
      description: entity.description,
      crewId: entity.crewId,
      agentId: entity.agentId,
      clientId: entity.clientId,
      capabilities: entity.capabilities,
    });
  };

  // If chat is active, show full-screen chat
  if (chatTarget) {
    return (
      <div className="h-full flex flex-col">
        {/* Header */}
        <Card className="border-b rounded-b-none">
          <CardHeader className="py-4">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setChatTarget(null)}
                className="gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Retour
              </Button>
              
              <div className="flex items-center gap-3 flex-1">
                <div
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center",
                    chatTarget.type === "crew"
                      ? "bg-primary text-primary-foreground"
                      : "bg-violet-600 text-white"
                  )}
                >
                  {chatTarget.type === "crew" ? (
                    <Users className="w-5 h-5" />
                  ) : (
                    <Bot className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <CardTitle className="text-base">{chatTarget.name}</CardTitle>
                  <CardDescription className="text-xs">{chatTarget.description}</CardDescription>
                </div>
              </div>

              {chatTarget.capabilities && (
                <div className="flex gap-2">
                  {chatTarget.capabilities.canGenerateImages && (
                    <Badge variant="secondary" className="gap-1 text-xs">
                      <Sparkles className="w-3 h-3" />
                      Images
                    </Badge>
                  )}
                  {chatTarget.capabilities.canRequestFiles && (
                    <Badge variant="secondary" className="gap-1 text-xs">
                      <Zap className="w-3 h-3" />
                      Documents
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </CardHeader>
        </Card>

        {/* Chat interface */}
        <div className="flex-1 overflow-hidden">
          <ProChatInterface
            key={chatTarget.id}
            agentId={chatTarget.agentId}
            crewId={chatTarget.crewId}
            clientId={chatTarget.clientId}
            agentName={chatTarget.name}
            agentCapabilities={chatTarget.capabilities}
            className="h-full"
          />
        </div>
      </div>
    );
  }

  // Selection view - Unified Editor style
  return (
    <div className="h-full flex flex-col gap-4">
      {/* Header with search and filters */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-primary" />
                Discussions
              </CardTitle>
              <CardDescription className="mt-1">
                Communiquez avec vos équipes et agents déployés
              </CardDescription>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-primary" />
                <span className="font-medium text-foreground">{crewDeployments.length}</span>
                <span>équipes</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-violet-600" />
                <span className="font-medium text-foreground">
                  {agentDeployments.filter((d: any) => d.actif && !d.killswitch_activated).length}
                </span>
                <span>agents</span>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher une équipe ou un agent..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Tabs value={filterType} onValueChange={(v) => setFilterType(v as any)} className="shrink-0">
              <TabsList className="h-9">
                <TabsTrigger value="all" className="text-xs px-3">
                  Tous
                </TabsTrigger>
                <TabsTrigger value="crews" className="text-xs px-3 gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Équipes
                </TabsTrigger>
                <TabsTrigger value="agents" className="text-xs px-3 gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  Agents
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardContent>
      </Card>

      {/* Entities list */}
      <ScrollArea className="flex-1">
        {filteredEntities.length === 0 ? (
          <Card className="h-64 flex items-center justify-center">
            <CardContent className="text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold mb-1">Aucun résultat</h3>
              <p className="text-sm text-muted-foreground max-w-sm">
                {searchQuery
                  ? `Aucune équipe ou agent trouvé pour "${searchQuery}"`
                  : "Aucune équipe ou agent déployé pour le moment"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Internal entities */}
            {internalEntities.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium">
                    <Building2 className="w-4 h-4 text-primary" />
                    IA Partners (Interne)
                    <Badge variant="secondary" className="ml-auto text-[10px]">
                      {internalEntities.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    <AnimatePresence>
                      {internalEntities.map((entity, index) => (
                        <motion.div
                          key={`${entity.type}-${entity.id}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                        >
                          <EntityCard entity={entity} onClick={() => handleSelectEntity(entity)} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* External entities */}
            {externalEntities.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium">
                    <Globe className="w-4 h-4 text-green-600" />
                    Déployés chez les clients
                    <Badge variant="secondary" className="ml-auto text-[10px]">
                      {externalEntities.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    <AnimatePresence>
                      {externalEntities.map((entity, index) => (
                        <motion.div
                          key={`${entity.type}-${entity.id}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                        >
                          <EntityCard entity={entity} onClick={() => handleSelectEntity(entity)} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}

// Extracted Entity Card Component
function EntityCard({ entity, onClick }: { entity: any; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full p-4 rounded-xl border-2 text-left transition-all duration-200",
        "hover:border-primary/50 hover:shadow-md hover:bg-accent/50",
        "border-muted bg-card group"
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
            entity.type === "crew"
              ? "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground"
              : "bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400 group-hover:bg-violet-600 group-hover:text-white"
          )}
        >
          {entity.type === "crew" ? (
            <Users className="w-5 h-5" />
          ) : entity.agentType === "orchestrator" ? (
            <Crown className="w-5 h-5" />
          ) : (
            <Bot className="w-5 h-5" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-sm truncate">{entity.name}</h4>
            {entity.capabilities?.canGenerateImages && (
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            )}
          </div>
          <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
            {entity.description}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] px-1.5 py-0",
                entity.type === "crew" 
                  ? "border-primary/30 text-primary" 
                  : "border-violet-300 text-violet-600 dark:border-violet-700 dark:text-violet-400"
              )}
            >
              {entity.type === "crew" ? "Équipe" : entity.agentType === "orchestrator" ? "Orchestrateur" : "Spécialiste"}
            </Badge>
            {entity.agentCount > 0 && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Activity className="w-3 h-3" />
                {entity.agentCount} agents
              </span>
            )}
            {entity.clientName && (
              <span className="text-[10px] text-muted-foreground truncate">
                {entity.clientName}
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
