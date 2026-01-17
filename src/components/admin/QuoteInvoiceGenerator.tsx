import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Loader2, ArrowLeft, Send, FileText, Hash, AlertTriangle, Save, Receipt, Percent, Tag } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { LineItemsEditor, LineItem } from "./LineItemsEditor";
import { QuotePDFPreview } from "./QuotePDFPreview";
import { AidesEditor, AideItem } from "./AidesEditor";

type DocumentType = "quote" | "invoice" | "deposit_invoice";
type InvoiceMode = "global" | "deposit";
type DepositType = "percentage" | "amount";

// Payment terms options with their corresponding days
const PAYMENT_TERMS_OPTIONS = [
  { value: "immediate", label: "À réception", days: 0 },
  { value: "15_days", label: "15 jours", days: 15 },
  { value: "30_days", label: "30 jours", days: 30 },
  { value: "30_days_end_of_month", label: "30 jours fin de mois", days: 30, endOfMonth: true },
  { value: "45_days", label: "45 jours", days: 45 },
  { value: "45_days_end_of_month", label: "45 jours fin de mois", days: 45, endOfMonth: true },
  { value: "60_days", label: "60 jours", days: 60 },
  { value: "60_days_end_of_month", label: "60 jours fin de mois", days: 60, endOfMonth: true },
];

const formSchema = z.object({
  documentType: z.enum(["quote", "invoice", "deposit_invoice"]),
  clientId: z.string().min(1, "Sélectionnez un client"),
  projectId: z.string().optional(),
  recipientEmail: z.string().email("Email invalide").or(z.literal("")),
  vatRate: z.number().min(0).max(100),
  validityDays: z.number().min(1).optional(),
  invoiceDate: z.string().optional(),
  dueDate: z.string().optional(),
  paymentTerms: z.string().optional(),
  notes: z.string().optional(),
  sourceQuoteId: z.string().optional(),
  invoiceMode: z.enum(["global", "deposit"]).optional(),
  depositType: z.enum(["percentage", "amount"]).optional(),
  depositValue: z.number().min(0).optional(),
  // Discount fields
  discountEnabled: z.boolean().optional(),
  discountType: z.enum(["percentage", "amount"]).optional(),
  discountValue: z.number().min(0).optional(),
});

type FormData = z.infer<typeof formSchema>;

interface QuoteInvoiceGeneratorProps {
  onBack: () => void;
  onSuccess: () => void;
  initialType?: DocumentType;
  preselectedClientId?: string;
  sourceQuote?: {
    id: string;
    client_id: string;
    titre_affiche: string;
    numero_document: string | null;
    montant_ttc: number | null;
  };
  editingDocument?: {
    id: string;
    type_document: DocumentType;
    client_id: string;
    projet_id: string | null;
    titre_affiche: string;
    numero_document: string | null;
    montant_ht: number | null;
    montant_ttc: number | null;
    taux_tva: number | null;
    statut: string;
  };
}

const documentTypeLabels: Record<DocumentType, string> = {
  quote: "Devis",
  invoice: "Facture",
  deposit_invoice: "Facture d'acompte",
};

