import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { CheckCircle2, Circle, AlertCircle, FileText, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface TypeDocument {
  id: string;
  titre: string;
  code_interne: string;
  obligatoire: boolean;
}

interface DocumentClient {
  id: string;
  type_document_id: string | null;
  valide_admin: boolean;
}

interface RequiredDocumentStatus {
  id: string;
  titre: string;
  code_interne: string;
  isUploaded: boolean;
  isValidated: boolean;
}

export function useRequiredDocuments() {
  const { clientUser } = useClientAuth();

  // Fetch required document types
  const { data: requiredTypes = [] } = useQuery({
    queryKey: ["required-document-types"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("types_document_client")
        .select("id, titre, code_interne, obligatoire")
        .eq("obligatoire", true)
        .order("titre");

      if (error) throw error;
      return data as TypeDocument[];
    },
  });

  // Fetch client uploaded documents
  const { data: uploadedDocs = [] } = useQuery({
    queryKey: ["my-documents-for-onboarding", clientUser?.client_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents_client")
        .select("id, type_document_id, valide_admin");

      if (error) throw error;
      return data as DocumentClient[];
    },
    enabled: !!clientUser?.client_id,
  });

  // Calculate status for each required document
  const documentsStatus: RequiredDocumentStatus[] = requiredTypes.map((type) => {
    const uploadedDoc = uploadedDocs.find((doc) => doc.type_document_id === type.id);
    return {
      id: type.id,
      titre: type.titre,
      code_interne: type.code_interne,
      isUploaded: !!uploadedDoc,
      isValidated: uploadedDoc?.valide_admin || false,
    };
  });

  const totalRequired = requiredTypes.length;
  const totalUploaded = documentsStatus.filter((d) => d.isUploaded).length;
  const totalValidated = documentsStatus.filter((d) => d.isValidated).length;
  const allUploaded = totalRequired > 0 && totalUploaded === totalRequired;
  const allValidated = totalRequired > 0 && totalValidated === totalRequired;
  const progress = totalRequired > 0 ? Math.round((totalUploaded / totalRequired) * 100) : 0;

  return {
    documentsStatus,
    totalRequired,
    totalUploaded,
    totalValidated,
    allUploaded,
    allValidated,
    progress,
  };
}

interface RequiredDocumentsChecklistProps {
  compact?: boolean;
  showAction?: boolean;
}

export function RequiredDocumentsChecklist({ compact = false, showAction = true }: RequiredDocumentsChecklistProps) {
  const navigate = useNavigate();
  const {
    documentsStatus,
    totalRequired,
    totalUploaded,
    allUploaded,
  } = useRequiredDocuments();

  if (totalRequired === 0) {
    return null;
  }

  if (compact) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Documents obligatoires</span>
          <span className={cn(
            "font-medium",
            allUploaded ? "text-green-500" : "text-amber-500"
          )}>
            {totalUploaded}/{totalRequired}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {documentsStatus.map((doc) => (
            <div
              key={doc.id}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded-full text-xs",
                doc.isUploaded
                  ? doc.isValidated
                    ? "bg-green-500/20 text-green-600"
                    : "bg-blue-500/20 text-blue-600"
                  : "bg-amber-500/20 text-amber-600"
              )}
            >
              {doc.isUploaded ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <Circle className="w-3 h-3" />
              )}
              <span className="truncate max-w-24">{doc.titre}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {allUploaded ? (
          <CheckCircle2 className="w-5 h-5 text-green-500" />
        ) : (
          <AlertCircle className="w-5 h-5 text-amber-500" />
        )}
        <span className="font-medium">
          {allUploaded
            ? "Tous les documents obligatoires ont été fournis"
            : `${totalRequired - totalUploaded} document(s) obligatoire(s) manquant(s)`}
        </span>
      </div>

      <div className="space-y-2">
        {documentsStatus.map((doc) => (
          <div
            key={doc.id}
            className={cn(
              "flex items-center gap-3 p-3 rounded-lg border",
              doc.isUploaded
                ? doc.isValidated
                  ? "border-green-500/30 bg-green-500/5"
                  : "border-blue-500/30 bg-blue-500/5"
                : "border-amber-500/30 bg-amber-500/5"
            )}
          >
            <div
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                doc.isUploaded
                  ? doc.isValidated
                    ? "bg-green-500/20"
                    : "bg-blue-500/20"
                  : "bg-amber-500/20"
              )}
            >
              {doc.isUploaded ? (
                <CheckCircle2
                  className={cn(
                    "w-4 h-4",
                    doc.isValidated ? "text-green-500" : "text-blue-500"
                  )}
                />
              ) : (
                <FileText className="w-4 h-4 text-amber-500" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium">{doc.titre}</p>
              <p className="text-xs text-muted-foreground">
                {doc.isValidated
                  ? "Validé par l'équipe"
                  : doc.isUploaded
                  ? "En attente de validation"
                  : "À fournir"}
              </p>
            </div>
          </div>
        ))}
      </div>

      {showAction && !allUploaded && (
        <Button
          onClick={() => navigate("/portail/documents")}
          className="w-full gap-2"
        >
          <Upload className="w-4 h-4" />
          Fournir les documents manquants
        </Button>
      )}
    </div>
  );
}
