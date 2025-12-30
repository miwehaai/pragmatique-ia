import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Send, FileText, ArrowLeft, Download } from "lucide-react";
import { generatePDF } from "@/lib/pdfGenerator";

const documentTypes = [
  { value: "nda", label: "NDA (Accord de confidentialité)" },
  { value: "subcontract", label: "Contrat de sous-traitance" },
  { value: "quote", label: "Devis" },
  { value: "invoice", label: "Facture" },
  { value: "support_contract", label: "Contrat d'accompagnement" },
  { value: "bpi_file", label: "Dossier BPI" },
] as const;

type DocumentType = typeof documentTypes[number]["value"];

// Base schema for all documents
const baseSchema = z.object({
  documentType: z.enum(["nda", "subcontract", "quote", "invoice", "support_contract", "bpi_file"]),
  recipientName: z.string().min(2, "Le nom est requis"),
  recipientEmail: z.string().email("Email invalide"),
  recipientCompany: z.string().optional(),
});

// NDA specific fields
const ndaSchema = baseSchema.extend({
  documentType: z.literal("nda"),
  recipientLegalForm: z.string().min(1, "Forme juridique requise"),
  recipientAddress: z.string().min(5, "Adresse requise"),
  recipientRepresentative: z.string().min(2, "Représentant requis"),
  recipientFunction: z.string().min(2, "Fonction requise"),
  projectDescription: z.string().min(10, "Finalité de l'accord requise"),
  nonSolicitationAmount: z.string().optional(),
});

// Quote/Invoice specific fields
const financialSchema = baseSchema.extend({
  documentType: z.enum(["quote", "invoice"]),
  description: z.string().min(10, "Description requise"),
  amount: z.string().min(1, "Montant requis"),
  paymentTerms: z.string().min(1, "Conditions de paiement requises"),
  validityDays: z.string().optional(),
});

// Contract specific fields
const contractSchema = baseSchema.extend({
  documentType: z.enum(["subcontract", "support_contract"]),
  serviceDescription: z.string().min(10, "Description des services requise"),
  startDate: z.string().min(1, "Date de début requise"),
  endDate: z.string().optional(),
  amount: z.string().min(1, "Montant requis"),
  paymentSchedule: z.string().min(1, "Échéancier requis"),
});

// BPI file specific fields
const bpiSchema = baseSchema.extend({
  documentType: z.literal("bpi_file"),
  projectName: z.string().min(2, "Nom du projet requis"),
  projectDescription: z.string().min(20, "Description détaillée requise"),
  fundingAmount: z.string().min(1, "Montant du financement requis"),
  projectDuration: z.string().min(1, "Durée du projet requise"),
  objectives: z.string().min(10, "Objectifs requis"),
});

