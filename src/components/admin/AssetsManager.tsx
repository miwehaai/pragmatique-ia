import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  Image, 
  Upload, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle,
  Trash2,
  Eye,
  FileImage,
  HardDrive,
  Plus,
  Copy,
  ExternalLink
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Asset {
  name: string;
  id: string;
  created_at: string;
  updated_at: string;
  metadata: Record<string, any> | null;
}

interface AssetConfig {
  key: string;
  label: string;
  description: string;
  acceptedTypes: string[];
  maxSizeKb: number;
  recommendedSize?: string;
}

const PREDEFINED_ASSETS: AssetConfig[] = [
  {
    key: "logo-miweha.svg",
    label: "Logo PDF",
    description: "Logo affiché dans l'en-tête des documents PDF générés",
    acceptedTypes: ["image/png"],
    maxSizeKb: 500,
    recommendedSize: "200x200 px"
  },
  {
    key: "logo-email.png",
    label: "Logo Email",
    description: "Logo affiché dans les emails envoyés",
    acceptedTypes: ["image/png", "image/jpeg", "image/svg+xml"],
    maxSizeKb: 200,
    recommendedSize: "300x100 px"
  },
  {
    key: "favicon.png",
    label: "Favicon Miweha.ai",
    description: "Icône Miweha.ai affichée dans l'onglet du navigateur (référence : favicon-miweha.png)",
    acceptedTypes: ["image/png", "image/x-icon", "image/svg+xml"],
    maxSizeKb: 50,
    recommendedSize: "32x32 px"
  },
  {
    key: "logo-svg.svg",
    label: "Logo SVG",
    description: "Logo vectoriel haute qualité (emails, web)",
    acceptedTypes: ["image/svg+xml"],
    maxSizeKb: 100,
    recommendedSize: "Vectoriel"
  }
];

