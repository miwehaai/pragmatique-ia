import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Index from "./pages/Index";
import OsezIA from "./pages/OsezIA";
import Auth from "./pages/Auth";
import CGV from "./pages/CGV";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import FAQ from "./pages/FAQ";
import BecomePartner from "./pages/BecomePartner";
import NotFound from "./pages/NotFound";

// Admin imports
import { AdminLayout } from "./components/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminDemandes from "./pages/admin/AdminDemandes";
import AdminClients from "./pages/admin/AdminClients";
import AdminProjets from "./pages/admin/AdminProjets";
import AdminDocuments from "./pages/admin/AdminDocuments";
import AdminFinances from "./pages/admin/AdminFinances";
import AdminPlaceholder from "./pages/admin/AdminPlaceholder";
import AdminWorkflows from "./pages/admin/AdminWorkflows";
import AdminAgents from "./pages/admin/AdminAgents";
import AdminAgentsLibrary from "./pages/admin/AdminAgentsLibrary";
import AdminMonitoring from "./pages/admin/AdminMonitoring";
import AdminImpact from "./pages/admin/AdminImpact";
import AdminApiLicences from "./pages/admin/AdminApiLicences";
import AdminIntegrations from "./pages/admin/AdminIntegrations";
import AdminFormation from "./pages/admin/AdminFormation";
import AdminSupport from "./pages/admin/AdminSupport";
import AdminJournal from "./pages/admin/AdminJournal";
import AdminDocumentsClients from "./pages/admin/AdminDocumentsClients";
import AdminClientDetail from "./pages/admin/AdminClientDetail";
import AdminSignatures from "./pages/admin/AdminSignatures";
import AdminEmailTests from "./pages/admin/AdminEmailTests";
import AdminOutils from "./pages/admin/AdminOutils";
import AdminLegalSettings from "./pages/admin/AdminLegalSettings";
import AdminPartenaires from "./pages/admin/AdminPartenaires";
import AdminAidesSubventions from "./pages/admin/AdminAidesSubventions";
import AdminCrews from "./pages/admin/AdminCrews";
import AdminOllamaMonitoring from "./pages/admin/AdminOllamaMonitoring";
import AdminOllamaConfig from "./pages/admin/AdminOllamaConfig";
import AdminInternalAgents from "./pages/admin/AdminInternalAgents";

// Client imports
import { ClientLayout } from "./components/client/ClientLayout";
import ClientDashboard from "./pages/client/ClientDashboard";
import ClientProjets from "./pages/client/ClientProjets";
import ClientDocuments from "./pages/client/ClientDocuments";
import ClientFormation from "./pages/client/ClientFormation";
import ClientSupport from "./pages/client/ClientSupport";
import ClientProfil from "./pages/client/ClientProfil";
import ClientAgents from "./pages/client/ClientAgents";
import ClientWorkflows from "./pages/client/ClientWorkflows";
import ClientApiKeys from "./pages/client/ClientApiKeys";
import ClientMonitoring from "./pages/client/ClientMonitoring";
import ClientImpact from "./pages/client/ClientImpact";
import ClientIntegrations from "./pages/client/ClientIntegrations";
import ClientSandbox from "./pages/client/ClientSandbox";
import ClientAccomplissements from "./pages/client/ClientAccomplissements";
import ClientEquipe from "./pages/client/ClientEquipe";
import ClientCrews from "./pages/client/ClientCrews";
import ClientToolsSecrets from "./pages/client/ClientToolsSecrets";
import SignaturePage from "./pages/SignaturePage";

// Partner imports
import { PartnerLayout } from "./components/partner/PartnerLayout";
import PartnerDashboard from "./pages/partner/PartnerDashboard";
import PartnerPaymentRequests from "./pages/partner/PartnerPaymentRequests";
import PartnerInvoices from "./pages/partner/PartnerInvoices";
import PartnerProfil from "./pages/partner/PartnerProfil";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } }
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider delayDuration={0}>
        <Toaster />
        <Sonner />
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/osez-ia" element={<OsezIA />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/cgv" element={<CGV />} />
          <Route path="/politique-de-confidentialite" element={<PrivacyPolicy />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/devenir-partenaire" element={<BecomePartner />} />
          
          {/* Signature Route (public) */}
          <Route path="/signature/:token" element={<SignaturePage />} />
          
          {/* Admin Routes */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="demandes" element={<AdminDemandes />} />
            <Route path="clients" element={<AdminClients />} />
            <Route path="clients/:clientId" element={<AdminClientDetail />} />
            <Route path="projets" element={<AdminProjets />} />
            <Route path="finances" element={<AdminFinances />} />
            <Route path="documents" element={<AdminDocuments />} />
            <Route path="documents-clients" element={<AdminDocumentsClients />} />
            <Route path="workflows" element={<AdminWorkflows />} />
            <Route path="agents" element={<AdminAgents />} />
            <Route path="agents-library" element={<AdminAgentsLibrary />} />
            <Route path="monitoring" element={<AdminMonitoring />} />
            <Route path="impact" element={<AdminImpact />} />
            <Route path="api-licences" element={<AdminApiLicences />} />
            <Route path="integrations" element={<AdminIntegrations />} />
            <Route path="formation" element={<AdminFormation />} />
            <Route path="support" element={<AdminSupport />} />
            <Route path="journal" element={<AdminJournal />} />
            <Route path="signatures" element={<AdminSignatures />} />
            <Route path="email-tests" element={<AdminEmailTests />} />
            <Route path="outils" element={<AdminOutils />} />
            <Route path="parametres-legaux" element={<AdminLegalSettings />} />
            <Route path="partenaires" element={<AdminPartenaires />} />
            <Route path="aides-subventions" element={<AdminAidesSubventions />} />
            <Route path="crews" element={<AdminCrews />} />
            <Route path="monitoring-ollama" element={<AdminOllamaMonitoring />} />
            <Route path="ollama-config" element={<AdminOllamaConfig />} />
            <Route path="internal-agents" element={<AdminInternalAgents />} />
          </Route>
          
          {/* Client Portal Routes */}
          <Route path="/portail" element={<ClientLayout />}>
            <Route index element={<ClientDashboard />} />
            <Route path="projets" element={<ClientProjets />} />
            <Route path="documents" element={<ClientDocuments />} />
            <Route path="agents" element={<ClientAgents />} />
            <Route path="workflows" element={<ClientWorkflows />} />
            <Route path="api" element={<ClientApiKeys />} />
            <Route path="monitoring" element={<ClientMonitoring />} />
            <Route path="impact" element={<ClientImpact />} />
            <Route path="formation" element={<ClientFormation />} />
            <Route path="integrations" element={<ClientIntegrations />} />
            <Route path="sandbox" element={<ClientSandbox />} />
            <Route path="accomplissements" element={<ClientAccomplissements />} />
            <Route path="equipe" element={<ClientEquipe />} />
            <Route path="crews" element={<ClientCrews />} />
            <Route path="outils-secrets" element={<ClientToolsSecrets />} />
            <Route path="support" element={<ClientSupport />} />
            <Route path="profil" element={<ClientProfil />} />
          </Route>
          
          {/* Partner Portal Routes */}
          <Route path="/partenaire" element={<PartnerLayout />}>
            <Route index element={<PartnerDashboard />} />
            <Route path="paiements" element={<PartnerPaymentRequests />} />
            <Route path="factures" element={<PartnerInvoices />} />
            <Route path="profil" element={<PartnerProfil />} />
          </Route>
          
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </BrowserRouter>
      </TooltipProvider>
  </QueryClientProvider>
);

export default App;
