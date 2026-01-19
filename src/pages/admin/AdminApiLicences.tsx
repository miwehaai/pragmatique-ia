import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { Plus, Key, Award, Trash2, Eye, EyeOff, Copy, MoreVertical, Ban, PlayCircle, RefreshCw, Activity, TrendingUp, Clock, ShieldAlert, ShieldCheck, CheckCircle, XCircle, History } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type CleApi = Tables<"cles_api">;
type Licence = Tables<"licences">;

const SCOPES = [
  { value: "full", label: "Complet", description: "Accès à tous les agents et crews" },
  { value: "sandbox", label: "Sandbox", description: "Tests uniquement" },
  { value: "readonly", label: "Lecture seule", description: "Pas d'exécution" },
  { value: "agent_only", label: "Agent uniquement", description: "Chat avec agents, pas de crews" },
  { value: "crew_only", label: "Crew uniquement", description: "Exécution de crews, pas de chat" },
];

export default function AdminApiLicences() {
  const [isApiDialogOpen, setIsApiDialogOpen] = useState(false);
  const [isLicenceDialogOpen, setIsLicenceDialogOpen] = useState(false);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterClient, setFilterClient] = useState<string>("all");
  const [selectedScope, setSelectedScope] = useState("full");
  const [selectedAgentId, setSelectedAgentId] = useState<string>("");
  const [selectedCrewId, setSelectedCrewId] = useState<string>("");
  const [rateLimit, setRateLimit] = useState(60);
  
  // Auto-renewal options
  const [autoRenew, setAutoRenew] = useState(true);
  const [autoRenewDays, setAutoRenewDays] = useState("30");
  const [requiresAdminApproval, setRequiresAdminApproval] = useState(false);
  
  // Admin block state
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blockingKeyId, setBlockingKeyId] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const queryClient = useQueryClient();

  const { data: clesApi, isLoading: loadingApi } = useQuery({
    queryKey: ["admin-cles-api"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cles_api")
        .select("*, clients(nom_entreprise), projets(nom_projet), agents_ia(nom_agent), crews_crewai(nom_crew)")
        .order("bloque_admin", { ascending: false }) // Blocked first
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: licences, isLoading: loadingLicences } = useQuery({
    queryKey: ["admin-licences"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("licences")
        .select("*, clients(nom_entreprise), projets(nom_projet)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: clients } = useQuery({
    queryKey: ["clients-for-api"],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("id, nom_entreprise").order("nom_entreprise");
      if (error) throw error;
      return data;
    },
  });

  const { data: projets } = useQuery({
    queryKey: ["projets-for-api"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, client_id")
        .order("nom_projet");
      if (error) throw error;
      return data;
    },
  });

  const { data: agents } = useQuery({
    queryKey: ["agents-for-api"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents_ia")
        .select("id, nom_agent, projet_id")
        .eq("actif", true)
        .order("nom_agent");
      if (error) throw error;
      return data;
    },
  });

  const { data: crews } = useQuery({
    queryKey: ["crews-for-api"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("crew_deployments")
        .select("id, nom, client_id")
        .eq("actif", true)
        .order("nom");
      if (error) throw error;
      return (data || []).map(c => ({ ...c, nom_crew: c.nom }));
    },
  });

  // Pending renewals query
  const { data: pendingRenewals } = useQuery({
    queryKey: ["pending-renewals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cles_api")
        .select("*, clients(nom_entreprise)")
        .eq("renewal_pending", true)
        .order("renewal_requested_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  // Renewal history query
  const { data: renewalHistory } = useQuery({
    queryKey: ["renewal-history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("historique_renouvellements_api")
        .select("*, cles_api(cle, clients(nom_entreprise))")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const stats = {
    totalActive: clesApi?.filter(k => k.statut === "active" && !k.bloque_admin).length || 0,
    totalRequests: clesApi?.reduce((acc, k) => acc + (k.total_requests || 0), 0) || 0,
    recentlyUsed: clesApi?.filter(k => k.last_used_at && new Date(k.last_used_at) > new Date(Date.now() - 86400000)).length || 0,
    blockedByAdmin: clesApi?.filter(k => k.bloque_admin).length || 0,
    pendingRenewals: pendingRenewals?.length || 0,
  };

  const generateApiKey = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "aip_";
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const createApiMutation = useMutation({
    mutationFn: async (data: Partial<CleApi>) => {
      const { error } = await supabase.from("cles_api").insert([{
        ...data,
        cle: generateApiKey(),
        date_generation: new Date().toISOString(),
        statut: "active",
      } as any]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success("Clé API créée");
      setIsApiDialogOpen(false);
      resetForm();
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const createLicenceMutation = useMutation({
    mutationFn: async (data: Partial<Licence>) => {
      const { error } = await supabase.from("licences").insert([data as any]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-licences"] });
      toast.success("Licence créée");
      setIsLicenceDialogOpen(false);
    },
    onError: () => toast.error("Erreur lors de la création"),
  });

  const updateKeyStatus = useMutation({
    mutationFn: async ({ id, statut, active }: { id: string; statut?: string; active?: boolean }) => {
      const updateData: any = {};
      if (statut !== undefined) updateData.statut = statut;
      if (active !== undefined) updateData.active = active;
      
      const { error } = await supabase.from("cles_api").update(updateData).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success("Statut mis à jour");
    },
  });

  const regenerateKey = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("cles_api")
        .update({ cle: generateApiKey(), date_generation: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success("Clé régénérée");
    },
  });

  const toggleLicence = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase.from("licences").update({ actif }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-licences"] });
      toast.success("Statut mis à jour");
    },
  });

  const deleteApiMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cles_api").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success("Clé supprimée");
    },
  });

  // Admin block mutation
  const adminBlockMutation = useMutation({
    mutationFn: async ({ keyId, block, reason }: { keyId: string; block: boolean; reason?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Update the key
      const { error: keyError } = await supabase
        .from("cles_api")
        .update({
          bloque_admin: block,
          motif_blocage: block ? reason : null,
          date_blocage: block ? new Date().toISOString() : null,
          bloque_par: block ? user?.id : null,
        })
        .eq("id", keyId);
      if (keyError) throw keyError;
      
      // Log the action for audit
      const keyData = clesApi?.find(k => k.id === keyId);
      if (keyData) {
        await supabase.from("historique_blocages_api").insert({
          cle_api_id: keyId,
          client_id: keyData.client_id,
          action: block ? "blocage" : "deblocage",
          motif: reason || null,
          effectue_par: user?.id,
        });
      }
    },
    onSuccess: (_, { block }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      toast.success(block ? "Clé bloquée - L'IA du client est désactivée" : "Clé débloquée - L'IA du client est réactivée");
      setBlockDialogOpen(false);
      setBlockingKeyId(null);
      setBlockReason("");
    },
    onError: () => toast.error("Erreur lors du blocage/déblocage"),
  });

  // Approve renewal mutation
  const approveRenewalMutation = useMutation({
    mutationFn: async (keyId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.rpc("renew_api_key", {
        p_key_id: keyId,
        p_renewal_type: "admin_approuve",
        p_approved_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      queryClient.invalidateQueries({ queryKey: ["pending-renewals"] });
      queryClient.invalidateQueries({ queryKey: ["renewal-history"] });
      toast.success("Clé renouvelée avec succès");
    },
    onError: () => toast.error("Erreur lors du renouvellement"),
  });

  // Reject renewal mutation
  const rejectRenewalMutation = useMutation({
    mutationFn: async (keyId: string) => {
      const { error } = await supabase
        .from("cles_api")
        .update({
          renewal_pending: false,
          renewal_requested_at: null,
        })
        .eq("id", keyId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-cles-api"] });
      queryClient.invalidateQueries({ queryKey: ["pending-renewals"] });
      toast.success("Renouvellement refusé");
    },
    onError: () => toast.error("Erreur lors du refus"),
  });

  const resetForm = () => {
    setSelectedScope("full");
    setSelectedAgentId("");
    setSelectedCrewId("");
    setRateLimit(60);
    setAutoRenew(true);
    setAutoRenewDays("30");
    setRequiresAdminApproval(false);
  };

  const handleApiSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createApiMutation.mutate({
      client_id: formData.get("client_id") as string,
      projet_id: (formData.get("projet_id") as string) || null,
      date_expiration: formData.get("date_expiration") as string,
      commentaire: formData.get("commentaire") as string,
      scope: selectedScope,
      agent_id: selectedAgentId || null,
      crew_id: selectedCrewId || null,
      rate_limit_rpm: rateLimit,
      auto_renew: autoRenew,
      auto_renew_days: parseInt(autoRenewDays),
      requires_admin_approval: requiresAdminApproval,
    });
  };

  const handleLicenceSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createLicenceMutation.mutate({
      client_id: formData.get("client_id") as string,
      projet_id: (formData.get("projet_id") as string) || null,
      plan: formData.get("plan") as "essentiel" | "pro" | "entreprise" | "sur_mesure",
      date_debut: formData.get("date_debut") as string,
      date_fin: (formData.get("date_fin") as string) || null,
      nb_utilisateurs_autorises: parseInt(formData.get("nb_utilisateurs_autorises") as string) || 5,
      nb_agents_autorises: parseInt(formData.get("nb_agents_autorises") as string) || 1,
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Clé copiée");
  };

  const getStatusBadge = (statut: string | null) => {
    switch (statut) {
      case "active":
        return <Badge className="bg-green-600">Active</Badge>;
      case "suspendue":
        return <Badge variant="secondary">Suspendue</Badge>;
      case "resiliee":
        return <Badge variant="destructive">Résiliée</Badge>;
      case "expiree":
        return <Badge variant="outline">Expirée</Badge>;
      default:
        return <Badge variant="outline">{statut}</Badge>;
    }
  };

  const getScopeBadge = (scope: string | null) => {
    const s = SCOPES.find(sc => sc.value === scope);
    return <Badge variant="outline">{s?.label || scope}</Badge>;
  };

  const getPlanBadge = (plan: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive" | "outline"> = {
      essentiel: "secondary",
      pro: "default",
      entreprise: "destructive",
      sur_mesure: "outline",
    };
    return <Badge variant={variants[plan] || "secondary"}>{plan}</Badge>;
  };

  // Filter keys
  const filteredKeys = clesApi?.filter(key => {
    if (filterStatus !== "all" && key.statut !== filterStatus) return false;
    if (filterClient !== "all" && key.client_id !== filterClient) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Clés API & Licences</h1>
        <p className="text-muted-foreground">Gérez les accès API et les licences clients</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 dark:bg-green-900/30 rounded-full">
                <Key className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalActive}</p>
                <p className="text-sm text-muted-foreground">Clés actives</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                <TrendingUp className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalRequests.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground">Requêtes totales</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-100 dark:bg-purple-900/30 rounded-full">
                <Activity className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.recentlyUsed}</p>
                <p className="text-sm text-muted-foreground">Actives (24h)</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={stats.blockedByAdmin > 0 ? "border-destructive" : ""}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-full ${stats.blockedByAdmin > 0 ? "bg-destructive/20" : "bg-muted"}`}>
                <ShieldAlert className={`w-6 h-6 ${stats.blockedByAdmin > 0 ? "text-destructive" : "text-muted-foreground"}`} />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.blockedByAdmin}</p>
                <p className="text-sm text-muted-foreground">Bloquées admin</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="api">
        <TabsList>
          <TabsTrigger value="api">
            <Key className="w-4 h-4 mr-2" />
            Clés API
          </TabsTrigger>
          <TabsTrigger value="renewals" className="relative">
            <RefreshCw className="w-4 h-4 mr-2" />
            Renouvellements
            {stats.pendingRenewals > 0 && (
              <Badge variant="destructive" className="ml-2 h-5 min-w-5 px-1">
                {stats.pendingRenewals}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="licences">
            <Award className="w-4 h-4 mr-2" />
            Licences
          </TabsTrigger>
        </TabsList>

        <TabsContent value="api" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Clés API</CardTitle>
                <CardDescription>Gérez les clés d'accès à l'API CrewAI</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {/* Filters */}
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Statut" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="suspendue">Suspendue</SelectItem>
                    <SelectItem value="resiliee">Résiliée</SelectItem>
                    <SelectItem value="expiree">Expirée</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterClient} onValueChange={setFilterClient}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Client" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous les clients</SelectItem>
                    {clients?.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.nom_entreprise}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Dialog open={isApiDialogOpen} onOpenChange={setIsApiDialogOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="w-4 h-4 mr-2" />
                      Nouvelle clé
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Nouvelle clé API</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleApiSubmit} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="client_id">Client *</Label>
                        <Select name="client_id" required>
                          <SelectTrigger>
                            <SelectValue placeholder="Sélectionner un client" />
                          </SelectTrigger>
                          <SelectContent>
                            {clients?.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.nom_entreprise}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="projet_id">Projet (optionnel)</Label>
                        <Select name="projet_id">
                          <SelectTrigger>
                            <SelectValue placeholder="Tous les projets" />
                          </SelectTrigger>
                          <SelectContent>
                            {projets?.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.nom_projet}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label>Scope</Label>
                        <Select value={selectedScope} onValueChange={setSelectedScope}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SCOPES.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                <div>
                                  <span className="font-medium">{s.label}</span>
                                  <span className="text-muted-foreground ml-2 text-xs">{s.description}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Agent spécifique</Label>
                          <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
                            <SelectTrigger>
                              <SelectValue placeholder="Tous" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="">Tous les agents</SelectItem>
                              {agents?.map((a) => (
                                <SelectItem key={a.id} value={a.id}>
                                  {a.nom_agent}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Crew spécifique</Label>
                          <Select value={selectedCrewId} onValueChange={setSelectedCrewId}>
                            <SelectTrigger>
                              <SelectValue placeholder="Tous" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="">Tous les crews</SelectItem>
                              {crews?.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.nom_crew}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Rate limit: {rateLimit} req/min</Label>
                        <Slider
                          value={[rateLimit]}
                          onValueChange={([v]) => setRateLimit(v)}
                          min={10}
                          max={300}
                          step={10}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="date_expiration">Date d'expiration *</Label>
                        <Input id="date_expiration" name="date_expiration" type="date" required />
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="commentaire">Commentaire</Label>
                        <Input id="commentaire" name="commentaire" placeholder="Usage prévu..." />
                      </div>

                      {/* Auto-renewal options */}
                      <div className="space-y-4 border-t pt-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <Label>Renouvellement automatique</Label>
                            <p className="text-xs text-muted-foreground">La clé sera renouvelée avant expiration</p>
                          </div>
                          <Switch checked={autoRenew} onCheckedChange={setAutoRenew} />
                        </div>
                        
                        {autoRenew && (
                          <>
                            <div className="space-y-2">
                              <Label>Renouveler X jours avant expiration</Label>
                              <Select value={autoRenewDays} onValueChange={setAutoRenewDays}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="7">7 jours</SelectItem>
                                  <SelectItem value="14">14 jours</SelectItem>
                                  <SelectItem value="30">30 jours (recommandé)</SelectItem>
                                  <SelectItem value="60">60 jours</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            
                            <div className="flex items-center justify-between">
                              <div>
                                <Label>Nécessite validation admin</Label>
                                <p className="text-xs text-muted-foreground">Le renouvellement devra être approuvé</p>
                              </div>
                              <Switch checked={requiresAdminApproval} onCheckedChange={setRequiresAdminApproval} />
                            </div>
                          </>
                        )}
                      </div>
                      
                      <div className="flex justify-end gap-2 pt-4">
                        <Button type="button" variant="outline" onClick={() => setIsApiDialogOpen(false)}>
                          Annuler
                        </Button>
                        <Button type="submit" disabled={createApiMutation.isPending}>
                          Générer la clé
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              {loadingApi ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !filteredKeys?.length ? (
                <div className="text-center py-12">
                  <Key className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune clé API</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Clé</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Agent/Crew</TableHead>
                      <TableHead>Limite</TableHead>
                      <TableHead>Requêtes</TableHead>
                      <TableHead>Expiration</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredKeys.map((cle) => (
                      <TableRow 
                        key={cle.id} 
                        className={`${cle.statut !== "active" ? "opacity-60" : ""} ${cle.bloque_admin ? "bg-destructive/10 border-destructive/30" : ""}`}
                      >
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {cle.bloque_admin && (
                              <ShieldAlert className="w-4 h-4 text-destructive" />
                            )}
                            {(cle as any).clients?.nom_entreprise}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <code className="text-xs bg-muted px-2 py-1 rounded max-w-[120px] truncate">
                              {showKeys[cle.id] ? cle.cle : "aip_••••••••"}
                            </code>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => setShowKeys((prev) => ({ ...prev, [cle.id]: !prev[cle.id] }))}
                            >
                              {showKeys[cle.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyToClipboard(cle.cle)}>
                              <Copy className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell>
                          {cle.bloque_admin ? (
                            <Badge variant="destructive" className="flex items-center gap-1 w-fit">
                              <ShieldAlert className="w-3 h-3" />
                              Bloquée
                            </Badge>
                          ) : (
                            getStatusBadge(cle.statut)
                          )}
                          {cle.bloque_admin && cle.motif_blocage && (
                            <p className="text-xs text-destructive mt-1 max-w-[150px] truncate" title={cle.motif_blocage}>
                              {cle.motif_blocage}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>{getScopeBadge(cle.scope)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {(cle as any).agents_ia?.nom_agent || (cle as any).crews_crewai?.nom_crew || "-"}
                        </TableCell>
                        <TableCell className="text-xs">{cle.rate_limit_rpm || 60}/min</TableCell>
                        <TableCell>
                          <div className="text-xs">
                            <span className="font-medium">{(cle.total_requests || 0).toLocaleString()}</span>
                            {cle.last_used_at && (
                              <p className="text-muted-foreground flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatDistanceToNow(new Date(cle.last_used_at), { addSuffix: true, locale: fr })}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          {format(new Date(cle.date_expiration), "dd/MM/yy", { locale: fr })}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {/* Admin Block/Unblock - Priority action */}
                              {cle.bloque_admin ? (
                                <DropdownMenuItem 
                                  className="text-green-600"
                                  onClick={() => adminBlockMutation.mutate({ keyId: cle.id, block: false })}
                                >
                                  <ShieldCheck className="w-4 h-4 mr-2" />
                                  Débloquer (admin)
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem 
                                  className="text-destructive font-medium"
                                  onClick={() => {
                                    setBlockingKeyId(cle.id);
                                    setBlockDialogOpen(true);
                                  }}
                                >
                                  <ShieldAlert className="w-4 h-4 mr-2" />
                                  Bloquer (défaut paiement)
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              
                              {cle.statut === "active" && !cle.bloque_admin && (
                                <DropdownMenuItem onClick={() => updateKeyStatus.mutate({ id: cle.id, statut: "suspendue", active: false })}>
                                  <Ban className="w-4 h-4 mr-2" />
                                  Suspendre
                                </DropdownMenuItem>
                              )}
                              {cle.statut === "suspendue" && !cle.bloque_admin && (
                                <DropdownMenuItem onClick={() => updateKeyStatus.mutate({ id: cle.id, statut: "active", active: true })}>
                                  <PlayCircle className="w-4 h-4 mr-2" />
                                  Réactiver
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => {
                                if (confirm("Régénérer cette clé ? L'ancienne sera invalidée.")) {
                                  regenerateKey.mutate(cle.id);
                                }
                              }}>
                                <RefreshCw className="w-4 h-4 mr-2" />
                                Régénérer
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {cle.statut !== "resiliee" && (
                                <DropdownMenuItem 
                                  className="text-destructive"
                                  onClick={() => {
                                    if (confirm("Résilier définitivement cette clé ?")) {
                                      updateKeyStatus.mutate({ id: cle.id, statut: "resiliee", active: false });
                                    }
                                  }}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Résilier
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem 
                                className="text-destructive"
                                onClick={() => {
                                  if (confirm("Supprimer définitivement cette clé ?")) {
                                    deleteApiMutation.mutate(cle.id);
                                  }
                                }}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Supprimer
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="licences" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Licences</CardTitle>
                <CardDescription>Gérez les licences et abonnements</CardDescription>
              </div>
              <Dialog open={isLicenceDialogOpen} onOpenChange={setIsLicenceDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Nouvelle licence
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Nouvelle licence</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleLicenceSubmit} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="client_id">Client *</Label>
                      <Select name="client_id" required>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un client" />
                        </SelectTrigger>
                        <SelectContent>
                          {clients?.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.nom_entreprise}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="plan">Plan *</Label>
                      <Select name="plan" defaultValue="essentiel">
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="essentiel">Essentiel</SelectItem>
                          <SelectItem value="pro">Pro</SelectItem>
                          <SelectItem value="entreprise">Entreprise</SelectItem>
                          <SelectItem value="sur_mesure">Sur mesure</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="date_debut">Date de début *</Label>
                        <Input id="date_debut" name="date_debut" type="date" required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="date_fin">Date de fin</Label>
                        <Input id="date_fin" name="date_fin" type="date" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="nb_utilisateurs_autorises">Utilisateurs max</Label>
                        <Input
                          id="nb_utilisateurs_autorises"
                          name="nb_utilisateurs_autorises"
                          type="number"
                          defaultValue="5"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="nb_agents_autorises">Agents max</Label>
                        <Input id="nb_agents_autorises" name="nb_agents_autorises" type="number" defaultValue="1" />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" onClick={() => setIsLicenceDialogOpen(false)}>
                        Annuler
                      </Button>
                      <Button type="submit" disabled={createLicenceMutation.isPending}>
                        Créer la licence
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {loadingLicences ? (
                <p className="text-center py-8 text-muted-foreground">Chargement...</p>
              ) : !licences?.length ? (
                <div className="text-center py-12">
                  <Award className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">Aucune licence</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Client</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Période</TableHead>
                      <TableHead>Utilisateurs</TableHead>
                      <TableHead>Agents</TableHead>
                      <TableHead>Active</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {licences.map((licence) => (
                      <TableRow key={licence.id}>
                        <TableCell className="font-medium">{(licence as any).clients?.nom_entreprise}</TableCell>
                        <TableCell>{getPlanBadge(licence.plan)}</TableCell>
                        <TableCell className="text-sm">
                          {format(new Date(licence.date_debut), "dd/MM/yy", { locale: fr })}
                          {licence.date_fin && ` → ${format(new Date(licence.date_fin), "dd/MM/yy", { locale: fr })}`}
                        </TableCell>
                        <TableCell>{licence.nb_utilisateurs_autorises}</TableCell>
                        <TableCell>{licence.nb_agents_autorises}</TableCell>
                        <TableCell>
                          <Switch
                            checked={licence.actif}
                            onCheckedChange={(checked) => toggleLicence.mutate({ id: licence.id, actif: checked })}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Admin Block Dialog */}
      <AlertDialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="w-5 h-5" />
              Bloquer la clé API
            </AlertDialogTitle>
            <AlertDialogDescription>
              Cette action va immédiatement bloquer l'accès à l'API pour ce client.
              Son équipe IA ne pourra plus fonctionner jusqu'au déblocage.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="block-reason">Motif du blocage *</Label>
              <Textarea
                id="block-reason"
                placeholder="Ex: Défaut de paiement facture F-2025-001, Non-respect des CGV..."
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 text-sm">
              <p className="font-medium text-destructive">⚠️ Conséquences immédiates :</p>
              <ul className="list-disc list-inside mt-2 text-muted-foreground space-y-1">
                <li>L'IA du client sera immédiatement arrêtée</li>
                <li>Toutes les requêtes API seront rejetées</li>
                <li>L'action sera enregistrée dans l'historique d'audit</li>
              </ul>
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setBlockingKeyId(null);
              setBlockReason("");
            }}>
              Annuler
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={!blockReason.trim() || adminBlockMutation.isPending}
              onClick={() => {
                if (blockingKeyId && blockReason.trim()) {
                  adminBlockMutation.mutate({ 
                    keyId: blockingKeyId, 
                    block: true, 
                    reason: blockReason.trim() 
                  });
                }
              }}
            >
              <ShieldAlert className="w-4 h-4 mr-2" />
              Bloquer la clé
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