export default function AssetsManager() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<{ url: string; name: string } | null>(null);
  const [deleteAsset, setDeleteAsset] = useState<string | null>(null);
  const [customUploadName, setCustomUploadName] = useState("");

  // Charger tous les assets
  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.storage
        .from('assets')
        .list('', {
          limit: 100,
          sortBy: { column: 'name', order: 'asc' }
        });

      if (error) throw error;
      setAssets((data || []) as Asset[]);
    } catch (e: any) {
      console.error('Error fetching assets:', e);
      toast.error("Erreur lors du chargement des assets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  // Obtenir l'URL publique d'un asset
  const getAssetUrl = (name: string) => {
    const { data } = supabase.storage
      .from('assets')
      .getPublicUrl(name);
    return data.publicUrl;
  };

  // Vérifier si un asset prédéfini existe
  const assetExists = (key: string) => {
    return assets.some(a => a.name === key);
  };

  // Upload d'un asset
  const handleUpload = async (file: File, assetKey: string, config?: AssetConfig) => {
    if (config) {
      if (!config.acceptedTypes.includes(file.type)) {
        toast.error(`Type de fichier non accepté. Acceptés: ${config.acceptedTypes.join(', ')}`);
        return;
      }
      if (file.size > config.maxSizeKb * 1024) {
        toast.error(`Fichier trop volumineux (max ${config.maxSizeKb} Ko)`);
        return;
      }
    } else {
      if (file.size > 2 * 1024 * 1024) {
        toast.error("Fichier trop volumineux (max 2 Mo)");
        return;
      }
    }

    setUploading(assetKey);
    try {
      // Supprimer l'ancien fichier s'il existe
      await supabase.storage
        .from('assets')
        .remove([assetKey]);

      // Upload du nouveau fichier
      const { error } = await supabase.storage
        .from('assets')
        .upload(assetKey, file, {
          cacheControl: '3600',
          upsert: true
        });

      if (error) throw error;

      toast.success("Asset uploadé avec succès");
      await fetchAssets();
    } catch (error: any) {
      console.error('Error uploading asset:', error);
      toast.error("Erreur lors de l'upload: " + error.message);
    } finally {
      setUploading(null);
    }
  };

  // Supprimer un asset
  const handleDelete = async (name: string) => {
    try {
      const { error } = await supabase.storage
        .from('assets')
        .remove([name]);

      if (error) throw error;

      toast.success("Asset supprimé");
      setDeleteAsset(null);
      await fetchAssets();
    } catch (error: any) {
      console.error('Error deleting asset:', error);
      toast.error("Erreur lors de la suppression: " + error.message);
    }
  };

  // Copier l'URL dans le presse-papier
  const copyUrl = (name: string) => {
    const url = getAssetUrl(name);
    navigator.clipboard.writeText(url);
    toast.success("URL copiée dans le presse-papier");
  };

  // Formater la taille du fichier
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  };

  // Assets personnalisés (non prédéfinis)
  const customAssets = assets.filter(
    a => !PREDEFINED_ASSETS.some(p => p.key === a.name)
  );

  // Calculer la taille totale
  const totalSize = assets.reduce((acc, a) => acc + (a.metadata?.size || 0), 0);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <FileImage className="h-4 w-4" />
              Total assets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assets.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <HardDrive className="h-4 w-4" />
              Espace utilisé
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatSize(totalSize)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Assets configurés
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {PREDEFINED_ASSETS.filter(p => assetExists(p.key)).length}/{PREDEFINED_ASSETS.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assets prédéfinis */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Image className="h-5 w-5" />
              Assets système
            </CardTitle>
            <CardDescription>
              Logos et images utilisés par la plateforme
            </CardDescription>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={fetchAssets}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {PREDEFINED_ASSETS.map(config => {
              const exists = assetExists(config.key);
              const asset = assets.find(a => a.name === config.key);
              const isUploading = uploading === config.key;

              return (
                <div
                  key={config.key}
                  className="flex items-center gap-4 p-4 border rounded-lg bg-card"
                >
                  {/* Aperçu */}
                  <div className="flex-shrink-0">
                    {loading ? (
                      <div className="w-16 h-16 bg-muted rounded-lg flex items-center justify-center">
                        <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
                      </div>
                    ) : exists ? (
                      <div 
                        className="relative w-16 h-16 bg-muted rounded-lg overflow-hidden cursor-pointer hover:ring-2 ring-primary transition-all"
                        onClick={() => setPreviewAsset({ url: getAssetUrl(config.key), name: config.key })}
                      >
                        <img 
                          src={getAssetUrl(config.key) + '?t=' + Date.now()} 
                          alt={config.label}
                          className="w-full h-full object-contain p-1"
                        />
                        <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center bg-green-500">
                          <CheckCircle2 className="h-3 w-3" />
                        </Badge>
                      </div>
                    ) : (
                      <div className="w-16 h-16 bg-muted rounded-lg flex flex-col items-center justify-center border-2 border-dashed border-muted-foreground/30">
                        <AlertCircle className="h-5 w-5 text-amber-500 mb-0.5" />
                        <span className="text-[10px] text-muted-foreground">Vide</span>
                      </div>
                    )}
                  </div>

                  {/* Infos */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium">{config.label}</h4>
                      {exists && asset?.metadata?.size && (
                        <Badge variant="secondary" className="text-xs">
                          {formatSize(asset.metadata.size)}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {config.description}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {config.acceptedTypes.map(t => t.split('/')[1].toUpperCase()).join(', ')} • 
                      Max {config.maxSizeKb} Ko
                      {config.recommendedSize && ` • ${config.recommendedSize}`}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {exists && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setPreviewAsset({ url: getAssetUrl(config.key), name: config.key })}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => copyUrl(config.key)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                    <Button
                      variant={exists ? "outline" : "default"}
                      size="sm"
                      disabled={isUploading}
                      asChild
                    >
                      <label className="cursor-pointer">
                        <Upload className="h-4 w-4 mr-2" />
                        {isUploading ? "..." : exists ? "Remplacer" : "Ajouter"}
                        <input
                          type="file"
                          accept={config.acceptedTypes.join(',')}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUpload(file, config.key, config);
                            e.target.value = '';
                          }}
                          disabled={isUploading}
                        />
                      </label>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Assets personnalisés */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileImage className="h-5 w-5" />
              Assets personnalisés
            </CardTitle>
            <CardDescription>
              Images et fichiers uploadés manuellement
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Input
              placeholder="nom-du-fichier.png"
              value={customUploadName}
              onChange={(e) => setCustomUploadName(e.target.value.toLowerCase().replace(/[^a-z0-9.-]/g, '-'))}
              className="w-48"
            />
            <Button
              variant="default"
              size="sm"
              disabled={!customUploadName || uploading === 'custom'}
              asChild
            >
              <label className="cursor-pointer">
                <Plus className="h-4 w-4 mr-2" />
                Ajouter
                <input
                  type="file"
                  accept="image/*,.svg,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file && customUploadName) {
                      handleUpload(file, customUploadName);
                      setCustomUploadName('');
                    }
                    e.target.value = '';
                  }}
                  disabled={!customUploadName || uploading === 'custom'}
                />
              </label>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {customAssets.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileImage className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p>Aucun asset personnalisé</p>
              <p className="text-xs">Ajoutez des images en spécifiant un nom de fichier ci-dessus</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {customAssets.map(asset => (
                <div
                  key={asset.name}
                  className="group relative border rounded-lg overflow-hidden bg-muted"
                >
                  <div 
                    className="aspect-square cursor-pointer"
                    onClick={() => setPreviewAsset({ url: getAssetUrl(asset.name), name: asset.name })}
                  >
                    <img
                      src={getAssetUrl(asset.name)}
                      alt={asset.name}
                      className="w-full h-full object-contain p-2"
                    />
                  </div>
                  
                  {/* Overlay actions */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setPreviewAsset({ url: getAssetUrl(asset.name), name: asset.name })}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => copyUrl(asset.name)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setDeleteAsset(asset.name)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Nom du fichier */}
                  <div className="p-2 border-t bg-card">
                    <p className="text-xs font-medium truncate">{asset.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatSize(asset.metadata?.size || 0)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog de prévisualisation */}
      <Dialog open={!!previewAsset} onOpenChange={() => setPreviewAsset(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{previewAsset?.name}</span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => previewAsset && copyUrl(previewAsset.name)}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copier l'URL
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <a href={previewAsset?.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Ouvrir
                  </a>
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center bg-muted rounded-lg p-4 min-h-[300px]">
            {previewAsset && (
              <img
                src={previewAsset.url}
                alt={previewAsset.name}
                className="max-w-full max-h-[500px] object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de suppression */}
      <AlertDialog open={!!deleteAsset} onOpenChange={() => setDeleteAsset(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cet asset ?</AlertDialogTitle>
            <AlertDialogDescription>
              L'asset "{deleteAsset}" sera définitivement supprimé. 
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteAsset && handleDelete(deleteAsset)}
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
