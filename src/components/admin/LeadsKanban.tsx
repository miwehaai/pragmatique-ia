import { useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Building,
  Mail,
  Phone,
  User,
  Clock,
  MessageSquare,
  CheckCircle,
  TrendingUp,
  XCircle,
  GripVertical,
  Eye,
  UserPlus,
  FileCheck,
  Trash2,
} from "lucide-react";

type LeadStatus = "nouveau" | "contacte" | "qualifie" | "converti" | "perdu";

interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  company_name: string;
  position: string | null;
  sector: string | null;
  employee_count: string | null;
  annual_revenue: string | null;
  siret: string | null;
  message: string | null;
  source: string;
  status: LeadStatus;
  notes_internes: string | null;
  is_eligible: boolean | null;
  wants_contact: boolean | null;
  notification_sent: boolean | null;
  converted_client_id: string | null;
  created_at: string;
  updated_at: string | null;
}

interface LeadsKanbanProps {
  leads: Lead[];
  onViewLead: (lead: Lead) => void;
  onConvertLead: (lead: Lead) => void;
  onCreateQuote: (lead: Lead) => void;
  onDeleteLead: (lead: Lead) => void;
}

const columns: { id: LeadStatus; title: string; icon: React.ReactNode; color: string; bgColor: string }[] = [
  { 
    id: "nouveau", 
    title: "Nouveaux", 
    icon: <Clock className="w-4 h-4" />, 
    color: "text-yellow-500",
    bgColor: "bg-yellow-500/10 border-yellow-500/30"
  },
  { 
    id: "contacte", 
    title: "Contactés", 
    icon: <MessageSquare className="w-4 h-4" />, 
    color: "text-blue-500",
    bgColor: "bg-blue-500/10 border-blue-500/30"
  },
  { 
    id: "qualifie", 
    title: "Qualifiés", 
    icon: <CheckCircle className="w-4 h-4" />, 
    color: "text-green-500",
    bgColor: "bg-green-500/10 border-green-500/30"
  },
  { 
    id: "converti", 
    title: "Convertis", 
    icon: <TrendingUp className="w-4 h-4" />, 
    color: "text-primary",
    bgColor: "bg-primary/10 border-primary/30"
  },
  { 
    id: "perdu", 
    title: "Perdus", 
    icon: <XCircle className="w-4 h-4" />, 
    color: "text-red-500",
    bgColor: "bg-red-500/10 border-red-500/30"
  },
];

