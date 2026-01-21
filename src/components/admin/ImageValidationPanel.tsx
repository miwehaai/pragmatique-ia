import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Image as ImageIcon,
  Check,
  X,
  RefreshCw,
  Clock,
  Eye,
  Download,
  Bot,
  Building,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  MessageSquare,
} from "lucide-react";

interface GeneratedImage {
  id: string;
  prompt: string;
  negative_prompt: string | null;
  workflow_name: string | null;
  image_url: string | null;
  thumbnail_url: string | null;
  status: "generating" | "pending" | "approved" | "rejected" | "revision_requested";
  rejection_reason: string | null;
  revision_notes: string | null;
  revision_count: number;
  created_at: string;
  reviewed_at: string | null;
  generation_time_ms: number | null;
  agents?: { nom: string; nom_agent: string | null } | null;
  clients?: { nom_entreprise: string } | null;
}

export function ImageValidationPanel() {
  const queryClient = useQueryClient();
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [revisionNotes, setRevisionNotes] = useState("");
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showRevisionDialog, setShowRevisionDialog] = useState(false);
  const [activeTab, setActiveTab] = useState("pending");

  // Fetch images by status
  const { data: images = [], isLoading } = useQuery({
    queryKey: ["generated-images", activeTab],
    queryFn: async () => {
      const query = supabase
        .from("generated_images")
        .select(`
          *,
          agents (nom, nom_agent),
          clients (nom_entreprise)
        `)
        .order("created_at", { ascending: false });

      if (activeTab !== "all") {
        query.eq("status", activeTab);
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      return data as GeneratedImage[];
    },
    refetchInterval: activeTab === "pending" ? 30000 : false,
  });

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: async (imageId: string) => {
      const { error } = await supabase
        .from("generated_images")
        .update({
          status: "approved",
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", imageId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["generated-images"] });
      toast.success("Image approuvée");
      setSelectedImage(null);
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de l'approbation");
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ imageId, reason }: { imageId: string; reason: string }) => {
      const { error } = await supabase
        .from("generated_images")
        .update({
          status: "rejected",
          rejection_reason: reason,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", imageId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["generated-images"] });
      toast.success("Image rejetée");
      setShowRejectDialog(false);
      setSelectedImage(null);
      setRejectionReason("");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors du rejet");
    },
  });

  // Request revision mutation
  const revisionMutation = useMutation({
    mutationFn: async ({ imageId, notes }: { imageId: string; notes: string }) => {
      const { data: currentImage } = await supabase
        .from("generated_images")
        .select("revision_count")
        .eq("id", imageId)
        .single();

      const { error } = await supabase
        .from("generated_images")
        .update({
          status: "revision_requested",
          revision_notes: notes,
          revision_count: (currentImage?.revision_count || 0) + 1,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", imageId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["generated-images"] });
      toast.success("Demande de révision envoyée");
      setShowRevisionDialog(false);
      setSelectedImage(null);
      setRevisionNotes("");
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de la demande de révision");
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "generating":
        return (
          <Badge className="bg-blue-500 text-white gap-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            Génération
          </Badge>
        );
      case "pending":
        return (
          <Badge className="bg-amber-500 text-white gap-1">
            <Clock className="w-3 h-3" />
            En attente
          </Badge>
        );
      case "approved":
        return (
          <Badge className="bg-green-500 text-white gap-1">
            <CheckCircle2 className="w-3 h-3" />
            Approuvée
          </Badge>
        );
      case "rejected":
        return (
          <Badge className="bg-red-500 text-white gap-1">
            <XCircle className="w-3 h-3" />
            Rejetée
          </Badge>
        );
      case "revision_requested":
        return (
          <Badge className="bg-purple-500 text-white gap-1">
            <MessageSquare className="w-3 h-3" />
            Révision
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const pendingCount = images.filter((img) => img.status === "pending").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <ImageIcon className="w-5 h-5" />
            Validation des images générées
          </h2>
          <p className="text-muted-foreground text-sm">
            Approuvez ou rejetez les images générées par les agents IA
          </p>
        </div>
        {pendingCount > 0 && (
          <Badge className="bg-amber-500 text-white text-lg px-3 py-1">
            {pendingCount} en attente
          </Badge>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span className="text-sm text-muted-foreground">En attente</span>
            </div>
            <p className="text-2xl font-bold">
              {images.filter((i) => i.status === "pending").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-500" />
              <span className="text-sm text-muted-foreground">Approuvées</span>
            </div>
            <p className="text-2xl font-bold">
              {images.filter((i) => i.status === "approved").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <XCircle className="w-4 h-4 text-red-500" />
              <span className="text-sm text-muted-foreground">Rejetées</span>
            </div>
            <p className="text-2xl font-bold">
              {images.filter((i) => i.status === "rejected").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-purple-500" />
              <span className="text-sm text-muted-foreground">Révisions</span>
            </div>
            <p className="text-2xl font-bold">
              {images.filter((i) => i.status === "revision_requested").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-blue-500" />
              <span className="text-sm text-muted-foreground">En cours</span>
            </div>
            <p className="text-2xl font-bold">
              {images.filter((i) => i.status === "generating").length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending" className="gap-1">
            <Clock className="w-4 h-4" />
            En attente
            {pendingCount > 0 && (
              <Badge variant="secondary" className="ml-1">
                {pendingCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="approved" className="gap-1">
            <Check className="w-4 h-4" />
            Approuvées
          </TabsTrigger>
          <TabsTrigger value="rejected" className="gap-1">
            <X className="w-4 h-4" />
            Rejetées
          </TabsTrigger>
          <TabsTrigger value="revision_requested" className="gap-1">
            <RefreshCw className="w-4 h-4" />
            Révisions
          </TabsTrigger>
          <TabsTrigger value="all" className="gap-1">
            <ImageIcon className="w-4 h-4" />
            Toutes
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
          ) : images.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ImageIcon className="w-16 h-16 mx-auto mb-4 opacity-20" />
              <p>Aucune image dans cette catégorie</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {images.map((image) => (
                <Card key={image.id} className="overflow-hidden group">
                  <div className="aspect-square relative bg-muted">
                    {image.image_url ? (
                      <img
                        src={image.thumbnail_url || image.image_url}
                        alt={image.prompt}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        {image.status === "generating" ? (
                          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                        ) : (
                          <AlertTriangle className="w-8 h-8 text-muted-foreground" />
                        )}
                      </div>
                    )}
                    <div className="absolute top-2 right-2">
                      {getStatusBadge(image.status)}
                    </div>
                    {image.revision_count > 0 && (
                      <Badge
                        variant="secondary"
                        className="absolute top-2 left-2"
                      >
                        v{image.revision_count + 1}
                      </Badge>
                    )}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setSelectedImage(image)}
                      >
                        <Eye className="w-4 h-4 mr-1" />
                        Voir
                      </Button>
                      {image.image_url && (
                        <Button
                          size="sm"
                          variant="secondary"
                          asChild
                        >
                          <a href={image.image_url} download target="_blank">
                            <Download className="w-4 h-4" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                  <CardContent className="p-3">
                    <p className="text-sm line-clamp-2 mb-2">{image.prompt}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {image.agents && (
                        <span className="flex items-center gap-1">
                          <Bot className="w-3 h-3" />
                          {image.agents.nom_agent || image.agents.nom}
                        </span>
                      )}
                      {image.clients && (
                        <span className="flex items-center gap-1">
                          <Building className="w-3 h-3" />
                          {image.clients.nom_entreprise}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(new Date(image.created_at), "dd/MM HH:mm", { locale: fr })}
                    </p>

                    {/* Quick actions for pending */}
                    {image.status === "pending" && (
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => approveMutation.mutate(image.id)}
                          disabled={approveMutation.isPending}
                        >
                          <Check className="w-4 h-4 mr-1" />
                          Approuver
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            setSelectedImage(image);
                            setShowRejectDialog(true);
                          }}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedImage(image);
                            setShowRevisionDialog(true);
                          }}
                        >
                          <RefreshCw className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Image Detail Dialog */}
      <Dialog open={!!selectedImage && !showRejectDialog && !showRevisionDialog} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Détail de l'image</DialogTitle>
          </DialogHeader>
          {selectedImage && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="aspect-square bg-muted rounded-lg overflow-hidden">
                {selectedImage.image_url ? (
                  <img
                    src={selectedImage.image_url}
                    alt={selectedImage.prompt}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <AlertTriangle className="w-12 h-12 text-muted-foreground" />
                  </div>
                )}
              </div>
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium mb-1">Statut</h4>
                  {getStatusBadge(selectedImage.status)}
                </div>
                <div>
                  <h4 className="font-medium mb-1">Prompt</h4>
                  <p className="text-sm text-muted-foreground">{selectedImage.prompt}</p>
                </div>
                {selectedImage.negative_prompt && (
                  <div>
                    <h4 className="font-medium mb-1">Prompt négatif</h4>
                    <p className="text-sm text-muted-foreground">{selectedImage.negative_prompt}</p>
                  </div>
                )}
                {selectedImage.workflow_name && (
                  <div>
                    <h4 className="font-medium mb-1">Workflow</h4>
                    <Badge variant="outline">{selectedImage.workflow_name}</Badge>
                  </div>
                )}
                {selectedImage.rejection_reason && (
                  <div>
                    <h4 className="font-medium mb-1 text-red-600">Raison du rejet</h4>
                    <p className="text-sm text-red-600">{selectedImage.rejection_reason}</p>
                  </div>
                )}
                {selectedImage.revision_notes && (
                  <div>
                    <h4 className="font-medium mb-1 text-purple-600">Notes de révision</h4>
                    <p className="text-sm text-purple-600">{selectedImage.revision_notes}</p>
                  </div>
                )}
                <div className="flex gap-2 text-xs text-muted-foreground">
                  <span>Créé: {format(new Date(selectedImage.created_at), "dd/MM/yyyy HH:mm", { locale: fr })}</span>
                  {selectedImage.generation_time_ms && (
                    <span>• Temps: {(selectedImage.generation_time_ms / 1000).toFixed(1)}s</span>
                  )}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            {selectedImage?.status === "pending" && (
              <div className="flex gap-2 w-full">
                <Button
                  className="flex-1"
                  onClick={() => approveMutation.mutate(selectedImage.id)}
                  disabled={approveMutation.isPending}
                >
                  <Check className="w-4 h-4 mr-1" />
                  Approuver
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowRevisionDialog(true)}
                >
                  <RefreshCw className="w-4 h-4 mr-1" />
                  Révision
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setShowRejectDialog(true)}
                >
                  <X className="w-4 h-4 mr-1" />
                  Rejeter
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-600">Rejeter l'image</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Indiquez la raison du rejet pour aider l'agent à s'améliorer.
            </p>
            <Textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Ex: L'image ne correspond pas au brief, qualité insuffisante..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedImage) {
                  rejectMutation.mutate({
                    imageId: selectedImage.id,
                    reason: rejectionReason,
                  });
                }
              }}
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
            >
              Confirmer le rejet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revision Dialog */}
      <Dialog open={showRevisionDialog} onOpenChange={setShowRevisionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-purple-600">Demander une révision</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Décrivez les modifications souhaitées pour que l'agent puisse régénérer l'image.
            </p>
            <Textarea
              value={revisionNotes}
              onChange={(e) => setRevisionNotes(e.target.value)}
              placeholder="Ex: Ajuster les couleurs, modifier la composition, ajouter un élément..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRevisionDialog(false)}>
              Annuler
            </Button>
            <Button
              onClick={() => {
                if (selectedImage) {
                  revisionMutation.mutate({
                    imageId: selectedImage.id,
                    notes: revisionNotes,
                  });
                }
              }}
              disabled={!revisionNotes.trim() || revisionMutation.isPending}
            >
              <RefreshCw className="w-4 h-4 mr-1" />
              Demander la révision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
