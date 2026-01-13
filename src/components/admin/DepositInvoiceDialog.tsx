import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileText, Calculator } from "lucide-react";

interface Quote {
  id: string;
  numero_document: string | null;
  titre_affiche: string;
  montant_ttc: number | null;
  client_id: string;
  clients?: {
    nom_entreprise: string;
  };
}

interface DepositInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quote: Quote | null;
  onSuccess: () => void;
}

const formSchema = z.object({
  depositType: z.enum(["percentage", "amount"]),
  depositValue: z.number().min(0.01, "Le montant doit être supérieur à 0"),
  dueDate: z.string().min(1, "La date d'échéance est requise"),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

export function DepositInvoiceDialog({
  open,
  onOpenChange,
  quote,
  onSuccess,
}: DepositInvoiceDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nextNumber, setNextNumber] = useState<string | null>(null);
  const [existingDeposits, setExistingDeposits] = useState<number>(0);
  const { toast } = useToast();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      depositType: "percentage",
      depositValue: 30,
      dueDate: "",
      notes: "",
    },
  });

  const depositType = form.watch("depositType");
  const depositValue = form.watch("depositValue");

  // Calculate the deposit amount
  const calculateDepositAmount = () => {
    if (!quote?.montant_ttc) return 0;
    if (depositType === "percentage") {
      return (quote.montant_ttc * depositValue) / 100;
    }
    return depositValue;
  };

  const depositAmount = calculateDepositAmount();
  const remainingAmount = quote?.montant_ttc
    ? quote.montant_ttc - existingDeposits - depositAmount
    : 0;

  // Fetch next number preview and existing deposits
  useEffect(() => {
    if (open && quote) {
      // Get next number preview
      supabase.rpc("preview_next_document_number", { doc_type: "deposit_invoice" })
        .then(({ data }) => {
          setNextNumber(data || null);
        });

      // Get existing deposits for this quote
      supabase.rpc("get_deposit_total_for_quote", { quote_id: quote.id })
        .then(({ data }) => {
          setExistingDeposits(data || 0);
        });

      // Set default due date to 15 days from now
      const defaultDueDate = new Date();
      defaultDueDate.setDate(defaultDueDate.getDate() + 15);
      form.setValue("dueDate", defaultDueDate.toISOString().split("T")[0]);
    }
  }, [open, quote]);

  const formatPrice = (value: number) => {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "EUR",
    }).format(value);
  };

  const onSubmit = async (data: FormData) => {
    if (!quote) return;

    setIsSubmitting(true);
    try {
      // Get the actual document number
      const { data: docNumber, error: numError } = await supabase.rpc(
        "get_next_document_number",
        { doc_type: "deposit_invoice" }
      );

      if (numError) throw numError;

      // Calculate amounts
      const montantTTC = depositAmount;
      const tauxTVA = 20;
      const montantHT = montantTTC / (1 + tauxTVA / 100);
      const montantTVA = montantTTC - montantHT;

      // Create the deposit invoice document
      const { error: docError } = await supabase.from("documents").insert({
        client_id: quote.client_id,
        titre_affiche: `Facture d'acompte - ${quote.titre_affiche}`,
        categorie: "Facture",
        type_document: "deposit_invoice",
        numero_document: docNumber,
        document_parent_id: quote.id,
        pourcentage_acompte: data.depositType === "percentage" ? data.depositValue : null,
        montant_acompte: depositAmount,
        montant_ht: Math.round(montantHT * 100) / 100,
        montant_tva: Math.round(montantTVA * 100) / 100,
        montant_ttc: Math.round(montantTTC * 100) / 100,
        taux_tva: tauxTVA,
        date_echeance: data.dueDate,
        notes: data.notes,
        statut: "valide",
        visible_client: true,
        cree_par: "admin",
      });

      if (docError) throw docError;

      toast({
        title: "Facture d'acompte créée",
        description: `Facture ${docNumber} générée avec succès`,
      });

      onSuccess();
      onOpenChange(false);
      form.reset();
    } catch (error: any) {
      console.error("Error creating deposit invoice:", error);
      toast({
        title: "Erreur",
        description: error.message || "Impossible de créer la facture d'acompte",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!quote) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" />
            Générer une facture d'acompte
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Quote Reference */}
            <div className="p-4 bg-muted rounded-lg space-y-2">
              <div className="text-sm text-muted-foreground">Devis de référence</div>
              <div className="font-medium">
                {quote.numero_document || quote.titre_affiche}
              </div>
              <div className="text-sm">
                Client: {quote.clients?.nom_entreprise}
              </div>
              <div className="text-lg font-bold text-primary">
                Montant: {formatPrice(quote.montant_ttc || 0)}
              </div>
              {existingDeposits > 0 && (
                <div className="text-sm text-orange-600">
                  Acomptes déjà facturés: {formatPrice(existingDeposits)}
                </div>
              )}
            </div>

            {/* Next Number Preview */}
            {nextNumber && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">N° Facture:</span>
                <span className="font-mono font-bold text-primary">{nextNumber}</span>
              </div>
            )}

            {/* Deposit Type */}
            <FormField
              control={form.control}
              name="depositType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type d'acompte</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex gap-4"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="percentage" id="percentage" />
                        <Label htmlFor="percentage">Pourcentage</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="amount" id="amount" />
                        <Label htmlFor="amount">Montant fixe</Label>
                      </div>
                    </RadioGroup>
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Deposit Value */}
            <FormField
              control={form.control}
              name="depositValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {depositType === "percentage" ? "Pourcentage" : "Montant (€ TTC)"}
                  </FormLabel>
                  <FormControl>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                        className="w-32"
                        min={0}
                        max={depositType === "percentage" ? 100 : undefined}
                        step={depositType === "percentage" ? 5 : 100}
                      />
                      <span className="text-muted-foreground">
                        {depositType === "percentage" ? "%" : "€"}
                      </span>
                      {depositType === "percentage" && (
                        <div className="flex gap-1">
                          {[30, 50].map((pct) => (
                            <Button
                              key={pct}
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => field.onChange(pct)}
                              className={field.value === pct ? "border-primary" : ""}
                            >
                              {pct}%
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Calculated Amount */}
            <div className="p-4 bg-primary/10 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium">Montant de l'acompte</span>
                </div>
                <span className="text-xl font-bold text-primary">
                  {formatPrice(depositAmount)}
                </span>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                Reste à facturer: {formatPrice(Math.max(0, remainingAmount))}
              </div>
            </div>

            {/* Due Date */}
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date d'échéance</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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
                      placeholder="Acompte à la commande, conditions particulières..."
                      rows={2}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Création...
                  </>
                ) : (
                  "Créer la facture d'acompte"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
