import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  LayoutDashboard,
  Users,
  Settings,
  Euro,
  Bot,
  Handshake,
  LifeBuoy,
} from "lucide-react";
import {
  DashboardOverview,
  DashboardClients,
  DashboardAdmin,
  DashboardFinances,
  DashboardIA,
  DashboardPartners,
  DashboardSupport,
  CriticalAlertsIndicator,
} from "@/components/admin/dashboard";

const tabs = [
  { id: "overview", label: "Vue générale", icon: LayoutDashboard },
  { id: "clients", label: "Clients", icon: Users },
  { id: "admin", label: "Admin", icon: Settings },
  { id: "finances", label: "Finances", icon: Euro },
  { id: "ia", label: "IA & Workflows", icon: Bot },
  { id: "partners", label: "Partenaires", icon: Handshake },
  { id: "support", label: "Support", icon: LifeBuoy },
];

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || localStorage.getItem("admin-dashboard-tab") || "overview";
  const [activeTab, setActiveTab] = useState(defaultTab);

  useEffect(() => {
    localStorage.setItem("admin-dashboard-tab", activeTab);
    if (searchParams.get("tab") !== activeTab) {
      setSearchParams({ tab: activeTab }, { replace: true });
    }
  }, [activeTab, searchParams, setSearchParams]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Vue d'ensemble de l'activité AI-Partners</p>
        </div>
        <div className="flex items-center gap-2">
          <CriticalAlertsIndicator />
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="flex items-center gap-2 data-[state=active]:bg-background"
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-0">
          <DashboardOverview />
        </TabsContent>

        <TabsContent value="clients" className="mt-0">
          <DashboardClients />
        </TabsContent>

        <TabsContent value="admin" className="mt-0">
          <DashboardAdmin />
        </TabsContent>

        <TabsContent value="finances" className="mt-0">
          <DashboardFinances />
        </TabsContent>

        <TabsContent value="ia" className="mt-0">
          <DashboardIA />
        </TabsContent>

        <TabsContent value="partners" className="mt-0">
          <DashboardPartners />
        </TabsContent>

        <TabsContent value="support" className="mt-0">
          <DashboardSupport />
        </TabsContent>
      </Tabs>
    </div>
  );
}
