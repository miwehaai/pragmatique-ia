import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";

// Critical path - loaded immediately
import Index from "./pages/Index";
import PublicBackground from "./components/PublicBackground";
import AmbientPicker from "./components/AmbientPicker";
import JarvisCursor from "./components/JarvisCursor";

// Lazy loaded pages for better code splitting
const OsezIA = lazy(() => import("./pages/OsezIA"));
const Auth = lazy(() => import("./pages/Auth"));
const CGV = lazy(() => import("./pages/CGV"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const MentionsLegales = lazy(() => import("./pages/MentionsLegales"));
const FAQ = lazy(() => import("./pages/FAQ"));
const BecomePartner = lazy(() => import("./pages/BecomePartner"));
const NotFound = lazy(() => import("./pages/NotFound"));
const SignaturePage = lazy(() => import("./pages/SignaturePage"));

// Admin imports - lazy loaded
const AdminLayout = lazy(() => import("./components/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminDemandes = lazy(() => import("./pages/admin/AdminDemandes"));
const AdminClients = lazy(() => import("./pages/admin/AdminClients"));
const AdminProjets = lazy(() => import("./pages/admin/AdminProjets"));
const AdminDocuments = lazy(() => import("./pages/admin/AdminDocuments"));
const AdminFinances = lazy(() => import("./pages/admin/AdminFinances"));
const AdminPlaceholder = lazy(() => import("./pages/admin/AdminPlaceholder"));
const AdminWorkflows = lazy(() => import("./pages/admin/AdminWorkflows"));
const AdminAgentsLibrary = lazy(() => import("./pages/admin/AdminAgentsLibrary"));
const AdminImpact = lazy(() => import("./pages/admin/AdminImpact"));
const AdminApiLicences = lazy(() => import("./pages/admin/AdminApiLicences"));
const AdminIntegrations = lazy(() => import("./pages/admin/AdminIntegrations"));
const AdminFormation = lazy(() => import("./pages/admin/AdminFormation"));
const AdminSupport = lazy(() => import("./pages/admin/AdminSupport"));
const AdminJournal = lazy(() => import("./pages/admin/AdminJournal"));
const AdminDocumentsClients = lazy(() => import("./pages/admin/AdminDocumentsClients"));
const AdminClientDetail = lazy(() => import("./pages/admin/AdminClientDetail"));
const AdminSignatures = lazy(() => import("./pages/admin/AdminSignatures"));
const AdminEmailTests = lazy(() => import("./pages/admin/AdminEmailTests"));
const AdminOutils = lazy(() => import("./pages/admin/AdminOutils"));
const AdminLegalSettings = lazy(() => import("./pages/admin/AdminLegalSettings"));
const AdminPartenaires = lazy(() => import("./pages/admin/AdminPartenaires"));
const AdminAidesSubventions = lazy(() => import("./pages/admin/AdminAidesSubventions"));
const AdminOllamaMonitoring = lazy(() => import("./pages/admin/AdminOllamaMonitoring"));
const AdminOllamaConfig = lazy(() => import("./pages/admin/AdminOllamaConfig"));
const AdminCharges = lazy(() => import("./pages/admin/AdminCharges"));
const AdminAIStudioUnified = lazy(() => import("./pages/admin/AdminAIStudioUnified"));
const AdminBlog = lazy(() => import("./pages/admin/AdminBlog"));
const AdminKpiClients = lazy(() => import("./pages/admin/AdminKpiClients"));
const AdminWhatsApp = lazy(() => import("./pages/admin/AdminWhatsApp"));
const AdminExports = lazy(() => import("./pages/admin/AdminExports"));

// Blog pages - lazy loaded
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));

// Client imports - lazy loaded
const ClientLayout = lazy(() => import("./components/client/ClientLayout").then(m => ({ default: m.ClientLayout })));
const ClientDashboard = lazy(() => import("./pages/client/ClientDashboard"));
const ClientProjets = lazy(() => import("./pages/client/ClientProjets"));
const ClientDocuments = lazy(() => import("./pages/client/ClientDocuments"));
const ClientFormation = lazy(() => import("./pages/client/ClientFormation"));
const ClientSupport = lazy(() => import("./pages/client/ClientSupport"));
const ClientProfil = lazy(() => import("./pages/client/ClientProfil"));
const ClientAgents = lazy(() => import("./pages/client/ClientAgents"));
const ClientWorkflows = lazy(() => import("./pages/client/ClientWorkflows"));
const ClientApiKeys = lazy(() => import("./pages/client/ClientApiKeys"));
const ClientMonitoring = lazy(() => import("./pages/client/ClientMonitoring"));
const ClientImpact = lazy(() => import("./pages/client/ClientImpact"));
const ClientIntegrations = lazy(() => import("./pages/client/ClientIntegrations"));
const ClientSandbox = lazy(() => import("./pages/client/ClientSandbox"));
const ClientAccomplissements = lazy(() => import("./pages/client/ClientAccomplissements"));
const ClientEquipe = lazy(() => import("./pages/client/ClientEquipe"));
const ClientCrews = lazy(() => import("./pages/client/ClientCrews"));
const ClientToolsSecrets = lazy(() => import("./pages/client/ClientToolsSecrets"));
const ClientKpi = lazy(() => import("./pages/client/ClientKpi"));

// Partner imports - lazy loaded
const PartnerLayout = lazy(() => import("./components/partner/PartnerLayout").then(m => ({ default: m.PartnerLayout })));
const PartnerDashboard = lazy(() => import("./pages/partner/PartnerDashboard"));
const PartnerPaymentRequests = lazy(() => import("./pages/partner/PartnerPaymentRequests"));
const PartnerInvoices = lazy(() => import("./pages/partner/PartnerInvoices"));
const PartnerProfil = lazy(() => import("./pages/partner/PartnerProfil"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } }
});

// Minimal loading fallback
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider delayDuration={0}>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <PublicBackground />
        <JarvisCursor />
        <AmbientPicker />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/osez-ia" element={<OsezIA />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/cgv" element={<CGV />} />
            <Route path="/politique-de-confidentialite" element={<PrivacyPolicy />} />
            <Route path="/mentions-legales" element={<MentionsLegales />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/devenir-partenaire" element={<BecomePartner />} />
            
            {/* Signature Route (public) */}
            <Route path="/signature/:token" element={<SignaturePage />} />
            
            {/* Blog Routes (public) */}
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            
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
              <Route path="ai-studio" element={<AdminAIStudioUnified />} />
              <Route path="agents-library" element={<AdminAgentsLibrary />} />
              <Route path="monitoring" element={<Navigate to="/admin/ai-studio?tab=monitoring" replace />} />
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
              <Route path="monitoring-ollama" element={<AdminOllamaMonitoring />} />
              <Route path="ollama-config" element={<AdminOllamaConfig />} />
              <Route path="charges" element={<AdminCharges />} />
              <Route path="blog" element={<AdminBlog />} />
              <Route path="kpi-clients" element={<AdminKpiClients />} />
              <Route path="whatsapp" element={<AdminWhatsApp />} />
              <Route path="exports" element={<AdminExports />} />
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
              <Route path="kpi" element={<ClientKpi />} />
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
        </Suspense>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
