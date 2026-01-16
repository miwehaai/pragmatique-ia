import { useState } from "react";
import { usePartnerAuth } from "@/hooks/usePartnerAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Plus, Euro, FileText, Clock, CheckCircle, XCircle, Upload } from "lucide-react";
import { Link } from "react-router-dom";

interface PaymentRequest {
  id: string;
  montant: number;
  description: string | null;
  statut: string;
  date_demande: string;
  date_traitement: string | null;
  notes_admin: string | null;
  client_id: string | null;
  projet_id: string | null;
  facture_partenaire_id: string | null;
  clients?: { nom_entreprise: string } | null;
  projets?: { nom_projet: string } | null;
}

interface Client {
  id: string;
  nom_entreprise: string;
}

interface Projet {
  id: string;
  nom_projet: string;
  client_id: string;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  en_attente: { label: "En attente", color: "bg-yellow-100 text-yellow-800", icon: <Clock className="h-3 w-3" /> },
  approuvee: { label: "Approuvée", color: "bg-blue-100 text-blue-800", icon: <CheckCircle className="h-3 w-3" /> },
  rejetee: { label: "Rejetée", color: "bg-red-100 text-red-800", icon: <XCircle className="h-3 w-3" /> },
  payee: { label: "Payée", color: "bg-green-100 text-green-800", icon: <CheckCircle className="h-3 w-3" /> },
};

const PartnerPaymentRequests = () => {
  const { partner } = usePartnerAuth();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [formData, setFormData] = useState({
    montant: "",
    description: "",
    client_id: "",
    projet_id: "",
  });

  const { data: paymentRequests, isLoading } = useQuery({
    queryKey: ["partner-payment-requests", partner?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demandes_paiement_partenaire")
        .select(`
          *,
          clients(nom_entreprise),
          projets(nom_projet)
        `)
        .eq("partenaire_id", partner!.id)
        .order("date_demande", { ascending: false });

      if (error) throw error;
      return data as PaymentRequest[];
    },
    enabled: !!partner?.id,
  });

  const { data: clients } = useQuery({
    queryKey: ["partner-clients", partner?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise")
        .eq("apporteur_id", partner!.id);

      if (error) throw error;
      return data as Client[];
    },
    enabled: !!partner?.id,
  });

  const { data: projets } = useQuery({
    queryKey: ["partner-projets", formData.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, client_id")
        .eq("client_id", formData.client_id);

      if (error) throw error;
      return data as Projet[];
    },
    enabled: !!formData.client_id,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("demandes_paiement_partenaire").insert({
        partenaire_id: partner!.id,
        montant: parseFloat(formData.montant),
        description: formData.description || null,
        client_id: formData.client_id || null,
        projet_id: formData.projet_id || null,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["partner-payment-requests"] });
      toast.success("Demande de paiement soumise");
      setShowDialog(false);
      setFormData({ montant: "", description: "", client_id: "", projet_id: "" });
    },
    onError: (error) => {
      toast.error("Erreur lors de la soumission");
      console.error(error);
    },
  });

  const stats = {
    total: paymentRequests?.length || 0,
    enAttente: paymentRequests?.filter((p) => p.statut === "en_attente").length || 0,
    approuvees: paymentRequests?.filter((p) => p.statut === "approuvee").length || 0,
    payees: paymentRequests?.filter((p) => p.statut === "payee").length || 0,
    montantTotal: paymentRequests?.filter((p) => p.statut === "payee").reduce((acc, p) => acc + p.montant, 0) || 0,
  };

  if (!partner) return null;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Demandes de paiement</h1>
          <p className="text-muted-foreground mt-1">
            Gérez vos demandes de paiement et suivez leur statut
          </p>
        </div>
        <Button onClick={() => setShowDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Nouvelle demande
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total demandes</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">En attente</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.enAttente}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approuvées</CardTitle>
            <CheckCircle className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.approuvees}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Montant reçu</CardTitle>
            <Euro className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.montantTotal.toLocaleString("fr-FR")} €</div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Historique des demandes</CardTitle>
          <CardDescription>Toutes vos demandes de paiement</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Chargement...</div>
          ) : paymentRequests?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Aucune demande de paiement
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Montant</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Projet</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Facture</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentRequests?.map((request) => {
                  const status = statusConfig[request.statut] || statusConfig.en_attente;
                  return (
                    <TableRow key={request.id}>
                      <TableCell>
                        {format(new Date(request.date_demande), "dd MMM yyyy", { locale: fr })}
                      </TableCell>
                      <TableCell className="font-medium">
                        {request.montant.toLocaleString("fr-FR")} €
                      </TableCell>
                      <TableCell>{request.clients?.nom_entreprise || "-"}</TableCell>
                      <TableCell>{request.projets?.nom_projet || "-"}</TableCell>
                      <TableCell>
                        <Badge className={`${status.color} flex items-center gap-1 w-fit`}>
                          {status.icon}
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {request.facture_partenaire_id ? (
                          <Badge variant="outline" className="text-green-600">
                            <FileText className="h-3 w-3 mr-1" />
                            Jointe
                          </Badge>
                        ) : request.statut === "approuvee" || request.statut === "payee" ? (
                          <Link to="/partenaire/factures">
                            <Badge variant="destructive" className="cursor-pointer">
                              <Upload className="h-3 w-3 mr-1" />
                              À joindre
                            </Badge>
                          </Link>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nouvelle demande de paiement</DialogTitle>
            <DialogDescription>
              Soumettez une demande de paiement pour vos commissions
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="montant">Montant (€) *</Label>
              <Input
                id="montant"
                type="number"
                step="0.01"
                value={formData.montant}
                onChange={(e) => setFormData({ ...formData, montant: e.target.value })}
                placeholder="0.00"
              />
            </div>

            <div>
              <Label htmlFor="client">Client (optionnel)</Label>
              <Select
                value={formData.client_id}
                onValueChange={(value) => setFormData({ ...formData, client_id: value, projet_id: "" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un client" />
                </SelectTrigger>
                <SelectContent>
                  {clients?.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.nom_entreprise}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formData.client_id && (
              <div>
                <Label htmlFor="projet">Projet (optionnel)</Label>
                <Select
                  value={formData.projet_id}
                  onValueChange={(value) => setFormData({ ...formData, projet_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un projet" />
                  </SelectTrigger>
                  <SelectContent>
                    {projets?.map((projet) => (
                      <SelectItem key={projet.id} value={projet.id}>
                        {projet.nom_projet}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Détails de la demande..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!formData.montant || createMutation.isPending}
            >
              {createMutation.isPending ? "Envoi..." : "Soumettre"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PartnerPaymentRequests;
