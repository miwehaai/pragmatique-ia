import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FileSignature,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  FileText,
  Mail,
  Calendar,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface SignatureRequest {
  id: string;
  document_id: string;
  client_id: string;
  demandeur_email: string;
  signataire_email: string;
  signataire_nom: string;
  statut: string;
  date_demande: string;
  date_signature: string | null;
  date_expiration: string;
  signature_data: string | null;
  ip_signature: string | null;
  commentaire_refus: string | null;
  documents: {
    titre_affiche: string;
    fichier_joint: string | null;
  } | null;
  clients: {
    nom_entreprise: string;
  } | null;
}

export default function AdminSignatures() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedRequest, setSelectedRequest] = useState<SignatureRequest | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const { data: signatureRequests = [], isLoading, refetch } = useQuery({
    queryKey: ["admin-signature-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demandes_signature")
        .select(`
          *,
          documents:document_id (titre_affiche, fichier_joint),
          clients:client_id (nom_entreprise)
        `)
        .order("date_demande", { ascending: false });

      if (error) throw error;
      return data as SignatureRequest[];
    },
  });

  // Calculate stats
  const stats = {
    total: signatureRequests.length,
    en_attente: signatureRequests.filter((r) => r.statut === "en_attente").length,
    signe: signatureRequests.filter((r) => r.statut === "signe").length,
    refuse: signatureRequests.filter((r) => r.statut === "refuse").length,
    expire: signatureRequests.filter((r) => r.statut === "expire").length,
  };

  // Filter requests
  const filteredRequests = signatureRequests.filter((req) => {
    const matchesSearch =
      searchTerm === "" ||
      req.signataire_nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.signataire_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.demandeur_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.documents?.titre_affiche.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.clients?.nom_entreprise.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "all" || req.statut === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (statut: string) => {
    switch (statut) {
      case "signe":
        return (
          <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Signé
          </Badge>
        );
      case "refuse":
        return (
          <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
            <XCircle className="w-3 h-3 mr-1" />
            Refusé
          </Badge>
        );
      case "expire":
        return (
          <Badge className="bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400">
            <AlertTriangle className="w-3 h-3 mr-1" />
            Expiré
          </Badge>
        );
      default:
        return (
          <Badge className="bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
            <Clock className="w-3 h-3 mr-1" />
            En attente
          </Badge>
        );
    }
  };

  const openDetails = (request: SignatureRequest) => {
    setSelectedRequest(request);
    setDetailsOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileSignature className="w-6 h-6 text-primary" />
            Demandes de signature
          </h1>
          <p className="text-muted-foreground">
            Suivi des demandes de signature électronique
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Actualiser
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <FileSignature className="w-5 h-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-yellow-500" />
              <div>
                <p className="text-sm text-muted-foreground">En attente</p>
                <p className="text-2xl font-bold text-yellow-500">{stats.en_attente}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              <div>
                <p className="text-sm text-muted-foreground">Signés</p>
                <p className="text-2xl font-bold text-green-500">{stats.signe}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-500" />
              <div>
                <p className="text-sm text-muted-foreground">Refusés</p>
                <p className="text-2xl font-bold text-red-500">{stats.refuse}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-gray-500" />
              <div>
                <p className="text-sm text-muted-foreground">Expirés</p>
                <p className="text-2xl font-bold text-gray-500">{stats.expire}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom, email, document, client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="en_attente">En attente</SelectItem>
            <SelectItem value="signe">Signés</SelectItem>
            <SelectItem value="refuse">Refusés</SelectItem>
            <SelectItem value="expire">Expirés</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="text-center py-12">
              <FileSignature className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Aucune demande de signature</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Signataire</TableHead>
                    <TableHead>Demandeur</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Date demande</TableHead>
                    <TableHead>Expiration</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
                          <span className="font-medium truncate max-w-[200px]">
                            {req.documents?.titre_affiche || "Document inconnu"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="truncate max-w-[150px] block">
                          {req.clients?.nom_entreprise || "-"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{req.signataire_nom}</p>
                          <p className="text-sm text-muted-foreground truncate max-w-[180px]">
                            {req.signataire_email}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground truncate max-w-[180px] block">
                          {req.demandeur_email}
                        </span>
                      </TableCell>
                      <TableCell>{getStatusBadge(req.statut)}</TableCell>
                      <TableCell>
                        {format(new Date(req.date_demande), "dd/MM/yyyy HH:mm", { locale: fr })}
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            new Date(req.date_expiration) < new Date()
                              ? "text-red-500"
                              : "text-muted-foreground"
                          }
                        >
                          {format(new Date(req.date_expiration), "dd/MM/yyyy", { locale: fr })}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDetails(req)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSignature className="w-5 h-5" />
              Détails de la demande
            </DialogTitle>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-6">
              {/* Document info */}
              <div className="p-4 rounded-lg bg-muted/50 border">
                <div className="flex items-start gap-3">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium">
                      {selectedRequest.documents?.titre_affiche}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Client : {selectedRequest.clients?.nom_entreprise}
                    </p>
                    {selectedRequest.documents?.fichier_joint && (
                      <Button
                        variant="link"
                        className="p-0 h-auto text-sm"
                        onClick={() =>
                          window.open(selectedRequest.documents!.fichier_joint!, "_blank")
                        }
                      >
                        Voir le document
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Actors */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="p-4 rounded-lg border">
                  <p className="text-sm text-muted-foreground mb-2 flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    Demandeur
                  </p>
                  <p className="font-medium">{selectedRequest.demandeur_email}</p>
                </div>
                <div className="p-4 rounded-lg border">
                  <p className="text-sm text-muted-foreground mb-2 flex items-center gap-2">
                    <FileSignature className="w-4 h-4" />
                    Signataire
                  </p>
                  <p className="font-medium">{selectedRequest.signataire_nom}</p>
                  <p className="text-sm text-muted-foreground">
                    {selectedRequest.signataire_email}
                  </p>
                </div>
              </div>

              {/* Status and dates */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="p-4 rounded-lg border">
                  <p className="text-sm text-muted-foreground mb-2">Statut</p>
                  {getStatusBadge(selectedRequest.statut)}
                </div>
                <div className="p-4 rounded-lg border">
                  <p className="text-sm text-muted-foreground mb-2 flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Date demande
                  </p>
                  <p className="font-medium">
                    {format(new Date(selectedRequest.date_demande), "dd MMMM yyyy à HH:mm", {
                      locale: fr,
                    })}
                  </p>
                </div>
                <div className="p-4 rounded-lg border">
                  <p className="text-sm text-muted-foreground mb-2 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Expiration
                  </p>
                  <p
                    className={`font-medium ${
                      new Date(selectedRequest.date_expiration) < new Date()
                        ? "text-red-500"
                        : ""
                    }`}
                  >
                    {format(new Date(selectedRequest.date_expiration), "dd MMMM yyyy", {
                      locale: fr,
                    })}
                  </p>
                </div>
              </div>

              {/* Signature info if signed */}
              {selectedRequest.statut === "signe" && selectedRequest.date_signature && (
                <div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                  <p className="text-sm text-green-700 dark:text-green-400 mb-2 font-medium">
                    ✅ Signé le{" "}
                    {format(new Date(selectedRequest.date_signature), "dd MMMM yyyy à HH:mm", {
                      locale: fr,
                    })}
                  </p>
                  {selectedRequest.ip_signature && (
                    <p className="text-xs text-green-600 dark:text-green-500">
                      IP : {selectedRequest.ip_signature}
                    </p>
                  )}
                  {selectedRequest.signature_data && (
                    <div className="mt-3">
                      <p className="text-xs text-green-600 dark:text-green-500 mb-2">
                        Signature :
                      </p>
                      <img
                        src={selectedRequest.signature_data}
                        alt="Signature"
                        className="max-w-[200px] border rounded bg-white"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Refusal info if refused */}
              {selectedRequest.statut === "refuse" && (
                <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                  <p className="text-sm text-red-700 dark:text-red-400 font-medium">
                    ❌ Signature refusée
                  </p>
                  {selectedRequest.commentaire_refus && (
                    <p className="text-sm text-red-600 dark:text-red-500 mt-2">
                      Motif : "{selectedRequest.commentaire_refus}"
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
