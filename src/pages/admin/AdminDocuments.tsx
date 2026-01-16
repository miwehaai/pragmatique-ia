import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  FileText,
  Building,
  Eye,
  EyeOff,
  Upload,
  Loader2,
  Download,
  FileSignature,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Smartphone,
  Hash,
  Receipt,
  FilePlus2,
  MoreHorizontal,
  FileOutput,
  Percent,
  Send,
  Mail,
} from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { DocumentPreview } from "@/components/ui/document-preview";
import { DocumentPreviewModal } from "@/components/admin/DocumentPreviewModal";
import { downloadSignatureCertificate } from "@/lib/signatureCertificateGenerator";
import { QuoteInvoiceGenerator } from "@/components/admin/QuoteInvoiceGenerator";
import { DepositInvoiceDialog } from "@/components/admin/DepositInvoiceDialog";
import { getSignedUrl } from "@/hooks/useSignedUrl";

type DocumentStatut = "brouillon" | "valide" | "signe" | "archive";

interface Document {
  id: string;
  modele_id: string | null;
  client_id: string;
  projet_id: string | null;
  titre_affiche: string;
  categorie: string | null;
  contenu_rempli: string | null;
  fichier_joint: string | null;
  statut: DocumentStatut;
  cree_par: string | null;
  visible_client: boolean;
  created_at: string;
  updated_at: string;
  type_document: string | null;
  numero_document: string | null;
  montant_ht: number | null;
  montant_ttc: number | null;
  taux_tva: number | null;
  paidAmount?: number;
  paidPercent?: number;
  clients?: {
    nom_entreprise: string;
  };
  projets?: {
    nom_projet: string;
  };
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

interface SignatureRequest {
  id: string;
  document_id: string;
  signataire_nom: string;
  signataire_email: string;
  signataire_telephone: string | null;
  demandeur_email: string;
  statut: string;
  date_demande: string;
  date_signature: string | null;
  date_expiration: string | null;
  sms_verified: boolean;
  consentement_explicite: boolean;
  ip_signature: string | null;
  user_agent: string | null;
  document_hash: string | null;
  signature_data: string | null;
  certificat_signature_url: string | null;
  client_id: string;
  clients?: {
    nom_entreprise: string;
  };
  documents?: {
    titre_affiche: string;
  };
}

const statutOptions: { value: DocumentStatut; label: string; color: string }[] = [
  { value: "brouillon", label: "Brouillon", color: "bg-yellow-500/20 text-yellow-500" },
  { value: "valide", label: "Validé", color: "bg-blue-500/20 text-blue-500" },
  { value: "signe", label: "Signé", color: "bg-green-500/20 text-green-500" },
  { value: "archive", label: "Archivé", color: "bg-muted text-muted-foreground" },
];

const signatureStatutOptions: { value: string; label: string; color: string; icon: any }[] = [
  { value: "en_attente", label: "En attente", color: "bg-yellow-500/20 text-yellow-500", icon: Clock },
  { value: "signe", label: "Signé", color: "bg-green-500/20 text-green-500", icon: CheckCircle2 },
  { value: "refuse", label: "Refusé", color: "bg-red-500/20 text-red-500", icon: XCircle },
  { value: "expire", label: "Expiré", color: "bg-muted text-muted-foreground", icon: Clock },
];

const categories = [
  "Contrat",
  "NDA",
  "Rapport",
  "Diagnostic",
  "Roadmap",
  "Formation",
  "Autre",
];

export default function AdminDocuments() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState("documents");
  const [search, setSearch] = useState("");
  const [statutFilter, setStatutFilter] = useState<string>("all");
  const [signatureStatutFilter, setSignatureStatutFilter] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [showQuoteGenerator, setShowQuoteGenerator] = useState(false);
  const [preselectedClientId, setPreselectedClientId] = useState<string | null>(null);
  const [editingDoc, setEditingDoc] = useState<Document | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedSignature, setSelectedSignature] = useState<SignatureRequest | null>(null);
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);
  const [depositQuote, setDepositQuote] = useState<any>(null);
  const [convertToInvoiceDoc, setConvertToInvoiceDoc] = useState<Document | null>(null);
  const [sendingDocId, setSendingDocId] = useState<string | null>(null);
  const [editingQuoteDoc, setEditingQuoteDoc] = useState<Document | null>(null);
  const [formData, setFormData] = useState({
    client_id: "",
    projet_id: "",
    titre_affiche: "",
    categorie: "",
    contenu_rempli: "",
    statut: "brouillon" as DocumentStatut,
    visible_client: true,
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Handle navigation state to open quote generator
  useEffect(() => {
    const state = location.state as { openQuoteGenerator?: boolean; clientId?: string } | null;
    if (state?.openQuoteGenerator) {
      setShowQuoteGenerator(true);
      if (state.clientId) {
        setPreselectedClientId(state.clientId);
      }
      // Clear the state to prevent reopening on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const { data: documents = [], isLoading, refetch } = useQuery({
    queryKey: ["documents", search, statutFilter],
    queryFn: async () => {
      let query = supabase
        .from("documents")
        .select("*, clients(nom_entreprise), projets(nom_projet)")
        .order("updated_at", { ascending: false });

      if (statutFilter !== "all") {
        query = query.eq("statut", statutFilter as DocumentStatut);
      }

      const { data, error } = await query;
      if (error) throw error;

      let filteredData = data as Document[];
      
      if (search) {
        const searchLower = search.toLowerCase();
        filteredData = filteredData.filter(
          (d) =>
            d.titre_affiche.toLowerCase().includes(searchLower) ||
            d.clients?.nom_entreprise.toLowerCase().includes(searchLower)
        );
      }

      // For quotes, fetch paid percentage
      const docsWithPaidInfo = await Promise.all(
        filteredData.map(async (doc) => {
          if (doc.type_document === "quote" && doc.montant_ttc) {
            const { data: depositTotal } = await supabase.rpc("get_deposit_total_for_quote", { quote_id: doc.id });
            const paidAmount = depositTotal || 0;
            const paidPercent = Math.round((paidAmount / doc.montant_ttc) * 100);
            return { ...doc, paidAmount, paidPercent };
          }
          return { ...doc, paidAmount: 0, paidPercent: 0 };
        })
      );

      return docsWithPaidInfo;
    },
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["clients-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise")
        .order("nom_entreprise");
      if (error) throw error;
      return data as Client[];
    },
  });

  const { data: projets = [] } = useQuery({
    queryKey: ["projets-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet, client_id")
        .order("nom_projet");
      if (error) throw error;
      return data as Projet[];
    },
  });

  // Query for signature requests
  const { data: signatureRequests = [], isLoading: isLoadingSignatures, refetch: refetchSignatures } = useQuery({
    queryKey: ["signature-requests", signatureStatutFilter],
    queryFn: async () => {
      let query = supabase
        .from("demandes_signature")
        .select(`
          *,
          clients(nom_entreprise),
          documents(titre_affiche)
        `)
        .order("date_demande", { ascending: false });

      if (signatureStatutFilter !== "all") {
        query = query.eq("statut", signatureStatutFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as SignatureRequest[];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("documents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast({ title: "Document supprimé" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de supprimer", variant: "destructive" });
    },
  });

  // Convert quote to final invoice
  const handleConvertToInvoice = (doc: Document) => {
    setConvertToInvoiceDoc(doc);
    setShowQuoteGenerator(true);
  };

  // Send draft document by email
  const handleSendDraft = async (doc: Document) => {
    if (!doc.type_document || !['quote', 'invoice', 'deposit_invoice'].includes(doc.type_document)) {
      toast({
        title: "Erreur",
        description: "Ce type de document ne peut pas être envoyé par email",
        variant: "destructive",
      });
      return;
    }

    const client = clients.find(c => c.id === doc.client_id);
    if (!client) {
      toast({
        title: "Erreur",
        description: "Client non trouvé",
        variant: "destructive",
      });
      return;
    }

    // Get client email
    const { data: clientData, error: clientError } = await supabase
      .from("clients")
      .select("email_contact")
      .eq("id", doc.client_id)
      .single();

    if (clientError || !clientData?.email_contact) {
      toast({
        title: "Erreur",
        description: "Email du client non trouvé",
        variant: "destructive",
      });
      return;
    }

    setSendingDocId(doc.id);

    try {
      // Fetch line items for the document
      const { data: lineItems, error: linesError } = await supabase
        .from("lignes_documents")
        .select("*")
        .eq("document_id", doc.id)
        .order("ordre");

      if (linesError) throw linesError;

      const formattedLineItems = (lineItems || []).map(item => ({
        description: item.description,
        quantity: item.quantite || 1,
        unit: item.unite || "forfait",
        unitPrice: item.prix_unitaire,
      }));

      // Call the send-document edge function
      const { error: sendError } = await supabase.functions.invoke("send-document", {
        body: {
          documentType: doc.type_document,
          recipientName: client.nom_entreprise,
          recipientEmail: clientData.email_contact,
          recipientCompany: client.nom_entreprise,
          amount: String(doc.montant_ttc || 0),
          description: formattedLineItems.map(item => item.description).join(", "),
          paymentTerms: "30 jours fin de mois",
          validityDays: "30",
          lineItems: formattedLineItems,
          documentNumber: doc.numero_document || doc.titre_affiche,
          subtotalHT: String(doc.montant_ht || 0),
          vatAmount: String((doc.montant_ttc || 0) - (doc.montant_ht || 0)),
          vatRate: String(doc.taux_tva || 20),
        },
      });

      if (sendError) throw sendError;

      // Update document status to "valide" and make visible to client
      const { error: updateError } = await supabase
        .from("documents")
        .update({
          statut: "valide",
          visible_client: true,
        })
        .eq("id", doc.id);

      if (updateError) throw updateError;

      queryClient.invalidateQueries({ queryKey: ["documents"] });

      toast({
        title: "Document envoyé",
        description: `${doc.titre_affiche} envoyé à ${clientData.email_contact}`,
      });
    } catch (error: any) {
      console.error("Error sending document:", error);
      toast({
        title: "Erreur d'envoi",
        description: error.message || "Impossible d'envoyer le document",
        variant: "destructive",
      });
    } finally {
      setSendingDocId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.client_id || !formData.titre_affiche) {
      toast({ title: "Erreur", description: "Client et titre requis", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    let fichierUrl: string | null = editingDoc?.fichier_joint || null;

    try {
      // Upload file if selected
      if (selectedFile) {
        const fileExt = selectedFile.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `admin/${formData.client_id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from("documents-clients")
          .upload(filePath, selectedFile);

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from("documents-clients")
          .getPublicUrl(filePath);

        fichierUrl = urlData.publicUrl;
      }

      if (editingDoc) {
        const { error } = await supabase
          .from("documents")
          .update({
            client_id: formData.client_id,
            projet_id: formData.projet_id || null,
            titre_affiche: formData.titre_affiche,
            categorie: formData.categorie || null,
            contenu_rempli: formData.contenu_rempli || null,
            fichier_joint: fichierUrl,
            statut: formData.statut,
            visible_client: formData.visible_client,
          })
          .eq("id", editingDoc.id);
        if (error) throw error;
        toast({ title: "Document mis à jour" });
      } else {
        const { error } = await supabase.from("documents").insert({
          client_id: formData.client_id,
          projet_id: formData.projet_id || null,
          titre_affiche: formData.titre_affiche,
          categorie: formData.categorie || null,
          contenu_rempli: formData.contenu_rempli || null,
          fichier_joint: fichierUrl,
          statut: formData.statut,
          visible_client: formData.visible_client,
          cree_par: "admin",
        });
        if (error) throw error;
        toast({ title: "Document créé avec succès" });
      }

      queryClient.invalidateQueries({ queryKey: ["documents"] });
      closeForm();
    } catch (error: any) {
      console.error("Error:", error);
      toast({ title: "Erreur", description: error.message || "Impossible de sauvegarder", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const openEditForm = (doc: Document) => {
    // For quotes/invoices, use the specialized generator
    if (doc.type_document && ['quote', 'invoice', 'deposit_invoice'].includes(doc.type_document)) {
      setEditingQuoteDoc(doc);
      setShowQuoteGenerator(true);
      return;
    }
    
    // For other documents, use the generic form
    setEditingDoc(doc);
    setFormData({
      client_id: doc.client_id,
      projet_id: doc.projet_id || "",
      titre_affiche: doc.titre_affiche,
      categorie: doc.categorie || "",
      contenu_rempli: doc.contenu_rempli || "",
      statut: doc.statut,
      visible_client: doc.visible_client,
    });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingDoc(null);
    setSelectedFile(null);
    setFormData({
      client_id: "",
      projet_id: "",
      titre_affiche: "",
      categorie: "",
      contenu_rempli: "",
      statut: "brouillon",
      visible_client: true,
    });
  };

  const getStatutBadge = (statut: DocumentStatut) => {
    const option = statutOptions.find((o) => o.value === statut);
    return <Badge className={option?.color}>{option?.label}</Badge>;
  };

  const getSignatureStatutBadge = (statut: string) => {
    const option = signatureStatutOptions.find((o) => o.value === statut);
    const Icon = option?.icon || Clock;
    return (
      <Badge className={option?.color || "bg-muted text-muted-foreground"}>
        <Icon className="w-3 h-3 mr-1" />
        {option?.label || statut}
      </Badge>
    );
  };

  const parseCertificate = (certUrl: string | null) => {
    if (!certUrl || !certUrl.startsWith("data:application/json;base64,")) return null;
    try {
      const base64 = certUrl.replace("data:application/json;base64,", "");
      return JSON.parse(atob(base64));
    } catch {
      return null;
    }
  };

  const filteredProjets = formData.client_id
    ? projets.filter((p) => p.client_id === formData.client_id)
    : projets;

  const documentFormContent = (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Client *</Label>
          <Select
            value={formData.client_id}
            onValueChange={(value) =>
              setFormData({ ...formData, client_id: value, projet_id: "" })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionner un client" />
            </SelectTrigger>
            <SelectContent>
              {clients.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.nom_entreprise}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Projet (optionnel)</Label>
          <Select
            value={formData.projet_id}
            onValueChange={(value) => setFormData({ ...formData, projet_id: value })}
            disabled={!formData.client_id}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionner un projet" />
            </SelectTrigger>
            <SelectContent>
              {filteredProjets.map((projet) => (
                <SelectItem key={projet.id} value={projet.id}>
                  {projet.nom_projet}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Titre *</Label>
        <Input
          value={formData.titre_affiche}
          onChange={(e) => setFormData({ ...formData, titre_affiche: e.target.value })}
          required
        />
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Catégorie</Label>
          <Select
            value={formData.categorie}
            onValueChange={(value) => setFormData({ ...formData, categorie: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Sélectionner une catégorie" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Statut</Label>
          <Select
            value={formData.statut}
            onValueChange={(value) =>
              setFormData({ ...formData, statut: value as DocumentStatut })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statutOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Contenu (optionnel)</Label>
        <Textarea
          value={formData.contenu_rempli}
          onChange={(e) => setFormData({ ...formData, contenu_rempli: e.target.value })}
          rows={4}
          placeholder="Contenu du document..."
        />
      </div>
      <div className="space-y-2">
        <Label>Fichier joint (optionnel)</Label>
        <FileDropzone
          onFileSelect={setSelectedFile}
          selectedFile={selectedFile}
          onClear={() => setSelectedFile(null)}
          disabled={isUploading}
        />
        {editingDoc?.fichier_joint && !selectedFile && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileText className="w-4 h-4" />
            <span>Fichier existant attaché</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => window.open(editingDoc.fichier_joint!, "_blank")}
            >
              <Download className="w-4 h-4 mr-1" />
              Voir
            </Button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Switch
          checked={formData.visible_client}
          onCheckedChange={(checked) =>
            setFormData({ ...formData, visible_client: checked })
          }
        />
        <Label>Visible par le client</Label>
      </div>
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="outline" onClick={closeForm} disabled={isUploading}>
          Annuler
        </Button>
        <Button type="submit" disabled={isUploading}>
          {isUploading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {selectedFile ? "Upload en cours..." : "Enregistrement..."}
            </>
          ) : (
            editingDoc ? "Mettre à jour" : "Créer le document"
          )}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Documents & Signatures</h1>
          <p className="text-muted-foreground">Gestion des documents et preuves de signature</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => activeTab === "documents" ? refetch() : refetchSignatures()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Actualiser
          </Button>
          {activeTab === "documents" && (
            <>
              <Button onClick={() => setShowQuoteGenerator(true)}>
                <FilePlus2 className="w-4 h-4 mr-2" />
                Nouveau devis
              </Button>
              <Dialog open={showForm || !!editingDoc} onOpenChange={(open) => !open && closeForm()}>
                <DialogTrigger asChild>
                  <Button variant="outline" onClick={() => setShowForm(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Autre document
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      {editingDoc ? "Modifier le document" : "Nouveau document"}
                    </DialogTitle>
                  </DialogHeader>
                  {documentFormContent}
                </DialogContent>
              </Dialog>
            </>
          )}
        </div>
      </div>

      {/* Quote/Invoice Generator Modal */}
      <Dialog open={showQuoteGenerator} onOpenChange={(open) => {
        setShowQuoteGenerator(open);
        if (!open) {
          setConvertToInvoiceDoc(null);
          setPreselectedClientId(null);
          setEditingQuoteDoc(null);
        }
      }}>
        <DialogContent className="max-w-6xl max-h-[95vh] overflow-y-auto p-0">
          <QuoteInvoiceGenerator
            onBack={() => {
              setShowQuoteGenerator(false);
              setConvertToInvoiceDoc(null);
              setPreselectedClientId(null);
              setEditingQuoteDoc(null);
            }}
            onSuccess={() => {
              setShowQuoteGenerator(false);
              setConvertToInvoiceDoc(null);
              setPreselectedClientId(null);
              setEditingQuoteDoc(null);
              refetch();
            }}
            initialType={editingQuoteDoc?.type_document as "quote" | "invoice" | "deposit_invoice" || (convertToInvoiceDoc ? "invoice" : "quote")}
            preselectedClientId={editingQuoteDoc?.client_id || preselectedClientId || undefined}
            sourceQuote={convertToInvoiceDoc ? {
              id: convertToInvoiceDoc.id,
              client_id: convertToInvoiceDoc.client_id,
              titre_affiche: convertToInvoiceDoc.titre_affiche,
              numero_document: convertToInvoiceDoc.numero_document,
              montant_ttc: convertToInvoiceDoc.montant_ttc,
            } : undefined}
            editingDocument={editingQuoteDoc ? {
              id: editingQuoteDoc.id,
              type_document: editingQuoteDoc.type_document as "quote" | "invoice" | "deposit_invoice",
              client_id: editingQuoteDoc.client_id,
              projet_id: editingQuoteDoc.projet_id,
              titre_affiche: editingQuoteDoc.titre_affiche,
              numero_document: editingQuoteDoc.numero_document,
              montant_ht: editingQuoteDoc.montant_ht,
              montant_ttc: editingQuoteDoc.montant_ttc,
              taux_tva: editingQuoteDoc.taux_tva,
              statut: editingQuoteDoc.statut,
            } : undefined}
          />
        </DialogContent>
      </Dialog>

      {/* Deposit Invoice Dialog */}
      <DepositInvoiceDialog
        open={!!depositQuote}
        onOpenChange={(open) => !open && setDepositQuote(null)}
        quote={depositQuote}
        onSuccess={() => {
          setDepositQuote(null);
          refetch();
        }}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="documents" className="gap-2">
            <FileText className="w-4 h-4" />
            Documents ({documents.length})
          </TabsTrigger>
          <TabsTrigger value="signatures" className="gap-2">
            <FileSignature className="w-4 h-4" />
            Signatures ({signatureRequests.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="documents" className="space-y-4">
          {/* Document Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher par titre ou client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statutFilter} onValueChange={setStatutFilter}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                {statutOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Documents Table */}
          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : documents.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  Aucun document trouvé
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Document</TableHead>
                        <TableHead>Client</TableHead>
                        <TableHead>Catégorie</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Visible</TableHead>
                        <TableHead>Mis à jour</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {documents.map((doc) => (
                        <TableRow key={doc.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <DocumentPreview
                                fileUrl={doc.fichier_joint}
                                fileName={doc.titre_affiche}
                                size="sm"
                              />
                              <div>
                                <span className="font-medium">{doc.titre_affiche}</span>
                                {doc.type_document === "quote" && doc.paidPercent !== undefined && doc.paidPercent > 0 && (
                                  <div className="mt-1">
                                    <Badge 
                                      variant={doc.paidPercent >= 100 ? "default" : "secondary"}
                                      className={doc.paidPercent >= 100 ? "bg-green-500/20 text-green-600" : ""}
                                    >
                                      {doc.paidPercent}% payé
                                    </Badge>
                                  </div>
                                )}
                              </div>
                            </div>
                            {doc.projets?.nom_projet && (
                              <div className="text-xs text-muted-foreground mt-1">
                                Projet: {doc.projets.nom_projet}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Building className="w-4 h-4 text-muted-foreground" />
                              {doc.clients?.nom_entreprise}
                            </div>
                          </TableCell>
                          <TableCell>{doc.categorie || "-"}</TableCell>
                          <TableCell>{getStatutBadge(doc.statut)}</TableCell>
                          <TableCell>
                            {doc.visible_client ? (
                              <Eye className="w-4 h-4 text-green-500" />
                            ) : (
                              <EyeOff className="w-4 h-4 text-muted-foreground" />
                            )}
                          </TableCell>
                          <TableCell>
                            {format(new Date(doc.updated_at), "dd/MM/yyyy", { locale: fr })}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setPreviewDoc(doc)}
                                title="Prévisualiser"
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              {doc.statut !== "signe" && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => openEditForm(doc)}
                                  title="Modifier"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                              )}
                              
                              {/* Bouton d'envoi pour les brouillons de devis/factures */}
                              {doc.statut === "brouillon" && doc.type_document && ['quote', 'invoice', 'deposit_invoice'].includes(doc.type_document) && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleSendDraft(doc)}
                                  disabled={sendingDocId === doc.id}
                                  title="Envoyer par email"
                                  className="text-primary hover:text-primary"
                                >
                                  {sendingDocId === doc.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Send className="w-4 h-4" />
                                  )}
                                </Button>
                              )}
                              
                              {/* Bouton de renvoi pour les documents validés (devis/factures) */}
                              {doc.statut === "valide" && doc.type_document && ['quote', 'invoice', 'deposit_invoice'].includes(doc.type_document) && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleSendDraft(doc)}
                                  disabled={sendingDocId === doc.id}
                                  title="Renvoyer par email"
                                  className="text-blue-600 hover:text-blue-700"
                                >
                                  {sendingDocId === doc.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Mail className="w-4 h-4" />
                                  )}
                                </Button>
                              )}
                              
                              {/* Actions contextuelles pour les devis validés/signés */}
                              {(doc.type_document === "quote" && (doc.statut === "valide" || doc.statut === "signe")) && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setDepositQuote({
                                      id: doc.id,
                                      clientId: doc.client_id,
                                      clientName: doc.clients?.nom_entreprise || "",
                                      projetId: doc.projet_id,
                                      numeroDocument: (doc as any).numero_document,
                                      montantTTC: (doc as any).montant_ttc || 0,
                                      montantHT: (doc as any).montant_ht || 0,
                                      tauxTVA: (doc as any).taux_tva || 20,
                                    })}
                                    title="Générer facture d'acompte"
                                    className="text-amber-600 hover:text-amber-700"
                                  >
                                    <Percent className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleConvertToInvoice(doc)}
                                    title="Convertir en facture"
                                    className="text-green-600 hover:text-green-700"
                                  >
                                    <FileOutput className="w-4 h-4" />
                                  </Button>
                                </>
                              )}
                              
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                  if (confirm("Supprimer ce document ?")) {
                                    deleteMutation.mutate(doc.id);
                                  }
                                }}
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Document Preview Modal */}
          <DocumentPreviewModal
            document={previewDoc}
            onClose={() => setPreviewDoc(null)}
          />
        </TabsContent>

        <TabsContent value="signatures" className="space-y-4">
          {/* Signature Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <Select value={signatureStatutFilter} onValueChange={setSignatureStatutFilter}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                {signatureStatutOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Signatures Table */}
          <Card>
            <CardContent className="p-0">
              {isLoadingSignatures ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : signatureRequests.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  Aucune demande de signature
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Document</TableHead>
                        <TableHead>Client</TableHead>
                        <TableHead>Signataire</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead>Vérifications</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Preuves</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {signatureRequests.map((sig) => (
                        <TableRow key={sig.id}>
                          <TableCell>
                            <div className="font-medium">{sig.documents?.titre_affiche || "Document"}</div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Building className="w-4 h-4 text-muted-foreground" />
                              {sig.clients?.nom_entreprise}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              <div className="font-medium">{sig.signataire_nom}</div>
                              <div className="text-muted-foreground text-xs">{sig.signataire_email}</div>
                            </div>
                          </TableCell>
                          <TableCell>{getSignatureStatutBadge(sig.statut)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {sig.sms_verified && (
                                <Badge variant="outline" className="text-green-600 border-green-300">
                                  <Smartphone className="w-3 h-3 mr-1" />
                                  SMS
                                </Badge>
                              )}
                              {sig.consentement_explicite && (
                                <Badge variant="outline" className="text-blue-600 border-blue-300">
                                  <ShieldCheck className="w-3 h-3 mr-1" />
                                  Consent
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {sig.date_signature ? (
                              <div className="text-sm">
                                <div className="font-medium text-green-600">
                                  {format(new Date(sig.date_signature), "dd/MM/yyyy HH:mm", { locale: fr })}
                                </div>
                                <div className="text-xs text-muted-foreground">Signé</div>
                              </div>
                            ) : (
                              <div className="text-sm">
                                <div>{format(new Date(sig.date_demande), "dd/MM/yyyy", { locale: fr })}</div>
                                <div className="text-xs text-muted-foreground">Demandé</div>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setSelectedSignature(sig)}
                                >
                                  <Eye className="w-4 h-4 mr-1" />
                                  Voir preuves
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                  <DialogTitle className="flex items-center gap-2">
                                    <FileSignature className="w-5 h-5" />
                                    Preuves de signature
                                  </DialogTitle>
                                </DialogHeader>
                                {selectedSignature && (
                                  <div className="space-y-4">
                                    {/* Document Info */}
                                    <Card>
                                      <CardContent className="pt-4 space-y-2">
                                        <h4 className="font-semibold flex items-center gap-2">
                                          <FileText className="w-4 h-4" />
                                          Document
                                        </h4>
                                        <p>{selectedSignature.documents?.titre_affiche}</p>
                                        {selectedSignature.document_hash && (
                                          <div className="p-2 bg-muted rounded text-xs font-mono break-all">
                                            <span className="text-muted-foreground">SHA-256: </span>
                                            {selectedSignature.document_hash}
                                          </div>
                                        )}
                                      </CardContent>
                                    </Card>

                                    {/* Signer Info */}
                                    <Card>
                                      <CardContent className="pt-4 space-y-2">
                                        <h4 className="font-semibold">Signataire</h4>
                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                          <div>
                                            <span className="text-muted-foreground">Nom: </span>
                                            {selectedSignature.signataire_nom}
                                          </div>
                                          <div>
                                            <span className="text-muted-foreground">Email: </span>
                                            {selectedSignature.signataire_email}
                                          </div>
                                          {selectedSignature.signataire_telephone && (
                                            <div>
                                              <span className="text-muted-foreground">Téléphone: </span>
                                              {selectedSignature.signataire_telephone}
                                            </div>
                                          )}
                                        </div>
                                      </CardContent>
                                    </Card>

                                    {/* Verification Proofs */}
                                    <Card className="border-green-200 bg-green-50/50">
                                      <CardContent className="pt-4 space-y-3">
                                        <h4 className="font-semibold flex items-center gap-2">
                                          <ShieldCheck className="w-4 h-4 text-green-600" />
                                          Preuves de vérification
                                        </h4>
                                        <div className="space-y-2 text-sm">
                                          <div className="flex items-center gap-2">
                                            {selectedSignature.sms_verified ? (
                                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                                            ) : (
                                              <XCircle className="w-4 h-4 text-red-500" />
                                            )}
                                            <span>Vérification SMS: {selectedSignature.sms_verified ? "Validée" : "Non effectuée"}</span>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            {selectedSignature.consentement_explicite ? (
                                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                                            ) : (
                                              <XCircle className="w-4 h-4 text-red-500" />
                                            )}
                                            <span>Consentement explicite: {selectedSignature.consentement_explicite ? "Accepté" : "Non"}</span>
                                          </div>
                                          {selectedSignature.date_signature && (
                                            <div className="flex items-center gap-2">
                                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                                              <span>Date signature: {format(new Date(selectedSignature.date_signature), "dd/MM/yyyy à HH:mm:ss", { locale: fr })}</span>
                                            </div>
                                          )}
                                          {selectedSignature.ip_signature && (
                                            <div className="flex items-center gap-2">
                                              <Hash className="w-4 h-4 text-muted-foreground" />
                                              <span>IP: {selectedSignature.ip_signature}</span>
                                            </div>
                                          )}
                                        </div>
                                      </CardContent>
                                    </Card>

                                    {/* Signature Data */}
                                    {selectedSignature.signature_data && (
                                      <Card>
                                        <CardContent className="pt-4 space-y-2">
                                          <h4 className="font-semibold flex items-center gap-2">
                                            <FileSignature className="w-4 h-4" />
                                            Signature
                                          </h4>
                                          <div className="p-4 bg-white border rounded-lg text-center">
                                            <p 
                                              className="text-3xl text-primary"
                                              style={{ fontFamily: "'Brush Script MT', 'Segoe Script', 'Bradley Hand', cursive" }}
                                            >
                                              {selectedSignature.signature_data}
                                            </p>
                                          </div>
                                        </CardContent>
                                      </Card>
                                    )}

                                    {/* User Agent */}
                                    {selectedSignature.user_agent && (
                                      <Card>
                                        <CardContent className="pt-4 space-y-2">
                                          <h4 className="font-semibold text-sm text-muted-foreground">Navigateur / Appareil</h4>
                                          <p className="text-xs text-muted-foreground break-all">
                                            {selectedSignature.user_agent}
                                          </p>
                                        </CardContent>
                                      </Card>
                                    )}

                                    {/* Certificate PDF Download */}
                                    {selectedSignature.statut === "signe" && (
                                      <Card className="border-primary/30">
                                        <CardContent className="pt-4">
                                          <div className="flex items-center justify-between">
                                            <h4 className="font-semibold flex items-center gap-2">
                                              <ShieldCheck className="w-4 h-4 text-primary" />
                                              Certificat eIDAS (PDF)
                                            </h4>
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              onClick={() => {
                                                downloadSignatureCertificate({
                                                  documentTitle: selectedSignature.documents?.titre_affiche || "Document",
                                                  documentHash: selectedSignature.document_hash || "",
                                                  signataireName: selectedSignature.signataire_nom,
                                                  signataireEmail: selectedSignature.signataire_email,
                                                  signataireTelephone: selectedSignature.signataire_telephone || undefined,
                                                  demandeurEmail: selectedSignature.demandeur_email,
                                                  dateSignature: selectedSignature.date_signature || new Date().toISOString(),
                                                  ipAddress: selectedSignature.ip_signature || "Non disponible",
                                                  userAgent: selectedSignature.user_agent || "Non disponible",
                                                  consentementExplicite: selectedSignature.consentement_explicite || false,
                                                  dateConsentement: selectedSignature.date_signature || new Date().toISOString(),
                                                  smsVerified: selectedSignature.sms_verified || false,
                                                  signatureImageData: selectedSignature.signature_data || "",
                                                }, `certificat-signature-${selectedSignature.id}.pdf`);
                                              }}
                                            >
                                              <Download className="w-4 h-4 mr-1" />
                                              Télécharger PDF
                                            </Button>
                                          </div>
                                        </CardContent>
                                      </Card>
                                    )}
                                  </div>
                                )}
                              </DialogContent>
                            </Dialog>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
