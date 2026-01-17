import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useClientAuth } from "@/hooks/useClientAuth";
import { useSessionTimeout } from "@/hooks/useSessionTimeout";
import { useLanguage } from "@/i18n/LanguageContext";
import { OnboardingProvider, useOnboardingContext } from "@/contexts/OnboardingContext";
import { BadgeUnlockerProvider } from "@/hooks/useBadgeUnlocker";
import { OnboardingProgress } from "@/components/client/OnboardingProgress";
import { OnboardingWizard } from "@/components/client/OnboardingWizard";
import { SessionTimeoutWarning } from "@/components/SessionTimeoutWarning";
import { ForcePasswordChange } from "@/components/client/ForcePasswordChange";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  LayoutDashboard,
  FolderKanban,
  FileText,
  GraduationCap,
  LifeBuoy,
  Bot,
  LogOut,
  ChevronLeft,
  Menu,
  User,
  Shield,
  Loader2,
  ArrowLeft,
  GitBranch,
  Key,
  Activity,
  TrendingUp,
  Trophy,
  Puzzle,
  FlaskConical,
  UsersRound,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NotificationsDropdown } from "./NotificationsDropdown";
import LanguageSwitcher from "@/components/LanguageSwitcher";

interface NavItem {
  titleKey: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
  roles?: string[];
}

// Mapping between sidebar URLs and onboarding step codes
const URL_TO_ONBOARDING_CODE: Record<string, string> = {
  "/portail/profil": "profil",
  "/portail/documents": "documents",
  "/portail/formation": "formation_intro",
  "/portail/agents": "decouverte_agents",
  "/portail/workflows": "workflow_ia",
  "/portail/monitoring": "monitoring_ia",
  "/portail/impact": "kpis_ia",
  "/portail/sandbox": "sandbox",
};

const navGroups: { titleKey: string; items: NavItem[] }[] = [
  {
    titleKey: "portal.nav.general",
    items: [
      { titleKey: "portal.nav.dashboard", href: "/portail", icon: LayoutDashboard },
      { titleKey: "portal.nav.myProjects", href: "/portail/projets", icon: FolderKanban, roles: ["admin_client", "referent_ia", "finance"] },
      { titleKey: "portal.nav.achievements", href: "/portail/accomplissements", icon: Trophy },
    ],
  },
  {
    titleKey: "portal.nav.documents",
    items: [
      { titleKey: "portal.nav.documents", href: "/portail/documents", icon: FileText },
    ],
  },
  {
    titleKey: "portal.nav.ia",
    items: [
      { titleKey: "portal.nav.aiAgents", href: "/portail/agents", icon: Bot, roles: ["admin_client", "referent_ia"] },
      { titleKey: "portal.nav.aiCrews", href: "/portail/crews", icon: UsersRound, roles: ["admin_client", "referent_ia"] },
      { titleKey: "portal.nav.aiWorkflows", href: "/portail/workflows", icon: GitBranch, roles: ["admin_client", "referent_ia"] },
      { titleKey: "portal.nav.sandbox", href: "/portail/sandbox", icon: FlaskConical, roles: ["admin_client", "referent_ia"] },
      { titleKey: "portal.nav.aiMonitoring", href: "/portail/monitoring", icon: Activity, roles: ["admin_client", "referent_ia"] },
      { titleKey: "portal.nav.aiKpis", href: "/portail/impact", icon: TrendingUp, roles: ["admin_client", "referent_ia", "finance"] },
    ],
  },
  {
    titleKey: "portal.nav.technical",
    items: [
      { titleKey: "portal.nav.apiKeys", href: "/portail/api", icon: Key, roles: ["admin_client", "referent_ia"] },
      { titleKey: "portal.nav.integrations", href: "/portail/integrations", icon: Puzzle, roles: ["admin_client", "referent_ia"] },
      { titleKey: "portal.nav.toolsSecrets", href: "/portail/outils-secrets", icon: Shield, roles: ["admin_client"] },
    ],
  },
  {
    titleKey: "portal.nav.organization",
    items: [
      { titleKey: "portal.nav.team", href: "/portail/equipe", icon: UsersRound, roles: ["admin_client"] },
    ],
  },
  {
    titleKey: "portal.nav.resources",
    items: [
      { titleKey: "portal.nav.training", href: "/portail/formation", icon: GraduationCap },
    ],
  },
  {
    titleKey: "portal.nav.support",
    items: [
      { titleKey: "portal.nav.tickets", href: "/portail/support", icon: LifeBuoy },
    ],
  },
];

