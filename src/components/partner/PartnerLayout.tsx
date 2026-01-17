import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { usePartnerAuth } from "@/hooks/usePartnerAuth";
import { ForcePasswordChange } from "./ForcePasswordChange";
import { PartnerNotificationsDropdown } from "./PartnerNotificationsDropdown";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  Users,
  Euro,
  Settings,
  LogOut,
  Loader2,
  Handshake,
  Building,
  FileText,
  CreditCard,
  Receipt,
  ArrowLeft,
} from "lucide-react";
import { useEffect } from "react";

export const PartnerLayout = () => {
  const { user, partner, isPartner, isApporteurAffaires, isConsultantBPI, isLoading, signOut } = usePartnerAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !user) {
      navigate("/auth?redirect=partenaire");
    }
  }, [user, isLoading, navigate]);

  useEffect(() => {
    if (!isLoading && user && !isPartner) {
      navigate("/");
    }
  }, [user, isPartner, isLoading, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mx-auto mb-4" />
          <p className="text-muted-foreground">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!user || !partner) {
    return null;
  }

  // Check if password change is required
  if (partner.must_change_password) {
    return (
      <ForcePasswordChange
        partnerId={partner.id}
        partnerName={partner.nom_complet}
        onPasswordChanged={() => window.location.reload()}
      />
    );
  }

  const getMenuItems = () => {
    const baseItems = [
      { title: "Tableau de bord", icon: LayoutDashboard, url: "/partenaire" },
    ];

    if (isApporteurAffaires) {
      return [
        ...baseItems,
        { title: "Mes leads", icon: Users, url: "/partenaire/leads" },
        { title: "Mes commissions", icon: Euro, url: "/partenaire/commissions" },
        { title: "Demandes de paiement", icon: CreditCard, url: "/partenaire/paiements" },
        { title: "Mes factures", icon: Receipt, url: "/partenaire/factures" },
        { title: "Ressources", icon: FileText, url: "/partenaire/ressources" },
      ];
    }

    if (isConsultantBPI) {
      return [
        ...baseItems,
        { title: "Mes clients", icon: Building, url: "/partenaire/clients" },
        { title: "Projets suivis", icon: FileText, url: "/partenaire/projets" },
        { title: "Demandes de paiement", icon: CreditCard, url: "/partenaire/paiements" },
        { title: "Mes factures", icon: Receipt, url: "/partenaire/factures" },
        { title: "Ressources", icon: FileText, url: "/partenaire/ressources" },
      ];
    }

    return baseItems;
  };

  const menuItems = getMenuItems();

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const partnerTypeLabel = isApporteurAffaires 
    ? "Apporteur d'affaires" 
    : isConsultantBPI 
    ? "Consultant BPI" 
    : "Partenaire";

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <Sidebar className="border-r">
          <SidebarHeader className="border-b px-6 py-4">
            <Link to="/partenaire" className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600">
                {isApporteurAffaires ? (
                  <Handshake className="h-5 w-5 text-white" />
                ) : (
                  <Building className="h-5 w-5 text-white" />
                )}
              </div>
              <div>
                <span className="font-semibold text-lg">Espace Partenaire</span>
                <p className="text-xs text-muted-foreground">{partnerTypeLabel}</p>
              </div>
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Navigation</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {menuItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={location.pathname === item.url}
                      >
                        <Link to={item.url}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="flex flex-col flex-1">
          <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-6">
            <SidebarTrigger />
            <Button 
              variant="ghost" 
              size="sm" 
              className="gap-2" 
              onClick={() => {
                if (window.history.length > 1) {
                  navigate(-1);
                } else {
                  navigate('/partenaire');
                }
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Retour</span>
            </Button>
            <div className="flex-1" />
            <PartnerNotificationsDropdown />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar className="h-10 w-10 border-2 border-emerald-500/20">
                    <AvatarFallback className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300">
                      {getInitials(partner.nom_complet)}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{partner.nom_complet}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {partner.email}
                    </p>
                    <p className="text-xs leading-none text-emerald-600 mt-1">
                      {partnerTypeLabel}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/partenaire/profil" className="cursor-pointer">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Paramètres</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut} className="text-destructive cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Déconnexion</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>
          <main className="flex-1 overflow-y-auto p-6">
            <Outlet />
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
};
