import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  LifeBuoy,
  Plus,
  Clock,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { SectionTitleWithHelp, HelpTooltip } from "@/components/client/HelpTooltip";

interface Ticket {
  id: string;
  titre: string;
  description: string | null;
  categorie: string;
  statut: string;
  priorite: string;
  created_at: string;
  projets?: { nom_projet: string } | null;
}

interface TicketFormData {
  titre: string;
  description: string;
  categorie: string;
  priorite: string;
  projet_id: string;
}

const initialFormData: TicketFormData = {
  titre: "",
  description: "",
  categorie: "question",
  priorite: "normale",
  projet_id: "",
};

export default function ClientSupport() {
  const { clientUser } = useClientAuth();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<TicketFormData>(initialFormData);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ["client-tickets", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets_support")
        .select(`
          id, titre, description, categorie, statut, priorite, created_at,
          projets (nom_projet)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Ticket[];
    },
    enabled: !!clientUser?.client_id,
  });

  const { data: projets = [] } = useQuery({
    queryKey: ["client-projets-select", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet");

      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: TicketFormData) => {
      if (!clientUser?.client_id) throw new Error("Client ID not found");

      const { error } = await supabase.from("tickets_support").insert([{
        client_id: clientUser.client_id,
        titre: data.titre,
        description: data.description || null,
        categorie: data.categorie as "bug" | "amelioration" | "question" | "formation",
        priorite: data.priorite as "basse" | "normale" | "haute",
        projet_id: data.projet_id || null,
        cree_par: clientUser.nom_complet,
      }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-tickets"] });
      setShowForm(false);
      setFormData(initialFormData);
      toast({ title: "Ticket créé avec succès" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de créer le ticket", variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.titre) {
      toast({ title: "Erreur", description: "Le titre est requis", variant: "destructive" });
      return;
    }
    createMutation.mutate(formData);
  };

  const getStatutBadge = (statut: string) => {
    const variants: Record<string, { label: string; className: string; icon: React.ElementType }> = {
      ouvert: { label: "Ouvert", className: "bg-yellow-500/20 text-yellow-500", icon: AlertCircle },
      en_cours: { label: "En cours", className: "bg-blue-500/20 text-blue-500", icon: Clock },
      en_attente_client: { label: "En attente", className: "bg-orange-500/20 text-orange-500", icon: MessageSquare },
      resolu: { label: "Résolu", className: "bg-green-500/20 text-green-500", icon: CheckCircle2 },
    };
    const variant = variants[statut] || { label: statut, className: "bg-muted text-muted-foreground", icon: AlertCircle };
    const Icon = variant.icon;
    return (
      <Badge className={variant.className}>
        <Icon className="w-3 h-3 mr-1" />
        {variant.label}
      </Badge>
    );
  };

  const getPrioriteBadge = (priorite: string) => {
    const variants: Record<string, { label: string; className: string }> = {
      basse: { label: "Basse", className: "bg-gray-500/20 text-gray-500" },
      normale: { label: "Normale", className: "bg-blue-500/20 text-blue-500" },
      haute: { label: "Haute", className: "bg-red-500/20 text-red-500" },
    };
    const variant = variants[priorite] || { label: priorite, className: "bg-muted text-muted-foreground" };
    return <Badge variant="outline" className={variant.className}>{variant.label}</Badge>;
  };

  const getCategorieBadge = (categorie: string) => {
    const labels: Record<string, string> = {
      bug: "Bug",
      amelioration: "Amélioration",
      question: "Question",
      formation: "Formation",
    };
    return <Badge variant="outline">{labels[categorie] || categorie}</Badge>;
  };

  const openTickets = tickets.filter((t) => t.statut !== "resolu").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <SectionTitleWithHelp
          title="Support"
          description="Besoin d'aide ? Créez un ticket"
          tooltip="Créez un ticket pour toute question technique, demande d'amélioration ou besoin de formation. Notre équipe vous répondra sous 24h ouvrées."
        />

        <Dialog open={showForm} onOpenChange={setShowForm}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Nouveau ticket
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Créer un ticket</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="titre">Titre *</Label>
                <Input
                  id="titre"
                  value={formData.titre}
                  onChange={(e) => setFormData({ ...formData, titre: e.target.value })}
                  placeholder="Décrivez brièvement votre demande"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Catégorie</Label>
                  <Select
                    value={formData.categorie}
                    onValueChange={(v) => setFormData({ ...formData, categorie: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="question">Question</SelectItem>
                      <SelectItem value="bug">Bug</SelectItem>
                      <SelectItem value="amelioration">Amélioration</SelectItem>
                      <SelectItem value="formation">Formation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Priorité</Label>
                  <Select
                    value={formData.priorite}
                    onValueChange={(v) => setFormData({ ...formData, priorite: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basse">Basse</SelectItem>
                      <SelectItem value="normale">Normale</SelectItem>
                      <SelectItem value="haute">Haute</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {projets.length > 0 && (
                <div className="space-y-2">
                  <Label>Projet concerné (optionnel)</Label>
                  <Select
                    value={formData.projet_id}
                    onValueChange={(v) => setFormData({ ...formData, projet_id: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner un projet" />
                    </SelectTrigger>
                    <SelectContent>
                      {projets.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.nom_projet}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Décrivez votre demande en détail..."
                  rows={4}
                />
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  Créer le ticket
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Total tickets</p>
            <p className="text-2xl font-bold">{tickets.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Ouverts</p>
            <p className="text-2xl font-bold text-yellow-500">{openTickets}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Résolus</p>
            <p className="text-2xl font-bold text-green-500">
              {tickets.filter((t) => t.statut === "resolu").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">En attente</p>
            <p className="text-2xl font-bold text-orange-500">
              {tickets.filter((t) => t.statut === "en_attente_client").length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tickets Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Clock className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center py-12">
              <LifeBuoy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Aucun ticket</p>
              <p className="text-sm text-muted-foreground mt-1">
                Créez un ticket si vous avez besoin d'aide
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ticket</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead>Priorité</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tickets.map((ticket) => (
                    <TableRow
                      key={ticket.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedTicket(ticket)}
                    >
                      <TableCell>
                        <div>
                          <p className="font-medium">{ticket.titre}</p>
                          {ticket.projets?.nom_projet && (
                            <p className="text-xs text-muted-foreground">
                              {ticket.projets.nom_projet}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getCategorieBadge(ticket.categorie)}</TableCell>
                      <TableCell>{getPrioriteBadge(ticket.priorite)}</TableCell>
                      <TableCell>{getStatutBadge(ticket.statut)}</TableCell>
                      <TableCell>
                        {format(new Date(ticket.created_at), "dd/MM/yyyy", { locale: fr })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ticket Detail Dialog */}
      <Dialog open={!!selectedTicket} onOpenChange={() => setSelectedTicket(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedTicket?.titre}</DialogTitle>
          </DialogHeader>
          {selectedTicket && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {getStatutBadge(selectedTicket.statut)}
                {getPrioriteBadge(selectedTicket.priorite)}
                {getCategorieBadge(selectedTicket.categorie)}
              </div>

              {selectedTicket.projets?.nom_projet && (
                <div>
                  <p className="text-sm text-muted-foreground">Projet</p>
                  <p className="font-medium">{selectedTicket.projets.nom_projet}</p>
                </div>
              )}

              {selectedTicket.description && (
                <div>
                  <p className="text-sm text-muted-foreground">Description</p>
                  <p className="whitespace-pre-wrap">{selectedTicket.description}</p>
                </div>
              )}

              <div>
                <p className="text-sm text-muted-foreground">Créé le</p>
                <p>{format(new Date(selectedTicket.created_at), "dd MMMM yyyy à HH:mm", { locale: fr })}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
