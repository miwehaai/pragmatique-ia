import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { LifeBuoy, Search, MessageSquare, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type Ticket = Tables<"tickets_support">;

export default function AdminSupport() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const queryClient = useQueryClient();

  const { data: tickets, isLoading } = useQuery({
    queryKey: ["admin-tickets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tickets_support")
        .select("*, clients(nom_entreprise), projets(nom_projet)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const updateTicketMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Ticket> }) => {
      const { error } = await supabase.from("tickets_support").update(updates).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tickets"] });
      toast.success("Ticket mis à jour");
      setIsDialogOpen(false);
      setSelectedTicket(null);
    },
    onError: () => toast.error("Erreur lors de la mise à jour"),
  });

  const handleUpdateTicket = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedTicket) return;
    const formData = new FormData(e.currentTarget);
    updateTicketMutation.mutate({
      id: selectedTicket.id,
      updates: {
        statut: formData.get("statut") as "ouvert" | "en_cours" | "en_attente_client" | "resolu",
        priorite: formData.get("priorite") as "basse" | "normale" | "haute",
        commentaires_internes: formData.get("commentaires_internes") as string,
        date_cloture: formData.get("statut") === "resolu" ? new Date().toISOString() : null,
      },
    });
  };

  const getStatusBadge = (statut: string) => {
    const config: Record<string, { variant: "secondary" | "default" | "destructive" | "outline"; icon: React.ReactNode; label: string }> = {
      ouvert: { variant: "destructive", icon: <AlertCircle className="w-3 h-3" />, label: "Ouvert" },
      en_cours: { variant: "default", icon: <Clock className="w-3 h-3" />, label: "En cours" },
      en_attente_client: { variant: "outline", icon: <MessageSquare className="w-3 h-3" />, label: "Attente client" },
      resolu: { variant: "secondary", icon: <CheckCircle className="w-3 h-3" />, label: "Résolu" },
    };
    const { variant, icon, label } = config[statut] || config.ouvert;
    return (
      <Badge variant={variant} className="flex items-center gap-1 w-fit">
        {icon}
        {label}
      </Badge>
    );
  };

  const getPriorityBadge = (priorite: string) => {
    const variants: Record<string, "secondary" | "default" | "destructive"> = {
      basse: "secondary",
      normale: "default",
      haute: "destructive",
    };
    return <Badge variant={variants[priorite] || "secondary"}>{priorite}</Badge>;
  };

  const getCategoryLabel = (categorie: string) => {
    const labels: Record<string, string> = {
      bug: "Bug",
      amelioration: "Amélioration",
      question: "Question",
      formation: "Formation",
    };
    return labels[categorie] || categorie;
  };

  const filteredTickets = tickets?.filter((t) => {
    const matchesSearch =
      t.titre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t as any).clients?.nom_entreprise?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || t.statut === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Stats
  const stats = {
    total: tickets?.length || 0,
    ouverts: tickets?.filter((t) => t.statut === "ouvert").length || 0,
    enCours: tickets?.filter((t) => t.statut === "en_cours").length || 0,
    resolus: tickets?.filter((t) => t.statut === "resolu").length || 0,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold">Tickets Support</h1>
        <p className="text-muted-foreground">Gérez les demandes de support client</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Ouverts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{stats.ouverts}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">En cours</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats.enCours}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Résolus</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">{stats.resolus}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filtrer par statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="ouvert">Ouvert</SelectItem>
                <SelectItem value="en_cours">En cours</SelectItem>
                <SelectItem value="en_attente_client">Attente client</SelectItem>
                <SelectItem value="resolu">Résolu</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center py-8 text-muted-foreground">Chargement...</p>
          ) : !filteredTickets?.length ? (
            <div className="text-center py-12">
              <LifeBuoy className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">Aucun ticket</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Titre</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Catégorie</TableHead>
                  <TableHead>Priorité</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTickets.map((ticket) => (
                  <TableRow key={ticket.id}>
                    <TableCell className="font-medium max-w-xs truncate">{ticket.titre}</TableCell>
                    <TableCell>{(ticket as any).clients?.nom_entreprise}</TableCell>
                    <TableCell>{getCategoryLabel(ticket.categorie)}</TableCell>
                    <TableCell>{getPriorityBadge(ticket.priorite)}</TableCell>
                    <TableCell>{getStatusBadge(ticket.statut)}</TableCell>
                    <TableCell>
                      {format(new Date(ticket.created_at), "dd MMM yyyy", { locale: fr })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Dialog
                        open={isDialogOpen && selectedTicket?.id === ticket.id}
                        onOpenChange={(open) => {
                          setIsDialogOpen(open);
                          if (!open) setSelectedTicket(null);
                        }}
                      >
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" onClick={() => setSelectedTicket(ticket)}>
                            Gérer
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-lg">
                          <DialogHeader>
                            <DialogTitle>Gérer le ticket</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <h3 className="font-semibold">{ticket.titre}</h3>
                              <p className="text-sm text-muted-foreground mt-1">{ticket.description}</p>
                            </div>
                            <form onSubmit={handleUpdateTicket} className="space-y-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <Label htmlFor="statut">Statut</Label>
                                  <Select name="statut" defaultValue={ticket.statut}>
                                    <SelectTrigger>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="ouvert">Ouvert</SelectItem>
                                      <SelectItem value="en_cours">En cours</SelectItem>
                                      <SelectItem value="en_attente_client">Attente client</SelectItem>
                                      <SelectItem value="resolu">Résolu</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="space-y-2">
                                  <Label htmlFor="priorite">Priorité</Label>
                                  <Select name="priorite" defaultValue={ticket.priorite}>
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
                              <div className="space-y-2">
                                <Label htmlFor="commentaires_internes">Commentaires internes</Label>
                                <Textarea
                                  id="commentaires_internes"
                                  name="commentaires_internes"
                                  defaultValue={ticket.commentaires_internes || ""}
                                  rows={4}
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                                  Annuler
                                </Button>
                                <Button type="submit" disabled={updateTicketMutation.isPending}>
                                  Mettre à jour
                                </Button>
                              </div>
                            </form>
                          </div>
                        </DialogContent>
                      </Dialog>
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
