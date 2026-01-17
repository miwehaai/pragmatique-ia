import { useEffect, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { differenceInDays, parseISO } from "date-fns";

interface AlertConfig {
  checkInterval: number; // in milliseconds
  enabled: boolean;
}

const DEFAULT_CONFIG: AlertConfig = {
  checkInterval: 60000, // Check every minute
  enabled: true,
};

export function useCriticalAlerts(config: Partial<AlertConfig> = {}) {
  const { checkInterval, enabled } = { ...DEFAULT_CONFIG, ...config };
  const lastAlertIds = useRef<Set<string>>(new Set());

  const { data: alerts, refetch } = useQuery({
    queryKey: ["critical-alerts"],
    queryFn: async () => {
      const results = {
        urgentTickets: [] as { id: string; titre: string; client: string }[],
        unpaidInvoices: [] as { id: string; numero: string; montant: number; jours: number }[],
        pendingDocuments: [] as { id: string; type: string; client: string; jours: number }[],
        expiringLicences: [] as { id: string; client: string; jours: number }[],
        pendingPartnerPayments: [] as { id: string; partenaire: string; montant: number; jours: number }[],
      };

      // Urgent tickets (high priority, open)
      const { data: tickets } = await supabase
        .from("tickets_support")
        .select("id, titre, clients(nom_entreprise)")
        .eq("priorite", "haute")
        .eq("statut", "ouvert")
        .limit(10);

      if (tickets) {
        results.urgentTickets = tickets.map((t) => ({
          id: t.id,
          titre: t.titre,
          client: (t.clients as any)?.nom_entreprise || "Client inconnu",
        }));
      }

      // Unpaid invoices (overdue) - documents validated but not signed/paid
      const { data: invoices } = await supabase
        .from("documents")
        .select("id, numero_document, montant_ttc, date_echeance")
        .eq("type_document", "facture")
        .eq("statut", "valide")
        .not("date_echeance", "is", null)
        .lt("date_echeance", new Date().toISOString())
        .limit(10);

      if (invoices) {
        results.unpaidInvoices = invoices.map((inv) => ({
          id: inv.id,
          numero: inv.numero_document || "N/A",
          montant: inv.montant_ttc || 0,
          jours: differenceInDays(new Date(), parseISO(inv.date_echeance!)),
        }));
      }

      // Pending client documents (>7 days without validation)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: pendingDocs } = await supabase
        .from("documents_client")
        .select("id, date_upload, type_document_id, client_id, clients(nom_entreprise), types_document_client(libelle)")
        .eq("valide_admin", false)
        .is("commentaire_admin", null)
        .lt("date_upload", sevenDaysAgo.toISOString())
        .limit(10);

      if (pendingDocs) {
        results.pendingDocuments = pendingDocs.map((doc) => ({
          id: doc.id,
          type: (doc.types_document_client as any)?.libelle || "Document",
          client: (doc.clients as any)?.nom_entreprise || "Client",
          jours: differenceInDays(new Date(), parseISO(doc.date_upload)),
        }));
      }

      // Expiring licences (within 30 days)
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

      const { data: licences } = await supabase
        .from("licences")
        .select("id, date_fin, clients(nom_entreprise)")
        .eq("actif", true)
        .not("date_fin", "is", null)
        .lt("date_fin", thirtyDaysFromNow.toISOString())
        .gt("date_fin", new Date().toISOString())
        .limit(10);

      if (licences) {
        results.expiringLicences = licences.map((lic) => ({
          id: lic.id,
          client: (lic.clients as any)?.nom_entreprise || "Client",
          jours: differenceInDays(parseISO(lic.date_fin!), new Date()),
        }));
      }

      // Pending partner payments (commissions due)
      const { data: pendingPayments } = await supabase
        .from("commissions")
        .select("id, montant_commission, date_calcul, partenaires(nom_complet)")
        .eq("statut", "a_payer")
        .limit(10);

      if (pendingPayments) {
        results.pendingPartnerPayments = pendingPayments.map((pay) => ({
          id: pay.id,
          partenaire: (pay.partenaires as any)?.nom_complet || "Partenaire",
          montant: pay.montant_commission || 0,
          jours: differenceInDays(new Date(), parseISO(pay.date_calcul)),
        }));
      }

      return results;
    },
    enabled,
    refetchInterval: checkInterval,
  });

  const showAlerts = useCallback(() => {
    if (!alerts) return;

    // Urgent tickets
    alerts.urgentTickets.forEach((ticket) => {
      const alertId = `ticket-${ticket.id}`;
      if (!lastAlertIds.current.has(alertId)) {
        lastAlertIds.current.add(alertId);
        toast({
          title: "🚨 Ticket urgent",
          description: `"${ticket.titre}" - ${ticket.client}`,
          variant: "destructive",
        });
      }
    });

    // Unpaid invoices
    alerts.unpaidInvoices.forEach((inv) => {
      const alertId = `invoice-${inv.id}`;
      if (!lastAlertIds.current.has(alertId)) {
        lastAlertIds.current.add(alertId);
        toast({
          title: "💰 Facture impayée",
          description: `Facture ${inv.numero} (${inv.montant.toLocaleString("fr-FR")} €) - ${inv.jours} jours de retard`,
          variant: "destructive",
        });
      }
    });

    // Pending documents
    alerts.pendingDocuments.forEach((doc) => {
      const alertId = `doc-${doc.id}`;
      if (!lastAlertIds.current.has(alertId)) {
        lastAlertIds.current.add(alertId);
        toast({
          title: "📄 Document en attente",
          description: `${doc.type} de ${doc.client} - ${doc.jours} jours sans validation`,
        });
      }
    });

    // Expiring licences
    alerts.expiringLicences.forEach((lic) => {
      const alertId = `licence-${lic.id}`;
      if (!lastAlertIds.current.has(alertId)) {
        lastAlertIds.current.add(alertId);
        toast({
          title: "⏰ Licence expirante",
          description: `${lic.client} - expire dans ${lic.jours} jours`,
        });
      }
    });

    // Partner payments
    alerts.pendingPartnerPayments.forEach((pay) => {
      const alertId = `payment-${pay.id}`;
      if (!lastAlertIds.current.has(alertId)) {
        lastAlertIds.current.add(alertId);
        toast({
          title: "👥 Paiement partenaire dû",
          description: `${pay.partenaire} - ${pay.montant.toLocaleString("fr-FR")} € (${pay.jours} jours)`,
        });
      }
    });
  }, [alerts]);

  // Show alerts when data changes
  useEffect(() => {
    if (enabled && alerts) {
      showAlerts();
    }
  }, [alerts, enabled, showAlerts]);

  return {
    alerts,
    refetch,
    totalAlerts:
      (alerts?.urgentTickets.length || 0) +
      (alerts?.unpaidInvoices.length || 0) +
      (alerts?.pendingDocuments.length || 0) +
      (alerts?.expiringLicences.length || 0) +
      (alerts?.pendingPartnerPayments.length || 0),
  };
}
