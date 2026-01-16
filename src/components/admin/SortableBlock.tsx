import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import VariableAutocomplete from "./VariableAutocomplete";
import VariablePreview from "./VariablePreview";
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
  Edit3,
  Sparkles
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
  aides_subventions: <Sparkles className="h-4 w-4" />,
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
  "aides_subventions",
];

// Comprehensive placeholder text for different block types with all variables
const placeholderContent: Record<string, string> = {
  notes: "Merci pour votre confiance.\n\nN'hésitez pas à nous contacter pour toute question concernant ce document.\nNotre équipe reste à votre disposition pour vous accompagner dans votre projet.",
  payment_terms: "Conditions de paiement :\n• Acompte de {pourcentage_acompte} à la commande, soit {montant_acompte}\n• Solde de {montant_ttc} à réception de la facture\n• Paiement par virement bancaire sous 30 jours",
  payment_info: "Coordonnées bancaires pour le règlement :\nBanque: Crédit Mutuel\nIBAN: {entreprise_iban}\nBIC: CMCIFR2A\n\nMerci de mentionner le numéro de document {document_number} lors du virement.",
  validity: "Ce devis est valable {duree_validite} à compter de sa date d'émission ({date_emission}).\nPassé ce délai, les tarifs pourront être révisés.",
  footer: "{entreprise_name} - SAS au capital de 10 000€\nSIRET: {entreprise_siret} - RCS Lyon\n{entreprise_address}\nEmail: {entreprise_email} - Tél: {entreprise_phone}",
  articles: "ARTICLE 1 - OBJET\nLe présent contrat a pour objet de définir les conditions dans lesquelles {entreprise_name} s'engage à fournir à {client_name} les prestations décrites.\n\nARTICLE 2 - DURÉE\nLe présent contrat prend effet à la date de signature.\n\nARTICLE 3 - PRIX ET PAIEMENT\nLe prix total s'élève à {montant_ttc} TTC.\nUn acompte de {pourcentage_acompte} sera versé à la signature.\n\nARTICLE 4 - PROPRIÉTÉ INTELLECTUELLE\nL'ensemble des livrables restera la propriété exclusive du Client après paiement intégral.",
  legal_mentions: "MENTIONS LÉGALES\n\n{entreprise_name} - SAS au capital de 10 000€\nSIRET: {entreprise_siret}\nRCS Lyon - N° TVA: FR12345678901\n\nConformément à la loi n°2004-575 du 21 juin 2004.",
  conditions: "CONDITIONS GÉNÉRALES DE VENTE\n\n1. ACCEPTATION\nToute commande implique l'acceptation des présentes conditions.\n\n2. PRIX\nPrix total: {montant_ttc} (TVA: {taux_tva})\n\n3. PAIEMENT\nPaiement par virement sous 30 jours.\n\n4. LITIGES\nTribunaux de Lyon compétents.",
  confidentiality: "CLAUSE DE CONFIDENTIALITÉ\n\nLes parties s'engagent à :\n• Maintenir confidentielles toutes les informations échangées\n• Ne pas divulguer à des tiers sans accord préalable\n• Utiliser ces informations uniquement aux fins du contrat\n\nDurée: 5 ans après la fin du contrat.",
  aides_subventions: "AIDES & SUBVENTIONS\n\nLes aides et subventions suivantes sont applicables à ce projet :\n• {aide_nom} : {aide_montant} (versée au {aide_beneficiaire})\n\nTotal des aides : {total_aides}\nReste à charge client après déduction des aides : {reste_a_charge}",
};

export default function SortableBlock({
  bloc,
  onToggleVisibility,
  onContentChange,
}: SortableBlockProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("edit");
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

  // Get preview content (use placeholder if no custom content)
  const previewContent = bloc.customContent || placeholderContent[bloc.type] || "";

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

        {/* Editable content area with tabs */}
        {isEditable && (
          <CollapsibleContent>
            <div className="px-3 pb-3 pt-0">
              <div className="border-t pt-3">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <div className="flex items-center justify-between mb-3">
                    <TabsList className="h-8">
                      <TabsTrigger value="edit" className="text-xs px-3 h-7">
                        <Edit3 className="h-3 w-3 mr-1.5" />
                        Édition
                      </TabsTrigger>
                      <TabsTrigger value="preview" className="text-xs px-3 h-7">
                        <Sparkles className="h-3 w-3 mr-1.5" />
                        Aperçu
                      </TabsTrigger>
                    </TabsList>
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
                  
                  <TabsContent value="edit" className="mt-0">
                    <VariableAutocomplete
                      value={bloc.customContent || ""}
                      onChange={handleContentChange}
                      placeholder={placeholderContent[bloc.type] || "Contenu personnalisé..."}
                    />
                  </TabsContent>
                  
                  <TabsContent value="preview" className="mt-0">
                    <VariablePreview content={previewContent} />
                  </TabsContent>
                </Tabs>
              </div>
            </div>
          </CollapsibleContent>
        )}
      </Collapsible>
    </div>
  );
}