// Generic form schema (union would be complex, so we'll validate per type)
const formSchema = z.object({
  documentType: z.enum(["nda", "subcontract", "quote", "invoice", "support_contract", "bpi_file"]),
  recipientName: z.string().min(2, "Le nom est requis"),
  recipientEmail: z.string().email("Email invalide"),
  recipientCompany: z.string().optional(),
  // NDA specific fields
  recipientLegalForm: z.string().optional(),
  recipientAddress: z.string().optional(),
  recipientRepresentative: z.string().optional(),
  recipientFunction: z.string().optional(),
  nonSolicitationAmount: z.string().optional(),
  // Shared optional fields based on document type
  projectDescription: z.string().optional(),
  confidentialityDuration: z.string().optional(),
  description: z.string().optional(),
  amount: z.string().optional(),
  paymentTerms: z.string().optional(),
  validityDays: z.string().optional(),
  serviceDescription: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  paymentSchedule: z.string().optional(),
  projectName: z.string().optional(),
  fundingAmount: z.string().optional(),
  projectDuration: z.string().optional(),
  objectives: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface DocumentGeneratorProps {
  onBack: () => void;
  onSuccess: () => void;
}

export function DocumentGenerator({ onBack, onSuccess }: DocumentGeneratorProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [selectedType, setSelectedType] = useState<DocumentType | null>(null);
  const { toast } = useToast();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      documentType: undefined,
      recipientName: "",
      recipientEmail: "",
      recipientCompany: "",
    },
  });

  const watchedType = form.watch("documentType");

  const handleDownloadPDF = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      toast({
        title: "Formulaire incomplet",
        description: "Veuillez remplir tous les champs obligatoires",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingPDF(true);
    try {
      const data = form.getValues();
      if (!data.documentType || !data.recipientName || !data.recipientEmail) {
        throw new Error("Données manquantes");
      }
      generatePDF({
        documentType: data.documentType,
        recipientName: data.recipientName,
        recipientEmail: data.recipientEmail,
        recipientCompany: data.recipientCompany,
        recipientLegalForm: data.recipientLegalForm,
        recipientAddress: data.recipientAddress,
        recipientRepresentative: data.recipientRepresentative,
        recipientFunction: data.recipientFunction,
        nonSolicitationAmount: data.nonSolicitationAmount,
        projectDescription: data.projectDescription,
        confidentialityDuration: data.confidentialityDuration,
        description: data.description,
        amount: data.amount,
        paymentTerms: data.paymentTerms,
        validityDays: data.validityDays,
        serviceDescription: data.serviceDescription,
        startDate: data.startDate,
        endDate: data.endDate,
        paymentSchedule: data.paymentSchedule,
        projectName: data.projectName,
        fundingAmount: data.fundingAmount,
        projectDuration: data.projectDuration,
        objectives: data.objectives,
      });
      toast({
        title: "PDF généré",
        description: "Le document a été téléchargé",
      });
    } catch (error: any) {
      console.error("Error generating PDF:", error);
      toast({
        title: "Erreur",
        description: "Impossible de générer le PDF",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      // Refresh session to ensure valid JWT
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError || !sessionData.session) {
        throw new Error("Session expirée. Veuillez vous reconnecter.");
      }

      const { error } = await supabase.functions.invoke("send-document", {
        body: data,
      });

      if (error) {
        // Handle specific JWT errors
        if (error.message?.includes("Invalid JWT") || error.message?.includes("401")) {
          throw new Error("Session expirée. Veuillez vous reconnecter.");
        }
        throw error;
      }

      toast({
        title: "Document envoyé",
        description: `Le document a été envoyé à ${data.recipientEmail}`,
      });

      form.reset();
      setSelectedType(null);
      onSuccess();
    } catch (error: any) {
      console.error("Error sending document:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible d'envoyer le document",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTypeSpecificFields = () => {
    switch (watchedType) {
      case "nda":
        return (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="recipientLegalForm"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Forme juridique *</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: SARL, SAS, Auto-entrepreneur..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="recipientAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adresse / Siège social *</FormLabel>
                    <FormControl>
                      <Input placeholder="123 rue de la Paix, 75001 Paris" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="recipientRepresentative"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Représentant (Nom) *</FormLabel>
                    <FormControl>
                      <Input placeholder="Nom du représentant légal" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="recipientFunction"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fonction du représentant *</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: Président, Gérant, CEO..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="projectDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Finalité de l'accord *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Ex: l'étude d'un partenariat, une démonstration technique, une mission de conseil IA..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="nonSolicitationAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Indemnité de non-sollicitation (€)</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="30000" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Montant forfaitaire en cas de violation (par défaut : 30 000 €)</p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        );

      case "quote":
      case "invoice":
        return (
          <>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description des prestations *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Détaillez les prestations..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Montant HT (€) *</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="1000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paymentTerms"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Conditions de paiement *</FormLabel>
                    <FormControl>
                      <Input placeholder="30 jours fin de mois" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            {watchedType === "quote" && (
              <FormField
                control={form.control}
                name="validityDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Validité du devis (jours)</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="30" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </>
        );

      case "subcontract":
      case "support_contract":
        return (
          <>
            <FormField
              control={form.control}
              name="serviceDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description des services *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Détaillez les services fournis..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date de début *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date de fin</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Montant HT (€) *</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="5000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paymentSchedule"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Échéancier de paiement *</FormLabel>
                    <FormControl>
                      <Input placeholder="50% à la signature, 50% à la livraison" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </>
        );

      case "bpi_file":
        return (
          <>
            <FormField
              control={form.control}
              name="projectName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nom du projet *</FormLabel>
                  <FormControl>
                    <Input placeholder="Projet Innovation IA" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="projectDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description détaillée du projet *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Décrivez votre projet en détail..."
                      className="min-h-[100px]"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="fundingAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Montant du financement (€) *</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="50000" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="projectDuration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Durée du projet *</FormLabel>
                    <FormControl>
                      <Input placeholder="12 mois" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="objectives"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Objectifs principaux *</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Listez les objectifs clés du projet..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Retour
        </Button>
        <h2 className="text-xl font-display font-bold">Générer un document</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Nouveau document
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Document Type Selection */}
              <FormField
                control={form.control}
                name="documentType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type de document *</FormLabel>
                    <Select
                      onValueChange={(value) => {
                        field.onChange(value);
                        setSelectedType(value as DocumentType);
                      }}
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionnez un type de document" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {documentTypes.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Recipient Information */}
              <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
                <h3 className="font-semibold">Destinataire</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="recipientName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom complet *</FormLabel>
                        <FormControl>
                          <Input placeholder="Jean Dupont" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="recipientEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email *</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="jean@entreprise.com"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="recipientCompany"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Entreprise</FormLabel>
                      <FormControl>
                        <Input placeholder="Nom de l'entreprise" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Type-specific fields */}
              {watchedType && (
                <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
                  <h3 className="font-semibold">
                    Détails du{" "}
                    {documentTypes.find((t) => t.value === watchedType)?.label}
                  </h3>
                  {renderTypeSpecificFields()}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  disabled={isGeneratingPDF || !watchedType}
                  onClick={handleDownloadPDF}
                >
                  {isGeneratingPDF ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Génération...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 mr-2" />
                      Télécharger PDF
                    </>
                  )}
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={isSubmitting || !watchedType}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Envoi...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Envoyer par email
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
