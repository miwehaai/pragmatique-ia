import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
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
  Hash,
  ChevronDown,
  ChevronRight,
  Edit3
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
  legal_mentions: <FileSignature className="h-4 w-4" />,
  conditions: <List className="h-4 w-4" />,
  confidentiality: <Lock className="h-4 w-4" />,
};

// Blocks that support custom text content editing
const editableBlockTypes = [
  "notes",
  "payment_terms",
  "payment_info",
  "validity",
  "footer",
  "articles",
  "legal_mentions",
  "conditions",
  "confidentiality",
];

// Placeholder text for different block types
const placeholderContent: Record<string, string> = {
  notes: "Notes additionnelles pour le document...",
  payment_terms: "Conditions de paiement : \n- Acompte de 30% à la commande\n- Solde à réception de la facture",
  payment_info: "Règlement par virement bancaire :\nIBAN: FR76 XXXX XXXX XXXX\nBIC: XXXXXXXX",
  validity: "Ce devis est valable 30 jours à compter de sa date d'émission.",
  footer: "IA Partners SAS - Capital : 10 000€ - SIRET : XXX XXX XXX XXXXX\nwww.ia-partners.fr - contact@ia-partners.fr",
  articles: "Article 1 - Objet\nLe présent accord définit les conditions...\n\nArticle 2 - Durée\nCet accord est conclu pour une durée de...",
  legal_mentions: "Mentions légales obligatoires...\nConformément à la loi...",
  conditions: "Conditions générales de vente...\n1. Acceptation des conditions\n2. Prix et paiement\n3. Livraison",
  confidentiality: "Les parties s'engagent à maintenir confidentielles toutes les informations échangées dans le cadre de cette collaboration...",
};

export default function SortableBlock({
  bloc,
  onToggleVisibility,
  onContentChange,
}: SortableBlockProps) {
  const [isOpen, setIsOpen] = useState(false);
  const isEditable = editableBlockTypes.includes(bloc.type);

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

  const handleContentChange = (content: string) => {
    onContentChange(bloc.id, content);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-lg border bg-card",
        isDragging && "opacity-50 shadow-lg",
        bloc.locked && "bg-muted/50",
        !bloc.visible && "opacity-60"
      )}
    >
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div className="flex items-center gap-3 p-3">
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
              {isEditable && bloc.customContent && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary">
                  <Edit3 className="h-2.5 w-2.5 mr-1" />
                  Personnalisé
                </Badge>
              )}
            </div>
            <span className="text-xs text-muted-foreground">
              Type: {bloc.type}
            </span>
          </div>

          {/* Edit toggle for editable blocks */}
          {isEditable && bloc.visible && (
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
              >
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-primary" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </CollapsibleTrigger>
          )}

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

        {/* Editable content area */}
        {isEditable && (
          <CollapsibleContent>
            <div className="px-3 pb-3 pt-0">
              <div className="border-t pt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Contenu personnalisé
                  </span>
                  {bloc.customContent && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-xs text-muted-foreground hover:text-destructive"
                      onClick={() => handleContentChange("")}
                    >
                      Réinitialiser
                    </Button>
                  )}
                </div>
                <Textarea
                  value={bloc.customContent || ""}
                  onChange={(e) => handleContentChange(e.target.value)}
                  placeholder={placeholderContent[bloc.type] || "Contenu personnalisé..."}
                  className="min-h-[120px] text-sm font-mono"
                />
                <p className="text-[10px] text-muted-foreground mt-2">
                  Laissez vide pour utiliser le contenu par défaut. Les variables comme {"{client_name}"} seront remplacées automatiquement.
                </p>
              </div>
            </div>
          </CollapsibleContent>
        )}
      </Collapsible>
    </div>
  );
}
