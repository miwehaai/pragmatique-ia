import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { 
  FileSignature, 
  Download, 
  CheckCircle2, 
  XCircle, 
  Loader2,
  AlertTriangle,
  FileText,
  Eraser,
  Pen
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface SignatureData {
  id: string;
  document_id: string;
  signataire_nom: string;
  signataire_email: string;
  demandeur_email: string;
  statut: string;
  date_expiration: string;
  documents: {
    titre_affiche: string;
    fichier_joint: string | null;
  } | null;
}

export default function SignaturePage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const [refuseReason, setRefuseReason] = useState("");
  const [showRefuseForm, setShowRefuseForm] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Fetch signature request by token
  const { data: signatureData, isLoading, error } = useQuery({
    queryKey: ["signature-token", token],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("demandes_signature")
        .select(`
          id,
          document_id,
          signataire_nom,
          signataire_email,
          demandeur_email,
          statut,
          date_expiration,
          documents:document_id (titre_affiche, fichier_joint)
        `)
        .eq("token", token)
        .single();

      if (error) throw error;
      return data as SignatureData;
    },
    enabled: !!token,
  });

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);

    // Set drawing style
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Fill white background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, [signatureData]);

  const getMousePos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const getTouchPos = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    return {
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top,
    };
  };

  const startDrawing = (pos: { x: number; y: number }) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    setIsDrawing(true);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const draw = (pos: { x: number; y: number }) => {
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return;

    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setHasSignature(true);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  const handleSign = async () => {
    if (!hasSignature) {
      toast.error("Veuillez dessiner votre signature");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsProcessing(true);
    try {
      const signatureDataUrl = canvas.toDataURL("image/png");

      const { data, error } = await supabase.functions.invoke("process-signature", {
        body: {
          token,
          action: "sign",
          signature_data: signatureDataUrl,
        },
      });

      if (error) throw error;

      toast.success("Document signé avec succès !");
      // Refresh to show success state
      window.location.reload();
    } catch (error: any) {
      console.error("Error signing:", error);
      toast.error("Erreur lors de la signature", {
        description: error.message || "Veuillez réessayer",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRefuse = async () => {
    setIsProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke("process-signature", {
        body: {
          token,
          action: "refuse",
          commentaire_refus: refuseReason.trim() || undefined,
        },
      });

      if (error) throw error;

      toast.success("Signature refusée");
      // Refresh to show refused state
      window.location.reload();
    } catch (error: any) {
      console.error("Error refusing:", error);
      toast.error("Erreur", {
        description: error.message || "Veuillez réessayer",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !signatureData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Lien invalide ou expiré</h2>
            <p className="text-muted-foreground">
              Ce lien de signature n'est plus valide. Veuillez contacter l'expéditeur pour obtenir un nouveau lien.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if already processed
  if (signatureData.statut === "signe") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-100 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Document signé</h2>
            <p className="text-muted-foreground">
              Ce document a déjà été signé. Merci !
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (signatureData.statut === "refuse") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-rose-100 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Signature refusée</h2>
            <p className="text-muted-foreground">
              Vous avez refusé de signer ce document.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (signatureData.statut === "expire") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Demande expirée</h2>
            <p className="text-muted-foreground">
              Ce lien de signature a expiré. Veuillez contacter l'expéditeur.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check expiration
  if (new Date(signatureData.date_expiration) < new Date()) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertTriangle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Demande expirée</h2>
            <p className="text-muted-foreground">
              Ce lien de signature a expiré le {format(new Date(signatureData.date_expiration), "dd MMMM yyyy", { locale: fr })}.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2 text-primary">
            <FileSignature className="w-8 h-8" />
            <span className="text-2xl font-bold">Signature électronique</span>
          </div>
          <p className="text-muted-foreground">IA Partners</p>
        </div>

        {/* Document info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileText className="w-5 h-5" />
              Document à signer
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="font-medium text-lg">{signatureData.documents?.titre_affiche}</p>
              <p className="text-sm text-muted-foreground mt-1">
                Demandé par : {signatureData.demandeur_email}
              </p>
              <p className="text-sm text-muted-foreground">
                Expire le : {format(new Date(signatureData.date_expiration), "dd MMMM yyyy", { locale: fr })}
              </p>
            </div>

            {signatureData.documents?.fichier_joint && (
              <Button
                variant="outline"
                onClick={() => window.open(signatureData.documents!.fichier_joint!, "_blank")}
              >
                <Download className="w-4 h-4 mr-2" />
                Télécharger le document
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Signature pad */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Pen className="w-5 h-5" />
              Votre signature
            </CardTitle>
            <CardDescription>
              Dessinez votre signature dans le cadre ci-dessous
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative border-2 border-dashed border-muted-foreground/30 rounded-lg overflow-hidden bg-white">
              <canvas
                ref={canvasRef}
                className="w-full cursor-crosshair touch-none"
                style={{ height: "200px" }}
                onMouseDown={(e) => startDrawing(getMousePos(e))}
                onMouseMove={(e) => draw(getMousePos(e))}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={(e) => {
                  e.preventDefault();
                  startDrawing(getTouchPos(e));
                }}
                onTouchMove={(e) => {
                  e.preventDefault();
                  draw(getTouchPos(e));
                }}
                onTouchEnd={stopDrawing}
              />
              {!hasSignature && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <p className="text-muted-foreground/50">Signez ici</p>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                variant="outline"
                onClick={clearSignature}
                disabled={!hasSignature || isProcessing}
              >
                <Eraser className="w-4 h-4 mr-2" />
                Effacer
              </Button>
              <Button
                onClick={handleSign}
                disabled={!hasSignature || isProcessing}
                className="flex-1"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                )}
                Signer le document
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Refuse option */}
        <Card className="border-red-200">
          <CardContent className="pt-6">
            {!showRefuseForm ? (
              <Button
                variant="ghost"
                className="text-red-600 hover:text-red-700 hover:bg-red-50 w-full"
                onClick={() => setShowRefuseForm(true)}
              >
                <XCircle className="w-4 h-4 mr-2" />
                Refuser de signer
              </Button>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="refuse-reason">Motif du refus (optionnel)</Label>
                  <Textarea
                    id="refuse-reason"
                    value={refuseReason}
                    onChange={(e) => setRefuseReason(e.target.value)}
                    placeholder="Expliquez pourquoi vous refusez de signer..."
                    rows={3}
                  />
                </div>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowRefuseForm(false);
                      setRefuseReason("");
                    }}
                    disabled={isProcessing}
                  >
                    Annuler
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleRefuse}
                    disabled={isProcessing}
                  >
                    {isProcessing ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <XCircle className="w-4 h-4 mr-2" />
                    )}
                    Confirmer le refus
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground">
          En signant ce document, vous confirmez avoir lu et accepté son contenu.
          <br />
          Votre signature électronique a la même valeur légale qu'une signature manuscrite.
        </p>
      </div>
    </div>
  );
}
