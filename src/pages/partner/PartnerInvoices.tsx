import { useState, useRef } from "react";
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
import { Plus, FileText, Clock, CheckCircle, XCircle, Upload, Eye } from "lucide-react";

interface PartnerInvoice {
  id: string;
  numero_facture: string;
  montant_ht: number;
  montant_ttc: number;
  taux_tva: number;
  date_facture: string;
  fichier: string;
  statut: string;
  notes: string | null;
  demande_paiement_id: string | null;
  created_at: string;
}

interface PaymentRequest {
  id: string;
  montant: number;
  description: string | null;
  statut: string;
  date_demande: string;
  facture_partenaire_id: string | null;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  en_attente: { label: "En attente", color: "bg-yellow-100 text-yellow-800", icon: <Clock className="h-3 w-3" /> },
  validee: { label: "Validée", color: "bg-green-100 text-green-800", icon: <CheckCircle className="h-3 w-3" /> },
  rejetee: { label: "Rejetée", color: "bg-red-100 text-red-800", icon: <XCircle className="h-3 w-3" /> },
};

const PartnerInvoices = () => {
  const { partner } = usePartnerAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formData, setFormData] = useState({
    numero_facture: "",
    montant_ht: "",
    taux_tva: "20",
    date_facture: format(new Date(), "yyyy-MM-dd"),
    notes: "",
    demande_paiement_id: "",
    fichier: null as File | null,
  });

  const { data: invoices, isLoading } = useQuery({
    queryKey: ["partner-invoices", partner?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("factures_partenaires")
        .select("*")
        .eq("partenaire_id", partner!.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as PartnerInvoice[];
    },
    enabled: !!partner?.id,
  });

  const { data: pendingRequests } = useQuery({
    queryKey: ["pending-payment-requests", partner?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demandes_paiement_partenaire")
        .select("*")
        .eq("partenaire_id", partner!.id)
        .is("facture_partenaire_id", null)
        .in("statut", ["approuvee", "payee"])
        .order("date_demande", { ascending: false });

      if (error) throw error;
      return data as PaymentRequest[];
    },
    enabled: !!partner?.id,
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!formData.fichier) throw new Error("Aucun fichier sélectionné");

      setUploading(true);

      // Upload file
      const fileExt = formData.fichier.name.split(".").pop();
      const fileName = `${partner!.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("factures-partenaires")
        .upload(fileName, formData.fichier);

      if (uploadError) throw uploadError;

      const montantHt = parseFloat(formData.montant_ht);
      const tauxTva = parseFloat(formData.taux_tva);
      const montantTtc = montantHt * (1 + tauxTva / 100);

      // Create invoice
      const { data: invoice, error: insertError } = await supabase
        .from("factures_partenaires")
        .insert({
          partenaire_id: partner!.id,
          numero_facture: formData.numero_facture,
          montant_ht: montantHt,
          montant_ttc: montantTtc,
          taux_tva: tauxTva,
          date_facture: formData.date_facture,
          fichier: fileName,
          notes: formData.notes || null,
          demande_paiement_id: formData.demande_paiement_id || null,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Link to payment request if selected
      if (formData.demande_paiement_id) {
        const { error: linkError } = await supabase
          .from("demandes_paiement_partenaire")
          .update({ facture_partenaire_id: invoice.id })
          .eq("id", formData.demande_paiement_id);

        if (linkError) throw linkError;
      }

      return invoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["partner-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["pending-payment-requests"] });
      queryClient.invalidateQueries({ queryKey: ["partner-payment-requests"] });
      toast.success("Facture importée avec succès");
      setShowDialog(false);
      setFormData({
        numero_facture: "",
        montant_ht: "",
        taux_tva: "20",
        date_facture: format(new Date(), "yyyy-MM-dd"),
        notes: "",
        demande_paiement_id: "",
        fichier: null,
      });
    },
    onError: (error) => {
      toast.error("Erreur lors de l'import");
      console.error(error);
    },
    onSettled: () => {
      setUploading(false);
    },
  });

  const handlePreviewFile = async (filePath: string) => {
    const { data } = await supabase.storage
      .from("factures-partenaires")
      .createSignedUrl(filePath, 3600);
    
    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank");
    }
  };

  if (!partner) return null;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Mes factures</h1>
          <p className="text-muted-foreground mt-1">
            Importez vos factures pour vos demandes de paiement
          </p>
        </div>
        <Button onClick={() => setShowDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Importer une facture
        </Button>
      </div>

      {/* Pending requests alert */}
      {pendingRequests && pendingRequests.length > 0 && (
        <Card className="border-yellow-500/50 bg-yellow-50/50 dark:bg-yellow-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2 text-yellow-700 dark:text-yellow-400">
              <Upload className="h-5 w-5" />
              Factures requises
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-yellow-600 dark:text-yellow-300 mb-2">
              {pendingRequests.length} demande(s) de paiement approuvée(s) en attente de facture
            </p>
            <Button size="sm" onClick={() => setShowDialog(true)}>
              Importer une facture
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Historique des factures</CardTitle>
          <CardDescription>Toutes vos factures importées</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Chargement...</div>
          ) : invoices?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Aucune facture importée
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° Facture</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Montant HT</TableHead>
                  <TableHead>TVA</TableHead>
                  <TableHead>Montant TTC</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices?.map((invoice) => {
                  const status = statusConfig[invoice.statut] || statusConfig.en_attente;
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium">{invoice.numero_facture}</TableCell>
                      <TableCell>
                        {format(new Date(invoice.date_facture), "dd MMM yyyy", { locale: fr })}
                      </TableCell>
                      <TableCell>{invoice.montant_ht.toLocaleString("fr-FR")} €</TableCell>
                      <TableCell>{invoice.taux_tva}%</TableCell>
                      <TableCell className="font-medium">
                        {invoice.montant_ttc.toLocaleString("fr-FR")} €
                      </TableCell>
                      <TableCell>
                        <Badge className={`${status.color} flex items-center gap-1 w-fit`}>
                          {status.icon}
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handlePreviewFile(invoice.fichier)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Importer une facture</DialogTitle>
            <DialogDescription>
              Ajoutez une facture pour vos demandes de paiement
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="numero">Numéro de facture *</Label>
              <Input
                id="numero"
                value={formData.numero_facture}
                onChange={(e) => setFormData({ ...formData, numero_facture: e.target.value })}
                placeholder="FA-2025-001"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="montant_ht">Montant HT (€) *</Label>
                <Input
                  id="montant_ht"
                  type="number"
                  step="0.01"
                  value={formData.montant_ht}
                  onChange={(e) => setFormData({ ...formData, montant_ht: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label htmlFor="taux_tva">Taux TVA (%)</Label>
                <Select
                  value={formData.taux_tva}
                  onValueChange={(value) => setFormData({ ...formData, taux_tva: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0%</SelectItem>
                    <SelectItem value="5.5">5.5%</SelectItem>
                    <SelectItem value="10">10%</SelectItem>
                    <SelectItem value="20">20%</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="date">Date de facture *</Label>
              <Input
                id="date"
                type="date"
                value={formData.date_facture}
                onChange={(e) => setFormData({ ...formData, date_facture: e.target.value })}
              />
            </div>

            {pendingRequests && pendingRequests.length > 0 && (
              <div>
                <Label htmlFor="demande">Lier à une demande de paiement</Label>
                <Select
                  value={formData.demande_paiement_id}
                  onValueChange={(value) => setFormData({ ...formData, demande_paiement_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner une demande" />
                  </SelectTrigger>
                  <SelectContent>
                    {pendingRequests.map((request) => (
                      <SelectItem key={request.id} value={request.id}>
                        {format(new Date(request.date_demande), "dd/MM/yyyy")} - {request.montant} €
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label>Fichier PDF *</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setFormData({ ...formData, fichier: file });
                  }
                }}
              />
              <div
                className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                {formData.fichier ? (
                  <div className="flex items-center justify-center gap-2 text-green-600">
                    <FileText className="h-5 w-5" />
                    <span className="text-sm">{formData.fichier.name}</span>
                  </div>
                ) : (
                  <div className="text-muted-foreground">
                    <Upload className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">Cliquez pour sélectionner un fichier</p>
                    <p className="text-xs">PDF, JPG, PNG</p>
                  </div>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Notes additionnelles..."
                rows={2}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => uploadMutation.mutate()}
              disabled={!formData.numero_facture || !formData.montant_ht || !formData.fichier || uploading}
            >
              {uploading ? "Import en cours..." : "Importer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PartnerInvoices;
