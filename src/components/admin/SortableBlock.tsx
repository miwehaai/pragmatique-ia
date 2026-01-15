import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  GripVertical, 
  Eye, 
  EyeOff, 
  Lock,
  FileText,
  User,
  Info,
  Table,
  Calculator,
  CreditCard,
  Calendar,
  StickyNote,
  PenTool,
  FileSignature,
  Users,
  List,
  Hash
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TemplateBlock {
  id: string;
  type: string;
  label: string;
  order: number;
  visible: boolean;
  locked: boolean;
  customContent?: string;
}

interface SortableBlockProps {
  bloc: TemplateBlock;
  onToggleVisibility: (id: string) => void;
  onContentChange: (id: string, content: string) => void;
}

const blockTypeIcons: Record<string, React.ReactNode> = {
  header: <FileText className="h-4 w-4" />,
  client_info: <User className="h-4 w-4" />,
  document_info: <Info className="h-4 w-4" />,
  items_table: <Table className="h-4 w-4" />,
  totals: <Calculator className="h-4 w-4" />,
  payment_terms: <CreditCard className="h-4 w-4" />,
  payment_info: <CreditCard className="h-4 w-4" />,
  validity: <Calendar className="h-4 w-4" />,
  due_date: <Calendar className="h-4 w-4" />,
  notes: <StickyNote className="h-4 w-4" />,
  signature_zone: <PenTool className="h-4 w-4" />,
  footer: <FileSignature className="h-4 w-4" />,
  title: <Hash className="h-4 w-4" />,
  parties: <Users className="h-4 w-4" />,
  articles: <List className="h-4 w-4" />,
  deposit_reference: <FileText className="h-4 w-4" />,
  deposit_amounts: <Calculator className="h-4 w-4" />,
};

export default function SortableBlock({
  bloc,
  onToggleVisibility,
  onContentChange,
}: SortableBlockProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: bloc.id,
    disabled: bloc.locked,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg border bg-card",
        isDragging && "opacity-50 shadow-lg",
        bloc.locked && "bg-muted/50",
        !bloc.visible && "opacity-60"
      )}
    >
      {/* Drag handle */}
      <div
        {...attributes}
        {...listeners}
        className={cn(
          "cursor-grab active:cursor-grabbing p-1 rounded hover:bg-accent",
          bloc.locked && "cursor-not-allowed opacity-50"
        )}
      >
        <GripVertical className="h-4 w-4 text-muted-foreground" />
      </div>

      {/* Icon */}
      <div className="text-muted-foreground">
        {blockTypeIcons[bloc.type] || <FileText className="h-4 w-4" />}
      </div>

      {/* Label */}
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("font-medium text-sm", !bloc.visible && "text-muted-foreground")}>
            {bloc.label}
          </span>
          {bloc.locked && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              <Lock className="h-2.5 w-2.5 mr-1" />
              Requis
            </Badge>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          Type: {bloc.type}
        </span>
      </div>

      {/* Visibility toggle */}
      {!bloc.locked && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onToggleVisibility(bloc.id)}
          className="h-8 w-8 p-0"
        >
          {bloc.visible ? (
            <Eye className="h-4 w-4 text-green-600" />
          ) : (
            <EyeOff className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>
      )}
    </div>
  );
}
