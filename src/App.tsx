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
import AdminPlaceholder from "./pages/admin/AdminPlaceholder";

// Client imports
import { ClientLayout } from "./components/client/ClientLayout";
import ClientDashboard from "./pages/client/ClientDashboard";
import ClientProjets from "./pages/client/ClientProjets";
import ClientDocuments from "./pages/client/ClientDocuments";
import ClientFormation from "./pages/client/ClientFormation";
import ClientSupport from "./pages/client/ClientSupport";
import ClientProfil from "./pages/client/ClientProfil";
import ClientAgents from "./pages/client/ClientAgents";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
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
          
          {/* Admin Routes */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="demandes" element={<AdminDemandes />} />
            <Route path="clients" element={<AdminClients />} />
            <Route path="projets" element={<AdminProjets />} />
            <Route path="documents" element={<AdminDocuments />} />
            <Route path="documents-clients" element={<AdminPlaceholder />} />
            <Route path="workflows" element={<AdminPlaceholder />} />
            <Route path="agents" element={<AdminPlaceholder />} />
            <Route path="monitoring" element={<AdminPlaceholder />} />
            <Route path="impact" element={<AdminPlaceholder />} />
            <Route path="api-licences" element={<AdminPlaceholder />} />
            <Route path="integrations" element={<AdminPlaceholder />} />
            <Route path="formation" element={<AdminPlaceholder />} />
            <Route path="ressources" element={<AdminPlaceholder />} />
            <Route path="support" element={<AdminPlaceholder />} />
            <Route path="journal" element={<AdminPlaceholder />} />
          </Route>
          
          {/* Client Portal Routes */}
          <Route path="/portail" element={<ClientLayout />}>
            <Route index element={<ClientDashboard />} />
            <Route path="projets" element={<ClientProjets />} />
            <Route path="documents" element={<ClientDocuments />} />
            <Route path="agents" element={<ClientAgents />} />
            <Route path="formation" element={<ClientFormation />} />
            <Route path="support" element={<ClientSupport />} />
            <Route path="profil" element={<ClientProfil />} />
          </Route>
          
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
