import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { Button } from "@/components/ui/button";
import { AdminNotificationsDropdown } from "./AdminNotificationsDropdown";
import { ServerStartupDialog } from "./ServerStartupDialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  FileText,
  FolderKanban,
  ClipboardList,
  Bot,
  Workflow,
  Activity,
  TrendingUp,
  Key,
  Puzzle,
  GraduationCap,
  Handshake,
  LifeBuoy,
  ScrollText,
  LogOut,
  ChevronLeft,
  Menu,
  Shield,
  Loader2,
  ArrowLeft,
  FileSignature,
  TestTube,
  Wrench,
  Euro,
  FileCheck,
  Server,
  Cpu,
  Receipt,
  Sparkles,
  PenSquare,
  BarChart3,
  Download,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface NavItem {
  title: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
}

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: "Général",
    items: [
      { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { title: "Demandes d'inscription", href: "/admin/demandes", icon: ClipboardList },
    ],
  },
  {
    title: "Clients",
    items: [
      { title: "Clients", href: "/admin/clients", icon: Users },
      { title: "Projets", href: "/admin/projets", icon: FolderKanban },
    ],
  },
  {
    title: "Finances",
    items: [
      { title: "Tableau de bord", href: "/admin/finances", icon: TrendingUp },
      { title: "Charges", href: "/admin/charges", icon: Receipt },
      { title: "Documents", href: "/admin/documents", icon: FileText },
      { title: "Aides & Subventions", href: "/admin/aides-subventions", icon: Euro },
    ],
  },
  {
    title: "Documents",
    items: [
      { title: "Documents clients", href: "/admin/documents-clients", icon: FileCheck },
      { title: "Signatures", href: "/admin/signatures", icon: FileSignature },
    ],
  },
  {
    title: "IA",
    items: [
      { title: "AI Studio", href: "/admin/ai-studio", icon: Sparkles },
      { title: "KPI Clients", href: "/admin/kpi-clients", icon: BarChart3 },
      { title: "Workflows IA", href: "/admin/workflows", icon: Workflow },
      { title: "Monitoring IA", href: "/admin/monitoring", icon: Activity },
      { title: "Performances Ollama", href: "/admin/monitoring-ollama", icon: Cpu },
      { title: "Config Ollama Central", href: "/admin/ollama-config", icon: Server },
      { title: "Impact IA", href: "/admin/impact", icon: TrendingUp },
    ],
  },
  {
    title: "Partenaires",
    items: [
      { title: "Gestion partenaires", href: "/admin/partenaires", icon: Handshake },
    ],
  },
  {
    title: "Configuration",
    items: [
      { title: "Clés API & Licences", href: "/admin/api-licences", icon: Key },
      { title: "Intégrations", href: "/admin/integrations", icon: Puzzle },
    ],
  },
  {
    title: "Contenu",
    items: [
      { title: "Blog", href: "/admin/blog", icon: PenSquare },
    ],
  },
  {
    title: "Ressources",
    items: [
      { title: "Formation", href: "/admin/formation", icon: GraduationCap },
    ],
  },
  {
    title: "Support",
    items: [
      { title: "Tickets", href: "/admin/support", icon: LifeBuoy },
      { title: "Journal d'activité", href: "/admin/journal", icon: ScrollText },
    ],
  },
  {
    title: "Outils",
    items: [
      { title: "Tests Emails", href: "/admin/email-tests", icon: TestTube },
      { title: "Services & Outils", href: "/admin/outils", icon: Wrench },
      { title: "Exports de données", href: "/admin/exports", icon: Download },
      { title: "Paramètres légaux", href: "/admin/parametres-legaux", icon: Shield },
    ],
  },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, isLoading, signOut } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/auth");
    }
  }, [isLoading, user, navigate]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">Vérification des droits d'accès...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-destructive" />
            </div>
            <CardTitle className="text-xl">Accès refusé</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">
              Vous n'avez pas les droits d'administration nécessaires.
            </p>
            <p className="text-sm text-muted-foreground">
              Connecté en tant que : {user?.email}
            </p>
            <div className="flex gap-2 justify-center">
              <Link to="/">
                <Button variant="outline">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Retour au site
                </Button>
              </Link>
              <Button variant="destructive" onClick={signOut}>
                <LogOut className="w-4 h-4 mr-2" />
                Déconnexion
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const sidebarContent = (
    <TooltipProvider delayDuration={0}>
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className={cn("border-b border-sidebar-border", sidebarOpen ? "p-4" : "p-3")}>
          <Link to="/" className={cn("flex items-center", sidebarOpen ? "gap-3" : "justify-center")}>
            <img
              src="/logo-miweha-50x50.png"
              alt="Miweha.ai"
              className="w-8 h-8 shrink-0"
            />
            {sidebarOpen && (
              <span className="font-display font-bold text-lg text-sidebar-foreground">
                Admin
              </span>
            )}
          </Link>
        </div>

        {/* Navigation */}
        <ScrollArea className={cn("flex-1 py-4", sidebarOpen ? "px-3" : "px-2")}>
          <nav className={cn(sidebarOpen ? "space-y-6" : "space-y-2")}>
            {navGroups.map((group, groupIdx) => (
              <div key={group.title}>
                {sidebarOpen ? (
                  <h4 className="mb-2 px-2 text-[11px] font-semibold text-sidebar-foreground/60 uppercase tracking-wider">
                    {group.title}
                  </h4>
                ) : (
                  groupIdx > 0 && <Separator className="my-2 bg-sidebar-border" />
                )}
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const isActive = location.pathname === item.href;
                    const button = (
                      <Button
                        variant="ghost"
                        className={cn(
                          "w-full h-10",
                          sidebarOpen ? "justify-start gap-3 px-3" : "justify-center px-0",
                          isActive
                            ? "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground"
                            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                        )}
                      >
                        <item.icon className="w-4 h-4 shrink-0" />
                        {sidebarOpen && (
                          <span className="truncate text-sm">{item.title}</span>
                        )}
                        {sidebarOpen && item.badge && (
                          <span className="ml-auto bg-primary/20 text-primary text-xs px-2 py-0.5 rounded-full">
                            {item.badge}
                          </span>
                        )}
                      </Button>
                    );
                    return (
                      <Link key={item.href} to={item.href}>
                        {sidebarOpen ? (
                          button
                        ) : (
                          <Tooltip>
                            <TooltipTrigger asChild>{button}</TooltipTrigger>
                            <TooltipContent side="right" className="font-medium">
                              {item.title}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* Footer */}
        <div className={cn("border-t border-sidebar-border space-y-2", sidebarOpen ? "p-4" : "p-2")}>
          {sidebarOpen && (
            <p className="text-xs text-sidebar-foreground/60 truncate px-2">
              {user?.email}
            </p>
          )}
          {sidebarOpen ? (
            <Button
              variant="ghost"
              className="w-full justify-start gap-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              onClick={signOut}
            >
              <LogOut className="w-4 h-4" />
              Déconnexion
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-full text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  onClick={signOut}
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right" className="font-medium">Déconnexion</TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    </TooltipProvider>
  );

  return (
    <>
      <ServerStartupDialog />
      <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col bg-sidebar border-r border-sidebar-border transition-all duration-300",
          sidebarOpen ? "w-64" : "w-16"
        )}
      >
        {sidebarContent}
        <Button
          variant="ghost"
          size="icon"
          className="absolute bottom-4 -right-3 w-6 h-6 rounded-full bg-sidebar border border-sidebar-border hidden lg:flex"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <ChevronLeft
            className={cn(
              "w-3 h-3 transition-transform",
              !sidebarOpen && "rotate-180"
            )}
          />
        </Button>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-sidebar border-r border-sidebar-border transform transition-transform lg:hidden",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 border-b border-border bg-card/50 backdrop-blur-sm flex items-center justify-between px-4 lg:px-6 sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className="gap-2" 
              onClick={() => navigate('/admin')}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Retour</span>
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <AdminNotificationsDropdown />
            <span className="text-sm text-muted-foreground hidden md:block">
              {user?.email}
            </span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
    </>
  );
}
