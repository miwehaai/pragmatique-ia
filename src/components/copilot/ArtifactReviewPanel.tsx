import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Check,
  X,
  RefreshCw,
  ImageIcon,
  FileText,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  Loader2,
  Download,
  ExternalLink,
} from "lucide-react";
import { useArtifactReview, Artifact } from "@/hooks/useArtifactReview";
import { cn } from "@/lib/utils";

interface ArtifactReviewPanelProps {
  className?: string;
}

export function ArtifactReviewPanel({ className }: ArtifactReviewPanelProps) {
  const [activeTab, setActiveTab] = useState("pending");
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
  const [comment, setComment] = useState("");

  const {
    artifacts,
    isLoading,
    selectedArtifact,
    setSelectedArtifact,
    approve,
    reject,
    requestRevision,
    publish,
    stats,
    isApproving,
    isRejecting,
    isRequestingRevision,
    isPublishing,
  } = useArtifactReview({
    status: activeTab === "pending" ? "ready_for_review" : activeTab === "approved" ? "approved" : "published",
  });

  const getArtifactIcon = (type: string) => {
    switch (type) {
      case "image_generated":
        return <ImageIcon className="w-5 h-5" />;
      case "image_analysis":
        return <Eye className="w-5 h-5" />;
      case "pdf_analysis":
        return <FileText className="w-5 h-5" />;
      default:
        return <FileText className="w-5 h-5" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ready_for_review":
        return (
          <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
            <Clock className="w-3 h-3 mr-1" />
            À valider
          </Badge>
        );
      case "approved":
        return (
          <Badge className="bg-green-500/10 text-green-600 border-green-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Approuvé
          </Badge>
        );
      case "rejected":
        return (
          <Badge className="bg-red-500/10 text-red-600 border-red-500/30">
            <XCircle className="w-3 h-3 mr-1" />
            Rejeté
          </Badge>
        );
      case "published":
        return (
          <Badge className="bg-blue-500/10 text-blue-600 border-blue-500/30">
            <Send className="w-3 h-3 mr-1" />
            Publié
          </Badge>
        );
      default:
        return null;
    }
  };

  const getTypeName = (type: string) => {
    switch (type) {
      case "image_generated":
        return "Image générée";
      case "image_analysis":
        return "Analyse d'image";
      case "pdf_analysis":
        return "Analyse PDF";
      case "text_content":
        return "Contenu texte";
      default:
        return type;
    }
  };

  const handleApprove = () => {
    if (selectedArtifact) {
      approve(selectedArtifact.id);
    }
  };

  const handleReject = () => {
    if (selectedArtifact && comment.trim()) {
      reject(selectedArtifact.id, comment);
      setComment("");
      setRejectDialogOpen(false);
    }
  };

  const handleRequestRevision = () => {
    if (selectedArtifact && comment.trim()) {
      requestRevision(selectedArtifact.id, comment);
      setComment("");
      setRevisionDialogOpen(false);
    }
  };

  const handlePublish = (artifactId: string) => {
    publish(artifactId);
  };

  const renderArtifactCard = (artifact: Artifact) => (
    <Card
      key={artifact.id}
      className={cn(
        "cursor-pointer transition-all hover:shadow-md",
        selectedArtifact?.id === artifact.id && "ring-2 ring-primary"
      )}
      onClick={() => setSelectedArtifact(artifact)}
    >
      <CardContent className="p-4">
        <div className="flex items-start gap-4">
          {/* Preview */}
          {artifact.preview_url && artifact.artifact_type.includes("image") ? (
            <div className="w-20 h-20 rounded-lg overflow-hidden bg-muted shrink-0">
              <img
                src={artifact.preview_url}
                alt={artifact.title || "Preview"}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center shrink-0">
              {getArtifactIcon(artifact.artifact_type)}
            </div>
          )}

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              {getArtifactIcon(artifact.artifact_type)}
              <span className="font-medium text-sm truncate">
                {artifact.title || getTypeName(artifact.artifact_type)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
              {artifact.prompt || artifact.description || "Aucune description"}
            </p>
            <div className="flex items-center gap-2">
              {getStatusBadge(artifact.status)}
              {artifact.revision_count > 0 && (
                <Badge variant="outline" className="text-xs">
                  {artifact.revision_count} révision(s)
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Source info */}
        {artifact.copilot_conversations && (
          <div className="mt-3 pt-3 border-t text-xs text-muted-foreground">
            Source: {artifact.copilot_conversations.source === "whatsapp" ? "WhatsApp" : "App"}
            {artifact.copilot_conversations.external_id && ` (${artifact.copilot_conversations.external_id})`}
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderDetailPanel = () => {
    if (!selectedArtifact) {
      return (
        <div className="h-full flex items-center justify-center text-muted-foreground">
          <p className="text-sm">Sélectionnez un artefact pour voir les détails</p>
        </div>
      );
    }

    return (
      <div className="h-full flex flex-col">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">
              {selectedArtifact.title || getTypeName(selectedArtifact.artifact_type)}
            </h3>
            {getStatusBadge(selectedArtifact.status)}
          </div>
          <p className="text-sm text-muted-foreground">
            Créé le {new Date(selectedArtifact.created_at).toLocaleString("fr-FR")}
          </p>
        </div>

        <ScrollArea className="flex-1 p-4">
          {/* Preview */}
          {selectedArtifact.preview_url && (
            <div className="mb-4">
              {selectedArtifact.artifact_type.includes("image") ? (
                <img
                  src={selectedArtifact.preview_url}
                  alt="Preview"
                  className="w-full rounded-lg border"
                />
              ) : (
                <div className="flex items-center gap-2 p-4 bg-muted rounded-lg">
                  <FileText className="w-8 h-8" />
                  <div>
                    <p className="font-medium">Document</p>
                    <Button variant="link" size="sm" className="h-auto p-0" asChild>
                      <a href={selectedArtifact.preview_url} target="_blank" rel="noopener noreferrer">
                        Ouvrir <ExternalLink className="w-3 h-3 ml-1" />
                      </a>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Prompt */}
          {selectedArtifact.prompt && (
            <div className="mb-4">
              <h4 className="text-sm font-medium mb-1">Prompt</h4>
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                {selectedArtifact.prompt}
              </p>
            </div>
          )}

          {/* Payload content (analysis results) */}
          {selectedArtifact.payload && (
            <div className="mb-4">
              <h4 className="text-sm font-medium mb-1">Résultat</h4>
              <div className="text-sm bg-muted p-3 rounded-lg">
                {(selectedArtifact.payload as Record<string, unknown>).analysis_text ? (
                  <p className="whitespace-pre-wrap">
                    {(selectedArtifact.payload as Record<string, unknown>).analysis_text as string}
                  </p>
                ) : (
                  <pre className="text-xs overflow-auto">
                    {JSON.stringify(selectedArtifact.payload, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          )}

          {/* Review comment */}
          {selectedArtifact.review_comment && (
            <div className="mb-4">
              <h4 className="text-sm font-medium mb-1">Commentaire de révision</h4>
              <p className="text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                {selectedArtifact.review_comment}
              </p>
            </div>
          )}

          {/* Generation time */}
          {selectedArtifact.generation_time_ms && (
            <div className="text-xs text-muted-foreground">
              Temps de génération: {(selectedArtifact.generation_time_ms / 1000).toFixed(2)}s
            </div>
          )}
        </ScrollArea>

        {/* Actions */}
        <div className="p-4 border-t flex flex-wrap gap-2">
          {selectedArtifact.status === "ready_for_review" && (
            <>
              <Button onClick={handleApprove} disabled={isApproving} className="flex-1">
                {isApproving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Check className="w-4 h-4 mr-2" />}
                Approuver
              </Button>
              <Button
                variant="destructive"
                onClick={() => setRejectDialogOpen(true)}
                disabled={isRejecting}
                className="flex-1"
              >
                <X className="w-4 h-4 mr-2" />
                Rejeter
              </Button>
              <Button
                variant="outline"
                onClick={() => setRevisionDialogOpen(true)}
                disabled={isRequestingRevision}
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Révision
              </Button>
            </>
          )}

          {selectedArtifact.status === "approved" && (
            <Button onClick={() => handlePublish(selectedArtifact.id)} disabled={isPublishing} className="flex-1">
              {isPublishing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
              Publier
            </Button>
          )}

          {selectedArtifact.preview_url && (
            <Button variant="outline" asChild>
              <a href={selectedArtifact.preview_url} download>
                <Download className="w-4 h-4 mr-2" />
                Télécharger
              </a>
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Stats */}
      <div className="flex gap-4 mb-4">
        <Card className="flex-1">
          <CardContent className="p-4 flex items-center gap-3">
            <Clock className="w-8 h-8 text-yellow-500" />
            <div>
              <p className="text-2xl font-bold">{stats.pending}</p>
              <p className="text-xs text-muted-foreground">À valider</p>
            </div>
          </CardContent>
        </Card>
        <Card className="flex-1">
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-green-500" />
            <div>
              <p className="text-2xl font-bold">{stats.approved}</p>
              <p className="text-xs text-muted-foreground">Approuvés</p>
            </div>
          </CardContent>
        </Card>
        <Card className="flex-1">
          <CardContent className="p-4 flex items-center gap-3">
            <Send className="w-8 h-8 text-blue-500" />
            <div>
              <p className="text-2xl font-bold">{stats.published}</p>
              <p className="text-xs text-muted-foreground">Publiés</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main content */}
      <div className="flex-1 flex gap-4 min-h-0">
        {/* List */}
        <Card className="w-1/2 flex flex-col">
          <CardHeader className="py-3 px-4 border-b">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="w-full">
                <TabsTrigger value="pending" className="flex-1">
                  À valider ({stats.pending})
                </TabsTrigger>
                <TabsTrigger value="approved" className="flex-1">
                  Approuvés ({stats.approved})
                </TabsTrigger>
                <TabsTrigger value="published" className="flex-1">
                  Publiés ({stats.published})
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="flex-1 p-0 overflow-hidden">
            <ScrollArea className="h-full p-4">
              {isLoading ? (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : artifacts.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-muted-foreground">
                  <p className="text-sm">Aucun artefact</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {artifacts.map(renderArtifactCard)}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Detail */}
        <Card className="w-1/2 flex flex-col">
          {renderDetailPanel()}
        </Card>
      </div>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rejeter l'artefact</DialogTitle>
            <DialogDescription>
              Veuillez indiquer la raison du rejet.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Raison du rejet..."
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={!comment.trim() || isRejecting}>
              {isRejecting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Rejeter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revision Dialog */}
      <Dialog open={revisionDialogOpen} onOpenChange={setRevisionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Demander une révision</DialogTitle>
            <DialogDescription>
              Indiquez les modifications à apporter.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Instructions de révision..."
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevisionDialogOpen(false)}>
              Annuler
            </Button>
            <Button onClick={handleRequestRevision} disabled={!comment.trim() || isRequestingRevision}>
              {isRequestingRevision ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Demander révision
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
