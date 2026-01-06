import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Send, 
  Loader2, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  FileSignature,
  Users,
  AlertCircle
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface SignatureDialogProps {
  document: {
    id: string;
    titre_affiche: string;
    fichier_joint: string | null;
  };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SignatureRequest {
  id: string;
  signataire_email: string;
  signataire_nom: string;
  statut: string;
  date_demande: string;
  date_signature: string | null;
}

export function SignatureDialog({ document, open, onOpenChange }: SignatureDialogProps) {
  const [signataireName, setSignataireName] = useState("");
  const [signataireEmail, setSignataireEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Fetch existing signature requests for this document
  const { data: signatureRequests = [], refetch } = useQuery({
    queryKey: ["signature-requests", document.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demandes_signature")
        .select("id, signataire_email, signataire_nom, statut, date_demande, date_signature")
        .eq("document_id", document.id)
        .order("date_demande", { ascending: false });

      if (error) throw error;
      return data as SignatureRequest[];
    },
    enabled: open,
  });

  const handleSendRequest = async () => {
    if (!signataireName.trim() || !signataireEmail.trim()) {
      toast.error("Veuillez remplir le nom et l'email du signataire");
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(signataireEmail)) {
      toast.error("Veuillez entrer une adresse email valide");
      return;
    }

    setIsSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-signature-request", {
        body: {
          document_id: document.id,
          signataire_nom: signataireName.trim(),
          signataire_email: signataireEmail.trim(),
          message_personnalise: message.trim() || undefined,
        },
      });

      if (error) throw error;

      toast.success("Demande de signature envoyée", {
        description: `Un email a été envoyé à ${signataireEmail}`,
      });

      // Reset form
      setSignataireName("");
      setSignataireEmail("");
      setMessage("");
      
      // Refresh the list
      refetch();
    } catch (error: any) {
      console.error("Error sending signature request:", error);
      toast.error("Erreur lors de l'envoi", {
        description: error.message || "Veuillez réessayer",
      });
    } finally {
      setIsSending(false);
    }
  };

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
            <AlertCircle className="w-3 h-3 mr-1" />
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSignature className="w-5 h-5 text-primary" />
            Demander une signature
          </DialogTitle>
          <DialogDescription>
            Envoyez ce document pour signature électronique
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Document info */}
          <div className="p-4 rounded-lg bg-muted/50 border">
            <p className="font-medium">{document.titre_affiche}</p>
            {document.fichier_joint && (
              <a 
                href={document.fichier_joint} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline"
              >
                Voir le document
              </a>
            )}
          </div>

          {/* New signature request form */}
          <div className="space-y-4">
            <h4 className="font-medium flex items-center gap-2">
              <Send className="w-4 h-4" />
              Nouvelle demande
            </h4>
            
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="signataire-name">Nom du signataire *</Label>
                <Input
                  id="signataire-name"
                  value={signataireName}
                  onChange={(e) => setSignataireName(e.target.value)}
                  placeholder="Jean Dupont"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="signataire-email">Email du signataire *</Label>
                <Input
                  id="signataire-email"
                  type="email"
                  value={signataireEmail}
                  onChange={(e) => setSignataireEmail(e.target.value)}
                  placeholder="jean.dupont@example.com"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">Message personnalisé (optionnel)</Label>
              <Textarea
                id="message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ajoutez un message pour le signataire..."
                rows={3}
              />
            </div>

            <Button onClick={handleSendRequest} disabled={isSending} className="w-full sm:w-auto">
              {isSending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Envoi en cours...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Envoyer la demande
                </>
              )}
            </Button>
          </div>

          {/* Existing requests */}
          {signatureRequests.length > 0 && (
            <>
              <Separator />
              
              <div className="space-y-4">
                <h4 className="font-medium flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Demandes envoyées ({signatureRequests.length})
                </h4>

                <div className="space-y-3">
                  {signatureRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border bg-background"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{req.signataire_nom}</p>
                        <p className="text-sm text-muted-foreground truncate">
                          {req.signataire_email}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Envoyé le {format(new Date(req.date_demande), "dd/MM/yyyy à HH:mm", { locale: fr })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {getStatusBadge(req.statut)}
                        {req.date_signature && (
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(req.date_signature), "dd/MM/yyyy", { locale: fr })}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
