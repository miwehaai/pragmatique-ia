import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Bot, Search, ExternalLink } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Agent = Tables<"agents_ia">;

export default function AdminAgents() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const { data: agents, isLoading } = useQuery({
    queryKey: ["admin-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agents_ia")
        .select("*, projets(nom_projet, clients(nom_entreprise))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: projets } = useQuery({
    queryKey: ["projets-for-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, clients(nom_entreprise)")
        .order("nom_projet");
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (agent: Partial<Agent>) => {
      if (editingAgent) {
        const { error } = await supabase.from("agents_ia").update(agent).eq("id", editingAgent.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("agents_ia").insert([agent as any]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      toast.success(editingAgent ? "Agent mis à jour" : "Agent créé");
      setIsDialogOpen(false);
      setEditingAgent(null);
    },
    onError: () => toast.error("Erreur lors de la sauvegarde"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agents_ia").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      toast.success("Agent supprimé");
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const toggleActivation = useMutation({
    mutationFn: async ({ id, actif }: { id: string; actif: boolean }) => {
      const { error } = await supabase.from("agents_ia").update({ actif }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-agents"] });
      toast.success("Statut mis à jour");
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    saveMutation.mutate({
      nom_agent: formData.get("nom_agent") as string,
      projet_id: formData.get("projet_id") as string,
      mission: formData.get("mission") as string,
      instructions: formData.get("instructions") as string,
      sources_donnees: formData.get("sources_donnees") as string,
      limites: formData.get("limites") as string,
      utilisateurs_finaux: formData.get("utilisateurs_finaux") as string,
      variables: formData.get("variables") as string,
      version: formData.get("version") as string,
      lien_interface: formData.get("lien_interface") as string,
      date_mise_en_production: formData.get("date_mise_en_production") as string || null,
      actif: formData.get("actif") === "on",
      est_assistant_portail: formData.get("est_assistant_portail") === "on",
    });
  };

  const filteredAgents = agents?.filter(
    (a) =>
      a.nom_agent.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.mission?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Agents IA</h1>
          <p className="text-muted-foreground">Gérez les agents IA des projets clients</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setEditingAgent(null)}>
              <Plus className="w-4 h-4 mr-2" />
              Nouvel agent
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingAgent ? "Modifier l'agent" : "Nouvel agent"}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nom_agent">Nom de l'agent *</Label>
                  <Input id="nom_agent" name="nom_agent" defaultValue={editingAgent?.nom_agent} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="projet_id">Projet *</Label>
                  <Select name="projet_id" defaultValue={editingAgent?.projet_id}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un projet" />
                    </SelectTrigger>
                    <SelectContent>
                      {projets?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nom_projet} - {(p.clients as any)?.nom_entreprise}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mission">Mission</Label>
                <Textarea id="mission" name="mission" defaultValue={editingAgent?.mission || ""} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="instructions">Instructions</Label>
                <Textarea
                  id="instructions"
                  name="instructions"
                  defaultValue={editingAgent?.instructions || ""}
                  rows={4}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sources_donnees">Sources de données</Label>
                  <Input
                    id="sources_donnees"
                    name="sources_donnees"
                    defaultValue={editingAgent?.sources_donnees || ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="limites">Limites</Label>
                  <Input id="limites" name="limites" defaultValue={editingAgent?.limites || ""} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="utilisateurs_finaux">Utilisateurs finaux</Label>
                  <Input
                    id="utilisateurs_finaux"
                    name="utilisateurs_finaux"
                    defaultValue={editingAgent?.utilisateurs_finaux || ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="variables">Variables</Label>
                  <Input id="variables" name="variables" defaultValue={editingAgent?.variables || ""} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="version">Version</Label>
                  <Input id="version" name="version" defaultValue={editingAgent?.version || ""} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lien_interface">Lien interface</Label>
                  <Input id="lien_interface" name="lien_interface" defaultValue={editingAgent?.lien_interface || ""} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="date_mise_en_production">Date de mise en production</Label>
                <Input
                  id="date_mise_en_production"
                  name="date_mise_en_production"
                  type="date"
                  defaultValue={editingAgent?.date_mise_en_production || ""}
                />
              </div>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch id="actif" name="actif" defaultChecked={editingAgent?.actif ?? true} />
                  <Label htmlFor="actif">Actif</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    id="est_assistant_portail"
                    name="est_assistant_portail"
                    defaultChecked={editingAgent?.est_assistant_portail ?? false}
                  />
                  <Label htmlFor="est_assistant_portail">Assistant portail</Label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Enregistrement..." : "Enregistrer"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher un agent..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center py-8 text-muted-foreground">Chargement...</p>
          ) : !filteredAgents?.length ? (
            <div className="text-center py-12">
              <Bot className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Aucun agent trouvé</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Projet</TableHead>
                  <TableHead>Mission</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Actif</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAgents.map((agent) => (
                  <TableRow key={agent.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {agent.nom_agent}
                        {agent.est_assistant_portail && (
                          <Badge variant="outline" className="text-xs">
                            Portail
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {(agent as any).projets?.nom_projet}
                      <br />
                      <span className="text-xs text-muted-foreground">
                        {(agent as any).projets?.clients?.nom_entreprise}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">{agent.mission}</TableCell>
                    <TableCell>{agent.version || "-"}</TableCell>
                    <TableCell>
                      <Switch
                        checked={agent.actif}
                        onCheckedChange={(checked) => toggleActivation.mutate({ id: agent.id, actif: checked })}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      {agent.lien_interface && (
                        <Button variant="ghost" size="icon" asChild>
                          <a href={agent.lien_interface} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingAgent(agent);
                          setIsDialogOpen(true);
                        }}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm("Supprimer cet agent ?")) deleteMutation.mutate(agent.id);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
