import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProChatInterface } from "@/components/chat/ProChatInterface";
import {
  Bot,
  Users,
  Search,
  MessageSquare,
  Building2,
  Globe,
  Sparkles,
  ChevronRight,
  Zap,
  Clock,
  ArrowLeft,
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
      description: d.description || d.crews?.objectif || "Équipe d'agents",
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
        description: d.description || d.mission || "Agent IA",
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

  // Entity card component
  const EntityCard = ({ entity, isSelected }: { entity: any; isSelected: boolean }) => (
    <div
      onClick={() => handleSelectEntity(entity)}
      className={cn(
        "group p-3 rounded-xl border-2 cursor-pointer transition-all duration-200",
        isSelected
          ? "border-primary bg-primary/5 shadow-md"
          : "border-transparent bg-card hover:border-primary/30 hover:shadow-sm"
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors",
            entity.type === "crew"
              ? isSelected
                ? "bg-primary text-primary-foreground"
                : "bg-primary/10 text-primary group-hover:bg-primary/20"
              : isSelected
              ? "bg-violet-600 text-white"
              : "bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400 group-hover:bg-violet-200 dark:group-hover:bg-violet-900/50"
          )}
        >
          {entity.type === "crew" ? (
            <Users className="w-5 h-5" />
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
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
            {entity.description}
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] px-1.5 py-0",
                entity.type === "crew" ? "border-primary/30" : "border-violet-300 dark:border-violet-700"
              )}
            >
              {entity.type === "crew" ? "Équipe" : "Agent"}
            </Badge>
            {entity.agentCount > 0 && (
              <span className="text-[10px] text-muted-foreground">
                {entity.agentCount} agents
              </span>
            )}
          </div>
        </div>

        <ChevronRight
          className={cn(
            "w-4 h-4 text-muted-foreground shrink-0 transition-transform",
            isSelected && "text-primary rotate-90"
          )}
        />
      </div>
    </div>
  );

  // If chat is active, show full-screen chat
  if (chatTarget) {
    return (
      <div className="h-[calc(100vh-16rem)] flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 pb-4 border-b mb-4">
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
              <h2 className="font-semibold">{chatTarget.name}</h2>
              <p className="text-xs text-muted-foreground">{chatTarget.description}</p>
            </div>
          </div>
          {chatTarget.capabilities && (
            <div className="flex gap-2">
              {chatTarget.capabilities.canGenerateImages && (
                <Badge variant="secondary" className="gap-1">
                  <Sparkles className="w-3 h-3" />
                  Images
                </Badge>
              )}
              {chatTarget.capabilities.canRequestFiles && (
                <Badge variant="secondary" className="gap-1">
                  <Zap className="w-3 h-3" />
                  Documents
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Chat interface */}
        <Card className="flex-1 overflow-hidden">
          <ProChatInterface
            key={chatTarget.id}
            agentId={chatTarget.agentId}
            crewId={chatTarget.crewId}
            clientId={chatTarget.clientId}
            agentName={chatTarget.name}
            agentCapabilities={chatTarget.capabilities}
            className="h-full"
          />
        </Card>
      </div>
    );
  }

  // Selection view
  return (
    <div className="h-[calc(100vh-16rem)] flex flex-col gap-4">
      {/* Header with search and filters */}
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
        <Tabs value={filterType} onValueChange={(v) => setFilterType(v as any)}>
          <TabsList>
            <TabsTrigger value="all" className="gap-2">
              Tous
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
                {allEntities.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="crews" className="gap-2">
              <Users className="w-3.5 h-3.5" />
              Équipes
            </TabsTrigger>
            <TabsTrigger value="agents" className="gap-2">
              <Bot className="w-3.5 h-3.5" />
              Agents
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Entities list */}
      <ScrollArea className="flex-1">
        {filteredEntities.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <MessageSquare className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold mb-1">Aucun résultat</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              {searchQuery
                ? `Aucune équipe ou agent trouvé pour "${searchQuery}"`
                : "Aucune équipe ou agent déployé"}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Internal entities */}
            {internalEntities.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Building2 className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold">IA Partners (Interne)</h3>
                  <Badge variant="secondary" className="text-[10px]">
                    {internalEntities.length}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {internalEntities.map((entity) => (
                    <EntityCard
                      key={`${entity.type}-${entity.id}`}
                      entity={entity}
                      isSelected={false}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* External entities */}
            {externalEntities.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Globe className="w-4 h-4 text-green-600" />
                  <h3 className="text-sm font-semibold">Déployés chez les clients</h3>
                  <Badge variant="secondary" className="text-[10px]">
                    {externalEntities.length}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {externalEntities.map((entity) => (
                    <EntityCard
                      key={`${entity.type}-${entity.id}`}
                      entity={entity}
                      isSelected={false}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Quick stats footer */}
      <div className="flex items-center justify-center gap-6 pt-4 border-t">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="w-4 h-4 text-primary" />
          <span>
            <strong className="text-foreground">{crewDeployments.length}</strong> équipes
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Bot className="w-4 h-4 text-violet-600" />
          <span>
            <strong className="text-foreground">
              {agentDeployments.filter((d: any) => d.actif && !d.killswitch_activated).length}
            </strong>{" "}
            agents actifs
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="w-4 h-4" />
          <span>Prêts à discuter</span>
        </div>
      </div>
    </div>
  );
}