export function ClientLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, clientUser, isLoading, signOut } = useClientAuth();
  const { t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/auth?redirect=portail");
    }
  }, [isLoading, user, navigate]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Check if user must change password
  useEffect(() => {
    if (clientUser?.must_change_password) {
      setMustChangePassword(true);
    }
  }, [clientUser]);

  const handlePasswordChanged = () => {
    setMustChangePassword(false);
  };

  // Show force password change screen if needed
  if (mustChangePassword && user && clientUser) {
    return (
      <ForcePasswordChange
        userId={user.id}
        utilisateurClientId={clientUser.id}
        onPasswordChanged={handlePasswordChanged}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">{t('portal.loading')}</p>
        </div>
      </div>
    );
  }

  if (!clientUser) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-destructive" />
            </div>
            <CardTitle className="text-xl">{t('portal.unauthorizedTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">
              {t('portal.unauthorizedDesc')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('portal.connectedAs')} : {user?.email}
            </p>
            <div className="flex gap-2 justify-center">
              <Link to="/">
                <Button variant="outline">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  {t('common.backToSite')}
                </Button>
              </Link>
              <Button variant="destructive" onClick={signOut}>
                <LogOut className="w-4 h-4 mr-2" />
                {t('common.logout')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const filteredNavGroups = navGroups.map(group => ({
    ...group,
    items: group.items.filter(item => {
      if (!item.roles) return true;
      return item.roles.includes(clientUser.role_client);
    }),
  })).filter(group => group.items.length > 0);

  return (
    <OnboardingProvider>
      <BadgeUnlockerProvider>
        <ClientLayoutInner
          clientUser={clientUser}
          user={user}
          signOut={signOut}
          filteredNavGroups={filteredNavGroups}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
          location={location}
        />
      </BadgeUnlockerProvider>
    </OnboardingProvider>
  );
}

function ClientLayoutInner({
  clientUser,
  user,
  signOut,
  filteredNavGroups,
  sidebarOpen,
  setSidebarOpen,
  mobileMenuOpen,
  setMobileMenuOpen,
  location,
}: {
  clientUser: any;
  user: any;
  signOut: () => void;
  filteredNavGroups: { titleKey: string; items: NavItem[] }[];
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  location: ReturnType<typeof useLocation>;
}) {
  const navigate = useNavigate();
  const { steps } = useOnboardingContext();
  const { t } = useLanguage();
  
  // Fetch session timeout setting from client
  const { data: clientSettings } = useQuery({
    queryKey: ["client-settings", clientUser?.client_id],
    queryFn: async () => {
      if (!clientUser?.client_id) return null;
      const { data, error } = await supabase
        .from("clients")
        .select("session_timeout_minutes")
        .eq("id", clientUser.client_id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!clientUser?.client_id,
  });

  const timeoutMinutes = clientSettings?.session_timeout_minutes || 30;

  // Session timeout hook
  const { isWarningShown, remainingSeconds, extendSession } = useSessionTimeout({
    timeoutMinutes,
    warningMinutes: 2,
    onTimeout: () => {
      toast.info(t('portal.sessionExpired'), {
        description: t('portal.sessionExpiredDesc'),
      });
      signOut();
    },
    enabled: !!clientUser,
  });
  
  // Get incomplete onboarding step codes
  const incompleteSteps = new Set(
    steps.filter(s => s.statut !== "terminee").map(s => s.code)
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="p-4 border-b border-sidebar-border">
        <Link to="/" className="flex items-center gap-3">
          <img
            src="/logo-ia-partners-50x50.png"
            alt="IA Partners"
            className="w-8 h-8"
          />
          {sidebarOpen && (
            <span className="font-display font-bold text-lg text-sidebar-foreground">
              {t('portal.title')}
            </span>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-6">
          {filteredNavGroups.map((group) => (
            <div key={group.titleKey}>
              {sidebarOpen && (
                <h4 className="mb-2 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {t(group.titleKey)}
                </h4>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = location.pathname === item.href;
                  const onboardingCode = URL_TO_ONBOARDING_CODE[item.href];
                  const isOnboardingPending = onboardingCode && incompleteSteps.has(onboardingCode);
                  return (
                    <Link key={item.href} to={item.href}>
                      <Button
                        variant="ghost"
                        className={cn(
                          "w-full justify-start gap-3 h-10 relative",
                          isActive
                            ? "bg-sidebar-accent text-sidebar-accent-foreground"
                            : "text-sidebar-foreground hover:bg-sidebar-accent/50"
                        )}
                      >
                        <div className="relative">
                          <item.icon className="w-4 h-4 shrink-0" />
                          {isOnboardingPending && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full" />
                          )}
                        </div>
                        {sidebarOpen && (
                          <span className="truncate">{t(item.titleKey)}</span>
                        )}
                        {sidebarOpen && isOnboardingPending && (
                          <span className="ml-auto bg-primary/20 text-primary text-xs px-1.5 py-0.5 rounded-full">
                            {t('common.toDo')}
                          </span>
                        )}
                        {sidebarOpen && item.badge && !isOnboardingPending && (
                          <span className="ml-auto bg-primary/20 text-primary text-xs px-2 py-0.5 rounded-full">
                            {item.badge}
                          </span>
                        )}
                      </Button>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="p-4 border-t border-sidebar-border space-y-2">
        <Link to="/portail/profil">
          <Button
            variant="ghost"
            className="w-full justify-start gap-3 text-sidebar-foreground hover:bg-sidebar-accent/50"
          >
            <User className="w-4 h-4" />
            {sidebarOpen && (
              <span className="truncate">{clientUser.nom_complet}</span>
            )}
          </Button>
        </Link>
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 text-sidebar-foreground hover:bg-sidebar-accent/50"
          onClick={signOut}
        >
          <LogOut className="w-4 h-4" />
          {sidebarOpen && t('common.logout')}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <OnboardingWizard />
      <SessionTimeoutWarning
        open={isWarningShown}
        remainingSeconds={remainingSeconds}
        onExtend={extendSession}
        onLogout={signOut}
      />
      <div className="min-h-screen bg-background flex">
        {/* Desktop Sidebar */}
        <aside
          className={cn(
            "hidden lg:flex flex-col bg-sidebar-background border-r border-sidebar-border transition-all duration-300",
            sidebarOpen ? "w-64" : "w-16"
          )}
        >
          {sidebarContent}
          <Button
            variant="ghost"
            size="icon"
            className="absolute bottom-4 -right-3 w-6 h-6 rounded-full bg-sidebar-background border border-sidebar-border hidden lg:flex"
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
            "fixed inset-y-0 left-0 z-50 w-64 bg-sidebar-background border-r border-sidebar-border transform transition-transform lg:hidden",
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
                onClick={() => {
                  if (window.history.length > 1) {
                    navigate(-1);
                  } else {
                    navigate('/portail');
                  }
                }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">{t('common.back')}</span>
              </Button>
            </div>
            <div className="flex items-center gap-3">
              <LanguageSwitcher variant="minimal" />
              <NotificationsDropdown />
              <span className="text-sm text-muted-foreground hidden md:block">
                {clientUser.email}
              </span>
            </div>
          </header>

          {/* Onboarding Progress */}
          <div className="px-4 lg:px-6 pt-4">
            <OnboardingProgress />
          </div>

          {/* Page Content */}
          <main className="flex-1 p-4 lg:p-6 pt-0 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </>
  );
}