export function QuoteInvoiceGenerator({
  onBack,
  onSuccess,
  initialType = "quote",
  preselectedClientId,
  sourceQuote,
  editingDocument,
}: QuoteInvoiceGeneratorProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [aideItems, setAideItems] = useState<AideItem[]>([]);
  const [nextNumber, setNextNumber] = useState<string | null>(null);
  const [existingDeposits, setExistingDeposits] = useState<number>(0);
  const [sourceQuoteTotalTTC, setSourceQuoteTotalTTC] = useState<number>(0);
  const [isEditMode] = useState(!!editingDocument);
  const [isLoadingQuoteItems, setIsLoadingQuoteItems] = useState(false);
  const { toast } = useToast();

  // Get today's date in YYYY-MM-DD format
  const getTodayDate = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      documentType: editingDocument?.type_document || initialType,
      clientId: editingDocument?.client_id || sourceQuote?.client_id || preselectedClientId || "",
      projectId: editingDocument?.projet_id || "",
      recipientEmail: "",
      vatRate: editingDocument?.taux_tva || 20,
      validityDays: 30,
      invoiceDate: getTodayDate(),
      dueDate: "",
      paymentTerms: "30_days_end_of_month",
      notes: "",
      sourceQuoteId: sourceQuote?.id || "",
      invoiceMode: "global",
      depositType: "percentage",
      depositValue: 30,
      discountEnabled: false,
      discountType: "percentage",
      discountValue: 0,
    },
  });

  const watchedType = form.watch("documentType");
  const watchedClientId = form.watch("clientId");
  const watchedSourceQuoteId = form.watch("sourceQuoteId");
  const watchedInvoiceMode = form.watch("invoiceMode");
  const watchedDepositType = form.watch("depositType");
  const watchedDepositValue = form.watch("depositValue");
  const watchedInvoiceDate = form.watch("invoiceDate");
  const watchedPaymentTerms = form.watch("paymentTerms");
  const watchedDiscountEnabled = form.watch("discountEnabled");
  const watchedDiscountType = form.watch("discountType");
  const watchedDiscountValue = form.watch("discountValue");

  // Fetch clients
  const { data: clients = [] } = useQuery({
    queryKey: ["clients-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, nom_entreprise, email_contact")
        .order("nom_entreprise");
      if (error) throw error;
      return data;
    },
  });

  // Fetch projects for selected client
  const { data: projects = [] } = useQuery({
    queryKey: ["projects-for-client", watchedClientId],
    queryFn: async () => {
      if (!watchedClientId) return [];
      const { data, error } = await supabase
        .from("projets")
        .select("id, nom_projet")
        .eq("client_id", watchedClientId)
        .order("nom_projet");
      if (error) throw error;
      return data;
    },
    enabled: !!watchedClientId,
  });

  // Fetch active etapes for client
  const { data: clientEtapes = [] } = useQuery({
    queryKey: ["client-etapes", watchedClientId],
    queryFn: async () => {
      if (!watchedClientId) return [];
      const { data, error } = await supabase
        .from("etapes_client")
        .select(`
          id,
          etape_id,
          active,
          etapes_accompagnement(id, code, libelle, description, ordre)
        `)
        .eq("client_id", watchedClientId)
        .eq("active", true)
        .order("etapes_accompagnement(ordre)");
      if (error) throw error;
      return data;
    },
    enabled: !!watchedClientId && watchedType === "quote",
  });

  // Fetch existing quotes for invoice creation (with paid info)
  const { data: clientQuotes = [] } = useQuery({
    queryKey: ["client-quotes-with-deposits", watchedClientId],
    queryFn: async () => {
      if (!watchedClientId) return [];
      const { data, error } = await supabase
        .from("documents")
        .select("id, titre_affiche, numero_document, montant_ttc, montant_ht, taux_tva")
        .eq("client_id", watchedClientId)
        .eq("type_document", "quote")
        .in("statut", ["valide", "signe"])
        .order("created_at", { ascending: false });
      if (error) throw error;
      
      // Get deposits for each quote
      const quotesWithDeposits = await Promise.all(
        (data || []).map(async (quote) => {
          const { data: depositTotal } = await supabase.rpc("get_deposit_total_for_quote", { quote_id: quote.id });
          const paidAmount = depositTotal || 0;
          const paidPercent = quote.montant_ttc ? Math.round((paidAmount / quote.montant_ttc) * 100) : 0;
          return { ...quote, paidAmount, paidPercent };
        })
      );
      
      return quotesWithDeposits;
    },
    enabled: !!watchedClientId && (watchedType === "invoice" || watchedType === "deposit_invoice"),
  });

  // Load line items from source quote when selected
  useEffect(() => {
    const loadQuoteLineItems = async () => {
      if (!watchedSourceQuoteId || isEditMode) return;
      
      setIsLoadingQuoteItems(true);
      try {
        // Fetch quote details
        const selectedQuote = clientQuotes.find(q => q.id === watchedSourceQuoteId);
        if (selectedQuote) {
          setSourceQuoteTotalTTC(selectedQuote.montant_ttc || 0);
          if (selectedQuote.taux_tva) {
            form.setValue("vatRate", selectedQuote.taux_tva);
          }
        }
        
        // Fetch line items from the quote
        const { data: quoteLines, error } = await supabase
          .from("lignes_documents")
          .select("*")
          .eq("document_id", watchedSourceQuoteId)
          .order("ordre");
        
        if (!error && quoteLines && quoteLines.length > 0) {
          const mappedLines: LineItem[] = quoteLines.map((line) => ({
            id: `quote-line-${line.id}`,
            etapeId: line.etape_accompagnement_id || undefined,
            description: line.description,
            quantity: line.quantite || 1,
            unit: (line.unite as LineItem["unit"]) || "forfait",
            unitPrice: line.prix_unitaire,
            selected: true,
          }));
          setLineItems(mappedLines);
        }
      } catch (error) {
        console.error("Error loading quote items:", error);
      } finally {
        setIsLoadingQuoteItems(false);
      }
    };
    
    loadQuoteLineItems();
  }, [watchedSourceQuoteId, isEditMode, clientQuotes]);

  // Load existing line items when editing a document
  useEffect(() => {
    if (editingDocument?.id && lineItems.length === 0) {
      const loadExistingLines = async () => {
        const { data: existingLines, error } = await supabase
          .from("lignes_documents")
          .select("*")
          .eq("document_id", editingDocument.id)
          .order("ordre");
        
        if (!error && existingLines && existingLines.length > 0) {
          const mappedLines: LineItem[] = existingLines.map((line, index) => ({
            id: line.id,
            etapeId: line.etape_accompagnement_id || undefined,
            description: line.description,
            quantity: line.quantite || 1,
            unit: (line.unite as LineItem["unit"]) || "forfait",
            unitPrice: line.prix_unitaire,
            selected: true,
          }));
          setLineItems(mappedLines);
        }
      };
      loadExistingLines();
    }
  }, [editingDocument?.id]);

  // Initialize line items from client etapes (only for new quotes, not editing)
  useEffect(() => {
    if (!isEditMode && clientEtapes.length > 0 && watchedType === "quote" && lineItems.length === 0) {
      const etapeItems: LineItem[] = clientEtapes
        .filter((ec) => ec.etapes_accompagnement)
        .map((ec) => ({
          id: `etape-${ec.etape_id}`,
          etapeId: ec.etape_id,
          etapeLibelle: ec.etapes_accompagnement?.libelle || "",
          description: ec.etapes_accompagnement?.description || "",
          quantity: 1,
          unit: "forfait" as const,
          unitPrice: 0,
          selected: true,
        }));
      setLineItems(etapeItems);
    }
  }, [clientEtapes, watchedType, isEditMode]);

  // Fetch next document number preview (or use existing number in edit mode)
  useEffect(() => {
    if (isEditMode && editingDocument?.numero_document) {
      setNextNumber(editingDocument.numero_document);
    } else if (watchedType) {
      supabase.rpc("preview_next_document_number", { doc_type: watchedType })
        .then(({ data }) => setNextNumber(data || null));
    }
  }, [watchedType, isEditMode, editingDocument?.numero_document]);

  // Fetch existing deposits when creating invoice from quote
  useEffect(() => {
    const sourceId = form.getValues("sourceQuoteId");
    if (watchedType === "invoice" && sourceId) {
      supabase.rpc("get_deposit_total_for_quote", { quote_id: sourceId })
        .then(({ data }) => setExistingDeposits(data || 0));
    } else {
      setExistingDeposits(0);
    }
  }, [watchedType, form.watch("sourceQuoteId")]);

  // Update recipient email when client changes
  useEffect(() => {
    const client = clients.find((c) => c.id === watchedClientId);
    if (client?.email_contact) {
      form.setValue("recipientEmail", client.email_contact);
    }
  }, [watchedClientId, clients]);

  // Auto-calculate due date based on invoice date and payment terms
  useEffect(() => {
    if (watchedType !== "quote" && watchedInvoiceDate && watchedPaymentTerms) {
      const paymentOption = PAYMENT_TERMS_OPTIONS.find(opt => opt.value === watchedPaymentTerms);
      if (paymentOption) {
        const invoiceDate = new Date(watchedInvoiceDate);
        let dueDate = new Date(invoiceDate);
        
        // Add the days
        dueDate.setDate(dueDate.getDate() + paymentOption.days);
        
        // If end of month, set to last day of that month
        if (paymentOption.endOfMonth) {
          dueDate = new Date(dueDate.getFullYear(), dueDate.getMonth() + 1, 0);
        }
        
        // Format as YYYY-MM-DD
        const formattedDate = dueDate.toISOString().split('T')[0];
        form.setValue("dueDate", formattedDate);
      }
    }
  }, [watchedInvoiceDate, watchedPaymentTerms, watchedType]);

  // Calculate totals based on invoice mode and discounts
  const totals = useMemo(() => {
    const selectedItems = lineItems.filter((item) => item.selected);
    const subtotalHT = selectedItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    
    // Calculate discount
    let discountAmount = 0;
    if (watchedDiscountEnabled && watchedDiscountValue && watchedDiscountValue > 0) {
      if (watchedDiscountType === "percentage") {
        discountAmount = subtotalHT * (watchedDiscountValue / 100);
      } else {
        discountAmount = Math.min(watchedDiscountValue, subtotalHT); // Don't exceed subtotal
      }
    }
    
    const subtotalAfterDiscount = subtotalHT - discountAmount;
    const vatRate = form.getValues("vatRate") || 20;
    const vatAmount = subtotalAfterDiscount * (vatRate / 100);
    const totalTTC = subtotalAfterDiscount + vatAmount;
    
    // For deposit invoices, calculate deposit amount
    let depositAmount = 0;
    let depositHT = 0;
    let depositTVA = 0;
    if (watchedInvoiceMode === "deposit" && watchedSourceQuoteId) {
      if (watchedDepositType === "percentage") {
        depositAmount = (sourceQuoteTotalTTC * (watchedDepositValue || 0)) / 100;
        depositHT = depositAmount / (1 + vatRate / 100);
        depositTVA = depositAmount - depositHT;
      } else {
        depositAmount = watchedDepositValue || 0;
        depositHT = depositAmount / (1 + vatRate / 100);
        depositTVA = depositAmount - depositHT;
      }
    }
    
    const remainingToPay = totalTTC - existingDeposits;
    const remainingAfterDeposit = totalTTC - existingDeposits - depositAmount;

    return { 
      subtotalHT, 
      discountAmount,
      subtotalAfterDiscount,
      vatAmount, 
      totalTTC, 
      remainingToPay,
      depositAmount,
      depositHT,
      depositTVA,
      remainingAfterDeposit,
    };
  }, [lineItems, form.watch("vatRate"), existingDeposits, watchedInvoiceMode, watchedDepositType, watchedDepositValue, sourceQuoteTotalTTC, watchedSourceQuoteId, watchedDiscountEnabled, watchedDiscountType, watchedDiscountValue]);

  const formatPrice = (value: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
    }).format(value);
  };

  const onSubmit = async (data: FormData, shouldSend: boolean = false) => {
    // Validate email is required for sending
    if (shouldSend && !data.recipientEmail) {
      toast({
        title: "Email requis",
        description: "L'email du destinataire est requis pour envoyer le document",
        variant: "destructive",
      });
      return;
    }

    if (lineItems.filter((i) => i.selected).length === 0) {
      toast({
        title: "Erreur",
        description: "Ajoutez au moins une prestation",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Get client details for sending
      const client = clients.find((c) => c.id === data.clientId);
      
      // Determine actual document type based on invoice mode
      let actualDocType: "quote" | "invoice" | "deposit_invoice" = data.documentType;
      if (data.documentType === "invoice" && data.invoiceMode === "deposit" && data.sourceQuoteId) {
        actualDocType = "deposit_invoice";
      }
      
      let docId: string;
      let docNumber: string;

      if (isEditMode && editingDocument) {
        // UPDATE existing document
        docNumber = editingDocument.numero_document || "";
        docId = editingDocument.id;
        
        const { error: updateError } = await supabase
          .from("documents")
          .update({
            client_id: data.clientId,
            projet_id: data.projectId || null,
            montant_ht: Math.round(totals.subtotalHT * 100) / 100,
            montant_tva: Math.round(totals.vatAmount * 100) / 100,
            montant_ttc: Math.round(totals.totalTTC * 100) / 100,
            taux_tva: data.vatRate,
            validite_jours: data.documentType === "quote" ? data.validityDays : null,
            date_echeance: data.documentType !== "quote" && data.dueDate ? data.dueDate : null,
            conditions_paiement: PAYMENT_TERMS_OPTIONS.find(opt => opt.value === data.paymentTerms)?.label || data.paymentTerms,
            notes: data.notes,
            statut: shouldSend ? "valide" : (editingDocument.statut as "brouillon" | "valide" | "signe" | "archive"),
            visible_client: shouldSend || editingDocument.statut !== "brouillon",
            // Discount fields
            remise_type: data.discountEnabled ? data.discountType : null,
            remise_valeur: data.discountEnabled && data.discountValue ? data.discountValue : 0,
            montant_remise: data.discountEnabled ? Math.round(totals.discountAmount * 100) / 100 : 0,
          })
          .eq("id", editingDocument.id);

        if (updateError) throw updateError;

        // Delete existing line items and re-insert
        await supabase
          .from("lignes_documents")
          .delete()
          .eq("document_id", editingDocument.id);

      } else {
        // CREATE new document
        const { data: newDocNumber, error: numError } = await supabase.rpc(
          "get_next_document_number",
          { doc_type: actualDocType }
        );
        if (numError) throw numError;
        docNumber = newDocNumber;

        // For deposit invoices, use deposit amounts
        const isDepositInvoice = actualDocType === "deposit_invoice";
        const finalHT = isDepositInvoice ? Math.round(totals.depositHT * 100) / 100 : Math.round(totals.subtotalHT * 100) / 100;
        const finalTVA = isDepositInvoice ? Math.round(totals.depositTVA * 100) / 100 : Math.round(totals.vatAmount * 100) / 100;
        const finalTTC = isDepositInvoice ? Math.round(totals.depositAmount * 100) / 100 : Math.round(totals.totalTTC * 100) / 100;
        
        const { data: newDoc, error: docError } = await supabase
          .from("documents")
          .insert({
            client_id: data.clientId,
            projet_id: data.projectId || null,
            titre_affiche: `${documentTypeLabels[actualDocType]} ${newDocNumber}`,
            categorie: actualDocType === "quote" ? "Devis" : "Facture",
            type_document: actualDocType,
            numero_document: newDocNumber,
            document_parent_id: data.sourceQuoteId || null,
            montant_ht: finalHT,
            montant_tva: finalTVA,
            montant_ttc: finalTTC,
            taux_tva: data.vatRate,
            pourcentage_acompte: isDepositInvoice && data.depositType === "percentage" ? data.depositValue : null,
            montant_acompte: isDepositInvoice ? totals.depositAmount : null,
            validite_jours: actualDocType === "quote" ? data.validityDays : null,
            date_echeance: actualDocType !== "quote" && data.dueDate ? data.dueDate : null,
            conditions_paiement: PAYMENT_TERMS_OPTIONS.find(opt => opt.value === data.paymentTerms)?.label || data.paymentTerms,
            notes: data.notes,
            statut: shouldSend ? "valide" : "brouillon",
            visible_client: shouldSend,
            cree_par: "admin",
            // Discount fields
            remise_type: data.discountEnabled ? data.discountType : null,
            remise_valeur: data.discountEnabled && data.discountValue ? data.discountValue : 0,
            montant_remise: data.discountEnabled ? Math.round(totals.discountAmount * 100) / 100 : 0,
          })
          .select()
          .single();

        if (docError) throw docError;
        docId = newDoc.id;
      }

      // Insert line items
      const selectedItems = lineItems.filter((item) => item.selected);
      if (selectedItems.length > 0) {
        const { error: linesError } = await supabase.from("lignes_documents").insert(
          selectedItems.map((item, index) => ({
            document_id: docId,
            etape_accompagnement_id: item.etapeId || null,
            description: item.description,
            quantite: item.quantity,
            unite: item.unit,
            prix_unitaire: item.unitPrice,
            ordre: index,
          }))
        );
        if (linesError) throw linesError;
      }

      // If shouldSend, call the send-document edge function
      if (shouldSend && client) {
        // Format line items for the PDF generator
        const formattedLineItems = selectedItems.map(item => ({
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
        }));

        const isDepositInvoice = actualDocType === "deposit_invoice";
        const sourceQuote = watchedSourceQuoteId ? clientQuotes.find(q => q.id === watchedSourceQuoteId) : null;

        const { error: sendError } = await supabase.functions.invoke("send-document", {
          body: {
            documentType: actualDocType,
            recipientName: client.nom_entreprise,
            recipientEmail: data.recipientEmail,
            recipientCompany: client.nom_entreprise,
            amount: totals.totalTTC.toFixed(2),
            description: selectedItems.map(item => item.description).join(", "),
            paymentTerms: PAYMENT_TERMS_OPTIONS.find(opt => opt.value === data.paymentTerms)?.label || data.paymentTerms || "30 jours fin de mois",
            validityDays: String(data.validityDays || 30),
            lineItems: formattedLineItems,
            documentNumber: docNumber,
            subtotalHT: totals.subtotalHT.toFixed(2),
            vatAmount: totals.vatAmount.toFixed(2),
            vatRate: String(data.vatRate),
            // Deposit invoice specific fields
            ...(isDepositInvoice && {
              depositHT: totals.depositHT.toFixed(2),
              depositTVA: totals.depositTVA.toFixed(2),
              depositTTC: totals.depositAmount.toFixed(2),
              depositPercentage: data.depositType === "percentage" ? String(data.depositValue) : undefined,
              sourceQuoteNumber: sourceQuote?.numero_document || undefined,
            }),
            // Discount fields
            ...(data.discountEnabled && totals.discountAmount > 0 && {
              discountType: data.discountType,
              discountValue: String(data.discountValue),
              discountAmount: totals.discountAmount.toFixed(2),
              subtotalAfterDiscount: totals.subtotalAfterDiscount.toFixed(2),
            }),
          },
        });

        if (sendError) {
          console.error("Error sending document:", sendError);
          toast({
            title: "Document créé mais non envoyé",
            description: `${documentTypeLabels[data.documentType]} créé mais erreur lors de l'envoi: ${sendError.message}`,
            variant: "destructive",
          });
        } else {
          toast({
            title: "Document créé et envoyé",
            description: `${documentTypeLabels[data.documentType]} ${docNumber} envoyé à ${data.recipientEmail}`,
          });
        }
      } else {
        toast({
          title: "Document créé",
          description: `${documentTypeLabels[data.documentType]} ${docNumber} créé avec succès (brouillon)`,
        });
      }

      onSuccess();
    } catch (error: any) {
      console.error("Error creating document:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer le document",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitDraft = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      const errors = form.formState.errors;
      const errorMessages = Object.entries(errors)
        .map(([key, error]) => `${key}: ${error?.message}`)
        .join(", ");
      toast({
        title: "Formulaire incomplet",
        description: errorMessages || "Veuillez corriger les erreurs du formulaire",
        variant: "destructive",
      });
      return;
    }
    const data = form.getValues();
    await onSubmit(data, false);
  };

  const handleSubmitAndSend = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      const errors = form.formState.errors;
      const errorMessages = Object.entries(errors)
        .map(([key, error]) => `${key}: ${error?.message}`)
        .join(", ");
      toast({
        title: "Formulaire incomplet",
        description: errorMessages || "Veuillez corriger les erreurs du formulaire",
        variant: "destructive",
      });
      return;
    }
    const data = form.getValues();
    await onSubmit(data, true);
  };

  const selectedClient = clients.find((c) => c.id === watchedClientId);

  return (
    <div className="grid lg:grid-cols-2 gap-6 max-w-7xl mx-auto">
      <Card>
      <CardHeader className="flex flex-row items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            {isEditMode ? `Modifier ${documentTypeLabels[watchedType]}` : `Nouveau ${documentTypeLabels[watchedType]}`}
          </CardTitle>
          {nextNumber && (
            <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
              <Hash className="w-4 h-4" />
              <span className="font-mono">{nextNumber}</span>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent>
        <Form {...form}>
          <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
            {/* Document Type Selection */}
            <FormField
              control={form.control}
              name="documentType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type de document *</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(val: DocumentType) => {
                      field.onChange(val);
                      setLineItems([]);
                    }}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="quote">Devis</SelectItem>
                      <SelectItem value="invoice">Facture</SelectItem>
                      {sourceQuote && (
                        <SelectItem value="deposit_invoice">Facture d'acompte</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </FormItem>
              )}
            />

            {/* Client Selection */}
            <div className="grid md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client *</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        field.onChange(val);
                        form.setValue("projectId", "");
                        form.setValue("sourceQuoteId", "");
                        setLineItems([]);
                      }}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un client" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {clients.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.nom_entreprise}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Projet (optionnel)</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!watchedClientId}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner un projet" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            {project.nom_projet}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>

            {/* Source Quote (for invoice) */}
            {watchedType === "invoice" && clientQuotes.length > 0 && (
              <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                <FormField
                  control={form.control}
                  name="sourceQuoteId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Depuis un devis (optionnel)</FormLabel>
                      <Select 
                        value={field.value || "none"} 
                        onValueChange={(val) => {
                          field.onChange(val === "none" ? "" : val);
                          if (val === "none") {
                            setLineItems([]);
                            setSourceQuoteTotalTTC(0);
                          }
                        }}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Créer depuis un devis existant" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">Création manuelle</SelectItem>
                          {clientQuotes.map((quote) => (
                            <SelectItem key={quote.id} value={quote.id}>
                              <div className="flex items-center gap-2">
                                <span>{quote.numero_document || quote.titre_affiche}</span>
                                <span className="text-muted-foreground">-</span>
                                <span>{formatPrice(quote.montant_ttc || 0)}</span>
                                {quote.paidPercent > 0 && (
                                  <Badge variant="outline" className="ml-2 text-xs">
                                    {quote.paidPercent}% payé
                                  </Badge>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {isLoadingQuoteItems && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Chargement des lignes du devis...
                        </div>
                      )}
                    </FormItem>
                  )}
                />

                {/* Invoice Mode Selection (only if source quote selected) */}
                {watchedSourceQuoteId && (
                  <>
                    <FormField
                      control={form.control}
                      name="invoiceMode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Type de facturation</FormLabel>
                          <Select 
                            value={field.value || "global"} 
                            onValueChange={(val) => field.onChange(val as InvoiceMode)}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="global">
                                <div className="flex items-center gap-2">
                                  <Receipt className="w-4 h-4" />
                                  Facture globale (solde)
                                </div>
                              </SelectItem>
                              <SelectItem value="deposit">
                                <div className="flex items-center gap-2">
                                  <Percent className="w-4 h-4" />
                                  Facture d'acompte
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />

                    {/* Deposit Options */}
                    {watchedInvoiceMode === "deposit" && (
                      <div className="grid md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="depositType"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Type d'acompte</FormLabel>
                              <Select 
                                value={field.value || "percentage"} 
                                onValueChange={(val) => field.onChange(val as DepositType)}
                              >
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="percentage">Pourcentage (%)</SelectItem>
                                  <SelectItem value="amount">Montant fixe (€)</SelectItem>
                                </SelectContent>
                              </Select>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="depositValue"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {watchedDepositType === "percentage" ? "Pourcentage" : "Montant"} de l'acompte
                              </FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input
                                    type="number"
                                    min={0}
                                    max={watchedDepositType === "percentage" ? 100 : undefined}
                                    value={field.value || ""}
                                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                    className="pr-8"
                                  />
                                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                    {watchedDepositType === "percentage" ? "%" : "€"}
                                  </span>
                                </div>
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>
                    )}

                    {/* Quote Summary Info */}
                    <div className="bg-background rounded-lg p-3 space-y-2 border">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Total devis TTC</span>
                        <span className="font-medium">{formatPrice(sourceQuoteTotalTTC)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Déjà payé</span>
                        <span className="font-medium text-green-600">{formatPrice(existingDeposits)}</span>
                      </div>
                      {existingDeposits > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">% payé</span>
                          <Badge variant="secondary">
                            {Math.round((existingDeposits / sourceQuoteTotalTTC) * 100)}%
                          </Badge>
                        </div>
                      )}
                      {watchedInvoiceMode === "deposit" && totals.depositAmount > 0 && (
                        <>
                          <div className="border-t pt-2 mt-2">
                            <div className="flex justify-between text-sm font-medium">
                              <span>Acompte à facturer</span>
                              <span className="text-primary">{formatPrice(totals.depositAmount)}</span>
                            </div>
                          </div>
                        </>
                      )}
                      <div className="border-t pt-2 mt-2">
                        <div className="flex justify-between text-sm font-medium">
                          <span>Reste à payer après cette facture</span>
                          <span className={totals.remainingAfterDeposit <= 0 ? "text-green-600" : ""}>
                            {formatPrice(watchedInvoiceMode === "deposit" ? totals.remainingAfterDeposit : totals.remainingToPay)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Existing Deposits Warning (for manual creation) */}
            {existingDeposits > 0 && watchedType === "invoice" && !watchedSourceQuoteId && (
              <div className="flex items-center gap-3 p-4 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
                <div>
                  <div className="font-medium text-orange-800 dark:text-orange-200">
                    Acomptes déjà facturés
                  </div>
                  <div className="text-sm text-orange-600 dark:text-orange-300">
                    {formatPrice(existingDeposits)} d'acomptes seront déduits du total
                  </div>
                </div>
              </div>
            )}

            {/* Recipient Email */}
            <FormField
              control={form.control}
              name="recipientEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email du destinataire *</FormLabel>
                  <FormControl>
                    <Input {...field} type="email" placeholder="email@entreprise.com" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Line Items */}
            {watchedClientId && (
              <LineItemsEditor
                items={lineItems}
                onChange={setLineItems}
              />
            )}

            {/* Aides Section - Only for quotes */}
            {watchedClientId && watchedType === "quote" && (
              <AidesEditor
                items={aideItems}
                onChange={setAideItems}
                totalHT={totals.subtotalHT}
                etapes={clientEtapes
                  .filter((ec) => ec.etapes_accompagnement)
                  .map((ec) => ({
                    id: ec.etape_id,
                    code: (ec.etapes_accompagnement as any)?.code || "",
                    libelle: ec.etapes_accompagnement?.libelle || "",
                    description: ec.etapes_accompagnement?.description,
                  }))}
                lineItems={lineItems.map(item => ({
                  id: item.id,
                  description: item.description,
                  quantity: item.quantity,
                  unit: item.unit,
                  unitPrice: item.unitPrice,
                  etapeId: item.etapeId,
                }))}
              />
            )}

            {/* Discount Section */}
            {watchedClientId && (
              <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-primary" />
                    <span className="font-medium">Remise client</span>
                  </div>
                  <FormField
                    control={form.control}
                    name="discountEnabled"
                    render={({ field }) => (
                      <FormItem className="flex items-center gap-2 space-y-0">
                        <FormLabel className="text-sm text-muted-foreground">
                          Appliquer une remise
                        </FormLabel>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                {watchedDiscountEnabled && (
                  <div className="grid md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="discountType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Type de remise</FormLabel>
                          <Select 
                            value={field.value || "percentage"} 
                            onValueChange={(val) => field.onChange(val as "percentage" | "amount")}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="percentage">Pourcentage (%)</SelectItem>
                              <SelectItem value="amount">Montant fixe (€)</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="discountValue"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {watchedDiscountType === "percentage" ? "Pourcentage" : "Montant"} de la remise
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input
                                type="number"
                                min={0}
                                max={watchedDiscountType === "percentage" ? 100 : totals.subtotalHT}
                                step={watchedDiscountType === "percentage" ? 1 : 0.01}
                                value={field.value || ""}
                                onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                className="pr-8"
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                {watchedDiscountType === "percentage" ? "%" : "€"}
                              </span>
                            </div>
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                )}

                {watchedDiscountEnabled && totals.discountAmount > 0 && (
                  <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
                    <span className="text-sm font-medium text-green-800 dark:text-green-200">
                      Remise appliquée
                      {watchedDiscountType === "percentage" && ` (${watchedDiscountValue}%)`}
                    </span>
                    <span className="text-sm font-bold text-green-600 dark:text-green-400">
                      -{formatPrice(totals.discountAmount)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Financial Details */}
            <div className="grid md:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="vatRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Taux de TVA (%)</FormLabel>
                    <Select
                      value={String(field.value)}
                      onValueChange={(val) => field.onChange(parseFloat(val))}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="0">0% (Exonéré)</SelectItem>
                        <SelectItem value="5.5">5.5%</SelectItem>
                        <SelectItem value="10">10%</SelectItem>
                        <SelectItem value="20">20%</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              {watchedType === "quote" && (
                <FormField
                  control={form.control}
                  name="validityDays"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Validité (jours)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          {...field}
                          onChange={(e) => field.onChange(parseInt(e.target.value) || 30)}
                          min={1}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              )}

              {watchedType !== "quote" && (
                <FormField
                  control={form.control}
                  name="invoiceDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date de facturation</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="paymentTerms"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Conditions de paiement</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Sélectionner les conditions" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PAYMENT_TERMS_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              {watchedType !== "quote" && (
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date d'échéance (calculée automatiquement)</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} readOnly className="bg-muted cursor-not-allowed" />
                      </FormControl>
                    </FormItem>
                  )}
                />
              )}
            </div>

            {/* Totals Summary */}
            {lineItems.filter((i) => i.selected).length > 0 && (
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Sous-total HT</span>
                  <span>{formatPrice(totals.subtotalHT)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <>
                    <div className="flex justify-between text-sm text-green-600">
                      <span>
                        Remise
                        {watchedDiscountType === "percentage" && ` (${watchedDiscountValue}%)`}
                      </span>
                      <span>-{formatPrice(totals.discountAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-medium border-t pt-1">
                      <span>Sous-total après remise</span>
                      <span>{formatPrice(totals.subtotalAfterDiscount)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-sm">
                  <span>TVA ({form.getValues("vatRate")}%)</span>
                  <span>{formatPrice(totals.vatAmount)}</span>
                </div>
                <div className="flex justify-between text-base font-bold border-t pt-2">
                  <span>Total TTC</span>
                  <span className="text-primary">{formatPrice(totals.totalTTC)}</span>
                </div>
                {existingDeposits > 0 && (
                  <>
                    <div className="flex justify-between text-sm text-orange-600">
                      <span>Acomptes versés</span>
                      <span>-{formatPrice(existingDeposits)}</span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-green-600">
                      <span>Reste à payer</span>
                      <span>{formatPrice(totals.remainingToPay)}</span>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Notes */}
            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (optionnel)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Informations complémentaires..."
                      rows={3}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={onBack}>
                Annuler
              </Button>
              <Button 
                type="button" 
                variant="secondary"
                disabled={isSubmitting}
                onClick={handleSubmitDraft}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                {isEditMode ? "Enregistrer" : "Enregistrer brouillon"}
              </Button>
              <Button 
                type="button" 
                disabled={isSubmitting}
                onClick={handleSubmitAndSend}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Envoi...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    {isEditMode ? "Modifier et envoyer" : "Créer et envoyer"}
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>

      {/* PDF Preview Panel */}
      <div className="hidden lg:block sticky top-4 h-fit">
        <QuotePDFPreview
          documentType={watchedType}
          recipientName={selectedClient?.nom_entreprise || ""}
          recipientEmail={form.watch("recipientEmail") || ""}
          recipientCompany={selectedClient?.nom_entreprise}
          documentNumber={nextNumber || undefined}
          lineItems={lineItems.map(item => ({
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            selected: item.selected,
          }))}
          subtotalHT={totals.subtotalHT}
          vatRate={form.watch("vatRate") || 20}
          vatAmount={totals.vatAmount}
          totalTTC={totals.totalTTC}
          validityDays={form.watch("validityDays")}
          paymentTerms={PAYMENT_TERMS_OPTIONS.find(opt => opt.value === form.watch("paymentTerms"))?.label || form.watch("paymentTerms")}
          notes={form.watch("notes")}
          depositHT={watchedInvoiceMode === "deposit" ? totals.depositHT : undefined}
          depositTVA={watchedInvoiceMode === "deposit" ? totals.depositTVA : undefined}
          depositTTC={watchedInvoiceMode === "deposit" ? totals.depositAmount : undefined}
          depositPercentage={watchedInvoiceMode === "deposit" && watchedDepositType === "percentage" ? watchedDepositValue : undefined}
          sourceQuoteNumber={watchedSourceQuoteId ? clientQuotes.find(q => q.id === watchedSourceQuoteId)?.numero_document || undefined : undefined}
          aides={watchedType === "quote" ? aideItems.map(item => ({
            id: item.id,
            aideId: item.aideId,
            aideNom: item.aideNom,
            montant: item.montant,
            verseeA: item.verseeA,
            etapeIds: item.etapeIds,
            etapeLabels: item.etapeLabels,
          })) : undefined}
          lineItemsWithEtapes={watchedType === "quote" ? lineItems.map(item => ({
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            selected: item.selected,
            etapeId: item.etapeId,
            etapeLibelle: item.etapeLibelle,
          })) : undefined}
          discountType={watchedDiscountEnabled ? watchedDiscountType : undefined}
          discountValue={watchedDiscountEnabled ? watchedDiscountValue : undefined}
          discountAmount={watchedDiscountEnabled ? totals.discountAmount : undefined}
          subtotalAfterDiscount={watchedDiscountEnabled ? totals.subtotalAfterDiscount : undefined}
        />
      </div>
    </div>
  );
}
