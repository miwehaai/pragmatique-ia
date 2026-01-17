import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, AlertTriangle, FileText, Clock, Euro, Users } from "lucide-react";
import { useCriticalAlerts } from "@/hooks/useCriticalAlerts";
import { Link } from "react-router-dom";

export function CriticalAlertsIndicator() {
  const { alerts, totalAlerts, refetch } = useCriticalAlerts();

  if (totalAlerts === 0) {
    return null;
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="relative gap-2 text-destructive hover:text-destructive"
        >
          <Bell className="w-4 h-4 animate-pulse" />
          <span className="hidden sm:inline">Alertes</span>
          <Badge
            variant="destructive"
            className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
          >
            {totalAlerts > 9 ? "9+" : totalAlerts}
          </Badge>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="p-3 border-b bg-destructive/5">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              Alertes critiques
            </h4>
            <Button variant="ghost" size="sm" onClick={() => refetch()}>
              Actualiser
            </Button>
          </div>
        </div>
        <ScrollArea className="max-h-[400px]">
          <div className="divide-y">
            {/* Urgent Tickets */}
            {alerts?.urgentTickets.map((ticket) => (
              <Link
                key={`ticket-${ticket.id}`}
                to="/admin/support"
                className="flex items-start gap-3 p-3 hover:bg-muted/50 transition-colors"
              >
                <div className="mt-0.5 p-1.5 rounded-full bg-red-100 dark:bg-red-900/30">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">Ticket urgent</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {ticket.titre}
                  </p>
                  <p className="text-xs text-muted-foreground">{ticket.client}</p>
                </div>
              </Link>
            ))}

            {/* Unpaid Invoices */}
            {alerts?.unpaidInvoices.map((inv) => (
              <Link
                key={`invoice-${inv.id}`}
                to="/admin/finances"
                className="flex items-start gap-3 p-3 hover:bg-muted/50 transition-colors"
              >
                <div className="mt-0.5 p-1.5 rounded-full bg-amber-100 dark:bg-amber-900/30">
                  <Euro className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">Facture impayée</p>
                  <p className="text-xs text-muted-foreground">
                    {inv.numero} - {inv.montant.toLocaleString("fr-FR")} €
                  </p>
                  <p className="text-xs text-red-500">{inv.jours}j de retard</p>
                </div>
              </Link>
            ))}

            {/* Pending Documents */}
            {alerts?.pendingDocuments.map((doc) => (
              <Link
                key={`doc-${doc.id}`}
                to="/admin/documents-clients"
                className="flex items-start gap-3 p-3 hover:bg-muted/50 transition-colors"
              >
                <div className="mt-0.5 p-1.5 rounded-full bg-orange-100 dark:bg-orange-900/30">
                  <FileText className="w-3.5 h-3.5 text-orange-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">Doc. en attente</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {doc.type} - {doc.client}
                  </p>
                  <p className="text-xs text-orange-500">{doc.jours}j sans validation</p>
                </div>
              </Link>
            ))}

            {/* Expiring Licences */}
            {alerts?.expiringLicences.map((lic) => (
              <Link
                key={`licence-${lic.id}`}
                to="/admin/licences"
                className="flex items-start gap-3 p-3 hover:bg-muted/50 transition-colors"
              >
                <div className="mt-0.5 p-1.5 rounded-full bg-purple-100 dark:bg-purple-900/30">
                  <Clock className="w-3.5 h-3.5 text-purple-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">Licence expirante</p>
                  <p className="text-xs text-muted-foreground">{lic.client}</p>
                  <p className="text-xs text-purple-500">Expire dans {lic.jours}j</p>
                </div>
              </Link>
            ))}

            {/* Partner Payments */}
            {alerts?.pendingPartnerPayments.map((pay) => (
              <Link
                key={`payment-${pay.id}`}
                to="/admin/partenaires"
                className="flex items-start gap-3 p-3 hover:bg-muted/50 transition-colors"
              >
                <div className="mt-0.5 p-1.5 rounded-full bg-blue-100 dark:bg-blue-900/30">
                  <Users className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">Paiement partenaire</p>
                  <p className="text-xs text-muted-foreground">
                    {pay.partenaire} - {pay.montant.toLocaleString("fr-FR")} €
                  </p>
                  <p className="text-xs text-blue-500">Dû depuis {pay.jours}j</p>
                </div>
              </Link>
            ))}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
