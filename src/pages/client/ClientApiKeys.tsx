import { useClientAuth } from "@/hooks/useClientAuth";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Key, Copy, Eye, EyeOff, Calendar, AlertTriangle, CheckCircle } from "lucide-react";
import { format, differenceInDays, isPast } from "date-fns";
import { fr } from "date-fns/locale";
import { useState } from "react";
import { toast } from "sonner";
import { SectionTitleWithHelp } from "@/components/client/HelpTooltip";

export default function ClientApiKeys() {
  const { clientUser } = useClientAuth();
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set());

  const { data: apiKeys, isLoading } = useQuery({
    queryKey: ["client-api-keys", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return [];
      
      const { data, error } = await supabase
        .from("cles_api")
        .select("*")
        .eq("client_id", clientUser.client_id)
        .order("date_generation", { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const toggleKeyVisibility = (keyId: string) => {
    setVisibleKeys(prev => {
      const newSet = new Set(prev);
      if (newSet.has(keyId)) {
        newSet.delete(keyId);
      } else {
        newSet.add(keyId);
      }
      return newSet;
    });
  };

  const copyToClipboard = async (key: string) => {
    await navigator.clipboard.writeText(key);
    toast.success("Clé copiée dans le presse-papier");
  };

  const maskKey = (key: string) => {
    if (key.length <= 8) return "••••••••";
    return key.substring(0, 4) + "••••••••••••" + key.substring(key.length - 4);
  };

  const getExpirationStatus = (dateExpiration: string) => {
    const expirationDate = new Date(dateExpiration);
    const daysRemaining = differenceInDays(expirationDate, new Date());
    
    if (isPast(expirationDate)) {
      return { status: "expired", label: "Expirée", variant: "destructive" as const };
    } else if (daysRemaining <= 30) {
      return { status: "warning", label: `Expire dans ${daysRemaining}j`, variant: "outline" as const };
    } else {
      return { status: "valid", label: "Valide", variant: "default" as const };
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SectionTitleWithHelp
          title="Clés API"
          description="Gérez vos clés d'accès API"
          tooltip="Chargement des clés API..."
        />
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionTitleWithHelp
        title="Clés API"
        description="Gérez vos clés d'accès API"
        tooltip="Vos clés API permettent d'authentifier les appels vers les services AI-Partners. Gardez-les confidentielles et surveillez leur date d'expiration."
      />

      <Card className="bg-amber-500/10 border-amber-500/30">
        <CardContent className="flex items-start gap-3 pt-4">
          <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-amber-600 dark:text-amber-400">Important</p>
            <p className="text-muted-foreground">
              Gardez vos clés API confidentielles. Ne les partagez jamais publiquement et ne les incluez pas dans votre code source.
            </p>
          </div>
        </CardContent>
      </Card>

      {apiKeys && apiKeys.length > 0 ? (
        <div className="space-y-4">
          {apiKeys.map((apiKey) => {
            const expirationInfo = getExpirationStatus(apiKey.date_expiration);
            const isVisible = visibleKeys.has(apiKey.id);
            
            return (
              <Card key={apiKey.id} className={!apiKey.active ? "opacity-60" : ""}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <Key className="h-5 w-5 text-primary" />
                      <div>
                        <CardTitle className="text-lg">
                          Clé API
                          {apiKey.commentaire && ` - ${apiKey.commentaire}`}
                        </CardTitle>
                        <CardDescription className="flex items-center gap-2 mt-1">
                          <Calendar className="h-3 w-3" />
                          Générée le {format(new Date(apiKey.date_generation), "d MMMM yyyy", { locale: fr })}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={apiKey.active ? "default" : "secondary"}>
                        {apiKey.active ? (
                          <><CheckCircle className="h-3 w-3 mr-1" /> Active</>
                        ) : (
                          "Inactive"
                        )}
                      </Badge>
                      <Badge variant={expirationInfo.variant}>
                        {expirationInfo.label}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-muted px-3 py-2 rounded-md font-mono text-sm">
                      {isVisible ? apiKey.cle : maskKey(apiKey.cle)}
                    </code>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => toggleKeyVisibility(apiKey.id)}
                    >
                      {isVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => copyToClipboard(apiKey.cle)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="text-sm text-muted-foreground">
                    <span className="font-medium">Expiration :</span>{" "}
                    {format(new Date(apiKey.date_expiration), "d MMMM yyyy", { locale: fr })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Key className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Aucune clé API</h3>
            <p className="text-muted-foreground text-center max-w-md">
              Vos clés API apparaîtront ici une fois générées par l'équipe AI-Partners.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
