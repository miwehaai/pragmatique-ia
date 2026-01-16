import { useState } from "react";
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
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import SortableBlock from "./SortableBlock";
import {
  Palette,
  Type,
  Layout,
  Image,
} from "lucide-react";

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

interface PDFTemplateDesignerProps {
  blocs: TemplateBlock[];
  styles: TemplateStyles;
  config: TemplateConfig;
  documentType: string;
  onBlocsChange: (blocs: TemplateBlock[]) => void;
  onStylesChange: (styles: TemplateStyles) => void;
  onConfigChange: (config: TemplateConfig) => void;
}

export default function PDFTemplateDesigner({
  blocs,
  styles,
  config,
  documentType,
  onBlocsChange,
  onStylesChange,
  onConfigChange,
}: PDFTemplateDesignerProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px movement before starting drag
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: {
        start: [], // Disable keyboard start - prevents input conflicts
        cancel: ['Escape'],
        end: [],
      },
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = blocs.findIndex((b) => b.id === active.id);
      const newIndex = blocs.findIndex((b) => b.id === over.id);

      // Don't allow moving locked blocks
      if (blocs[oldIndex].locked) return;

      const newBlocs = arrayMove(blocs, oldIndex, newIndex).map((bloc, index) => ({
        ...bloc,
        order: index,
      }));
      onBlocsChange(newBlocs);
    }
  };

  const handleToggleVisibility = (id: string) => {
    const newBlocs = blocs.map((bloc) =>
      bloc.id === id ? { ...bloc, visible: !bloc.visible } : bloc
    );
    onBlocsChange(newBlocs);
  };

  const handleBlockContentChange = (id: string, content: string) => {
    const newBlocs = blocs.map((bloc) =>
      bloc.id === id ? { ...bloc, customContent: content } : bloc
    );
    onBlocsChange(newBlocs);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left: Blocks arrangement */}
      <div className="lg:col-span-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Layout className="h-4 w-4" />
              Structure du document
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Glissez-déposez les blocs pour réorganiser le document. 
              Les blocs verrouillés ne peuvent pas être déplacés.
            </p>
            <ScrollArea className="h-[400px] pr-4">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={blocs.map((b) => b.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2">
                    {blocs
                      .sort((a, b) => a.order - b.order)
                      .map((bloc) => (
                        <SortableBlock
                          key={bloc.id}
                          bloc={bloc}
                          onToggleVisibility={handleToggleVisibility}
                          onContentChange={handleBlockContentChange}
                        />
                      ))}
                  </div>
                </SortableContext>
              </DndContext>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* Right: Styles panel */}
      <div className="space-y-4">
        {/* Logo settings */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Image className="h-4 w-4" />
              Logo
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="showLogo">Afficher le logo</Label>
              <Switch
                id="showLogo"
                checked={config.showLogo}
                onCheckedChange={(checked) =>
                  onConfigChange({ ...config, showLogo: checked })
                }
              />
            </div>
            {config.showLogo && (
              <div className="space-y-2">
                <Label>Position du logo</Label>
                <Select
                  value={config.logoPosition}
                  onValueChange={(value: "left" | "center" | "right") =>
                    onConfigChange({ ...config, logoPosition: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">Gauche</SelectItem>
                    <SelectItem value="center">Centre</SelectItem>
                    <SelectItem value="right">Droite</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Colors */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Palette className="h-4 w-4" />
              Couleurs
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="primaryColor">Couleur principale</Label>
              <div className="flex gap-2">
                <Input
                  id="primaryColor"
                  type="color"
                  value={styles.primaryColor}
                  onChange={(e) =>
                    onStylesChange({ ...styles, primaryColor: e.target.value })
                  }
                  className="w-12 h-10 p-1 cursor-pointer"
                />
                <Input
                  type="text"
                  value={styles.primaryColor}
                  onChange={(e) =>
                    onStylesChange({ ...styles, primaryColor: e.target.value })
                  }
                  className="flex-1 font-mono text-sm"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="secondaryColor">Couleur secondaire</Label>
              <div className="flex gap-2">
                <Input
                  id="secondaryColor"
                  type="color"
                  value={styles.secondaryColor}
                  onChange={(e) =>
                    onStylesChange({ ...styles, secondaryColor: e.target.value })
                  }
                  className="w-12 h-10 p-1 cursor-pointer"
                />
                <Input
                  type="text"
                  value={styles.secondaryColor}
                  onChange={(e) =>
                    onStylesChange({ ...styles, secondaryColor: e.target.value })
                  }
                  className="flex-1 font-mono text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Typography */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Type className="h-4 w-4" />
              Typographie
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Police</Label>
              <Select
                value={styles.fontFamily}
                onValueChange={(value) =>
                  onStylesChange({ ...styles, fontFamily: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="helvetica">Helvetica</SelectItem>
                  <SelectItem value="times">Times New Roman</SelectItem>
                  <SelectItem value="courier">Courier</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex justify-between">
                <Label>Taille en-tête</Label>
                <span className="text-sm text-muted-foreground">{styles.headerFontSize}pt</span>
              </div>
              <Slider
                value={[styles.headerFontSize]}
                onValueChange={([value]) =>
                  onStylesChange({ ...styles, headerFontSize: value })
                }
                min={16}
                max={36}
                step={1}
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between">
                <Label>Taille titres</Label>
                <span className="text-sm text-muted-foreground">{styles.titleFontSize}pt</span>
              </div>
              <Slider
                value={[styles.titleFontSize]}
                onValueChange={([value]) =>
                  onStylesChange({ ...styles, titleFontSize: value })
                }
                min={10}
                max={20}
                step={1}
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between">
                <Label>Taille texte</Label>
                <span className="text-sm text-muted-foreground">{styles.fontSize}pt</span>
              </div>
              <Slider
                value={[styles.fontSize]}
                onValueChange={([value]) =>
                  onStylesChange({ ...styles, fontSize: value })
                }
                min={8}
                max={14}
                step={1}
              />
            </div>
          </CardContent>
        </Card>

        {/* Header/Footer */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Layout className="h-4 w-4" />
              En-tête & Pied de page
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="showHeader">Afficher l'en-tête</Label>
              <Switch
                id="showHeader"
                checked={config.showHeader}
                onCheckedChange={(checked) =>
                  onConfigChange({ ...config, showHeader: checked })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="showFooter">Afficher le pied de page</Label>
              <Switch
                id="showFooter"
                checked={config.showFooter}
                onCheckedChange={(checked) =>
                  onConfigChange({ ...config, showFooter: checked })
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
