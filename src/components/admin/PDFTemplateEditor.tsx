import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { 
  FileText, 
  Receipt, 
  FileCheck, 
  Shield, 
  Users, 
  Headphones,
  Settings,
  Eye,
  Save,
  RotateCcw
} from "lucide-react";
import PDFTemplateDesigner from "./PDFTemplateDesigner";
import PDFTemplatePreview from "./PDFTemplatePreview";

interface TemplateBlock {
  id: string;
  type: string;
  label: string;
  order: number;
  visible: boolean;
  locked: boolean;
  customContent?: string;
}

interface TemplateStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  headerFontSize: number;
  titleFontSize: number;
}

interface TemplateConfig {
  showLogo: boolean;
  logoPosition: "left" | "center" | "right";
  showHeader: boolean;
  showFooter: boolean;
}

interface PDFTemplate {
  id: string;
  type_document: string;
  nom_affiche: string;
  description: string | null;
  configuration: TemplateConfig;
  blocs: TemplateBlock[];
  styles_globaux: TemplateStyles;
  actif: boolean;
  created_at: string;
  updated_at: string;
}

const documentTypeIcons: Record<string, React.ReactNode> = {
  quote: <FileText className="h-5 w-5" />,
  invoice: <Receipt className="h-5 w-5" />,
  deposit_invoice: <FileCheck className="h-5 w-5" />,
  nda: <Shield className="h-5 w-5" />,
  subcontract: <Users className="h-5 w-5" />,
  support_contract: <Headphones className="h-5 w-5" />,
};

export default function PDFTemplateEditor() {
  const [selectedTemplate, setSelectedTemplate] = useState<PDFTemplate | null>(null);
  const [editedBlocs, setEditedBlocs] = useState<TemplateBlock[]>([]);
  const [editedStyles, setEditedStyles] = useState<TemplateStyles | null>(null);
  const [editedConfig, setEditedConfig] = useState<TemplateConfig | null>(null);
  const [activeTab, setActiveTab] = useState<"design" | "preview">("design");
  const queryClient = useQueryClient();

  const { data: templates, isLoading } = useQuery({
    queryKey: ["pdf-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("modeles_pdf")
        .select("*")
        .order("type_document");
      
      if (error) throw error;
      return data as unknown as PDFTemplate[];
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (template: PDFTemplate) => {
      const { error } = await supabase
        .from("modeles_pdf")
        .update({
          blocs: JSON.parse(JSON.stringify(editedBlocs)),
          styles_globaux: JSON.parse(JSON.stringify(editedStyles)),
          configuration: JSON.parse(JSON.stringify(editedConfig)),
          updated_at: new Date().toISOString(),
        })
        .eq("id", template.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-templates"] });
      toast.success("Modèle sauvegardé avec succès");
    },
    onError: (error) => {
      console.error("Error saving template:", error);
      toast.error("Erreur lors de la sauvegarde");
    },
  });

  useEffect(() => {
    if (selectedTemplate) {
      setEditedBlocs(selectedTemplate.blocs);
      setEditedStyles(selectedTemplate.styles_globaux);
      setEditedConfig(selectedTemplate.configuration);
    }
  }, [selectedTemplate]);

  const handleSelectTemplate = (template: PDFTemplate) => {
    setSelectedTemplate(template);
  };

  const handleSave = () => {
    if (selectedTemplate) {
      updateMutation.mutate(selectedTemplate);
    }
  };

  const handleReset = () => {
    if (selectedTemplate) {
      setEditedBlocs(selectedTemplate.blocs);
      setEditedStyles(selectedTemplate.styles_globaux);
      setEditedConfig(selectedTemplate.configuration);
      toast.info("Modifications annulées");
    }
  };

  const hasChanges = selectedTemplate && (
    JSON.stringify(editedBlocs) !== JSON.stringify(selectedTemplate.blocs) ||
    JSON.stringify(editedStyles) !== JSON.stringify(selectedTemplate.styles_globaux) ||
    JSON.stringify(editedConfig) !== JSON.stringify(selectedTemplate.configuration)
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Template selector */}
      <Card>
        <CardHeader>
          <CardTitle>Modèles de documents</CardTitle>
          <CardDescription>
            Sélectionnez un modèle pour personnaliser son design
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {templates?.map((template) => (
              <Button
                key={template.id}
                variant={selectedTemplate?.id === template.id ? "default" : "outline"}
                className="flex flex-col h-auto py-4 px-3 gap-2"
                onClick={() => handleSelectTemplate(template)}
              >
                {documentTypeIcons[template.type_document]}
                <span className="text-xs font-medium">{template.nom_affiche}</span>
                {template.actif && (
                  <Badge variant="secondary" className="text-[10px]">
                    Actif
                  </Badge>
                )}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Editor */}
      {selectedTemplate && editedStyles && editedConfig && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
            <div className="flex items-center gap-3">
              {documentTypeIcons[selectedTemplate.type_document]}
              <div>
                <CardTitle>{selectedTemplate.nom_affiche}</CardTitle>
                <CardDescription>{selectedTemplate.description}</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {hasChanges && (
                <Badge variant="outline" className="bg-amber-500/10 text-amber-600">
                  Modifications non sauvegardées
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleReset}
                disabled={!hasChanges}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Annuler
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={!hasChanges || updateMutation.isPending}
              >
                <Save className="h-4 w-4 mr-2" />
                Sauvegarder
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "design" | "preview")}>
              <TabsList className="mb-4">
                <TabsTrigger value="design" className="flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Design
                </TabsTrigger>
                <TabsTrigger value="preview" className="flex items-center gap-2">
                  <Eye className="h-4 w-4" />
                  Aperçu
                </TabsTrigger>
              </TabsList>

              <TabsContent value="design" className="mt-0">
                <PDFTemplateDesigner
                  blocs={editedBlocs}
                  styles={editedStyles}
                  config={editedConfig}
                  documentType={selectedTemplate.type_document}
                  onBlocsChange={setEditedBlocs}
                  onStylesChange={setEditedStyles}
                  onConfigChange={setEditedConfig}
                />
              </TabsContent>

              <TabsContent value="preview" className="mt-0">
                <PDFTemplatePreview
                  blocs={editedBlocs}
                  styles={editedStyles}
                  config={editedConfig}
                  documentType={selectedTemplate.type_document}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
