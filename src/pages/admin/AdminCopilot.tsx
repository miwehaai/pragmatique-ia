import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bot, CheckSquare, Send, MessageSquare, Smartphone, Settings, ExternalLink } from "lucide-react";
import { CopilotChatInterface, ArtifactReviewPanel } from "@/components/copilot";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export default function AdminCopilot() {
  const [activeTab, setActiveTab] = useState("discussion");

  // Fetch stats
  const { data: stats } = useQuery({
    queryKey: ["copilot-stats"],
    queryFn: async () => {
      const [conversations, artifacts, pending] = await Promise.all([
        supabase.from("copilot_conversations").select("id", { count: "exact", head: true }),
        supabase.from("ai_artifacts").select("id", { count: "exact", head: true }),
        supabase.from("ai_artifacts").select("id", { count: "exact", head: true }).eq("status", "ready_for_review"),
      ]);

      return {
        conversations: conversations.count || 0,
        artifacts: artifacts.count || 0,
        pending: pending.count || 0,
      };
    },
    refetchInterval: 30000,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold flex items-center gap-2">
            <Bot className="w-7 h-7" />
            Copilote IA
          </h1>
          <p className="text-muted-foreground">
            Assistant intelligent avec validation humaine obligatoire
          </p>
        </div>
        <div className="flex items-center gap-4">
          {stats?.pending && stats.pending > 0 && (
            <Badge variant="destructive" className="animate-pulse">
              {stats.pending} artefact(s) à valider
            </Badge>
          )}
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-primary" />
            <div>
              <p className="text-2xl font-bold">{stats?.conversations || 0}</p>
              <p className="text-xs text-muted-foreground">Conversations</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <CheckSquare className="w-8 h-8 text-green-500" />
            <div>
              <p className="text-2xl font-bold">{stats?.artifacts || 0}</p>
              <p className="text-xs text-muted-foreground">Artefacts créés</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Send className="w-8 h-8 text-yellow-500" />
            <div>
              <p className="text-2xl font-bold">{stats?.pending || 0}</p>
              <p className="text-xs text-muted-foreground">En attente</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <Smartphone className="w-8 h-8 text-blue-500" />
            <div>
              <p className="text-sm font-medium">WhatsApp</p>
              <Badge variant="outline" className="text-xs">Actif</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="discussion" className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            Discussion
          </TabsTrigger>
          <TabsTrigger value="validation" className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4" />
            Validation
            {stats?.pending && stats.pending > 0 && (
              <Badge variant="secondary" className="ml-1 h-5 px-1.5">
                {stats.pending}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="whatsapp" className="flex items-center gap-2">
            <Smartphone className="w-4 h-4" />
            WhatsApp
          </TabsTrigger>
        </TabsList>

        <TabsContent value="discussion" className="mt-0">
          <div className="h-[calc(100vh-22rem)]">
            <CopilotChatInterface
              className="h-full"
              onArtifactClick={(id) => {
                setActiveTab("validation");
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="validation" className="mt-0">
          <div className="h-[calc(100vh-22rem)]">
            <ArtifactReviewPanel className="h-full" />
          </div>
        </TabsContent>

        <TabsContent value="whatsapp" className="mt-0">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Smartphone className="w-5 h-5" />
                Configuration WhatsApp
              </CardTitle>
              <CardDescription>
                Le Copilote est accessible via WhatsApp grâce à l'intégration Twilio.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardContent className="p-4">
                    <h4 className="font-medium mb-2">Webhook URL</h4>
                    <code className="text-xs bg-muted p-2 rounded block break-all">
                      {`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/whatsapp-webhook`}
                    </code>
                    <p className="text-xs text-muted-foreground mt-2">
                      Configurez cette URL dans Twilio pour recevoir les messages WhatsApp.
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <h4 className="font-medium mb-2">Secrets requis</h4>
                    <ul className="text-sm space-y-1">
                      <li className="flex items-center gap-2">
                        <Badge variant="outline" className="bg-green-500/10 text-green-600">✓</Badge>
                        TWILIO_ACCOUNT_SID
                      </li>
                      <li className="flex items-center gap-2">
                        <Badge variant="outline" className="bg-green-500/10 text-green-600">✓</Badge>
                        TWILIO_AUTH_TOKEN
                      </li>
                      <li className="flex items-center gap-2">
                        <Badge variant="outline" className="bg-green-500/10 text-green-600">✓</Badge>
                        TWILIO_WHATSAPP_FROM
                      </li>
                    </ul>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <h4 className="font-medium mb-2">Fonctionnement</h4>
                  <ol className="text-sm space-y-2 list-decimal list-inside">
                    <li>L'utilisateur envoie un message WhatsApp au numéro Twilio</li>
                    <li>Twilio transmet le message au webhook</li>
                    <li>Le Copilote analyse le message et utilise les outils spécialisés si nécessaire</li>
                    <li>Tout artefact créé (image, analyse) est placé en file d'attente de validation</li>
                    <li>Une réponse est envoyée à l'utilisateur via WhatsApp</li>
                    <li>L'admin peut valider/rejeter les artefacts depuis l'onglet Validation</li>
                  </ol>
                </CardContent>
              </Card>

              <div className="flex gap-2">
                <Button variant="outline" asChild>
                  <a href="https://console.twilio.com" target="_blank" rel="noopener noreferrer">
                    Console Twilio <ExternalLink className="w-4 h-4 ml-2" />
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