function LeadCard({ 
  lead, 
  isDragging = false,
  onView,
  onConvert,
  onQuote,
  onDelete,
}: { 
  lead: Lead; 
  isDragging?: boolean;
  onView: () => void;
  onConvert: () => void;
  onQuote: () => void;
  onDelete: () => void;
}) {
  return (
    <Card 
      className={`cursor-grab active:cursor-grabbing transition-all ${
        isDragging ? "opacity-50 rotate-2 scale-105 shadow-lg" : "hover:shadow-md"
      } ${lead.status === "converti" ? "opacity-60" : ""}`}
    >
      <CardContent className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="font-medium text-sm truncate">{lead.company_name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {lead.first_name} {lead.last_name}
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex flex-wrap gap-1">
          {lead.sector && (
            <Badge variant="outline" className="text-xs">
              {lead.sector}
            </Badge>
          )}
          {lead.employee_count && (
            <Badge variant="outline" className="text-xs">
              {lead.employee_count} emp.
            </Badge>
          )}
        </div>
        
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Mail className="w-3 h-3" />
          <span className="truncate">{lead.email}</span>
        </div>
        
        {lead.phone && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Phone className="w-3 h-3" />
            <span>{lead.phone}</span>
          </div>
        )}
        
        <div className="flex items-center justify-between pt-2 border-t">
          <span className="text-xs text-muted-foreground">
            {format(new Date(lead.created_at), "dd MMM", { locale: fr })}
          </span>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onView}>
              <Eye className="w-3 h-3" />
            </Button>
            {lead.status !== "converti" && (
              <>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 text-green-600"
                  onClick={onConvert}
                >
                  <UserPlus className="w-3 h-3" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 text-primary"
                  onClick={onQuote}
                >
                  <FileCheck className="w-3 h-3" />
                </Button>
              </>
            )}
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-6 w-6 text-destructive hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function DroppableColumn({ 
  column, 
  leads,
  onViewLead,
  onConvertLead,
  onCreateQuote,
  onDeleteLead,
}: { 
  column: typeof columns[0]; 
  leads: Lead[];
  onViewLead: (lead: Lead) => void;
  onConvertLead: (lead: Lead) => void;
  onCreateQuote: (lead: Lead) => void;
  onDeleteLead: (lead: Lead) => void;
}) {
  return (
    <div className="flex flex-col min-w-[280px] max-w-[280px]">
      <div className={`rounded-t-lg border ${column.bgColor} p-3`}>
        <div className="flex items-center justify-between">
          <div className={`flex items-center gap-2 ${column.color}`}>
            {column.icon}
            <span className="font-medium">{column.title}</span>
          </div>
          <Badge variant="secondary" className="text-xs">
            {leads.length}
          </Badge>
        </div>
      </div>
      <ScrollArea className="flex-1 border border-t-0 rounded-b-lg bg-muted/30 p-2 min-h-[400px] max-h-[calc(100vh-400px)]">
        <div className="space-y-2" data-column={column.id}>
          {leads.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Aucun lead
            </div>
          ) : (
            leads.map((lead) => (
              <div key={lead.id} data-lead-id={lead.id}>
                <LeadCard 
                  lead={lead} 
                  onView={() => onViewLead(lead)}
                  onConvert={() => onConvertLead(lead)}
                  onQuote={() => onCreateQuote(lead)}
                  onDelete={() => onDeleteLead(lead)}
                />
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

export function LeadsKanban({ leads, onViewLead, onConvertLead, onCreateQuote, onDeleteLead }: LeadsKanbanProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: LeadStatus }) => {
      const { error } = await supabase
        .from("leads")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast({ title: "Statut mis à jour" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour", variant: "destructive" });
    },
  });

  const activeLead = activeId ? leads.find((l) => l.id === activeId) : null;

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const leadId = active.id as string;
    const lead = leads.find((l) => l.id === leadId);
    
    if (!lead) return;

    // Find which column was dropped on
    const overElement = document.querySelector(`[data-lead-id="${over.id}"]`);
    const columnElement = overElement?.closest('[data-column]');
    const newStatus = columnElement?.getAttribute('data-column') as LeadStatus;

    // If dropped on a column directly
    if (!newStatus) {
      const directColumn = document.elementFromPoint(
        event.activatorEvent instanceof PointerEvent ? event.activatorEvent.clientX : 0,
        event.activatorEvent instanceof PointerEvent ? event.activatorEvent.clientY : 0
      )?.closest('[data-column]');
      const directStatus = directColumn?.getAttribute('data-column') as LeadStatus;
      
      if (directStatus && directStatus !== lead.status) {
        updateStatusMutation.mutate({ id: leadId, status: directStatus });
      }
      return;
    }

    if (newStatus !== lead.status) {
      updateStatusMutation.mutate({ id: leadId, status: newStatus });
    }
  };

  const getLeadsByStatus = (status: LeadStatus) => {
    return leads.filter((lead) => lead.status === status);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((column) => (
          <DroppableColumn
            key={column.id}
            column={column}
            leads={getLeadsByStatus(column.id)}
            onViewLead={onViewLead}
            onConvertLead={onConvertLead}
            onCreateQuote={onCreateQuote}
            onDeleteLead={onDeleteLead}
          />
        ))}
      </div>

      <DragOverlay>
        {activeLead && (
          <div className="w-[260px]">
            <LeadCard 
              lead={activeLead} 
              isDragging 
              onView={() => {}}
              onConvert={() => {}}
              onQuote={() => {}}
              onDelete={() => {}}
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}